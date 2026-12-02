import { useEffect, useMemo, type ReactNode } from 'react';
import { RoundedBox } from '@react-three/drei';
import { DoubleSide, MeshStandardMaterial, type Material } from 'three';
import { BALCONY_DEPTH, BAY_WIDTH, GLAZING, RAILING_HEIGHT, SLAB_THICKNESS, roomFrame } from '../../data/building';
import { getRoom, roomIndexOf, type RoomId, type VacantRoom } from '../../data/rooms';
import { ROOM } from './layout';
import { RoomCameraRig } from './RoomCameraRig';

type Vec = [number, number, number];

/** A small restrained palette, created once per visit and disposed when the room is left. */
function useMaterials() {
  const materials = useMemo(
    () => ({
      oak: new MeshStandardMaterial({ color: '#8b6d52', roughness: 0.55 }),
      wall: new MeshStandardMaterial({ color: '#d8d2c8', roughness: 0.92 }),
      ceiling: new MeshStandardMaterial({ color: '#e4dfd7', roughness: 0.95 }),
      walnut: new MeshStandardMaterial({ color: '#4a3527', roughness: 0.5 }),
      linen: new MeshStandardMaterial({ color: '#efeae2', roughness: 0.9 }),
      throwBlanket: new MeshStandardMaterial({ color: '#7d6b5a', roughness: 0.95 }),
      fabric: new MeshStandardMaterial({ color: '#8e8a83', roughness: 0.95 }),
      rug: new MeshStandardMaterial({ color: '#6f675d', roughness: 1 }),
      metal: new MeshStandardMaterial({ color: '#2f3034', roughness: 0.35, metalness: 0.85 }),
      brass: new MeshStandardMaterial({ color: '#b08d57', roughness: 0.3, metalness: 0.9 }),
      stone: new MeshStandardMaterial({ color: '#cfc8bc', roughness: 0.75 }),
      shade: new MeshStandardMaterial({ color: '#f3e6cf', emissive: '#ffcf8a', emissiveIntensity: 1.6, roughness: 0.9 }),
      downlight: new MeshStandardMaterial({ color: '#ffffff', emissive: '#fff1da', emissiveIntensity: 2.5 }),
      screen: new MeshStandardMaterial({ color: '#0d0f12', roughness: 0.2, metalness: 0.4 }),
      glass: new MeshStandardMaterial({
        color: '#b9c7d2',
        transparent: true,
        opacity: 0.1,
        roughness: 0.03,
        metalness: 0.6,
        depthWrite: false,
        side: DoubleSide,
      }),
    }),
    [],
  );
  useEffect(() => () => Object.values(materials).forEach((m: Material) => m.dispose()), [materials]);
  return materials;
}

type Materials = ReturnType<typeof useMaterials>;

function Box({ size, at, m, rotationY = 0 }: { size: Vec; at: Vec; m: Material; rotationY?: number }) {
  return (
    <mesh position={at} material={m} rotation-y={rotationY}>
      <boxGeometry args={size} />
    </mesh>
  );
}

function Soft({ size, at, m, radius = 0.08 }: { size: Vec; at: Vec; m: Material; radius?: number }) {
  return <RoundedBox args={size} radius={radius} smoothness={3} position={at} material={m} />;
}

const HALF_W = ROOM.width / 2;

function Shell({ m }: { m: Materials }) {
  const { width: W, depth: D, height: H } = ROOM;
  return (
    <>
      <Box size={[W, 0.02, D]} at={[0, -0.01, -D / 2]} m={m.oak} />
      <Box size={[W, 0.02, D]} at={[0, H + 0.01, -D / 2]} m={m.ceiling} />
      <Box size={[0.1, H, D]} at={[-HALF_W - 0.05, H / 2, -D / 2]} m={m.wall} />
      <Box size={[0.1, H, D]} at={[HALF_W + 0.05, H / 2, -D / 2]} m={m.wall} />
      <Box size={[W, H, 0.1]} at={[0, H / 2, -D - 0.05]} m={m.wall} />
      {/* Entrance door and frame */}
      <Box size={[1.0, 2.2, 0.05]} at={[2.3, 1.1, -D + 0.03]} m={m.walnut} />
      <Box size={[0.03, 0.18, 0.04]} at={[1.92, 1.05, -D + 0.08]} m={m.brass} />
      {/* Recessed downlights */}
      {[-6.6, -4.2, -1.8].map((z) => (
        <mesh key={z} position={[0.6, H - 0.005, z]} rotation-x={Math.PI / 2} material={m.downlight}>
          <circleGeometry args={[0.07, 20]} />
        </mesh>
      ))}
    </>
  );
}

