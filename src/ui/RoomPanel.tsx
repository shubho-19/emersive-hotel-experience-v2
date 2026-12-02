import { getRoom } from '../data/rooms';
import { useApp, type RoomView } from '../state/appState';
import { RoomFacts } from './RoomDetails';

const VIEWS: { id: RoomView; label: string }[] = [
  { id: 'overview', label: 'Room' },
  { id: 'window', label: 'Window' },
  { id: 'balcony', label: 'Balcony' },
];

/** Panel while walking in: the only actions are to skip or go back. */
export function WalkthroughPanel() {
  const { state, dispatch } = useApp();
  return (
    <>
      <h1 id="panel-heading" tabIndex={-1}>
        Entering room {state.selectedRoomId}
      </h1>
      <p className="lede">Taking you from the tower to the room.</p>
      <div className="button-row">
        <button type="button" className="button-primary" id="skip-walkthrough" onClick={() => dispatch({ type: 'skipWalkthrough' })}>
          Skip to the room
        </button>
        <button type="button" className="button-quiet" onClick={() => dispatch({ type: 'exitRoom' })}>
          Back to the tower
        </button>
      </div>
    </>
  );
}

/** Panel inside the room: where to look, and the way back out. */
export function RoomPanel() {
  const { state, dispatch } = useApp();
  if (!state.selectedRoomId) return null;
  const room = getRoom(state.selectedRoomId);

  return (
    <>
      <h1 id="panel-heading" tabIndex={-1}>
        Room {room.id}
      </h1>
      <p className="lede">
        {room.type} on floor {room.floor}. Drag to look around, or choose a spot.
      </p>

      <section aria-labelledby="views-heading" className="room-views">
        <h2 id="views-heading">Go to</h2>
        <div className="button-row">
          {VIEWS.map((view) => (
            <button
              key={view.id}
              type="button"
              aria-pressed={state.roomView === view.id}
              onClick={() => dispatch({ type: 'setRoomView', view: view.id })}
            >
              {view.label}
            </button>
          ))}
        </div>
      </section>

      <section className="room-details" aria-label="Room details">
        <RoomFacts />
        <p className="hint">Booking on this site is a demonstration. No reservation is made.</p>
      </section>

      <button type="button" className="button-quiet" onClick={() => dispatch({ type: 'exitRoom' })}>
        Back to the tower
      </button>
    </>
  );
}
