import './style.css';
import { Game } from './game/Game';

const app = document.querySelector<HTMLElement>('#app');

if (!app) throw new Error('Missing app root');

app.innerHTML = `
  <div id="viewport"></div>
  <div id="hud" class="hidden">
    <div class="hud-top">
      <div class="brand">SKYLINE <span>VELOCITY</span></div>
      <div class="stats">
        <div><small>Score</small><strong id="score">000000</strong></div>
        <div><small>Rings</small><strong id="rings">000</strong></div>
        <div><small>Time</small><strong id="time">0:00.00</strong></div>
        <div><small>Speed</small><strong><span id="speed">43</span><em> km/h</em></strong></div>
        <div><small>Lives</small><strong id="lives" class="lives">●●●</strong></div>
        <div><small>Multiplier</small><strong id="multiplier" class="multiplier">x1</strong></div>
      </div>
    </div>
    <div class="hud-bottom">
      <span>WASD / arrows · Space jump · Shift spin · E grind / homing · Esc pause</span>
      <button id="mute-button" class="ghost-button" type="button">Sound on</button>
    </div>
  </div>
  <div id="message" role="status"></div>
  <div id="stage-intro" class="stage-intro hidden">
    <p>Stage 01</p>
    <h2>NEON DOWNHILL</h2>
    <span id="intro-character">Kito</span>
  </div>
  <section id="menu" class="overlay menu-overlay">
    <div class="menu-panel">
      <p class="eyebrow">Original speed-platformer · Milestone 01</p>
      <h1>SKYLINE<br /><span>VELOCITY</span></h1>
      <p class="stage-label">NEON DOWNHILL</p>
      <p class="menu-copy">Ride the skyline at impossible speed. Chain rings, grind rails, hit the loop and outrun the drones.</p>
      <div class="character-select" aria-label="Choose character">
        <button class="character-card selected" data-character="kito" type="button">
          <span class="character-name">Kito</span>
          <span>Fox-speed · balanced acceleration</span>
        </button>
        <button class="character-card" data-character="rook" type="button">
          <span class="character-name">Rook</span>
          <span>Wolf-power · higher top speed</span>
        </button>
      </div>
      <button id="start-button" class="primary-button" type="button">Start run</button>
      <div class="controls-grid">
        <span><b>W / ↑</b> Throttle</span>
        <span><b>A D / ← →</b> Steer</span>
        <span><b>Space</b> Jump / rail hop</span>
        <span><b>Shift</b> Charge spin</span>
        <span><b>E</b> Grind / homing attack</span>
        <span><b>Esc</b> Pause</span>
      </div>
      <p class="tech-note">Procedural characters and environments · WebGPU with WebGL2 fallback · synthesized soundtrack</p>
    </div>
  </section>
  <section id="pause-overlay" class="overlay hidden">
    <div class="dialog-panel">
      <p class="eyebrow">Run suspended</p>
      <h2>Paused</h2>
      <button id="resume-button" class="primary-button" type="button">Resume</button>
      <button id="pause-restart-button" class="secondary-button" type="button">Restart stage</button>
    </div>
  </section>
  <section id="results-overlay" class="overlay hidden">
    <div class="dialog-panel">
      <p class="eyebrow">Neon Downhill</p>
      <h2 id="result-title">Stage clear</h2>
      <p id="result-stats"></p>
      <button id="restart-button" class="primary-button" type="button">Run again</button>
      <button id="menu-button" class="secondary-button" type="button">Character select</button>
    </div>
  </section>
`;

new Game();
