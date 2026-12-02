import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { CameraControls, CameraControlsImpl } from '@react-three/drei';
import { PerspectiveCamera } from 'three';
import type { RoomId } from '../../data/rooms';
import { useApp, type RoomView } from '../../state/appState';
import { useReducedMotion } from '../../lib/useReducedMotion';
import { beat, fadeScene } from '../../lib/fade';
import { VIEWPOINTS, toWorld } from './layout';

const { ACTION } = CameraControlsImpl;
/** The camera orbits a target this close in front of it, which reads as turning your head. */
const LOOK_DISTANCE = 0.05;

/**
 * The room's only camera controller. It owns the camera from the moment the room scene mounts
 * (the exterior rig is unmounted with the exterior scene), so there is never more than one.
 */
export function RoomCameraRig({ id, floor }: { id: RoomId; floor: number }) {
  const ref = useRef<CameraControlsImpl>(null);
  const camera = useThree((s) => s.camera);
  const { state, dispatch, cameraApi } = useApp();
  const reducedMotion = useReducedMotion();
  const smooth = !reducedMotion;

  const goTo = (view: RoomView | 'entry', transition: boolean) => {
    const controls = ref.current;
    if (!controls) return Promise.resolve();
    const point = VIEWPOINTS[view];
    const [px, py, pz] = toWorld(id, floor, point.position);
    const [tx, ty, tz] = toWorld(id, floor, point.lookAt);
    const len = Math.hypot(tx - px, ty - py, tz - pz);
    const k = LOOK_DISTANCE / len;
    return controls.setLookAt(px, py, pz, px + (tx - px) * k, py + (ty - py) * k, pz + (tz - pz) * k, transition);
  };

  // Interior lens: wider and with a near plane that suits a room. Restored for the exterior on unmount.
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    camera.fov = 52;
    camera.near = 0.05;
    camera.updateProjectionMatrix();
    return () => {
      camera.fov = 35;
      camera.near = 1;
      camera.updateProjectionMatrix();
    };
  }, [camera]);

  // Arrival: walk in from the door, or cut straight to the room when motion is reduced or skipped.
  useEffect(() => {
    const controls = ref.current;
    if (!controls) return;
    let cancelled = false;
    if (state.stage === 'entry') {
      controls.enabled = false;
      void goTo('entry', false);
      void fadeScene(0, 500);
      controls.smoothTime = 0.6;
      // Hand control to the visitor while the last of the step-in settles.
      void beat(goTo('overview', true), 1600).then(() => {
        if (!cancelled) dispatch({ type: 'entryDone' });
      });
    } else {
      void goTo(state.roomView, false);
      void fadeScene(0, smooth ? 250 : 0);
    }
    return () => {
      cancelled = true;
    };
    // Mount only: later changes are handled below.
  }, []);

  // Free exploration once arrived; viewpoint changes move like a few calm steps.
  useEffect(() => {
    const controls = ref.current;
    if (!controls || state.stage !== 'room') return;
    controls.enabled = true;
    controls.smoothTime = 0.55;
    void goTo(state.roomView, smooth);
  }, [state.stage, state.roomView]);

  useEffect(() => {
    cameraApi.current = {
      // Buttons say "look left/right"; orbiting a near target turns the opposite way, so invert.
      rotate: (azimuth, polar) => void ref.current?.rotate(-azimuth, -polar, smooth),
      zoom: () => undefined,
      reset: () => void goTo(state.roomView, smooth),
      focusSelected: () => void goTo(state.roomView, smooth),
    };
    return () => {
      cameraApi.current = null;
    };
  }, [cameraApi, smooth, state.roomView]);

  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={LOOK_DISTANCE}
      maxDistance={LOOK_DISTANCE}
      // Rest sooner at the end of a move so rendering stops; the remaining drift is imperceptible indoors.
      restThreshold={0.05}
      azimuthRotateSpeed={-0.35}
      polarRotateSpeed={-0.35}
      minPolarAngle={Math.PI / 2 - 0.55}
      maxPolarAngle={Math.PI / 2 + 0.45}
      mouseButtons={{ left: ACTION.ROTATE, middle: ACTION.NONE, right: ACTION.NONE, wheel: ACTION.NONE }}
      touches={{ one: ACTION.TOUCH_ROTATE, two: ACTION.NONE, three: ACTION.NONE }}
    />
  );
}
