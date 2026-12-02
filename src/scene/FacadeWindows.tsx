import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, type InstancedMesh, type MeshBasicMaterial } from 'three';
import { FLOORS, FLOOR_HEIGHT, GLAZING, ROOMS_PER_FLOOR, roomSlot } from '../data/building';
import { ROOMS } from '../data/rooms';
import { writeInstances, type InstanceTransform } from './instancing';
import { eased } from './daylight';

export const WINDOW_OFFSET = 0.04;

/** Glazing centre height above the floor slab. */
export const GLAZING_CENTRE_Y = 0.05 + GLAZING.height / 2;

const vacant = new Set<string>(ROOMS.map((r) => r.id));

/** Deterministic 0..1 value per room so the façade looks lived-in but never changes between loads. */
function hash(floor: number, index: number): number {
  const x = Math.sin(floor * 127.1 + index * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const reflective: InstanceTransform[] = [];
const tints: Color[] = [];
const lit: InstanceTransform[] = [];
const litColors: Color[] = [];
const glassA = new Color('#5c6f86');
const glassB = new Color('#8796a8');
const warm = new Color('#8a6a45');

for (let floor = 1; floor <= FLOORS; floor++) {
  for (let index = 1; index <= ROOMS_PER_FLOOR; index++) {
    if (vacant.has(`${floor}${String(index).padStart(2, '0')}`)) continue;
    const { position, normal, rotationY } = roomSlot(floor, index);
    const transform: InstanceTransform = {
      position: [
        position[0] + normal[0] * WINDOW_OFFSET,
        (floor - 1) * FLOOR_HEIGHT + GLAZING_CENTRE_Y,
        position[2] + normal[2] * WINDOW_OFFSET,
      ],
      rotationY,
    };
    const h = hash(floor, index);
    // Occupied rooms: most reflect the dusk sky, some have their lights on.
    if (h < 0.14) {
      lit.push(transform);
      litColors.push(warm.clone().multiplyScalar(0.7 + h * 2));
    } else {
      reflective.push(transform);
      tints.push(glassA.clone().lerp(glassB, h));
    }
  }
}

function fill(mesh: InstancedMesh | null, transforms: InstanceTransform[], colors: Color[]) {
  if (!mesh) return;
  writeInstances(mesh, transforms);
  colors.forEach((c, i) => mesh.setColorAt(i, c));
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

/** All occupied windows in two draw calls. They are not interactive. */
export function FacadeWindows() {
  const glassRef = useRef<InstancedMesh>(null);
  const litRef = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    fill(glassRef.current, reflective, tints);
    fill(litRef.current, lit, litColors);
  }, []);

  // Room lights barely show in daylight: dim the lit panes toward dark glass.
  useFrame(() => {
    (litRef.current?.material as MeshBasicMaterial | undefined)?.color.setScalar(1 - 0.6 * eased());
  });

  return (
    <>
      <instancedMesh ref={glassRef} args={[undefined, undefined, reflective.length]} raycast={() => null}>
        <planeGeometry args={[GLAZING.width, GLAZING.height]} />
        <meshStandardMaterial roughness={0.08} metalness={0.7} envMapIntensity={1.4} />
      </instancedMesh>
      <instancedMesh ref={litRef} args={[undefined, undefined, lit.length]} raycast={() => null}>
        <planeGeometry args={[GLAZING.width, GLAZING.height]} />
        <meshBasicMaterial />
      </instancedMesh>
    </>
  );
}
