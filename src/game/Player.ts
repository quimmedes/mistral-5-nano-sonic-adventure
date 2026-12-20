import * as THREE from 'three/webgpu';
import { CharacterId, CharacterRig, characterStats, createCharacter } from './Character';
import { Input } from './Input';
import { Enemy, Rail, Stage } from './Stage';

export type PlayerEvent =
  | { type: 'jump' | 'land' | 'spin' | 'grind' | 'fall' | 'spring' | 'loop' | 'homing' | 'trick' | 'wallrun'; position: THREE.Vector3 }
  | { type: 'homingHit'; enemy: Enemy; position: THREE.Vector3 };

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export class Player {
  readonly root = new THREE.Group();
  readonly forward = new THREE.Vector3(0, 0, 1);
  readonly up = new THREE.Vector3(0, 1, 0);
  speed = 12;
  lateralVelocity = 0;
  verticalVelocity = 0;
  grounded = true;
  grinding: Rail | null = null;
  loopAngle: number | null = null;
  loopCooldown = 0;
  charge = 0;
  spinTime = 0;
  homing: Enemy | null = null;
  homingTime = 0;
  invulnerable = 0;
  balance = 0;
  wallRunning = false;
  wallSide = 0;
  wallEnd = 0;
  aerialTricks = 0;
  private id: CharacterId;
  private rig: CharacterRig;
  private grindSoundTimer = 0;

  constructor(scene: THREE.Scene, private stage: Stage, id: CharacterId) {
    this.id = id;
    this.rig = createCharacter(id);
    this.root.add(this.rig.root);
    scene.add(this.root);
    this.reset(0);
  }

  get center(): THREE.Vector3 {
    return this.root.position.clone().addScaledVector(this.up, 1.25);
  }

  get spinning(): boolean {
    return this.spinTime > 0;
  }

  setCharacter(id: CharacterId): void {
    if (id === this.id) return;
    this.root.remove(this.rig.root);
    this.id = id;
    this.rig = createCharacter(id);
    this.root.add(this.rig.root);
    this.reset(0);
  }

  reset(checkpoint: number): void {
    this.root.position.set(0, this.stage.groundHeight(0, checkpoint), checkpoint);
    this.speed = 12;
    this.lateralVelocity = 0;
    this.verticalVelocity = 0;
    this.grounded = true;
    this.grinding = null;
    this.loopAngle = null;
    this.loopCooldown = 1;
    this.charge = 0;
    this.spinTime = 0;
    this.homing = null;
    this.homingTime = 0;
    this.invulnerable = 1;
    this.balance = 0;
    this.wallRunning = false;
    this.wallSide = 0;
    this.wallEnd = 0;
    this.aerialTricks = 0;
    this.forward.set(0, 0, 1);
    this.up.set(0, 1, 0);
    this.root.quaternion.identity();
    this.root.visible = true;
  }

  animateIdle(dt: number, time: number): void {
    this.rig.update(dt, 0, true, false, false, time);
  }

  stun(): void {
    this.speed *= 0.35;
    this.verticalVelocity = 8;
    this.grounded = false;
    this.grinding = null;
    this.loopAngle = null;
    this.homing = null;
    this.wallRunning = false;
    this.aerialTricks = 0;
    this.invulnerable = 2;
  }

  update(dt: number, input: Input, time: number): PlayerEvent[] {
    const events: PlayerEvent[] = [];
    this.loopCooldown = Math.max(0, this.loopCooldown - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.spinTime = Math.max(0, this.spinTime - dt);
    if (this.loopAngle !== null) {
      this.updateLoop(dt, time);
      return events;
    }
    if (this.homing) {
      this.updateHoming(dt, events, time);
      return events;
    }
    if (this.grinding) {
      this.updateGrind(dt, input, events, time);
      return events;
    }
    if (this.wallRunning) {
      this.updateWallRun(dt, input, events, time);
      return events;
    }

    if (input.wasPressed('KeyE')) {
      const rail = this.stage.nearestRail(this.root.position);
      if (rail) this.startGrind(rail, events);
      else {
        const enemy = this.stage.nearestEnemy(this.center, 32);
        if (enemy) {
          this.homing = enemy;
          this.homingTime = 0.85;
          this.grounded = false;
          events.push({ type: 'homing', position: this.center });
        }
      }
      if (this.grinding) {
        this.updateOrientation();
        this.rig.update(dt, this.speed, this.grounded, false, true, time);
        return events;
      }
    }

    const shiftDown = input.isDown('ShiftLeft');
    if (input.wasPressed('Space') && this.charge > 0.05) this.startSpin(events);
    else if (shiftDown && this.grounded && this.spinTime <= 0) {
      this.charge = Math.min(1, this.charge + dt * 1.5);
      this.speed = Math.max(8, this.speed - dt * 3);
    } else if (!shiftDown && this.charge > 0.05) this.startSpin(events);
    else if (!shiftDown) this.charge = Math.max(0, this.charge - dt * 2);

    if (input.wasPressed('Space') && this.grounded && this.spinTime <= 0 && this.charge <= 0.05) {
      this.verticalVelocity = 13;
      this.grounded = false;
      events.push({ type: 'jump', position: this.root.position.clone() });
    } else if (input.wasPressed('Space') && !this.grounded && this.spinTime <= 0 && this.aerialTricks < 2) {
      this.spinTime = 0.55;
      this.aerialTricks += 1;
      this.speed = Math.min(characterStats[this.id].maxSpeed, this.speed + 3);
      events.push({ type: 'trick', position: this.root.position.clone() });
    }

    const stats = characterStats[this.id];
    if (input.throttle) this.speed += stats.acceleration * dt;
    if (input.brake) this.speed -= 32 * dt;
    if (this.grounded) this.speed += -this.stage.groundGradient(this.root.position.x, this.root.position.z) * 24 * dt;
    this.speed -= this.speed * 0.055 * dt;
    if (!input.brake) this.speed = Math.max(this.speed, 8);
    this.speed = clamp(this.speed, 0, stats.maxSpeed);

    const targetLateral = input.lateral * (this.grounded ? 9 : 6);
    this.lateralVelocity = damp(this.lateralVelocity, targetLateral, 8, dt);
    this.root.position.x += this.lateralVelocity * dt;
    this.root.position.z += this.speed * dt;

    if (!this.grounded) {
      this.verticalVelocity -= 28 * dt;
      this.root.position.y += this.verticalVelocity * dt;
    }
    const onRoad = this.stage.isOnRoad(this.root.position.x);
    if (this.grounded) {
      if (onRoad) {
        this.root.position.y = this.stage.groundHeight(this.root.position.x, this.root.position.z);
        const spring = this.stage.springAt(this.root.position.x, this.root.position.z);
        if (spring) {
          this.verticalVelocity = 18;
          this.grounded = false;
          events.push({ type: 'spring', position: this.root.position.clone() });
        }
      } else {
        this.grounded = false;
        this.verticalVelocity = 0;
      }
    } else if (onRoad && this.verticalVelocity <= 0) {
      const ground = this.stage.groundHeight(this.root.position.x, this.root.position.z);
      if (this.root.position.y <= ground) {
        this.root.position.y = ground;
        this.verticalVelocity = 0;
        this.grounded = true;
        this.aerialTricks = 0;
        events.push({ type: 'land', position: this.root.position.clone() });
      }
    }

    if (!this.grounded && this.speed > 18) {
      const wall = this.stage.wallRunAt(this.root.position.z);
      if (wall && Math.abs(this.root.position.x - wall.side * (this.stage.width / 2 - 1)) < 2.5 && input.lateral * wall.side > 0.1) {
        this.wallRunning = true;
        this.wallSide = wall.side;
        this.wallEnd = wall.end;
        this.verticalVelocity = Math.max(this.verticalVelocity, 1);
        events.push({ type: 'wallrun', position: this.root.position.clone() });
      }
    }

    if (this.root.position.y < -35 || Math.abs(this.root.position.x) > this.stage.width / 2 + 15 || this.root.position.z < 0) {
      events.push({ type: 'fall', position: this.root.position.clone() });
      return events;
    }

    if (this.grounded && this.loopCooldown <= 0 && Math.abs(this.root.position.z - this.stage.loop.z) < 1.6 && this.speed > 22 && Math.abs(this.root.position.x) < 4) {
      this.loopAngle = 0;
      this.loopCooldown = 3;
      this.grounded = false;
      events.push({ type: 'loop', position: this.root.position.clone() });
    }

    this.updateOrientation();
    this.rig.update(dt, this.speed, this.grounded, this.spinning, false, time);
    return events;
  }

  private updateWallRun(dt: number, input: Input, events: PlayerEvent[], time: number): void {
    const side = this.wallSide;
    this.speed = Math.min(characterStats[this.id].maxSpeed, this.speed + 10 * dt);
    this.root.position.z += this.speed * dt;
    this.root.position.x = damp(this.root.position.x, side * (this.stage.width / 2 - 0.8), 10, dt);
    this.verticalVelocity = damp(this.verticalVelocity, -2, 2, dt);
    this.root.position.y += this.verticalVelocity * dt;
    const ground = this.stage.groundHeight(this.root.position.x, this.root.position.z);
    if (this.stage.isOnRoad(this.root.position.x) && this.root.position.y <= ground && this.verticalVelocity <= 0) {
      this.root.position.y = ground;
      this.verticalVelocity = 0;
      this.grounded = true;
      this.wallRunning = false;
      this.aerialTricks = 0;
      events.push({ type: 'land', position: this.root.position.clone() });
    } else if (input.wasPressed('Space')) {
      this.wallRunning = false;
      this.grounded = false;
      this.verticalVelocity = 14;
      this.lateralVelocity = -side * 8;
      this.aerialTricks = 0;
      events.push({ type: 'jump', position: this.root.position.clone() });
    } else if (this.root.position.z > this.wallEnd || this.verticalVelocity < -7 || input.lateral * side < -0.4) {
      this.wallRunning = false;
      this.grounded = false;
      this.verticalVelocity = 4;
    }
    if (this.wallRunning) {
      const gradient = this.stage.groundGradient(this.root.position.x, this.root.position.z);
      this.forward.set(0, gradient, 1).normalize();
      this.up.set(-side, 0, 0);
      this.setOrientationFromBasis();
    } else {
      this.updateOrientation();
    }
    this.rig.update(dt, this.speed, this.grounded, false, this.wallRunning, time);
  }

  private startSpin(events: PlayerEvent[]): void {
    this.spinTime = 0.85;
    this.speed = Math.min(characterStats[this.id].maxSpeed, this.speed + 8 + this.charge * 8);
    this.charge = 0;
    events.push({ type: 'spin', position: this.root.position.clone() });
  }

  private startGrind(rail: Rail, events: PlayerEvent[]): void {
    this.grinding = rail;
    this.grounded = false;
    this.verticalVelocity = 0;
    this.balance = 0;
    this.speed = Math.max(this.speed, 20);
    this.root.position.x = rail.x;
    this.root.position.y = this.stage.railHeight(rail, this.root.position.z);
    events.push({ type: 'grind', position: this.root.position.clone() });
  }

  private updateGrind(dt: number, input: Input, events: PlayerEvent[], time: number): void {
    const rail = this.grinding;
    if (!rail) return;
    this.speed = Math.min(characterStats[this.id].maxSpeed, this.speed + 14 * dt);
    this.root.position.z += this.speed * dt;
    this.balance += input.lateral * dt * 1.8 - this.balance * dt * 0.65;
    this.root.position.x = rail.x + this.balance * 0.35;
    this.root.position.y = this.stage.railHeight(rail, this.root.position.z);
    this.grindSoundTimer -= dt;
    if (this.grindSoundTimer <= 0) {
      events.push({ type: 'grind', position: this.root.position.clone() });
      this.grindSoundTimer = 0.09;
    }
    if (input.wasPressed('Space')) {
      this.grinding = null;
      this.grounded = false;
      this.verticalVelocity = 12;
      events.push({ type: 'jump', position: this.root.position.clone() });
    } else if (input.wasPressed('KeyE')) {
      const next = this.stage.nearestRail(this.root.position, 6, rail);
      if (next) {
        this.grinding = next;
        this.balance = 0;
      } else {
        this.grinding = null;
        this.grounded = false;
        this.verticalVelocity = 5;
      }
    } else if (Math.abs(this.balance) > 1.25 || this.root.position.z > rail.end) {
      this.grinding = null;
      this.grounded = false;
      this.verticalVelocity = 6;
    }
    this.updateOrientation();
    this.rig.update(dt, this.speed, false, false, true, time);
  }

  private updateLoop(dt: number, time: number): void {
    if (this.loopAngle === null) return;
    const loop = this.stage.loop;
    this.loopAngle += (this.speed / loop.radius) * dt;
    const theta = this.loopAngle;
    this.root.position.x = damp(this.root.position.x, 0, 8, dt);
    this.root.position.z = loop.z + loop.radius * Math.sin(theta);
    this.root.position.y = loop.centerY - loop.radius * Math.cos(theta);
    this.forward.set(0, Math.sin(theta), Math.cos(theta)).normalize();
    this.up.set(0, Math.cos(theta), -Math.sin(theta)).normalize();
    this.setOrientationFromBasis();
    this.rig.update(dt, this.speed, false, false, false, time);
    if (theta >= Math.PI * 2) {
      this.loopAngle = null;
      this.root.position.z = loop.z + 2;
      this.root.position.y = this.stage.groundHeight(this.root.position.x, this.root.position.z);
      this.grounded = true;
      this.verticalVelocity = 0;
      this.updateOrientation();
    }
  }

  private updateHoming(dt: number, events: PlayerEvent[], time: number): void {
    this.homingTime -= dt;
    const enemy = this.homing;
    if (!enemy || !enemy.alive || this.homingTime <= 0) {
      this.homing = null;
      return;
    }
    const direction = enemy.position.clone().sub(this.center);
    const distance = direction.length();
    if (distance < 2.2) {
      events.push({ type: 'homingHit', enemy, position: enemy.position.clone() });
      this.homing = null;
      this.verticalVelocity = 6;
      this.grounded = false;
      return;
    }
    direction.normalize();
    this.root.position.addScaledVector(direction, 38 * dt);
    this.forward.copy(direction);
    this.up.set(0, 1, 0);
    this.setOrientationFromBasis();
    this.rig.update(dt, this.speed, false, false, false, time);
  }

  private updateOrientation(): void {
    if (this.grounded || this.grinding) {
      const gradient = this.stage.groundGradient(this.root.position.x, this.root.position.z);
      this.forward.set(0, gradient, 1).normalize();
      this.up.set(0, 1, -gradient).normalize();
    } else {
      this.forward.set(this.lateralVelocity, this.verticalVelocity * 0.15, Math.max(this.speed, 1)).normalize();
      this.up.set(0, 1, 0);
    }
    this.setOrientationFromBasis();
  }

  private setOrientationFromBasis(): void {
    const xAxis = new THREE.Vector3().crossVectors(this.up, this.forward).normalize();
    const correctedUp = new THREE.Vector3().crossVectors(this.forward, xAxis).normalize();
    const matrix = new THREE.Matrix4().makeBasis(xAxis, correctedUp, this.forward);
    this.root.quaternion.setFromRotationMatrix(matrix);
  }
}
