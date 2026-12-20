import * as THREE from 'three/webgpu';
import { roundedBoxGeometry } from './Geometry';

export interface Ring {
  position: THREE.Vector3;
  mesh: THREE.Mesh;
  collected: boolean;
}

export interface Rail {
  x: number;
  start: number;
  end: number;
}

export interface Enemy {
  position: THREE.Vector3;
  baseY: number;
  mesh: THREE.Group;
  alive: boolean;
  phase: number;
}

export interface Spring {
  x: number;
  z: number;
  radius: number;
}

export interface Loop {
  z: number;
  radius: number;
  centerY: number;
}

export interface WallRun {
  side: number;
  start: number;
  end: number;
}

export interface TrafficVehicle {
  mesh: THREE.Group;
  x: number;
  z: number;
  speed: number;
  direction: number;
}

export interface StreetFurniture {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  alive: boolean;
}

function randomSource(seed: number): () => number {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function makeRoadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable');
  const random = randomSource(41);
  context.fillStyle = '#171b2d';
  context.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 4200; i += 1) {
    const shade = Math.floor(24 + random() * 30);
    context.fillStyle = `rgb(${shade},${shade + 3},${shade + 12})`;
    context.fillRect(random() * 256, random() * 1024, 1 + random() * 3, 1 + random() * 5);
  }
  context.fillStyle = '#55617e';
  context.fillRect(10, 0, 5, 1024);
  context.fillRect(241, 0, 5, 1024);
  context.fillStyle = '#d8e6ff';
  for (let y = 0; y < 1024; y += 128) context.fillRect(124, y, 8, 64);
  context.fillStyle = '#32d9e6';
  context.fillRect(28, 0, 3, 1024);
  context.fillRect(225, 0, 3, 1024);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makeFacadeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable');
  const random = randomSource(97);
  context.fillStyle = '#111629';
  context.fillRect(0, 0, 256, 512);
  for (let y = 18; y < 500; y += 38) {
    for (let x = 14; x < 246; x += 34) {
      const lit = random() > 0.42;
      context.fillStyle = lit ? (random() > 0.5 ? '#70e9ff' : '#ffbf69') : '#202941';
      context.fillRect(x, y, 20, 23);
      context.fillStyle = lit ? '#d9fbff' : '#2c3856';
      context.fillRect(x + 3, y + 3, 14, 3);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeSignTexture(text: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable');
  context.fillStyle = '#090d1c';
  context.fillRect(0, 0, 512, 128);
  context.strokeStyle = color;
  context.lineWidth = 8;
  context.strokeRect(8, 8, 496, 112);
  context.fillStyle = color;
  context.font = 'bold 54px Arial';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, 256, 68);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class Stage {
  readonly length = 1500;
  readonly width = 38;
  readonly group = new THREE.Group();
  readonly rings: Ring[] = [];
  readonly rails: Rail[] = [];
  readonly enemies: Enemy[] = [];
  readonly springs: Spring[] = [];
  readonly checkpoints = [0, 300, 600, 900, 1200];
  readonly colliders: THREE.Mesh[] = [];
  readonly wallRuns: WallRun[] = [
    { side: -1, start: 500, end: 620 },
    { side: 1, start: 1000, end: 1120 },
  ];
  readonly traffic: TrafficVehicle[] = [];
  readonly furniture: StreetFurniture[] = [];
  readonly loop: Loop;

  constructor(scene: THREE.Scene) {
    this.loop = { z: 430, radius: 13, centerY: 0 };
    this.loop.centerY = this.groundHeight(0, this.loop.z) + this.loop.radius;
    this.buildEnvironment();
    this.buildRoad();
    this.buildStreetLife();
    this.buildRails();
    this.buildLoop();
    this.buildCollectibles();
    this.buildEnemies();
    this.buildGates();
    scene.add(this.group);
  }

  groundHeight(x: number, z: number): number {
    const downhill = -z * 0.028;
    const waves = Math.sin(z * 0.017) * 3.5 + Math.sin(z * 0.041) * 1.2;
    const ridge = 5 * Math.exp(-(((z - 700) / 90) ** 2)) - 4 * Math.exp(-(((z - 1050) / 80) ** 2));
    const banking = Math.sin(z * 0.009) * x * 0.04;
    return downhill + waves + ridge + banking;
  }

  groundGradient(x: number, z: number): number {
    return this.groundHeight(x, z + 0.5) - this.groundHeight(x, z - 0.5);
  }

  isOnRoad(x: number): boolean {
    return Math.abs(x) <= this.width / 2;
  }

  railHeight(rail: Rail, z: number): number {
    return this.groundHeight(rail.x, z) + 1.1;
  }

  reset(): void {
    for (const ring of this.rings) {
      ring.collected = false;
      ring.mesh.visible = true;
    }
    for (const enemy of this.enemies) {
      enemy.alive = true;
      enemy.mesh.visible = true;
    }
    for (const item of this.furniture) {
      item.alive = true;
      item.mesh.visible = true;
    }
  }

  update(dt: number, time: number): void {
    for (const ring of this.rings) {
      if (!ring.collected) ring.mesh.rotation.z += dt * 2.4;
    }
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      enemy.mesh.position.y = enemy.baseY + Math.sin(time * 2.2 + enemy.phase) * 0.35;
      enemy.mesh.rotation.y += dt * 1.4;
    }
    for (const vehicle of this.traffic) {
      vehicle.z += vehicle.speed * vehicle.direction * dt;
      if (vehicle.z > this.length) vehicle.z = 0;
      if (vehicle.z < 0) vehicle.z = this.length;
      vehicle.mesh.position.set(vehicle.x, this.groundHeight(vehicle.x, vehicle.z) + 0.65, vehicle.z);
      vehicle.mesh.rotation.y = vehicle.direction > 0 ? 0 : Math.PI;
    }
  }

  nearestRail(position: THREE.Vector3, maxDistance = 3.5, excluded?: Rail): Rail | null {
    let nearest: Rail | null = null;
    let nearestDistance = maxDistance;
    for (const rail of this.rails) {
      if (rail === excluded || position.z < rail.start - 4 || position.z > rail.end + 4) continue;
      const distance = Math.abs(position.x - rail.x) + Math.abs(position.y - this.railHeight(rail, position.z)) * 0.5;
      if (distance < nearestDistance) {
        nearest = rail;
        nearestDistance = distance;
      }
    }
    return nearest;
  }

  nearestEnemy(position: THREE.Vector3, maxDistance: number): Enemy | null {
    let nearest: Enemy | null = null;
    let nearestDistance = maxDistance;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const distance = position.distanceTo(enemy.position);
      if (distance < nearestDistance) {
        nearest = enemy;
        nearestDistance = distance;
      }
    }
    return nearest;
  }

  springAt(x: number, z: number): Spring | null {
    return this.springs.find((spring) => Math.abs(x - spring.x) < spring.radius && Math.abs(z - spring.z) < 1.6) ?? null;
  }

  wallRunAt(z: number): WallRun | null {
    return this.wallRuns.find((wall) => z >= wall.start && z <= wall.end) ?? null;
  }

  private buildEnvironment(): void {
    const random = randomSource(123);
    const facade = makeFacadeTexture();
    const buildingMaterial = new THREE.MeshStandardNodeMaterial({ map: facade, roughness: 0.62, metalness: 0.28 });
    const sideMaterial = new THREE.MeshStandardNodeMaterial({ color: 0x171e36, roughness: 0.72, metalness: 0.2 });
    const words = ['SKYLINE', 'VELOCITY', 'NEON', 'RUSH', 'ORBIT'];
    const colors = ['#64f4ff', '#ff5d73', '#ffd166', '#b388ff'];
    let index = 0;
    for (let z = 25; z < this.length; z += 34 + random() * 22) {
      for (const side of [-1, 1]) {
        const width = 12 + random() * 13;
        const depth = 12 + random() * 17;
        const height = 28 + random() * 95;
        const x = side * (29 + random() * 22);
        const base = this.groundHeight(x, z);
        const geometry = roundedBoxGeometry(width, height, depth, 0.8);
        const building = new THREE.Mesh(geometry, index % 3 === 0 ? sideMaterial : buildingMaterial);
        building.position.set(x, base + height / 2, z);
        building.castShadow = true;
        building.receiveShadow = true;
        this.colliders.push(building);
        this.group.add(building);
        if (index % 3 === 1) {
          const signMaterial = new THREE.MeshBasicNodeMaterial({
            map: makeSignTexture(words[index % words.length], colors[index % colors.length]),
            transparent: true,
            side: THREE.DoubleSide,
          });
          const sign = new THREE.Mesh(new THREE.PlaneGeometry(depth * 0.78, depth * 0.2), signMaterial);
          sign.position.set(x - side * (width / 2 + 0.15), base + height * 0.66, z);
          sign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
          this.group.add(sign);
        }
        if (index % 4 === 0) {
          const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 8, 6), sideMaterial);
          antenna.position.set(x, base + height + 4, z);
          this.group.add(antenna);
        }
        index += 1;
      }
    }
    const starPositions: number[] = [];
    for (let i = 0; i < 650; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = 180 + random() * 240;
      starPositions.push(Math.cos(angle) * radius, 60 + random() * 180, Math.sin(angle) * radius + this.length / 2);
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(starGeometry, new THREE.PointsNodeMaterial({ color: 0xb9d7ff, size: 1.1, transparent: true, opacity: 0.85 }));
    this.group.add(stars);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(13, 24, 16), new THREE.MeshBasicNodeMaterial({ color: 0xdbe7ff }));
    moon.position.set(-130, 145, 360);
    this.group.add(moon);
  }

  private buildRoad(): void {
    const roadMaterial = new THREE.MeshStandardNodeMaterial({ map: makeRoadTexture(), roughness: 0.82, metalness: 0.16 });
    const road = new THREE.Mesh(this.createRoadGeometry(0, this.width, 0, 12), roadMaterial);
    road.receiveShadow = true;
    this.group.add(road);
    const sidewalkMaterial = new THREE.MeshStandardNodeMaterial({ color: 0x2b3452, roughness: 0.78, metalness: 0.12 });
    for (const side of [-1, 1]) {
      const sidewalk = new THREE.Mesh(this.createRoadGeometry(side * (this.width / 2 + 2), 4, 0.35, 2), sidewalkMaterial);
      sidewalk.receiveShadow = true;
      this.group.add(sidewalk);
    }
    const edgeMaterial = new THREE.MeshStandardNodeMaterial({ color: 0x64f4ff, emissive: 0x28d7e5, emissiveIntensity: 2, roughness: 0.25, metalness: 0.65 });
    for (const side of [-1, 1]) {
      const points: THREE.Vector3[] = [];
      for (let z = 0; z <= this.length; z += 20) points.push(new THREE.Vector3(side * (this.width / 2 - 0.4), this.groundHeight(side * (this.width / 2 - 0.4), z) + 0.75, z));
      const curve = new THREE.CatmullRomCurve3(points);
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 150, 0.1, 6, false), edgeMaterial));
    }
  }

  private createRoadGeometry(xCenter: number, width: number, yOffset: number, xSegments: number): THREE.BufferGeometry {
    const zSegments = Math.ceil(this.length / 4);
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let iz = 0; iz <= zSegments; iz += 1) {
      const z = (iz / zSegments) * this.length;
      for (let ix = 0; ix <= xSegments; ix += 1) {
        const x = xCenter + (ix / xSegments - 0.5) * width;
        positions.push(x, this.groundHeight(x, z) + yOffset, z);
        uvs.push((ix / xSegments) * 2, z / 20);
      }
    }
    for (let iz = 0; iz < zSegments; iz += 1) {
      for (let ix = 0; ix < xSegments; ix += 1) {
        const a = iz * (xSegments + 1) + ix;
        const b = a + 1;
        const c = a + xSegments + 1;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  private buildStreetLife(): void {
    const random = randomSource(808);
    const bodyMaterials = [
      new THREE.MeshStandardNodeMaterial({ color: 0x64f4ff, roughness: 0.32, metalness: 0.72 }),
      new THREE.MeshStandardNodeMaterial({ color: 0xff5d73, roughness: 0.36, metalness: 0.68 }),
      new THREE.MeshStandardNodeMaterial({ color: 0xffd166, roughness: 0.34, metalness: 0.7 }),
    ];
    const glassMaterial = new THREE.MeshStandardNodeMaterial({ color: 0x172b4a, emissive: 0x1c6f91, emissiveIntensity: 0.7, roughness: 0.18, metalness: 0.85 });
    const wheelMaterial = new THREE.MeshStandardNodeMaterial({ color: 0x090d1c, roughness: 0.7, metalness: 0.25 });
    const headlightMaterial = new THREE.MeshStandardNodeMaterial({ color: 0xe8fbff, emissive: 0x64f4ff, emissiveIntensity: 2.5, roughness: 0.2 });
    for (let index = 0; index < 8; index += 1) {
      const side = index % 2 === 0 ? -1 : 1;
      const x = side * (this.width / 2 + 5 + random() * 2);
      const z = random() * this.length;
      const direction = index % 3 === 0 ? -1 : 1;
      const mesh = new THREE.Group();
      const body = new THREE.Mesh(roundedBoxGeometry(2.2, 1, 4.4, 0.25), bodyMaterials[index % bodyMaterials.length]);
      body.position.y = 0.55;
      mesh.add(body);
      const cabin = new THREE.Mesh(roundedBoxGeometry(1.8, 0.75, 2.1, 0.2), glassMaterial);
      cabin.position.set(0, 1.25, -0.2);
      mesh.add(cabin);
      for (const wheelSide of [-1, 1]) {
        for (const axle of [-1, 1]) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 10), wheelMaterial);
          wheel.position.set(wheelSide * 1.08, 0.35, axle * 1.4);
          wheel.rotation.z = Math.PI / 2;
          mesh.add(wheel);
        }
        const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), headlightMaterial);
        headlight.position.set(wheelSide * 0.65, 0.65, 2.2);
        mesh.add(headlight);
      }
      mesh.position.set(x, this.groundHeight(x, z) + 0.65, z);
      this.group.add(mesh);
      this.traffic.push({ mesh, x, z, speed: 12 + random() * 12, direction });
    }
    const barrierMaterial = new THREE.MeshStandardNodeMaterial({ color: 0xff7a45, emissive: 0xff4d2e, emissiveIntensity: 0.8, roughness: 0.48, metalness: 0.45 });
    for (let index = 0; index < 20; index += 1) {
      const side = index % 2 === 0 ? -1 : 1;
      const z = 80 + index * 72;
      if (z > this.length - 50) continue;
      const x = side * (this.width / 2 - 2);
      const mesh = new THREE.Mesh(roundedBoxGeometry(1.4, 1, 0.45, 0.08), barrierMaterial);
      mesh.position.set(x, this.groundHeight(x, z) + 0.5, z);
      this.group.add(mesh);
      this.furniture.push({ mesh, position: mesh.position, alive: true });
    }
    const wallMaterial = new THREE.MeshStandardNodeMaterial({ color: 0x8b96b8, emissive: 0x6d3cff, emissiveIntensity: 1.4, roughness: 0.3, metalness: 0.82 });
    for (const wall of this.wallRuns) {
      for (let z = wall.start; z < wall.end; z += 20) {
        const x = wall.side * (this.width / 2 + 0.15);
        const panel = new THREE.Mesh(roundedBoxGeometry(0.35, 4, 18, 0.08), wallMaterial);
        panel.position.set(x, this.groundHeight(x, z + 9) + 2, z + 9);
        this.group.add(panel);
      }
    }
  }

  private buildRails(): void {
    const definitions = [
      { x: -5, start: 620, end: 760 },
      { x: 5, start: 740, end: 880 },
      { x: 0, start: 860, end: 1010 },
      { x: -4, start: 1120, end: 1260 },
    ];
    const railMaterial = new THREE.MeshStandardNodeMaterial({ color: 0x8b96b8, emissive: 0x284b68, emissiveIntensity: 1.2, roughness: 0.25, metalness: 0.9 });
    const supportMaterial = new THREE.MeshStandardNodeMaterial({ color: 0x252e49, roughness: 0.5, metalness: 0.75 });
    for (const definition of definitions) {
      const rail = { ...definition };
      this.rails.push(rail);
      const points: THREE.Vector3[] = [];
      for (let z = rail.start; z <= rail.end; z += 10) points.push(new THREE.Vector3(rail.x, this.railHeight(rail, z), z));
      const curve = new THREE.CatmullRomCurve3(points);
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.17, 7, false), railMaterial));
      for (let z = rail.start + 20; z < rail.end; z += 55) {
        const height = 1.1;
        const support = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, height, 6), supportMaterial);
        support.position.set(rail.x, this.groundHeight(rail.x, z) + height / 2, z);
        this.group.add(support);
      }
    }
  }

  private buildLoop(): void {
    const material = new THREE.MeshStandardNodeMaterial({ color: 0xb388ff, emissive: 0x6d3cff, emissiveIntensity: 2.2, roughness: 0.28, metalness: 0.72 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(this.loop.radius, 0.34, 8, 72), material);
    ring.position.set(0, this.loop.centerY, this.loop.z);
    ring.rotation.y = Math.PI / 2;
    this.group.add(ring);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(this.loop.radius - 0.8, 0.08, 6, 72), new THREE.MeshBasicNodeMaterial({ color: 0x64f4ff }));
    inner.position.copy(ring.position);
    inner.rotation.y = Math.PI / 2;
    this.group.add(inner);
  }

  private buildCollectibles(): void {
    this.springs.push(
      { x: 0, z: 260, radius: 2 },
      { x: 5, z: 760, radius: 2 },
      { x: -5, z: 1100, radius: 2 },
    );
    const geometry = new THREE.TorusGeometry(0.65, 0.12, 6, 18);
    const material = new THREE.MeshStandardNodeMaterial({ color: 0xffd166, emissive: 0xff9f1c, emissiveIntensity: 1.8, roughness: 0.25, metalness: 0.72 });
    const addRing = (x: number, y: number, z: number): void => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      this.group.add(mesh);
      this.rings.push({ position: mesh.position, collected: false, mesh });
    };
    for (let z = 35; z < this.length - 45; z += 14) {
      const x = Math.sin(z * 0.025) * 7;
      addRing(x, this.groundHeight(x, z) + 1.4, z);
    }
    for (const rail of this.rails) {
      for (let z = rail.start + 12; z < rail.end; z += 16) addRing(rail.x, this.railHeight(rail, z) + 1.25, z);
    }
    for (const spring of this.springs) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.55, 0.24, 18), new THREE.MeshStandardNodeMaterial({ color: 0xff7a45, emissive: 0xff4d2e, emissiveIntensity: 1.8, roughness: 0.3, metalness: 0.55 }));
      mesh.position.set(spring.x, this.groundHeight(spring.x, spring.z) + 0.14, spring.z);
      this.group.add(mesh);
    }
  }

  private buildEnemies(): void {
    const bodyMaterial = new THREE.MeshStandardNodeMaterial({ color: 0x252e49, roughness: 0.32, metalness: 0.86 });
    const eyeMaterial = new THREE.MeshStandardNodeMaterial({ color: 0xff5d73, emissive: 0xff244d, emissiveIntensity: 2.4, roughness: 0.2 });
    const positions = [
      [4, 220, 3],
      [-5, 520, 3.5],
      [0, 700, 6],
      [4, 980, 3],
      [0, 1250, 4.5],
    ] as const;
    positions.forEach(([x, z, height], index) => {
      const mesh = new THREE.Group();
      const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.78, 0), bodyMaterial);
      body.scale.set(1.25, 0.72, 1);
      mesh.add(body);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.06, 6, 20), bodyMaterial);
      ring.rotation.x = Math.PI / 2;
      mesh.add(ring);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), eyeMaterial);
      eye.position.z = 0.72;
      mesh.add(eye);
      for (const side of [-1, 1]) {
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 5), bodyMaterial);
        fin.position.x = side * 0.95;
        fin.rotation.z = side * Math.PI / 2;
        mesh.add(fin);
      }
      const baseY = this.groundHeight(x, z) + height;
      mesh.position.set(x, baseY, z);
      this.group.add(mesh);
      this.enemies.push({ position: mesh.position, baseY, mesh, alive: true, phase: index * 1.7 });
    });
  }

  private buildGates(): void {
    const material = new THREE.MeshStandardNodeMaterial({ color: 0x64f4ff, emissive: 0x28d7e5, emissiveIntensity: 1.8, roughness: 0.3, metalness: 0.6 });
    const finishMaterial = new THREE.MeshStandardNodeMaterial({ color: 0xffd166, emissive: 0xff9f1c, emissiveIntensity: 2, roughness: 0.25, metalness: 0.65 });
    const createGate = (z: number, finish: boolean): void => {
      const gate = new THREE.Group();
      const base = this.groundHeight(0, z);
      for (const side of [-1, 1]) {
        const pole = new THREE.Mesh(roundedBoxGeometry(0.45, 6, 0.45, 0.08), finish ? finishMaterial : material);
        pole.position.set(side * (this.width / 2 - 1), 3, 0);
        gate.add(pole);
      }
      const top = new THREE.Mesh(roundedBoxGeometry(this.width - 1.5, 0.55, 0.55, 0.08), finish ? finishMaterial : material);
      top.position.y = 6;
      gate.add(top);
      gate.position.set(0, base, z);
      this.group.add(gate);
    };
    for (const checkpoint of this.checkpoints.slice(1)) createGate(checkpoint, false);
    createGate(this.length - 20, true);
  }
}
