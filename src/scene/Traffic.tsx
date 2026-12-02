import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, BufferAttribute, Color, Matrix4, type BufferGeometry, type InstancedMesh } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ambient } from './ambient';

/** Four streets framing the hotel block. `axis` is the direction of travel; `offset` is the street's position across it. */
export const ROADS = [
  { axis: 'x', offset: 54 },
  { axis: 'x', offset: -34 },
  { axis: 'z', offset: 54 },
  { axis: 'z', offset: -34 },
] as const;
export const ROAD_HALF_WIDTH = 5;
export const ROAD_LENGTH = 1520;

const LANE = 2; // metres from the centre line; traffic keeps right
const PER_LANE = 6;
const PAINT = ['#2a2c30', '#3b3d42', '#6b6e73', '#8c8a85', '#1c2330', '#4a2e2a', '#d8d6d0'];

function rand(n: number): number {
  const x = Math.sin(n * 91.345) * 47453.5453;
  return x - Math.floor(x);
}

interface Car {
  road: (typeof ROADS)[number];
  dir: 1 | -1;
  phase: number;
  speed: number;
  paint: string;
}

const cars: Car[] = ROADS.flatMap((road, r) =>
  ([1, -1] as const).flatMap((dir, d) =>
    Array.from({ length: PER_LANE }, (_, i) => {
      const seed = r * 31 + d * 7 + i;
      return {
        road,
        dir,
        phase: (i / PER_LANE + rand(seed) * 0.12) * ROAD_LENGTH,
        speed: 9 + rand(seed + 1) * 5, // 32 to 50 km/h: city traffic, not a race
        paint: PAINT[Math.floor(rand(seed + 2) * PAINT.length)]!,
      };
    }),
  ),
);

/** Simple saloon: body and cabin merged into one geometry, nose toward +X. */
function bodyGeometry(): BufferGeometry {
  const body = new BoxGeometry(4.4, 0.7, 1.8).translate(0, 0.55, 0);
  const cabin = new BoxGeometry(2.3, 0.55, 1.6).translate(-0.3, 1.17, 0);
  const merged = mergeGeometries([body, cabin])!;
  body.dispose();
  cabin.dispose();
  return merged;
}

/** Headlamps (warm white, front) and tail lamps (red, rear) as one geometry with vertex colours. */
function lampGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (const [x, color] of [
    [2.21, new Color('#fff1d6')],
    [-2.21, new Color('#ff2a1a')],
  ] as const) {
    for (const z of [-0.65, 0.65]) {
      const g = new BoxGeometry(0.04, 0.16, 0.34).translate(x, 0.68, z);
      const colors = new Float32Array(g.getAttribute('position').count * 3);
      for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
      g.setAttribute('color', new BufferAttribute(colors, 3));
      parts.push(g);
    }
  }
  const merged = mergeGeometries(parts)!;
  parts.forEach((g) => g.dispose());
  return merged;
}

const m = new Matrix4();
const rot = new Matrix4();

/** Writes each car's position for a moment in time. Two draw calls for all traffic. */
function place(bodies: InstancedMesh, lamps: InstancedMesh, time: number) {
  cars.forEach((car, i) => {
    const along = ((((car.phase + time * car.speed) % ROAD_LENGTH) + ROAD_LENGTH) % ROAD_LENGTH) - ROAD_LENGTH / 2;
    const s = along * car.dir;
    // Keep right: the right-hand side of travel is +Z when heading +X, and -X when heading +Z.
    if (car.road.axis === 'x') {
      rot.makeRotationY(car.dir === 1 ? 0 : Math.PI);
      m.copy(rot).setPosition(s, 0, car.road.offset + LANE * car.dir);
    } else {
      rot.makeRotationY(car.dir === 1 ? -Math.PI / 2 : Math.PI / 2);
      m.copy(rot).setPosition(car.road.offset - LANE * car.dir, 0, s);
    }
    bodies.setMatrixAt(i, m);
    lamps.setMatrixAt(i, m);
  });
  bodies.instanceMatrix.needsUpdate = true;
  lamps.instanceMatrix.needsUpdate = true;
}

export function Traffic() {
  const bodyRef = useRef<InstancedMesh>(null);
  const lampRef = useRef<InstancedMesh>(null);
  const geometries = useMemo(() => ({ body: bodyGeometry(), lamp: lampGeometry() }), []);
  const placedAt = useRef(-1);

  useLayoutEffect(() => {
    const bodies = bodyRef.current;
    const lamps = lampRef.current;
    if (!bodies || !lamps) return;
    const color = new Color();
    cars.forEach((car, i) => bodies.setColorAt(i, color.set(car.paint)));
    place(bodies, lamps, ambient.time);
    return () => {
      geometries.body.dispose();
      geometries.lamp.dispose();
    };
  }, [geometries]);

  useFrame(() => {
    // Only rewrite matrices when time has moved, so camera moves while paused cost nothing extra.
    if (!bodyRef.current || !lampRef.current || placedAt.current === ambient.time) return;
    placedAt.current = ambient.time;
    place(bodyRef.current, lampRef.current, ambient.time);
  });

  return (
    <>
      <instancedMesh
        ref={bodyRef}
        args={[geometries.body, undefined, cars.length]}
        raycast={() => null}
        frustumCulled={false /* traffic spans the street grid */}
      >
        <meshStandardMaterial roughness={0.35} metalness={0.6} />
      </instancedMesh>
      <instancedMesh
        ref={lampRef}
        args={[geometries.lamp, undefined, cars.length]}
        raycast={() => null}
        frustumCulled={false}
      >
        <meshBasicMaterial vertexColors />
      </instancedMesh>
    </>
  );
}
