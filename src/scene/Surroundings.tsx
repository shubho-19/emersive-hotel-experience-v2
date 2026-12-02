import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import {
  BackSide,
  Color,
  MeshBasicMaterial,
  MeshStandardMaterial,
  ShaderMaterial,
  Vector3,
  type DirectionalLight,
  type FogExp2,
  type HemisphereLight,
  type InstancedMesh,
  type Mesh,
} from 'three';
import { writeInstances, type InstanceTransform } from './instancing';
import { ambient } from './ambient';
import { eased } from './daylight';
import { ROADS, ROAD_HALF_WIDTH, ROAD_LENGTH, Traffic } from './Traffic';

/** Dusk haze colour. The sky's horizon uses the same colour, so distant towers dissolve into it rather than cutting out. */
export const HORIZON = '#6a5650';
/** Daytime haze: pale, cool blue-grey. */
const HORIZON_DAY = '#bfccd9';

/** The live horizon colour, shared by the sky, the haze ring and the fog so they always match. */
const horizon = new Color(HORIZON);

/** Gradient dome with a drifting cloud deck, drawn in one pass and centred on the camera. */
const skyUniforms = { uTime: { value: 0 }, uDay: { value: 0 }, uHorizon: { value: horizon } };
const skyMaterial = new ShaderMaterial({
  side: BackSide,
  depthWrite: false,
  fog: false,
  uniforms: skyUniforms,
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_Position = vec4(p.xy, p.w * 0.9999, p.w);
    }`,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uDay;
    uniform vec3 uHorizon;
    varying vec3 vDir;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; }
      return v;
    }

    void main() {
      vec3 dir = normalize(vDir);
      float h = dir.y;
      vec3 zenith = mix(vec3(0.010, 0.016, 0.040), vec3(0.070, 0.150, 0.400), uDay);
      vec3 upper = mix(vec3(0.035, 0.050, 0.100), vec3(0.200, 0.340, 0.600), uDay);
      vec3 horizon = uHorizon;
      vec3 below = mix(vec3(0.012, 0.012, 0.016), vec3(0.200, 0.220, 0.250), uDay);
      vec3 sky = mix(upper, zenith, smoothstep(0.2, 0.85, h));
      vec3 c = h > 0.0 ? mix(horizon, sky, smoothstep(0.0, 0.28, h)) : mix(horizon, below, smoothstep(0.08, 0.4, -h)); // stays hazy past the ground edge

      // Sun glow matching the key light: low and amber at dusk, higher and white by day.
      vec3 sun = normalize(mix(vec3(-0.85, 0.12, 0.5), vec3(-0.6, 0.55, 0.4), uDay));
      float toSun = max(dot(dir, sun), 0.0);
      c += mix(vec3(0.30, 0.13, 0.05) * pow(toSun, 6.0), vec3(0.6, 0.55, 0.45) * pow(toSun, 40.0), uDay) * smoothstep(-0.02, 0.1, h);

      // Cloud deck: project the view ray onto a high plane, drift it slowly, thin it out toward the horizon.
      if (h > 0.0) {
        vec2 uv = dir.xz / (h + 0.08) * 1.6 + vec2(uTime * 0.012, uTime * 0.004);
        float n = fbm(uv);
        float density = smoothstep(0.42, 0.75, n) * smoothstep(0.0, 0.18, h);
        float lit = pow(toSun, 2.0);
        vec3 duskCloud = mix(vec3(0.06, 0.055, 0.075), vec3(0.36, 0.19, 0.11), lit);
        vec3 dayCloud = mix(vec3(0.50, 0.54, 0.60), vec3(0.92, 0.91, 0.89), 0.4 + 0.6 * lit);
        vec3 cloud = mix(duskCloud, dayCloud, uDay);
        // Long streaks low on the horizon, like distant stratus.
        float streak = smoothstep(0.55, 0.8, fbm(vec2(uv.x * 0.35, uv.y * 3.0))) * smoothstep(0.22, 0.03, h);
        c = mix(c, cloud, clamp(density * 0.85 + streak * 0.35, 0.0, 1.0));
      }
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

function Sky() {
  const ref = useRef<Mesh>(null);
  useFrame(() => {
    skyUniforms.uTime.value = ambient.time;
  });
  return (
    <mesh
      ref={ref}
      material={skyMaterial}
      frustumCulled={false}
      renderOrder={-1}
      onBeforeRender={(_r, _s, camera) => ref.current?.position.copy(camera.position)}
      raycast={() => null}
    >
      <sphereGeometry args={[10, 48, 24]} />
    </mesh>
  );
}

/**
 * A soft haze wall around the camera. Anything beyond it is veiled toward the horizon colour,
 * which layers depth into the skyline more cheaply than volumetric fog.
 */
const hazeMaterial = new ShaderMaterial({
  side: BackSide, // seen from inside the ring
  transparent: true,
  depthWrite: false,
  fog: false,
  uniforms: { uColor: { value: horizon } },
  vertexShader: /* glsl */ `
    varying float vY;
    void main() {
      vY = uv.y;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uColor;
    varying float vY;
    void main() {
      float a = 0.62 * (1.0 - smoothstep(0.0, 1.0, vY));
      gl_FragColor = vec4(uColor, a);
      #include <colorspace_fragment>
    }`,
});

function Haze() {
  const ref = useRef<Mesh>(null);
  return (
    <mesh
      ref={ref}
      material={hazeMaterial}
      frustumCulled={false}
      renderOrder={1}
      onBeforeRender={(_r, _s, camera) => ref.current?.position.set(camera.position.x, 0, camera.position.z)}
      raycast={() => null}
    >
      <cylinderGeometry args={[560, 560, 180, 48, 1, true]} onUpdate={(g) => g.translate(0, 90, 0)} />
    </mesh>
  );
}

/** Deterministic 0..1 noise. */
function rand(n: number): number {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

const GRID = 44;
const RANGE = 760;
const CLEAR_RADIUS = 90; // the hotel's plaza and surrounding park
const KERB = ROAD_HALF_WIDTH + 3; // road plus pavement

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Shrinks a footprint half-width so the block stops at the pavement of any street along that axis. */
function clearOfRoads(centre: number, half: number, roads: readonly number[]): number {
  return roads.reduce((h, road) => {
    const gap = Math.abs(centre - road) - KERB;
    return gap < h ? Math.max(4, gap) : h;
  }, half);
}

const ROAD_X = ROADS.filter((r) => r.axis === 'z').map((r) => r.offset); // streets running along Z sit at fixed X
const ROAD_Z = ROADS.filter((r) => r.axis === 'x').map((r) => r.offset);

/**
 * Surrounding city: low-rise near the hotel, rising to a skyline further out, with a few distant towers.
 * Floor 12 looks into the city, floor 21 across the skyline, floor 32 over all of it.
 */
const buildings: InstanceTransform[] = [];
for (let gx = -RANGE; gx <= RANGE; gx += GRID) {
  for (let gz = -RANGE; gz <= RANGE; gz += GRID) {
    const seed = gx * 0.37 + gz * 1.91;
    const x = gx + (rand(seed) - 0.5) * 12;
    const z = gz + (rand(seed + 1) - 0.5) * 12;
    const r = Math.hypot(x, z);
    if (r < CLEAR_RADIUS || r > RANGE) continue;
    const halfX = clearOfRoads(x, 8 + rand(seed + 3) * 8, ROAD_X);
    const halfZ = clearOfRoads(z, 8 + rand(seed + 4) * 8, ROAD_Z);
    const tall = rand(seed + 2);
    const landmark = r > 320 && tall > 0.97;
    const height = landmark ? 110 + rand(seed + 5) * 40 : 10 + tall ** 2.5 * (22 + 68 * smoothstep(140, 560, r));
    buildings.push({
      position: [x, 0, z],
      scale: [halfX * 2, height, halfZ * 2],
    });
  }
}

const cityUniforms = { uDay: { value: 0 } };
const CITY_DUSK = new Color('#15171c');
const CITY_DAY = new Color('#7b8088');

/** Lit and unlit windows drawn procedurally from world position: no textures to load or licence. */
function cityMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    color: '#15171c',
    roughness: 0.85,
    metalness: 0.1,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDay = cityUniforms.uDay;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCityPos;\nvarying vec3 vCityNormal;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        mat4 cityModel = modelMatrix;
        #ifdef USE_INSTANCING
          cityModel = modelMatrix * instanceMatrix;
        #endif
        vCityPos = (cityModel * vec4(transformed, 1.0)).xyz;
        vCityNormal = normalize(mat3(cityModel) * normal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uDay;\nvarying vec3 vCityPos;\nvarying vec3 vCityNormal;',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float side = step(abs(vCityNormal.y), 0.5);
        float u = abs(vCityNormal.x) > 0.5 ? vCityPos.z : vCityPos.x;
        vec2 cell = vec2(u / 3.4, vCityPos.y / 3.3);
        vec2 f = fract(cell);
        float pane = step(0.16, f.x) * step(f.x, 0.84) * step(0.22, f.y) * step(f.y, 0.82);
        float rnd = fract(sin(dot(floor(cell), vec2(12.9898, 78.233)) + floor(vCityPos.x * 0.02) * 7.0) * 43758.5453);
        float lit = step(0.76, rnd) * step(3.0, vCityPos.y);
        vec3 warm = mix(vec3(1.0, 0.62, 0.32), vec3(0.85, 0.88, 1.0), step(0.95, rnd)) * (0.1 + (rnd - 0.76) * 0.9);
        // By day the lights read as dark glass.
        totalEmissiveRadiance += (1.0 - uDay) * side * pane * (lit * warm + (1.0 - lit) * vec3(0.010, 0.014, 0.024));
        diffuseColor.rgb *= 1.0 - uDay * side * pane * 0.55;`,
      );
  };
  return material;
}

