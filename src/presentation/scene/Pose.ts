import { Quaternion, Vector3 } from 'three';

/** カード1枚の位置・向き・大きさ。向きを変えなければ、表が +Z、上が +Y を向く */
export interface Pose {
  position: Vector3;
  quaternion: Quaternion;
  scale: number;
}

export function createPose(): Pose {
  return { position: new Vector3(), quaternion: new Quaternion(), scale: 1 };
}
