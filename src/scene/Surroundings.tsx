import { useLayoutEffect, useMemo, useRef } from 'react';
import { Environment, Lightformer } from '@react-three/drei';
import { BackSide, MeshStandardMaterial, ShaderMaterial, type InstancedMesh, type Mesh } from 'three';
import { writeInstances, type InstanceTransform } from './instancing';

/** Dusk palette shared by the exterior, the room, and the balcony view. */
export const HORIZON = '#4a3f43';

/** Gradient dome that follows the camera, so the horizon stays correct from the street or a balcony. */
const skyMaterial = new ShaderMaterial({
  side: BackSide,
  depthWrite: false,
  fog: false,
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_Position = vec4(p.xy, p.w * 0.9999, p.w);
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      float h = vDir.y;
      vec3 zenith = vec3(0.010, 0.016, 0.040);
      vec3 upper = vec3(0.035, 0.050, 0.100);
      vec3 horizon = vec3(0.260, 0.150, 0.110);
      vec3 below = vec3(0.012, 0.012, 0.016);
      vec3 sky = mix(upper, zenith, smoothstep(0.2, 0.85, h));
      vec3 c = h > 0.0 ? mix(horizon, sky, smoothstep(0.0, 0.22, h)) : mix(horizon, below, smoothstep(0.0, 0.04, -h));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

function Sky() {
  const ref = useRef<Mesh>(null);
  return (
    <mesh
      ref={ref}
      material={skyMaterial}
      frustumCulled={false}
      renderOrder={-1}
      onBeforeRender={(_r, _s, camera) => ref.current?.position.copy(camera.position)}
      raycast={() => null}
    >
      <sphereGeometry args={[10, 32, 16]} />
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

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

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
    const tall = rand(seed + 2);
    const landmark = r > 320 && tall > 0.97;
    const height = landmark ? 110 + rand(seed + 5) * 40 : 10 + tall ** 2.5 * (22 + 68 * smoothstep(140, 560, r));
    buildings.push({
      position: [x, 0, z],
      scale: [16 + rand(seed + 3) * 16, height, 16 + rand(seed + 4) * 16],
    });
  }
}

/** Lit and unlit windows drawn procedurally from world position: no textures to load or licence. */
function cityMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: '#15171c', roughness: 0.85, metalness: 0.1 });
  material.onBeforeCompile = (shader) => {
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
      .replace('#include <common>', '#include <common>\nvarying vec3 vCityPos;\nvarying vec3 vCityNormal;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float side = step(abs(vCityNormal.y), 0.5);
        float u = abs(vCityNormal.x) > 0.5 ? vCityPos.z : vCityPos.x;
        vec2 cell = vec2(u / 3.4, vCityPos.y / 3.3);
        vec2 f = fract(cell);
        float pane = step(0.16, f.x) * step(f.x, 0.84) * step(0.22, f.y) * step(f.y, 0.82);
        float rnd = fract(sin(dot(floor(cell), vec2(12.9898, 78.233)) + floor(vCityPos.x * 0.02) * 7.0) * 43758.5453);
        float lit = step(0.74, rnd) * step(3.0, vCityPos.y);
        vec3 warm = vec3(1.0, 0.62, 0.32) * (0.12 + (rnd - 0.74) * 1.1);
        totalEmissiveRadiance += side * pane * (lit * warm + (1.0 - lit) * vec3(0.010, 0.014, 0.024));`,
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

  return (
    <instancedMesh ref={ref} args={[undefined, material, buildings.length]} raycast={() => null}>
      {/* Base at y = 0 so the instance scale is the building height. */}
      <boxGeometry args={[1, 1, 1]} onUpdate={(g) => g.translate(0, 0.5, 0)} />
    </instancedMesh>
  );
}

/** Sky, city, ground, and dusk lighting. Reflections come from a one-off generated environment. */
export function Surroundings() {
  return (
    <>
      <fog attach="fog" args={[HORIZON, 260, 1100]} />
      <Sky />
      <hemisphereLight args={['#8fa3c4', '#1f1d1c', 0.55]} />
      <directionalLight position={[-160, 60, 90]} intensity={1.4} color="#ffc896" />
      <Environment frames={1} resolution={128}>
        {/* Dusk sky colour for reflections, with warm light low in the west. */}
        <color attach="background" args={['#283247']} />
        <Lightformer form="rect" intensity={2.2} color="#ffb47a" position={[-60, 4, 0]} rotation-y={Math.PI / 2} scale={[160, 12, 1]} />
        <Lightformer form="rect" intensity={0.6} color="#6f86b0" position={[0, 50, 0]} rotation-x={Math.PI / 2} scale={[200, 200, 1]} />
        <Lightformer form="rect" intensity={0.4} color="#4a5878" position={[60, 6, 0]} rotation-y={-Math.PI / 2} scale={[160, 12, 1]} />
      </Environment>
      <City />
      <mesh rotation-x={-Math.PI / 2} raycast={() => null}>
        <circleGeometry args={[1400, 48]} />
        <meshStandardMaterial color="#1a1b1e" roughness={1} />
      </mesh>
    </>
  );
}