function City() {
  const ref = useRef<InstancedMesh>(null);
  const material = useMemo(cityMaterial, []);
  useLayoutEffect(() => {
    if (ref.current) writeInstances(ref.current, buildings);
    return () => material.dispose();
  }, [material]);
  useFrame(() => {
    material.color.lerpColors(CITY_DUSK, CITY_DAY, cityUniforms.uDay.value);
  });

  return (
    <instancedMesh ref={ref} args={[undefined, material, buildings.length]} raycast={() => null}>
      {/* Base at y = 0 so the instance scale is the building height. */}
      <boxGeometry args={[1, 1, 1]} onUpdate={(g) => g.translate(0, 0.5, 0)} />
    </instancedMesh>
  );
}

const roadStrips: InstanceTransform[] = ROADS.map((road) => ({
  position: road.axis === 'x' ? [0, 0.03, road.offset] : [road.offset, 0.03, 0],
  rotationY: road.axis === 'x' ? 0 : Math.PI / 2,
  scale: [ROAD_LENGTH, 1, ROAD_HALF_WIDTH * 2],
}));

/** Warm street lamps along both pavements, spaced like a real avenue. Heads only: the poles vanish at this scale. */
const LAMP_SPACING = 32;
const lamps: InstanceTransform[] = [];
for (const road of ROADS) {
  for (let s = -ROAD_LENGTH / 2; s <= ROAD_LENGTH / 2; s += LAMP_SPACING) {
    for (const side of [-1, 1]) {
      const across = road.offset + side * (ROAD_HALF_WIDTH + 1);
      lamps.push({
        position: road.axis === 'x' ? [s, 7, across] : [across, 7, s],
      });
    }
  }
}

