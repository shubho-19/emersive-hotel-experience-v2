import { BAY_WIDTH, FLOOR_HEIGHT, SLAB_THICKNESS, roomFrame } from '../../data/building';
import { roomIndexOf, type RoomId } from '../../data/rooms';
import type { RoomView } from '../../state/appState';

/** Interior dimensions in room-local metres (origin on the glazing line at floor level, +Z toward the balcony). */
export const ROOM = {
  width: BAY_WIDTH - 0.25,
  depth: 8.5,
  height: FLOOR_HEIGHT - SLAB_THICKNESS,
} as const;

export type Point = readonly [number, number, number];
interface Viewpoint {
  position: Point;
  lookAt: Point;
}

/** Eye-height camera positions inside the room. */
export const VIEWPOINTS: Record<RoomView | 'entry', Viewpoint> = {
  entry: { position: [2.2, 1.62, -7.9], lookAt: [0, 1.35, 0] },
  overview: { position: [1.5, 1.6, -6.7], lookAt: [-1.2, 1.0, -0.8] },
  window: { position: [0.4, 1.6, -1.1], lookAt: [-0.6, 1.45, 8] },
  balcony: { position: [0.3, 1.6, 0.45], lookAt: [6, -6.5, 30] },
};

/** Converts a room-local point to world space for the given room. */
export function toWorld(id: RoomId, floor: number, p: Point): [number, number, number] {
  const { origin, rotationY } = roomFrame(floor, roomIndexOf(id));
  const c = Math.cos(rotationY);
  const s = Math.sin(rotationY);
  return [origin[0] + p[0] * c + p[2] * s, origin[1] + p[1], origin[2] - p[0] * s + p[2] * c];
}
