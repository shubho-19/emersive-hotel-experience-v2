import { lazy, Suspense, useEffect, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { sceneFor, useApp } from '../state/appState';
import { maxPixelRatio } from '../lib/webgl';
import { Surroundings } from './Surroundings';
import { Tower } from './Tower';
import { FacadeWindows } from './FacadeWindows';
import { VacantRooms } from './VacantRooms';
import { CameraRig } from './CameraRig';

/** Interiors load only when a visitor enters a room. */
const RoomScene = lazy(() => import('./room/RoomScene'));

/** Loaded lazily so three.js stays out of the initial bundle. One canvas hosts one scene at a time. */
export default function SceneCanvas() {
  const { state, dispatch } = useApp();
  // Aborted on unmount, so the deliberate context release when leaving 3D isn't reported as a loss.
  const listeners = useRef(new AbortController());
  useEffect(() => {
    const controller = new AbortController();
    listeners.current = controller;
    return () => controller.abort();
  }, []);

  const scene = sceneFor(state.stage);

  return (
    <Canvas
      className="tower-canvas"
      aria-hidden="true"
      frameloop="demand"
      dpr={[1, maxPixelRatio()]}
      camera={{ fov: 35, near: 1, far: 3000, position: [150, 70, 215] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener(
          'webglcontextlost',
          (event) => {
            event.preventDefault();
            dispatch({ type: 'setWebgl', status: 'lost' });
          },
          { signal: listeners.current.signal },
        );
        if (import.meta.env.DEV) {
          // Development-only measurement hook: draw calls and triangles of the last frame.
          (window as unknown as { __renderInfo: () => unknown }).__renderInfo = () => ({ ...gl.info.render });
        }
        dispatch({ type: 'setWebgl', status: 'ready' });
      }}
    >
      <Surroundings />
      {scene === 'exterior' ? (
        <>
          <Tower />
          <FacadeWindows />
          <VacantRooms />
          <CameraRig />
        </>
      ) : (
        state.selectedRoomId && (
          <Suspense fallback={null}>
            <RoomScene id={state.selectedRoomId} />
          </Suspense>
        )
      )}
    </Canvas>
  );
}