const lampMaterial = new MeshBasicMaterial({ color: '#ffc98f' });
const groundMaterial = new MeshStandardMaterial({ color: '#1a1b1e', roughness: 1 });

/** Colours and intensities at dusk (0) and by day (1), blended by the time-of-day value. */
const TIMES = {
  horizon: [new Color(HORIZON), new Color(HORIZON_DAY)],
  hemiSky: [new Color('#8fa3c4'), new Color('#cfe0f5')],
  hemiGround: [new Color('#1f1d1c'), new Color('#4d4a45')],
  hemiIntensity: [0.55, 1.05],
  sun: [new Color('#ffc896'), new Color('#fff4e6')],
  sunIntensity: [1.4, 2.0],
  sunPosition: [new Vector3(-160, 60, 90), new Vector3(-120, 170, 90)],
  lamp: [new Color('#ffc98f'), new Color('#55585e')],
  ground: [new Color('#1a1b1e'), new Color('#4a4d52')],
} as const;
const lerp = (pair: readonly [number, number], t: number) => pair[0] + (pair[1] - pair[0]) * t;

function Streets() {
  const roadRef = useRef<InstancedMesh>(null);
  const lampRef = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    if (roadRef.current) writeInstances(roadRef.current, roadStrips);
    if (lampRef.current) writeInstances(lampRef.current, lamps);
  }, []);
  return (
    <>
      <instancedMesh ref={roadRef} args={[undefined, undefined, roadStrips.length]} raycast={() => null}>
        <boxGeometry args={[1, 0.04, 1]} />
        <meshStandardMaterial color="#121315" roughness={0.6} metalness={0.2} />
      </instancedMesh>
      <instancedMesh ref={lampRef} args={[undefined, undefined, lamps.length]} raycast={() => null}>
        <sphereGeometry args={[0.3, 8, 6]} />
        <primitive object={lampMaterial} attach="material" />
      </instancedMesh>
    </>
  );
}

