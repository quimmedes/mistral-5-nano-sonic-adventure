import * as THREE from 'three/webgpu';
import { AudioEngine } from './Audio';
import { CameraRig } from './CameraRig';
import { CharacterId } from './Character';
import { ParticleSystem, SpeedLines } from './Effects';
import { Input } from './Input';
import { Player, PlayerEvent } from './Player';
import { Enemy, Stage } from './Stage';

type GameState = 'menu' | 'playing' | 'paused' | 'finished' | 'gameover';

function requiredElement<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing UI element: ${id}`);
  return element as T;
}

export class Game {
  private renderer: THREE.WebGPURenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private stage: Stage;
  private player: Player;
  private cameraRig: CameraRig;
  private audio = new AudioEngine();
  private input = new Input();
  private particles: ParticleSystem;
  private speedLines: SpeedLines;
  private sun: THREE.DirectionalLight;
  private state: GameState = 'menu';
  private selectedCharacter: CharacterId = 'kito';
  private score = 0;
  private rings = 0;
  private lives = 3;
  private multiplier = 1;
  private checkpoint = 0;
  private runTime = 0;
  private lastTime = performance.now();
  private messageTimer = 0;
  private introTimer = 0;
  private muted = false;
  private ui = {
    viewport: requiredElement('viewport'),
    hud: requiredElement('hud'),
    menu: requiredElement('menu'),
    pause: requiredElement('pause-overlay'),
    results: requiredElement('results-overlay'),
    score: requiredElement('score'),
    rings: requiredElement('rings'),
    time: requiredElement('time'),
    speed: requiredElement('speed'),
    lives: requiredElement('lives'),
    multiplier: requiredElement('multiplier'),
    message: requiredElement('message'),
    stageIntro: requiredElement('stage-intro'),
    introCharacter: requiredElement('intro-character'),
    start: requiredElement<HTMLButtonElement>('start-button'),
    resume: requiredElement<HTMLButtonElement>('resume-button'),
    pauseRestart: requiredElement<HTMLButtonElement>('pause-restart-button'),
    restart: requiredElement<HTMLButtonElement>('restart-button'),
    menuButton: requiredElement<HTMLButtonElement>('menu-button'),
    mute: requiredElement<HTMLButtonElement>('mute-button'),
    resultTitle: requiredElement('result-title'),
    resultStats: requiredElement('result-stats'),
    cards: Array.from(document.querySelectorAll<HTMLButtonElement>('.character-card')),
  };

  constructor() {
    this.camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 1400);
    this.camera.position.set(10, 6, -10);
    this.renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: !('gpu' in navigator) });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.ui.viewport.clientWidth || window.innerWidth, this.ui.viewport.clientHeight || window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.domElement.id = 'game-canvas';
    this.ui.viewport.appendChild(this.renderer.domElement);
    this.scene.background = new THREE.Color(0x070b18);
    this.scene.fog = new THREE.FogExp2(0x0b1230, 0.0018);
    const hemisphere = new THREE.HemisphereLight(0x8bb8ff, 0x1a0b2e, 1.35);
    this.scene.add(hemisphere);
    this.sun = new THREE.DirectionalLight(0xffd2a1, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = -70;
    this.sun.shadow.camera.right = 70;
    this.sun.shadow.camera.top = 70;
    this.sun.shadow.camera.bottom = -70;
    this.sun.shadow.camera.far = 260;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.stage = new Stage(this.scene);
    this.player = new Player(this.scene, this.stage, this.selectedCharacter);
    this.cameraRig = new CameraRig(this.camera, this.stage);
    this.particles = new ParticleSystem(this.scene);
    this.speedLines = new SpeedLines(this.scene);
    this.bindUI();
    this.updateHud();
    window.addEventListener('resize', this.resize);
    void this.initialize();
  }

  private async initialize(): Promise<void> {
    try {
      await this.renderer.init();
      this.renderer.setAnimationLoop(this.frame);
    } catch (error) {
      console.error(error);
      this.showMessage('Renderer initialization failed', 8);
    }
  }

  private bindUI(): void {
    this.ui.start.addEventListener('click', () => void this.start());
    this.ui.resume.addEventListener('click', () => this.togglePause());
    this.ui.pauseRestart.addEventListener('click', () => void this.start());
    this.ui.restart.addEventListener('click', () => void this.start());
    this.ui.menuButton.addEventListener('click', () => this.returnToMenu());
    this.ui.mute.addEventListener('click', () => {
      this.muted = !this.muted;
      this.audio.setMuted(this.muted);
      this.ui.mute.textContent = this.muted ? 'Sound off' : 'Sound on';
    });
    for (const card of this.ui.cards) {
      card.addEventListener('click', () => this.setCharacter(card.dataset.character as CharacterId));
    }
  }

  private async start(): Promise<void> {
    try {
      await this.audio.start();
    } catch (error) {
      console.warn('Audio could not start', error);
    }
    this.stage.reset();
    this.player.setCharacter(this.selectedCharacter);
    this.player.reset(0);
    this.score = 0;
    this.rings = 0;
    this.lives = 3;
    this.multiplier = 1;
    this.checkpoint = 0;
    this.runTime = 0;
    this.state = 'playing';
    this.ui.menu.classList.add('hidden');
    this.ui.pause.classList.add('hidden');
    this.ui.results.classList.add('hidden');
    this.ui.hud.classList.remove('hidden');
    this.showMessage('NEON DOWNHILL', 2);
    this.ui.introCharacter.textContent = this.selectedCharacter === 'kito' ? 'Kito' : 'Rook';
    this.ui.stageIntro.classList.remove('hidden');
    this.introTimer = 2.2;
    this.updateHud();
  }

  private returnToMenu(): void {
    this.state = 'menu';
    this.stage.reset();
    this.player.reset(0);
    this.ui.menu.classList.remove('hidden');
    this.ui.pause.classList.add('hidden');
    this.ui.results.classList.add('hidden');
    this.ui.hud.classList.add('hidden');
    this.ui.stageIntro.classList.add('hidden');
  }

  private togglePause(): void {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.ui.pause.classList.remove('hidden');
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.ui.pause.classList.add('hidden');
      this.lastTime = performance.now();
    }
  }

  private setCharacter(id: CharacterId): void {
    this.selectedCharacter = id;
    for (const card of this.ui.cards) card.classList.toggle('selected', card.dataset.character === id);
    if (this.state === 'menu') {
      this.player.setCharacter(id);
      this.player.reset(0);
    }
  }

  private frame = (): void => {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const time = now / 1000;
    this.input.update();
    if (this.input.wasPressed('Escape')) this.togglePause();
    if (this.state === 'menu' && this.input.wasPressed('Enter')) void this.start();
    if (this.messageTimer > 0) {
      this.messageTimer -= dt;
      if (this.messageTimer <= 0) this.ui.message.classList.remove('visible');
    }
    if (this.introTimer > 0) {
      this.introTimer -= dt;
      if (this.introTimer <= 0) this.ui.stageIntro.classList.add('hidden');
    }
    if (this.state === 'playing') this.updatePlaying(dt, time);
    else {
      this.stage.update(dt, time);
      this.player.animateIdle(dt, time);
      this.cameraRig.update(dt, this.player, 0, time, true);
      this.audio.update(0, false);
    }
    this.particles.update(dt);
    this.speedLines.update(dt, this.player, this.state === 'playing' ? this.player.speed : 0);
    this.updateSun();
    this.renderer.render(this.scene, this.camera);
    this.input.endFrame();
  };

  private updatePlaying(dt: number, time: number): void {
    this.runTime += dt;
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const stepDt = dt / steps;
    for (let step = 0; step < steps && this.state === 'playing'; step += 1) {
      const events = this.player.update(stepDt, this.input, time);
      for (const event of events) this.handleEvent(event);
      if (this.state !== 'playing') break;
      this.handleCollisions();
      this.handleCheckpoints();
      this.input.consume('Space');
      this.input.consume('KeyE');
    }
    if (this.state !== 'playing') return;
    this.stage.update(dt, time);
    this.cameraRig.update(dt, this.player, this.player.speed, time);
    this.audio.update(this.player.speed, true);
    this.updateHud();
    if (this.player.root.position.z >= this.stage.length - 20) this.finishStage();
  }

  private handleEvent(event: PlayerEvent): void {
    switch (event.type) {
      case 'jump':
        this.audio.jump();
        this.particles.spawn(event.position, 0x64f4ff, 8, 3);
        break;
      case 'land':
        this.particles.spawn(event.position, 0x8b96b8, 5, 2);
        break;
      case 'spin':
        this.audio.spin();
        this.particles.spawn(event.position, 0xffd166, 18, 8);
        break;
      case 'grind':
        this.audio.grind();
        this.particles.spawn(event.position, 0x64f4ff, 4, 4);
        break;
      case 'spring':
        this.audio.spring();
        this.particles.spawn(event.position, 0xff7a45, 16, 7);
        break;
      case 'loop':
        this.audio.checkpoint();
        this.showMessage('VERTICAL LOOP', 1.5);
        break;
      case 'homing':
        this.audio.spin();
        this.showMessage('HOMING ATTACK', 1);
        break;
      case 'trick':
        this.score += 250 * this.multiplier;
        this.audio.spin();
        this.particles.spawn(event.position, 0xb388ff, 14, 6);
        this.showMessage('AERIAL TRICK +250', 1);
        break;
      case 'wallrun':
        this.audio.grind();
        this.particles.spawn(event.position, 0x64f4ff, 12, 5);
        this.showMessage('WALL RUN', 1);
        break;
      case 'fall':
        this.handleFall();
        break;
      case 'homingHit':
        this.killEnemy(event.enemy, event.position);
        break;
    }
  }

  private handleFall(): void {
    if (this.state !== 'playing') return;
    this.lives -= 1;
    this.multiplier = 1;
    this.audio.hit();
    if (this.lives <= 0) {
      this.endGame();
      return;
    }
    this.player.reset(this.checkpoint);
    this.showMessage(`CHECKPOINT ${this.checkpoint / 300}`, 1.8);
  }

  private killEnemy(enemy: Enemy, position: THREE.Vector3): void {
    if (!enemy.alive) return;
    enemy.alive = false;
    enemy.mesh.visible = false;
    this.score += 750 * this.multiplier;
    this.rings += 3;
    this.multiplier = Math.min(5, this.multiplier + 1);
    this.particles.spawn(position, 0xff7a45, 28, 10);
    this.audio.hit();
    this.showMessage('DRONE DOWN +750', 1.2);
    this.updateHud();
  }

  private handleCollisions(): void {
    const center = this.player.center;
    for (const ring of this.stage.rings) {
      if (ring.collected || center.distanceTo(ring.position) > 1.65) continue;
      ring.collected = true;
      ring.mesh.visible = false;
      this.rings += 1;
      this.score += 100 * this.multiplier;
      this.multiplier = Math.min(5, 1 + Math.floor(this.rings / 8));
      this.particles.spawn(ring.position, 0xffd166, 8, 4);
      this.audio.ring();
    }
    for (const item of this.stage.furniture) {
      if (!item.alive || center.distanceTo(item.position) > 2 || this.player.speed <= 20) continue;
      item.alive = false;
      item.mesh.visible = false;
      this.score += 50 * this.multiplier;
      this.particles.spawn(item.position, 0xff7a45, 12, 6);
      this.audio.grind();
    }
    for (const enemy of this.stage.enemies) {
      if (!enemy.alive) continue;
      const distance = center.distanceTo(enemy.position);
      if (this.player.spinning && distance < 3.2) {
        this.killEnemy(enemy, enemy.position);
      } else if (distance < 1.8 && this.player.invulnerable <= 0 && !this.player.homing) {
        this.player.stun();
        this.multiplier = 1;
        this.score = Math.max(0, this.score - 250);
        this.particles.spawn(enemy.position, 0xff5d73, 18, 8);
        this.audio.hit();
        this.showMessage('HIT! MULTIPLIER LOST', 1.5);
      }
    }
  }

  private handleCheckpoints(): void {
    const next = this.stage.checkpoints.find((checkpoint) => checkpoint > this.checkpoint && this.player.root.position.z >= checkpoint);
    if (next === undefined) return;
    this.checkpoint = next;
    this.audio.checkpoint();
    this.showMessage(`CHECKPOINT ${next / 300}`, 1.8);
  }

  private finishStage(): void {
    if (this.state !== 'playing') return;
    this.state = 'finished';
    const rank = this.runTime < 70 && this.rings >= 90 ? 'A' : this.runTime < 95 && this.rings >= 60 ? 'B' : this.runTime < 120 ? 'C' : this.rings >= 40 ? 'D' : 'E';
    this.ui.resultTitle.textContent = `STAGE CLEAR · RANK ${rank}`;
    this.ui.resultTitle.classList.remove('rank-pop');
    void this.ui.resultTitle.offsetWidth;
    this.ui.resultTitle.classList.add('rank-pop');
    this.ui.resultStats.textContent = `Score ${this.score} · Rings ${this.rings} · Time ${this.formatTime(this.runTime)}`;
    this.ui.results.classList.remove('hidden');
    this.ui.hud.classList.add('hidden');
    this.audio.finish();
  }

  private endGame(): void {
    this.state = 'gameover';
    this.ui.resultTitle.textContent = 'GAME OVER';
    this.ui.resultStats.textContent = `Score ${this.score} · Rings ${this.rings} · Time ${this.formatTime(this.runTime)}`;
    this.ui.results.classList.remove('hidden');
    this.ui.hud.classList.add('hidden');
  }

  private updateHud(): void {
    this.ui.score.textContent = this.score.toString().padStart(6, '0');
    this.ui.rings.textContent = this.rings.toString().padStart(3, '0');
    this.ui.time.textContent = this.formatTime(this.runTime);
    this.ui.speed.textContent = Math.round(this.player.speed * 3.6).toString();
    this.ui.lives.textContent = this.lives > 0 ? '●'.repeat(this.lives) : '—';
    this.ui.multiplier.textContent = `x${this.multiplier}`;
  }

  private formatTime(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    const remaining = seconds - minutes * 60;
    return `${minutes}:${remaining.toFixed(2).padStart(5, '0')}`;
  }

  private showMessage(text: string, duration: number): void {
    this.ui.message.textContent = text;
    this.ui.message.classList.add('visible');
    this.messageTimer = duration;
  }

  private updateSun(): void {
    this.sun.position.set(this.player.root.position.x + 40, this.player.root.position.y + 90, this.player.root.position.z - 30);
    this.sun.target.position.set(this.player.root.position.x, this.player.root.position.y, this.player.root.position.z + 20);
    this.sun.target.updateMatrixWorld();
  }

  private resize = (): void => {
    const width = this.ui.viewport.clientWidth || window.innerWidth;
    const height = this.ui.viewport.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };
}
