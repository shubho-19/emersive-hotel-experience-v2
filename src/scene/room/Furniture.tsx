import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { Box3, Vector3, type Object3D } from 'three';

/** Licensed models in public/models (sources and licences in ASSETS.md). */
export type FurnitureName = 'mid_century_lounge_chair' | 'ArmChair_01' | 'coffee_table_round_01';

const url = (name: FurnitureName) => `${import.meta.env.BASE_URL}models/${name}.glb`;
// Meshopt-compressed GLBs; Draco is not used, so its decoder is never fetched.
const USE_DRACO = false;

export function preloadFurniture(name: FurnitureName) {
  useGLTF.preload(url(name), USE_DRACO);
}

const box = new Box3();
const size = new Vector3();
const centre = new Vector3();

/**
 * Places a model standing on the floor, centred on `at`, scaled to a real-world width in metres.
 * The loaded scene is cloned so the same model can appear twice; geometry and textures stay shared.
 */
export function Furniture({
  name,
  width,
  at,
  rotationY,
}: {
  name: FurnitureName;
  width: number;
  at: [number, number, number];
  rotationY: number;
}) {
  const { scene } = useGLTF(url(name), USE_DRACO);
  const model = useMemo(() => {
    const clone: Object3D = scene.clone(true);
    box.setFromObject(clone).getSize(size);
    box.getCenter(centre);
    const k = width / size.x;
    clone.scale.setScalar(k);
    clone.position.set(-centre.x * k, -box.min.y * k, -centre.z * k);
    return clone;
  }, [scene, width]);

  return (
    <group position={at} rotation-y={rotationY}>
      <primitive object={model} />
    </group>
  );
}
