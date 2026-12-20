import * as THREE from 'three/webgpu';
import { Player } from './Player';

export class CameraRig {
  private look = new THREE.Vector3();

  constructor(private camera: THREE.PerspectiveCamera) {}

  update(dt: number, player: Player, speed: number, time: number, menu = false): void {
    const desired = new THREE.Vector3();
    const target = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    if (menu) {
      const angle = time * 0.18;
      target.copy(player.root.position).add(new THREE.Vector3(0, 1.25, 0));
      desired.copy(target).add(new THREE.Vector3(Math.sin(angle) * 10, 4.5 + Math.sin(time * 0.4) * 1.2, Math.cos(angle) * 10 - 4));
    } else {
      target.copy(player.root.position).addScaledVector(player.up, 1.35).addScaledVector(player.forward, 2.2);
      desired.copy(target)
        .addScaledVector(player.forward, -(6.2 + speed * 0.075))
        .addScaledVector(player.up, 3 + speed * 0.025);
      up.copy(player.up);
    }
    const smoothing = 1 - Math.exp(-dt * (menu ? 3 : 8));
    this.camera.position.lerp(desired, smoothing);
    this.look.lerp(target, smoothing);
    this.camera.up.lerp(up, smoothing).normalize();
    this.camera.lookAt(this.look);
    const targetFov = menu ? 55 : 62 + Math.min(1, speed / 52) * 18;
    this.camera.fov += (targetFov - this.camera.fov) * smoothing;
    this.camera.updateProjectionMatrix();
  }
}
