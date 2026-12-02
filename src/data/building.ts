/**
 * Building dimensions in one place. World units are metres, Y is up,
 * the origin is the centre of the tower footprint at ground level,
 * and +Z is the front façade.
 */
export const HOTEL_NAME = 'The Hotel'; // Placeholder until a fictional name is chosen.

export const FLOORS = 35;
export const FLOOR_HEIGHT = 3.4;
export const BAY_WIDTH = 7.5;
export const TOWER_HEIGHT = FLOORS * FLOOR_HEIGHT;
export const CROWN_HEIGHT = 4.5;
/** Every floor has a continuous balcony band with a glass balustrade. */
export const BALCONY_DEPTH = 1.8;
export const SLAB_THICKNESS = 0.3;
export const RAILING_HEIGHT = 1.1;
/** Floor-to-ceiling glazing inside each bay. */
export const GLAZING = { width: BAY_WIDTH - 0.5, height: FLOOR_HEIGHT - SLAB_THICKNESS - 0.15 } as const;

/**
 * Assumption (recorded in CLAUDE.md): 10 rooms per floor, one bay each.
 * Rooms wrap the tower front -> east -> back -> west. Within a façade they
 * are numbered left to right as seen from outside facing it.
 */
export const FACADES = [
  { name: 'front', bays: 2, normal: [0, 0, 1] },
  { name: 'east', bays: 3, normal: [1, 0, 0] },
  { name: 'back', bays: 2, normal: [0, 0, -1] },
  { name: 'west', bays: 3, normal: [-1, 0, 0] },
] as const;

export const ROOMS_PER_FLOOR = FACADES.reduce((sum, f) => sum + f.bays, 0);

/** Footprint: front/back carry 2 bays, east/west carry 3. */
export const WIDTH = FACADES[0].bays * BAY_WIDTH; // along X
export const DEPTH = FACADES[1].bays * BAY_WIDTH; // along Z

export type Vec3 = readonly [number, number, number];

export interface RoomSlot {
  /** Centre of the room's window on the façade surface. */
  position: Vec3;
  /** Outward façade normal. */
  normal: Vec3;
  /** Rotation about Y that turns a +Z-facing plane to face outward. */
  rotationY: number;
}

/** Window centre for a room on a floor (1-based floor and room index). */
export function roomSlot(floor: number, roomIndex: number): RoomSlot {
  if (floor < 1 || floor > FLOORS || roomIndex < 1 || roomIndex > ROOMS_PER_FLOOR) {
    throw new RangeError(`No room ${roomIndex} on floor ${floor}`);
  }

  let remaining = roomIndex - 1;
  let facadeIndex = 0;
  while (remaining >= FACADES[facadeIndex]!.bays) {
    remaining -= FACADES[facadeIndex]!.bays;
    facadeIndex += 1;
  }
  const facade = FACADES[facadeIndex]!;
  const [nx, , nz] = facade.normal;

  // "Right" as seen by someone outside looking at the façade.
  const rightX = -nz;
  const rightZ = nx;
  const span = facade.bays * BAY_WIDTH;
  const along = -span / 2 + BAY_WIDTH * (remaining + 0.5);
  const halfExtent = nz !== 0 ? DEPTH / 2 : WIDTH / 2;

  const y = (floor - 0.5) * FLOOR_HEIGHT;
  return {
    position: [nx * halfExtent + rightX * along, y, nz * halfExtent + rightZ * along],
    normal: facade.normal,
    rotationY: Math.atan2(nx, nz),
  };
}

export const TOWER_CENTRE: Vec3 = [0, TOWER_HEIGHT / 2, 0];

/** Room-local frame: origin on the façade line at floor level, +Z outward (balcony), X along the façade. */
export function roomFrame(floor: number, roomIndex: number): { origin: Vec3; rotationY: number } {
  const slot = roomSlot(floor, roomIndex);
  return { origin: [slot.position[0], (floor - 1) * FLOOR_HEIGHT, slot.position[2]], rotationY: slot.rotationY };
}
