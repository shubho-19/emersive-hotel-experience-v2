import { lazy, Suspense, useEffect, useRef } from 'react';
import { HOTEL_NAME, FLOORS } from './data/building';
import { ROOMS } from './data/rooms';
import { sceneFor, shows3d, useApp, type AppState } from './state/appState';
import { RoomList } from './ui/RoomList';
import { RoomDetails } from './ui/RoomDetails';
import { RoomPanel, WalkthroughPanel } from './ui/RoomPanel';
import { ViewControls, ViewModeButton } from './ui/ViewControls';
import { LiveRegion } from './ui/LiveRegion';
import { StaticTower } from './ui/StaticTower';

const SceneCanvas = lazy(() => import('./scene/SceneCanvas'));

function fallbackMessage(state: AppState): string | undefined {
  if (sceneFor(state.stage) === 'room') return 'The 3D room view isn’t showing. The room’s details are in the panel.';
  if (state.webgl === 'unsupported') return 'Your browser can’t show the 3D view, so here is a simplified drawing of the tower.';
  if (state.webgl === 'lost') return 'The 3D view stopped. You can keep choosing rooms here.';
  return undefined;
}

/** Moves focus to the new panel's heading (or the skip button) whenever the stage changes, never on first load. */
function useStageFocus(stage: AppState['stage']) {
  const previous = useRef(stage);
  useEffect(() => {
    if (previous.current === stage) return;
    const entering = previous.current === 'exterior' && stage === 'approach';
    previous.current = stage;
    if (stage === 'entry') return; // still walking in; focus stays on the skip button
    document.getElementById(entering ? 'skip-walkthrough' : 'panel-heading')?.focus();
  }, [stage]);
}

export function App() {
  const { state } = useApp();
  const use3d = shows3d(state);
  const inRoom = sceneFor(state.stage) === 'room';
  useStageFocus(state.stage);

  return (
    <>
      <a className="skip-link" href={inRoom || state.stage === 'approach' ? '#panel-heading' : '#rooms'}>
        {inRoom ? 'Skip to room controls' : 'Skip to room list'}
      </a>
      <header className="site-header">
        <p className="brand">{HOTEL_NAME}</p>
      </header>

      <main className="layout">
        <section className="stage" aria-labelledby="stage-heading">
          <h2 id="stage-heading" className="visually-hidden">
            {inRoom ? 'Room view' : 'Tower view'}
          </h2>
          <p className="visually-hidden">
            {inRoom
              ? 'A 3D view of the room and its balcony. Use the room controls to look around.'
              : `A ${FLOORS}-floor tower. The ${ROOMS.length} available rooms are marked with a framed, lit window and their room number. Use the room list to choose a room.`}
          </p>
          <div className="stage-view">
            {use3d ? (
              <Suspense fallback={<StaticTower message="Loading the 3D view…" />}>
                  {/* Unmounted on context loss, so "Try again" always gets a fresh renderer. */}
                  <SceneCanvas />
                </Suspense>
            ) : (
              <StaticTower message={fallbackMessage(state)} />
            )}
          </div>
          <ViewControls />
        </section>

        <aside className="panel">
          {state.stage === 'exterior' && (
            <>
              <h1 id="panel-heading" tabIndex={-1}>
                Choose your room
              </h1>
              <p className="lede">
                Three rooms are open across {FLOORS} floors. Pick one from the list or on the tower.
              </p>
              <RoomList />
              <RoomDetails />
            </>
          )}
          {(state.stage === 'approach' || state.stage === 'entry') && <WalkthroughPanel />}
          {state.stage === 'room' && <RoomPanel />}
          <div className="panel-footer">
            <ViewModeButton />
          </div>
        </aside>
      </main>

      <LiveRegion />
    </>
  );
}
