import { getRoom } from '../data/rooms';
import { shows3d, useApp } from '../state/appState';
import { useReducedMotion } from '../lib/useReducedMotion';

export function RoomDetails() {
  const { state, dispatch } = useApp();
  const reducedMotion = useReducedMotion();

  if (!state.selectedRoomId) {
    return (
      <section className="room-details" aria-labelledby="details-heading">
        <h2 id="details-heading">Room details</h2>
        <p className="hint">Choose a room from the list or the tower to see its details.</p>
        <p className="hint">Booking on this site is a demonstration. No reservation is made.</p>
      </section>
    );
  }

  const room = getRoom(state.selectedRoomId);
  return (
    <section className="room-details" aria-labelledby="details-heading">
      <h2 id="details-heading">Room {room.id}</h2>
      <RoomFacts />
      <button
        type="button"
        className="button-primary"
        onClick={() => dispatch({ type: 'enterRoom', skipMotion: reducedMotion || !shows3d(state) })}
      >
        Enter room {room.id}
      </button>
      <p className="hint">Booking on this site is a demonstration. No reservation is made.</p>
    </section>
  );
}

/** Floor, type and view of the selected room, shared by the tower and room panels. */
export function RoomFacts() {
  const { state } = useApp();
  if (!state.selectedRoomId) return null;
  const room = getRoom(state.selectedRoomId);
  return (
    <dl className="room-facts">
      <div>
        <dt>Floor</dt>
        <dd>{room.floor}</dd>
      </div>
      <div>
        <dt>Room type</dt>
        <dd>{room.type}</dd>
      </div>
      <div>
        <dt>View</dt>
        <dd>{room.view}</dd>
      </div>
    </dl>
  );
}