/** Floor-to-ceiling glazing with a central sliding door, then the balcony outside it. */
function GlazingAndBalcony({ m }: { m: Materials }) {
  const H = ROOM.height;
  const sideSpan = BAY_WIDTH * 3; // the balcony band continues past the blade walls
  return (
    <>
      <mesh position={[0, H / 2, 0]} material={m.glass} renderOrder={2}>
        <planeGeometry args={[GLAZING.width, H]} />
      </mesh>
      {[-GLAZING.width / 2, -1.1, 1.1, GLAZING.width / 2].map((x) => (
        <Box key={x} size={[0.06, H, 0.08]} at={[x, H / 2, 0]} m={m.metal} />
      ))}
      <Box size={[GLAZING.width, 0.06, 0.1]} at={[0, 0.03, 0]} m={m.metal} />

      {/* Balcony slab, the slab above, and the blade walls either side */}
      <Box size={[sideSpan, SLAB_THICKNESS, BALCONY_DEPTH]} at={[0, -SLAB_THICKNESS / 2, BALCONY_DEPTH / 2]} m={m.stone} />
      <Box size={[sideSpan, SLAB_THICKNESS, BALCONY_DEPTH]} at={[0, H + SLAB_THICKNESS / 2, BALCONY_DEPTH / 2]} m={m.stone} />
      {[-BAY_WIDTH / 2, BAY_WIDTH / 2].map((x) => (
        <Box key={x} size={[0.25, H, BALCONY_DEPTH]} at={[x, H / 2, BALCONY_DEPTH / 2]} m={m.stone} />
      ))}
      <mesh position={[0, RAILING_HEIGHT / 2, BALCONY_DEPTH - 0.05]} material={m.glass} renderOrder={2}>
        <planeGeometry args={[sideSpan, RAILING_HEIGHT]} />
      </mesh>
      <Box size={[sideSpan, 0.05, 0.07]} at={[0, RAILING_HEIGHT, BALCONY_DEPTH - 0.05]} m={m.metal} />
      {/* Two balcony chairs */}
      {[-1.6, -0.6].map((x) => (
        <group key={x} position={[x, 0, 1.0]}>
          <Soft size={[0.55, 0.06, 0.55]} at={[0, 0.45, 0]} m={m.fabric} radius={0.02} />
          <Box size={[0.55, 0.45, 0.04]} at={[0, 0.72, -0.27]} m={m.metal} />
          <Box size={[0.04, 0.45, 0.04]} at={[0.24, 0.22, 0.24]} m={m.metal} />
          <Box size={[0.04, 0.45, 0.04]} at={[-0.24, 0.22, 0.24]} m={m.metal} />
        </group>
      ))}
    </>
  );
}

function Bed({ m }: { m: Materials }) {
  // Headboard on the left wall; the bed faces across the room with a side view to the glazing.
  const x0 = -HALF_W;
  return (
    <group position={[x0, 0, -4.4]}>
      <Box size={[0.08, 1.25, 2.4]} at={[0.04, 0.95, 0]} m={m.walnut} />
      <Box size={[2.1, 0.3, 2.0]} at={[1.13, 0.17, 0]} m={m.walnut} />
      <Soft size={[2.05, 0.26, 1.95]} at={[1.13, 0.45, 0]} m={m.linen} radius={0.06} />
      <Soft size={[1.3, 0.06, 2.02]} at={[1.55, 0.6, 0]} m={m.throwBlanket} radius={0.02} />
      <Soft size={[0.45, 0.16, 0.85]} at={[0.35, 0.66, -0.47]} m={m.linen} radius={0.07} />
      <Soft size={[0.45, 0.16, 0.85]} at={[0.35, 0.66, 0.47]} m={m.linen} radius={0.07} />
      {[-1.45, 1.45].map((z) => (
        <group key={z} position={[0.28, 0, z]}>
          <Box size={[0.5, 0.5, 0.45]} at={[0, 0.25, 0]} m={m.walnut} />
          <mesh position={[0, 0.72, 0]} material={m.shade}>
            <cylinderGeometry args={[0.12, 0.15, 0.24, 24, 1, true]} />
          </mesh>
          <Box size={[0.03, 0.2, 0.03]} at={[0, 0.55, 0]} m={m.brass} />
        </group>
      ))}
      <pointLight position={[0.6, 1.0, 0]} color="#ffc98a" intensity={2.2} distance={5} decay={2} />
      <Box size={[3.4, 0.01, 3.2]} at={[1.3, 0.005, 0]} m={m.rug} />
    </group>
  );
}

