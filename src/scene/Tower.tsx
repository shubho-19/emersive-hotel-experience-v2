import { useLayoutEffect, useRef } from 'react';
import { DoubleSide, type InstancedMesh } from 'three';
import {
  BALCONY_DEPTH,
  BAY_WIDTH,
  CROWN_HEIGHT,
  DEPTH,
  FACADES,
  FLOORS,
  FLOOR_HEIGHT,
  RAILING_HEIGHT,
  SLAB_THICKNESS,
  TOWER_HEIGHT,
  WIDTH,
} from '../data/building';
import { writeInstances, type InstanceTransform } from './instancing';

const BLADE = { thickness: 0.25 };

/** Floor slabs extend past the façade as a continuous balcony band; the top one is the roof. */
const slabs: InstanceTransform[] = Array.from({ length: FLOORS }, (_, i) => ({
  position: [0, (i + 1) * FLOOR_HEIGHT - SLAB_THICKNESS / 2, 0],
}));

/** Balustrade sides for every balcony (floors 2+), as [glass, handrail] transforms. */
const glass: InstanceTransform[] = [];
const rails: InstanceTransform[] = [];
for (let f = 2; f <= FLOORS; f++) {
  const base = (f - 1) * FLOOR_HEIGHT;
  for (const facade of FACADES) {
    const [nx, , nz] = facade.normal;
    const out = (nz !== 0 ? DEPTH / 2 : WIDTH / 2) + BALCONY_DEPTH - 0.05;
    const length = (nz !== 0 ? WIDTH : DEPTH) + BALCONY_DEPTH * 2;
    const rotationY = Math.atan2(nx, nz);
    glass.push({ position: [nx * out, base + RAILING_HEIGHT / 2, nz * out], rotationY, scale: [length, RAILING_HEIGHT, 1] });
    rails.push({ position: [nx * out, base + RAILING_HEIGHT, nz * out], rotationY, scale: [length, 1, 1] });
  }
}

/** Blade walls between bays divide neighbouring balconies. */
const blades: InstanceTransform[] = [];
for (const facade of FACADES) {
  const [nx, , nz] = facade.normal;
  const half = nz !== 0 ? DEPTH / 2 : WIDTH / 2;
  const span = facade.bays * BAY_WIDTH;
  for (let k = 1; k < facade.bays; k++) {
    const along = -span / 2 + k * BAY_WIDTH;
    blades.push({
      position: [nx * (half + BALCONY_DEPTH / 2) + nz * along, TOWER_HEIGHT / 2, nz * (half + BALCONY_DEPTH / 2) + nx * along],
      rotationY: Math.atan2(nx, nz),
    });
  }
}

export function Tower() {
  const slabRef = useRef<InstancedMesh>(null);
  const glassRef = useRef<InstancedMesh>(null);
  const railRef = useRef<InstancedMesh>(null);
  const bladeRef = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    if (slabRef.current) writeInstances(slabRef.current, slabs);
    if (glassRef.current) writeInstances(glassRef.current, glass);
    if (railRef.current) writeInstances(railRef.current, rails);
    if (bladeRef.current) writeInstances(bladeRef.current, blades);
  }, []);

  return (
    <group>
      {/* Core massing behind the glazing. */}
      <mesh position={[0, TOWER_HEIGHT / 2, 0]}>
        <boxGeometry args={[WIDTH - 0.2, TOWER_HEIGHT, DEPTH - 0.2]} />
        <meshStandardMaterial color="#2b2c30" roughness={0.9} />
      </mesh>

      <instancedMesh ref={slabRef} args={[undefined, undefined, slabs.length]}>
        <boxGeometry args={[WIDTH + BALCONY_DEPTH * 2, SLAB_THICKNESS, DEPTH + BALCONY_DEPTH * 2]} />
        <meshStandardMaterial color="#cfc8bc" roughness={0.75} />
      </instancedMesh>

      <instancedMesh ref={bladeRef} args={[undefined, undefined, blades.length]}>
        <boxGeometry args={[BLADE.thickness, TOWER_HEIGHT, BALCONY_DEPTH]} />
        <meshStandardMaterial color="#b9b2a6" roughness={0.8} />
      </instancedMesh>

      <instancedMesh ref={glassRef} args={[undefined, undefined, glass.length]} raycast={() => null} renderOrder={2}>
        <planeGeometry args={[1, 1]} />
        <meshStandardMaterial
          color="#a9bccb"
          transparent
          opacity={0.18}
          roughness={0.05}
          metalness={0.5}
          side={DoubleSide}
          depthWrite={false}
        />
      </instancedMesh>

      <instancedMesh ref={railRef} args={[undefined, undefined, rails.length]} raycast={() => null}>
        <boxGeometry args={[1, 0.05, 0.07]} />
        <meshStandardMaterial color="#3a3b3f" roughness={0.4} metalness={0.8} />
      </instancedMesh>

      {/* Plant-room crown and roof parapet */}
      <mesh position={[0, TOWER_HEIGHT + CROWN_HEIGHT / 2, 0]}>
        <boxGeometry args={[WIDTH - 4, CROWN_HEIGHT, DEPTH - 4]} />
        <meshStandardMaterial color="#8d877d" roughness={0.85} />
      </mesh>
      <mesh position={[0, TOWER_HEIGHT + 0.6, 0]}>
        <boxGeometry args={[WIDTH + BALCONY_DEPTH * 2, 1.2, DEPTH + BALCONY_DEPTH * 2]} />
        <meshStandardMaterial color="#cfc8bc" roughness={0.75} />
      </mesh>

      {/* Hotel plaza */}
      <mesh position={[0, 0.15, 0]}>
        <boxGeometry args={[WIDTH + 30, 0.3, DEPTH + 30]} />
        <meshStandardMaterial color="#4a4844" roughness={0.95} />
      </mesh>
    </group>
  );
}
