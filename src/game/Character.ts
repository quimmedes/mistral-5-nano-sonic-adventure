import {
  BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  ConeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three/webgpu';
import { roundedBoxGeometry } from './Geometry';

export type CharacterId = 'kito' | 'rook';

export const characterStats: Record<CharacterId, { name: string; maxSpeed: number; acceleration: number }> = {
  kito: { name: 'Kito', maxSpeed: 48, acceleration: 21 },
  rook: { name: 'Rook', maxSpeed: 52, acceleration: 18 },
};

interface CharacterJoints {
  head: Group;
  leftArm: Group;
  rightArm: Group;
  leftElbow: Group;
  rightElbow: Group;
  leftLeg: Group;
  rightLeg: Group;
  leftKnee: Group;
  rightKnee: Group;
  tail: Group;
  leftJacket: Group;
  rightJacket: Group;
  leftEye: Mesh;
  rightEye: Mesh;
}

export interface CharacterRig {
  root: Group;
  model: Group;
  update(dt: number, speed: number, grounded: boolean, spinning: boolean, grinding: boolean, time: number): void;
}

function material(color: number, roughness = 0.72, metalness = 0.04, emissive = 0x000000): MeshStandardNodeMaterial {
  return new MeshStandardNodeMaterial({ color, roughness, metalness, emissive, emissiveIntensity: emissive === 0 ? 0 : 1.4 });
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function addMesh(parent: Group, geometry: BufferGeometry, mat: MeshStandardNodeMaterial, position?: Vector3): Mesh {
  const mesh = new Mesh(geometry, mat);
  if (position) mesh.position.copy(position);
  parent.add(mesh);
  return mesh;
}

export function createCharacter(id: CharacterId): CharacterRig {
  const root = new Group();
  const model = new Group();
  root.add(model);
  const fur = id === 'kito' ? material(0x20c9c3, 0.78) : material(0x8756d8, 0.76);
  const quill = id === 'kito' ? material(0xff5d73, 0.68) : material(0xffb13b, 0.66);
  const cream = material(0xffe6c7, 0.82);
  const dark = material(0x11162b, 0.48, 0.35);
  const glove = id === 'kito' ? material(0xf4f7ff, 0.42, 0.18) : material(0x252c48, 0.38, 0.42);
  const shoe = id === 'kito' ? material(0xf4f7ff, 0.36, 0.28) : material(0xff7a45, 0.4, 0.3);
  const glow = material(id === 'kito' ? 0x64f4ff : 0xffd166, 0.25, 0.5, id === 'kito' ? 0x28d7e5 : 0xff8a32);
  const white = material(0xf8fbff, 0.32);
  const pupil = material(0x090d1c, 0.25);

  const body = new Group();
  body.position.y = 1.25;
  model.add(body);
  const torsoProfile = [
    new Vector2(0.26, -0.56),
    new Vector2(0.4, -0.42),
    new Vector2(0.47, -0.05),
    new Vector2(0.43, 0.32),
    new Vector2(0.28, 0.58),
    new Vector2(0.12, 0.64),
  ];
  const torso = addMesh(body, new LatheGeometry(torsoProfile, 18), fur);
  torso.scale.z = 0.78;
  const chest = addMesh(body, roundedBoxGeometry(0.5, 0.42, 0.12, 0.06), cream, new Vector3(0, 0.08, 0.34));
  chest.rotation.x = -0.08;
  const belt = addMesh(body, new TorusGeometry(0.39, 0.045, 6, 20), dark, new Vector3(0, -0.35, 0));
  belt.rotation.x = Math.PI / 2;
  belt.scale.z = 0.78;
  const jacketMaterial = material(id === 'kito' ? 0x17233f : 0x2b1738, 0.58, 0.18);
  const leftJacket = new Group();
  const rightJacket = new Group();
  leftJacket.position.set(-0.22, 1.48, -0.3);
  rightJacket.position.set(0.22, 1.48, -0.3);
  model.add(leftJacket, rightJacket);
  addMesh(leftJacket, roundedBoxGeometry(0.28, 0.62, 0.08, 0.04), jacketMaterial);
  addMesh(rightJacket, roundedBoxGeometry(0.28, 0.62, 0.08, 0.04), jacketMaterial);

  const head = new Group();
  head.position.set(0, 2.08, 0.04);
  model.add(head);
  const skull = addMesh(head, new SphereGeometry(0.52, 18, 14), fur);
  skull.scale.set(1, 0.92, 0.96);
  const muzzle = addMesh(head, roundedBoxGeometry(0.42, 0.24, 0.36, 0.1), cream, new Vector3(0, -0.14, 0.4));
  muzzle.rotation.x = 0.08;
  addMesh(head, new SphereGeometry(0.075, 10, 8), dark, new Vector3(0, -0.08, 0.61));
  const leftEye = addMesh(head, new SphereGeometry(0.115, 12, 10), white, new Vector3(-0.18, 0.1, 0.43));
  const rightEye = addMesh(head, new SphereGeometry(0.115, 12, 10), white, new Vector3(0.18, 0.1, 0.43));
  leftEye.scale.z = 0.55;
  rightEye.scale.z = 0.55;
  addMesh(head, new SphereGeometry(0.052, 10, 8), pupil, new Vector3(-0.18, 0.1, 0.51));
  addMesh(head, new SphereGeometry(0.052, 10, 8), pupil, new Vector3(0.18, 0.1, 0.51));
  const leftBrow = addMesh(head, roundedBoxGeometry(0.2, 0.045, 0.05, 0.02), dark, new Vector3(-0.18, 0.27, 0.45));
  const rightBrow = addMesh(head, roundedBoxGeometry(0.2, 0.045, 0.05, 0.02), dark, new Vector3(0.18, 0.27, 0.45));
  leftBrow.rotation.z = -0.18;
  rightBrow.rotation.z = 0.18;
  for (const side of [-1, 1]) {
    const ear = addMesh(head, new ConeGeometry(0.17, 0.48, 7), fur, new Vector3(side * 0.28, 0.48, -0.02));
    ear.rotation.z = side * -0.18;
    const inner = addMesh(head, new ConeGeometry(0.09, 0.28, 7), quill, new Vector3(side * 0.28, 0.5, 0.03));
    inner.rotation.z = side * -0.18;
  }
  for (let i = 0; i < 5; i += 1) {
    const offset = i - 2;
    const spike = addMesh(head, new ConeGeometry(0.15 - Math.abs(offset) * 0.018, 1.05 - Math.abs(offset) * 0.1, 7), i % 2 === 0 ? quill : fur, new Vector3(offset * 0.16, 0.24 - Math.abs(offset) * 0.04, -0.34));
    spike.rotation.x = -Math.PI / 2 + offset * 0.09;
    spike.rotation.z = offset * 0.13;
  }

  const makeArm = (side: number): { shoulder: Group; elbow: Group } => {
    const shoulder = new Group();
    shoulder.position.set(side * 0.47, 1.62, 0);
    model.add(shoulder);
    addMesh(shoulder, new CapsuleGeometry(0.12, 0.36, 4, 8), fur, new Vector3(0, -0.27, 0));
    const elbow = new Group();
    elbow.position.y = -0.54;
    shoulder.add(elbow);
    addMesh(elbow, new CapsuleGeometry(0.105, 0.3, 4, 8), fur, new Vector3(0, -0.21, 0));
    const wrist = addMesh(elbow, new TorusGeometry(0.12, 0.025, 6, 14), glow, new Vector3(0, -0.39, 0));
    wrist.rotation.x = Math.PI / 2;
    const hand = new Group();
    hand.position.set(0, -0.52, 0.02);
    elbow.add(hand);
    addMesh(hand, roundedBoxGeometry(0.22, 0.24, 0.2, 0.05), glove);
    for (let finger = 0; finger < 3; finger += 1) {
      const digit = addMesh(hand, new CapsuleGeometry(0.032, 0.11, 3, 6), glove, new Vector3((finger - 1) * 0.065, -0.17, 0.07));
      digit.rotation.x = 0.35;
    }
    return { shoulder, elbow };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const makeLeg = (side: number): { hip: Group; knee: Group } => {
    const hip = new Group();
    hip.position.set(side * 0.22, 0.94, 0);
    model.add(hip);
    addMesh(hip, new CapsuleGeometry(0.15, 0.36, 4, 8), fur, new Vector3(0, -0.27, 0));
    const knee = new Group();
    knee.position.y = -0.56;
    hip.add(knee);
    addMesh(knee, new CapsuleGeometry(0.12, 0.32, 4, 8), fur, new Vector3(0, -0.23, 0));
    const foot = new Group();
    foot.position.set(0, -0.54, 0.04);
    knee.add(foot);
    addMesh(foot, roundedBoxGeometry(0.32, 0.22, 0.62, 0.08), shoe, new Vector3(0, -0.04, 0.14));
    addMesh(foot, roundedBoxGeometry(0.34, 0.055, 0.64, 0.025), glow, new Vector3(0, -0.17, 0.14));
    return { hip, knee };
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const tail = new Group();
  tail.position.set(0, 1.14, -0.34);
  model.add(tail);
  const tailCurve = new CatmullRomCurve3([
    new Vector3(0, 0, 0),
    new Vector3(0, 0.08, -0.52),
    new Vector3(0, 0.32, -1.05),
    new Vector3(0, 0.62, -1.42),
  ]);
  addMesh(tail, new TubeGeometry(tailCurve, 14, 0.11, 7, false), fur);
  const tailTip = addMesh(tail, new ConeGeometry(0.16, 0.44, 7), quill, new Vector3(0, 0.62, -1.52));
  tailTip.rotation.x = -Math.PI / 2;

  const joints: CharacterJoints = {
    head,
    leftArm: leftArm.shoulder,
    rightArm: rightArm.shoulder,
    leftElbow: leftArm.elbow,
    rightElbow: rightArm.elbow,
    leftLeg: leftLeg.hip,
    rightLeg: rightLeg.hip,
    leftKnee: leftLeg.knee,
    rightKnee: rightLeg.knee,
    tail,
    leftJacket,
    rightJacket,
    leftEye,
    rightEye,
  };
  let phase = 0;
  return {
    root,
    model,
    update(dt, speed, grounded, spinning, grinding, time) {
      phase += dt * (3.5 + speed * 0.42);
      const amount = Math.max(0, Math.min(1, speed / 24));
      if (spinning) model.rotation.y += dt * 22;
      else model.rotation.y = damp(model.rotation.y, 0, 14, dt);
      model.position.y = grounded && !spinning ? Math.abs(Math.sin(phase * 2)) * 0.055 * amount : 0;
      if (spinning) {
        joints.leftArm.rotation.set(-1.25, 0, -0.35);
        joints.rightArm.rotation.set(-1.25, 0, 0.35);
        joints.leftElbow.rotation.x = -1.1;
        joints.rightElbow.rotation.x = -1.1;
        joints.leftLeg.rotation.x = 0.85;
        joints.rightLeg.rotation.x = 0.85;
        joints.leftKnee.rotation.x = -1.35;
        joints.rightKnee.rotation.x = -1.35;
      } else if (!grounded) {
        joints.leftArm.rotation.set(-1.45, 0, -0.28);
        joints.rightArm.rotation.set(-1.45, 0, 0.28);
        joints.leftElbow.rotation.x = -0.35;
        joints.rightElbow.rotation.x = -0.35;
        joints.leftLeg.rotation.x = -0.55;
        joints.rightLeg.rotation.x = 0.35;
        joints.leftKnee.rotation.x = -0.85;
        joints.rightKnee.rotation.x = -0.45;
      } else if (grinding) {
        joints.leftArm.rotation.set(0.15, 0, -1.05);
        joints.rightArm.rotation.set(0.15, 0, 1.05);
        joints.leftElbow.rotation.x = -0.25;
        joints.rightElbow.rotation.x = -0.25;
        joints.leftLeg.rotation.x = 0.45;
        joints.rightLeg.rotation.x = -0.25;
        joints.leftKnee.rotation.x = -0.75;
        joints.rightKnee.rotation.x = -0.55;
      } else {
        joints.leftArm.rotation.set(Math.sin(phase) * 0.78 * amount, 0, -0.08);
        joints.rightArm.rotation.set(-Math.sin(phase) * 0.78 * amount, 0, 0.08);
        joints.leftElbow.rotation.x = -0.35 - Math.max(0, Math.sin(phase)) * 0.35;
        joints.rightElbow.rotation.x = -0.35 - Math.max(0, -Math.sin(phase)) * 0.35;
        joints.leftLeg.rotation.x = -Math.sin(phase) * 0.82 * amount;
        joints.rightLeg.rotation.x = Math.sin(phase) * 0.82 * amount;
        joints.leftKnee.rotation.x = Math.max(0, Math.sin(phase)) * 0.85 * amount;
        joints.rightKnee.rotation.x = Math.max(0, -Math.sin(phase)) * 0.85 * amount;
      }
      const jacketLift = grounded ? amount * 0.35 : 0.65;
      joints.leftJacket.rotation.x = -0.15 - jacketLift + Math.sin(phase) * 0.08 * amount;
      joints.rightJacket.rotation.x = -0.15 - jacketLift - Math.sin(phase) * 0.08 * amount;
      joints.leftJacket.rotation.z = -0.08 - amount * 0.12;
      joints.rightJacket.rotation.z = 0.08 + amount * 0.12;
      joints.head.rotation.y = Math.sin(time * 0.7) * 0.07;
      joints.head.rotation.x = grounded ? -0.04 : 0.14;
      joints.tail.rotation.y = Math.sin(phase * 0.55) * 0.28;
      joints.tail.rotation.x = -0.12 + Math.sin(time * 2.1) * 0.08;
      const blink = Math.sin(time * 1.73) > 0.985 ? 0.12 : 1;
      joints.leftEye.scale.y = blink;
      joints.rightEye.scale.y = blink;
    },
  };
}