function DeskAndStorage({ m }: { m: Materials }) {
  const x = HALF_W;
  return (
    <>
      {/* Desk with the laptop used later for the booking step */}
      <group position={[x - 0.32, 0, -2.6]}>
        <Box size={[0.6, 0.04, 1.4]} at={[0, 0.75, 0]} m={m.walnut} />
        <Box size={[0.04, 0.73, 0.04]} at={[-0.26, 0.365, -0.66]} m={m.metal} />
        <Box size={[0.04, 0.73, 0.04]} at={[-0.26, 0.365, 0.66]} m={m.metal} />
        <Box size={[0.24, 0.015, 0.34]} at={[-0.02, 0.78, 0]} m={m.metal} />
        <mesh position={[0.1, 0.89, 0]} rotation-z={-0.3} material={m.screen}>
          <boxGeometry args={[0.01, 0.23, 0.34]} />
        </mesh>
      </group>
      <group position={[x - 0.9, 0, -2.6]}>
        <Soft size={[0.48, 0.08, 0.48]} at={[0, 0.46, 0]} m={m.fabric} radius={0.03} />
        <Soft size={[0.06, 0.45, 0.46]} at={[-0.22, 0.72, 0]} m={m.fabric} radius={0.03} />
        <Box size={[0.05, 0.42, 0.05]} at={[0, 0.21, 0]} m={m.metal} />
      </group>
      {/* Media wall opposite the bed, and the wardrobe by the entrance */}
      <Box size={[0.45, 0.55, 2.2]} at={[x - 0.23, 0.28, -5.0]} m={m.walnut} />
      <Box size={[0.03, 0.75, 1.3]} at={[x - 0.02, 1.35, -5.0]} m={m.screen} />
      <Box size={[1.6, 2.4, 0.6]} at={[-HALF_W + 0.9, 1.2, -ROOM.depth + 0.31]} m={m.walnut} />
    </>
  );
}

function Lounge({ room, m }: { room: VacantRoom; m: Materials }) {
  switch (room.type) {
    case 'Executive Suite':
      // Suite: sofa and coffee table facing the panoramic glazing.
      return (
        <group position={[-1.3, 0, -1.9]}>
          <Soft size={[2.1, 0.42, 0.85]} at={[0, 0.25, 0]} m={m.fabric} />
          <Soft size={[2.1, 0.45, 0.2]} at={[0, 0.6, -0.33]} m={m.fabric} />
          <Box size={[1.1, 0.04, 0.6]} at={[0, 0.38, 0.95]} m={m.stone} />
          <Box size={[0.9, 0.34, 0.45]} at={[0, 0.17, 0.95]} m={m.walnut} />
          <mesh position={[1.35, 1.45, -0.2]} material={m.shade}>
            <cylinderGeometry args={[0.18, 0.2, 0.3, 24, 1, true]} />
          </mesh>
          <Box size={[0.03, 1.3, 0.03]} at={[1.35, 0.65, -0.2]} m={m.brass} />
        </group>
      );
    case 'Premium King':
      // Two lounge chairs and a side table by the window.
      return (
        <group position={[-1.6, 0, -1.3]}>
          {[-0.55, 0.55].map((x) => (
            <group key={x} position={[x, 0, 0]} rotation-y={x < 0 ? 0.35 : -0.35}>
              <Soft size={[0.75, 0.38, 0.75]} at={[0, 0.22, 0]} m={m.fabric} />
              <Soft size={[0.75, 0.42, 0.16]} at={[0, 0.55, -0.3]} m={m.fabric} />
            </group>
          ))}
          <mesh position={[0, 0.27, 0.45]} material={m.walnut}>
            <cylinderGeometry args={[0.25, 0.25, 0.54, 28]} />
          </mesh>
        </group>
      );
    default:
      // Deluxe King: a reading chair and side table.
      return (
        <group position={[-2.3, 0, -1.4]} rotation-y={0.5}>
          <Soft size={[0.8, 0.4, 0.8]} at={[0, 0.23, 0]} m={m.fabric} />
          <Soft size={[0.8, 0.45, 0.16]} at={[0, 0.58, -0.32]} m={m.fabric} />
          <mesh position={[0.75, 0.25, 0]} material={m.walnut}>
            <cylinderGeometry args={[0.2, 0.2, 0.5, 24]} />
          </mesh>
        </group>
      );
  }
}

function Placed({ id, floor, children }: { id: RoomId; floor: number; children: ReactNode }) {
  const { origin, rotationY } = roomFrame(floor, roomIndexOf(id));
  return (
    <group position={origin} rotation-y={rotationY}>
      {children}
    </group>
  );
}

/** Procedural interior for the selected room, placed at its true position in the tower so the balcony view matches its floor. */
export default function RoomScene({ id }: { id: RoomId }) {
  const m = useMaterials();
  const room = getRoom(id);
  return (
    <>
      <Placed id={id} floor={room.floor}>
        <Shell m={m} />
        <GlazingAndBalcony m={m} />
        <Bed m={m} />
        <DeskAndStorage m={m} />
        <Lounge room={room} m={m} />
        <pointLight position={[0.4, ROOM.height - 0.4, -4.4]} color="#ffe2bd" intensity={3} distance={9} decay={2} />
        {/* Soft bounce so the ceiling and far walls don't fall to black. */}
        <ambientLight intensity={0.45} color="#e8e2da" />
      </Placed>
      <RoomCameraRig id={id} floor={room.floor} />
    </>
  );
}
