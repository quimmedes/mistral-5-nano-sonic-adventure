import * as THREE from 'three/webgpu';
import { Player } from './Player';

export class ParticleSystem {
  private points: THREE.Points;
  private positions: Float32Array;
  private colors: Float32Array;
  private velocities: THREE.Vector3[] = [];
  private life = new Float32Array(320);
  private cursor = 0;

  constructor(scene: THREE.Scene) {
    this.positions = new Float32Array(320 * 3);
    this.colors = new Float32Array(320 * 3);
    for (let i = 0; i < 320; i += 1) {
      this.positions[i * 3 + 1] = -9999;
      this.velocities.push(new THREE.Vector3());
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    const material = new THREE.PointsNodeMaterial({
      size: 0.22,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  spawn(position: THREE.Vector3, color: number, count = 12, force = 6): void {
    const tint = new THREE.Color(color);
    for (let i = 0; i < count; i += 1) {
      const index = this.cursor;
      this.cursor = (this.cursor + 1) % 320;
      this.positions[index * 3] = position.x;
      this.positions[index * 3 + 1] = position.y;
      this.positions[index * 3 + 2] = position.z;
      this.colors[index * 3] = tint.r;
      this.colors[index * 3 + 1] = tint.g;
      this.colors[index * 3 + 2] = tint.b;
      this.velocities[index].set((Math.random() - 0.5) * force, Math.random() * force, (Math.random() - 0.5) * force);
      this.life[index] = 0.45 + Math.random() * 0.55;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }

  update(dt: number): void {
    for (let i = 0; i < 320; i += 1) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.positions[i * 3 + 1] = -9999;
        continue;
      }
      const velocity = this.velocities[i];
      velocity.y -= 9 * dt;
      this.positions[i * 3] += velocity.x * dt;
      this.positions[i * 3 + 1] += velocity.y * dt;
      this.positions[i * 3 + 2] += velocity.z * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}

export class SpeedLines {
  private lines: THREE.LineSegments;
  private positions: Float32Array;
  private material: THREE.LineBasicNodeMaterial;
  private seeds: { x: number; y: number; z: number }[] = [];

  constructor(scene: THREE.Scene) {
    const count = 150;
    this.positions = new Float32Array(count * 6);
    for (let i = 0; i < count; i += 1) {
      this.seeds.push({ x: (Math.random() - 0.5) * 24, y: Math.random() * 9, z: -15 + Math.random() * 45 });
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.material = new THREE.LineBasicNodeMaterial({
      color: 0x8df8ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.lines = new THREE.LineSegments(geometry, this.material);
    this.lines.frustumCulled = false;
    scene.add(this.lines);
  }

  update(dt: number, player: Player, speed: number): void {
    this.lines.position.copy(player.root.position);
    this.material.opacity = Math.max(0, Math.min(0.42, (speed - 18) / 35 * 0.42));
    const length = 1 + speed * 0.13;
    for (let i = 0; i < this.seeds.length; i += 1) {
      const seed = this.seeds[i];
      seed.z -= dt * speed * 1.8;
      if (seed.z < -15) seed.z = 30 + Math.random() * 15;
      const offset = i * 6;
      this.positions[offset] = seed.x;
      this.positions[offset + 1] = seed.y;
      this.positions[offset + 2] = seed.z;
      this.positions[offset + 3] = seed.x;
      this.positions[offset + 4] = seed.y;
      this.positions[offset + 5] = seed.z + length;
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
  }
}