/** Sky, haze, city, streets with traffic, ground, and dusk lighting. Reflections come from a one-off generated environment. */
export function Surroundings({ day }: { day: boolean }) {
  const fog = useThree((s) => s.scene.fog) as FogExp2 | null;
  const hemi = useRef<HemisphereLight>(null);
  const sun = useRef<DirectionalLight>(null);
  const applied = useRef(-1);

  // One place applies the time of day to everything outside the shaders' own uniforms.
  useFrame(() => {
    const t = eased();
    if (t === applied.current) return;
    applied.current = t;
    horizon.lerpColors(...TIMES.horizon, t);
    fog?.color.copy(horizon);
    skyUniforms.uDay.value = t;
    cityUniforms.uDay.value = t;
    lampMaterial.color.lerpColors(...TIMES.lamp, t);
    groundMaterial.color.lerpColors(...TIMES.ground, t);
    if (hemi.current) {
      hemi.current.color.lerpColors(...TIMES.hemiSky, t);
      hemi.current.groundColor.lerpColors(...TIMES.hemiGround, t);
      hemi.current.intensity = lerp(TIMES.hemiIntensity, t);
    }
    if (sun.current) {
      sun.current.color.lerpColors(...TIMES.sun, t);
      sun.current.intensity = lerp(TIMES.sunIntensity, t);
      sun.current.position.lerpVectors(...TIMES.sunPosition, t);
    }
  }, -1);

  return (
    <>
      <fogExp2 attach="fog" args={[HORIZON, 0.0012]} />
      <Sky />
      <Haze />
      <hemisphereLight ref={hemi} args={['#8fa3c4', '#1f1d1c', 0.55]} />
      <directionalLight ref={sun} position={[-160, 60, 90]} intensity={1.4} color="#ffc896" />
      {/* Reflections are captured once per time of day; switching remounts and recaptures. */}
      {day ? <DayEnvironment key="day" /> : <DuskEnvironment key="dusk" />}
      <City />
      <Streets />
      <Traffic />
      <mesh rotation-x={-Math.PI / 2} raycast={() => null}>
        <circleGeometry args={[1400, 48]} />
        <primitive object={groundMaterial} attach="material" />
      </mesh>
    </>
  );
}

/** Dusk sky colour for reflections, with warm light low in the west. */
function DuskEnvironment() {
  return (
    <Environment frames={1} resolution={128}>
      <color attach="background" args={['#283247']} />
      <Lightformer
        form="rect"
        intensity={2.2}
        color="#ffb47a"
        position={[-60, 4, 0]}
        rotation-y={Math.PI / 2}
        scale={[160, 12, 1]}
      />
      <Lightformer
        form="rect"
        intensity={0.6}
        color="#6f86b0"
        position={[0, 50, 0]}
        rotation-x={Math.PI / 2}
        scale={[200, 200, 1]}
      />
      <Lightformer
        form="rect"
        intensity={0.4}
        color="#4a5878"
        position={[60, 6, 0]}
        rotation-y={-Math.PI / 2}
        scale={[160, 12, 1]}
      />
    </Environment>
  );
}

/** Daylight reflections: a bright blue-grey sky dome with a white sun high in the west. */
function DayEnvironment() {
  return (
    <Environment frames={1} resolution={128}>
      <color attach="background" args={['#9fb4cc']} />
      <Lightformer
        form="rect"
        intensity={1.6}
        color="#ffffff"
        position={[0, 50, 0]}
        rotation-x={Math.PI / 2}
        scale={[200, 200, 1]}
      />
      <Lightformer form="circle" intensity={6} color="#fff6e8" position={[-50, 40, 20]} scale={[14, 14, 1]} />
      <Lightformer
        form="rect"
        intensity={0.6}
        color="#c9d4df"
        position={[60, 6, 0]}
        rotation-y={-Math.PI / 2}
        scale={[160, 12, 1]}
      />
    </Environment>
  );
}
