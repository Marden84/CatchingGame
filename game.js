'use strict';

// ============================================================
// CONFIG — edit this object to customise all game parameters
// without touching any game logic below.
// ============================================================
const CONFIG = {

  // Canvas logical resolution (CSS scales it to fit the screen)
  canvas: { width: 480, height: 680 },

  // Player-controlled container at the bottom
  catcher: {
    imagePath:    'images/basket.png',
    width:        110,
    height:       70,
    speed:        7,          // pixels per frame at 60 fps
    bottomOffset: 22          // gap from canvas bottom edge
  },

  // Core gameplay numbers
  game: {
    startingLives:         3,
    levelUpScore:          100,  // points above level-start score to advance
    spawnInterval:         1800, // ms between falling-object spawns (start)
    minSpawnInterval:      600,  // fastest allowed spawn interval
    spawnDecreasePerLevel: 300   // interval shrinks by this each level
  },

  // Falling speed
  speed: {
    base:              2.5, // pixels/frame at 60 fps
    increasePerLevel:  0.8, // added per level
    maxSpeed:          8,
    variance:          0.6  // random ± variance applied per object
  },

  // Combo multiplier
  scoring: {
    comboThreshold:  3, // consecutive good catches needed to activate combo
    comboMultiplier: 2  // score multiplier while combo is active
  },

  // Falling object sizes and spawn odds
  objects: {
    size:      64,   // width and height in pixels
    trapChance: 0.3  // probability (0–1) that a spawn is a trap object
  },

  // ── THEMES ─────────────────────────────────────────────────
  // Add more themes here; the game will cycle through them.
  // Each theme needs:
  //   id, name, backgroundImage,
  //   objects[]  — things you SHOULD catch (isBad:false) or AVOID (isBad:true)
  //   traps[]    — wrong-theme objects that appear as traps
  // ──────────────────────────────────────────────────────────
  themes: [
    {
      id:              'living_room',
      name:            'Living Room',
      backgroundImage: 'images/bg_livingroom.jpg',
      objects: [
        { id: 'lamp',    imagePath: 'images/lamp.png',    isBad: false, pointValue: 10 },
        { id: 'cushion', imagePath: 'images/cushion.png', isBad: false, pointValue: 10 },
        { id: 'remote',  imagePath: 'images/remote.png',  isBad: false, pointValue: 15 },
        { id: 'book',    imagePath: 'images/book.png',    isBad: false, pointValue: 10 },
        { id: 'vase',    imagePath: 'images/vase.png',    isBad: true,  pointValue: -15 }
      ],
      traps: [
        { id: 'flower',      imagePath: 'images/flower.png',       isBad: true, pointValue: -10 },
        { id: 'wateringcan', imagePath: 'images/watering_can.png', isBad: true, pointValue: -10 }
      ]
    },
    {
      id:              'garden',
      name:            'Garden',
      backgroundImage: 'images/bg_garden.jpg',
      objects: [
        { id: 'flower',      imagePath: 'images/flower.png',       isBad: false, pointValue: 10 },
        { id: 'apple',       imagePath: 'images/apple.png',        isBad: false, pointValue: 15 },
        { id: 'butterfly',   imagePath: 'images/butterfly.png',    isBad: false, pointValue: 20 },
        { id: 'wateringcan', imagePath: 'images/watering_can.png', isBad: false, pointValue: 10 },
        { id: 'snail',       imagePath: 'images/snail.png',        isBad: true,  pointValue: -15 }
      ],
      traps: [
        { id: 'lamp',   imagePath: 'images/lamp.png',   isBad: true, pointValue: -10 },
        { id: 'remote', imagePath: 'images/remote.png', isBad: true, pointValue: -10 }
      ]
    }
  ]
};

// ============================================================
// IMAGE CACHE + FALLBACK RENDERER
// All images are loaded once and cached.  If an image file is
// missing (onerror), a coloured rectangle is drawn instead.
// ============================================================

const _imgCache = {};

function _loadImg(path) {
  if (_imgCache[path]) return _imgCache[path];
  const w = { img: new Image(), loaded: false, error: false };
  w.img.onload  = () => { w.loaded = true; };
  w.img.onerror = () => { w.error  = true; };
  w.img.src = path;
  _imgCache[path] = w;
  return w;
}

/**
 * Draw an image, falling back to a labelled coloured rectangle
 * if the file hasn't loaded or doesn't exist.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string}  path   - image file path
 * @param {number}  x, y   - top-left corner
 * @param {number}  w, h   - dimensions
 * @param {string}  label  - text shown in the fallback rectangle
 * @param {boolean} isBad  - drives fallback colour (red vs blue)
 */
function drawImgOrFallback(ctx, path, x, y, w, h, label, isBad) {
  const cache = _loadImg(path);
  if (cache.loaded) {
    ctx.drawImage(cache.img, x, y, w, h);
    return;
  }
  // Fallback coloured rectangle
  ctx.fillStyle = isBad ? '#c0392b' : '#2980b9';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth   = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle    = '#fff';
  ctx.font         = `bold ${Math.min(13, Math.floor(w / 5))}px sans-serif`;
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2);
}

// ============================================================
// GAME STATES
// ============================================================
const STATES = Object.freeze({
  IDLE:     'idle',
  PLAYING:  'playing',
  PAUSED:   'paused',
  LEVEL_UP: 'level_up',
  GAME_OVER:'game_over'
});

// ============================================================
// CATCHER GAME — main class
// ============================================================
class CatcherGame {

  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx    = this.canvas.getContext('2d');

    // Set logical canvas resolution; CSS makes it fill the wrapper
    this.canvas.width  = CONFIG.canvas.width;
    this.canvas.height = CONFIG.canvas.height;

    // ── Persistent state ──
    this.highScore = parseInt(localStorage.getItem('catcherHS') || '0', 10);

    // ── Session state (reset each new game) ──
    this.state          = STATES.IDLE;
    this.score          = 0;
    this.levelStartScore = 0;  // score snapshot taken at each level-start
    this.levelIndex     = 0;
    this.lives          = CONFIG.game.startingLives;
    this.combo          = 0;

    // Active falling objects and floating score-text particles
    this.fallingObjects = [];
    this.particles      = [];

    // Spawn timeout handle and animation frame id
    this.spawnTimer = null;
    this.rafId      = null;
    this.lastTime   = 0;

    // Which arrow keys are held
    this.keys = { left: false, right: false };

    // Catcher position
    this.catcher = {
      x:      (CONFIG.canvas.width  - CONFIG.catcher.width)  / 2,
      y:      CONFIG.canvas.height  - CONFIG.catcher.height  - CONFIG.catcher.bottomOffset,
      width:  CONFIG.catcher.width,
      height: CONFIG.catcher.height
    };

    // Last touch X for delta-based movement
    this.touchX = null;

    this._bindEvents();
    this._bindButtons();
    this._preloadAssets();
    this._drawIdleFrame();   // paint the background before game starts
  }

  // ============================================================
  // SETUP
  // ============================================================

  _preloadAssets() {
    _loadImg(CONFIG.catcher.imagePath);
    for (const theme of CONFIG.themes) {
      _loadImg(theme.backgroundImage);
      for (const o of theme.objects) _loadImg(o.imagePath);
      for (const o of theme.traps)   _loadImg(o.imagePath);
    }
  }

  _bindEvents() {
    document.addEventListener('keydown', e => this._onKeyDown(e));
    document.addEventListener('keyup',   e => this._onKeyUp(e));
    this.canvas.addEventListener('touchstart', e => this._onTouchStart(e), { passive: false });
    this.canvas.addEventListener('touchmove',  e => this._onTouchMove(e),  { passive: false });
    this.canvas.addEventListener('touchend',   e => this._onTouchEnd(e),   { passive: false });
  }

  _bindButtons() {
    document.getElementById('start-btn').addEventListener('click',   () => this._startGame());
    document.getElementById('resume-btn').addEventListener('click',  () => this._resumeGame());
    document.getElementById('restart-btn').addEventListener('click', () => this._startGame());
  }

  // ============================================================
  // INPUT HANDLERS
  // ============================================================

  _onKeyDown(e) {
    if (e.code === 'ArrowLeft')  { e.preventDefault(); this.keys.left  = true; }
    if (e.code === 'ArrowRight') { e.preventDefault(); this.keys.right = true; }
    if (e.code === 'Space') {
      e.preventDefault();
      if (this.state === STATES.IDLE || this.state === STATES.GAME_OVER) this._startGame();
    }
    if (e.code === 'Escape') {
      if      (this.state === STATES.PLAYING) this._pauseGame();
      else if (this.state === STATES.PAUSED)  this._resumeGame();
    }
  }

  _onKeyUp(e) {
    if (e.code === 'ArrowLeft')  this.keys.left  = false;
    if (e.code === 'ArrowRight') this.keys.right = false;
  }

  _onTouchStart(e) {
    e.preventDefault();
    this.touchX = e.touches[0].clientX;
    if      (this.state === STATES.IDLE || this.state === STATES.GAME_OVER) this._startGame();
    else if (this.state === STATES.PAUSED)                                  this._resumeGame();
  }

  _onTouchMove(e) {
    e.preventDefault();
    if (this.state !== STATES.PLAYING || this.touchX === null) return;
    const touch  = e.touches[0];
    const rect   = this.canvas.getBoundingClientRect();
    const scaleX = CONFIG.canvas.width / rect.width;   // map CSS px → canvas px
    const dx     = (touch.clientX - this.touchX) * scaleX;
    this.catcher.x = Math.max(0,
      Math.min(CONFIG.canvas.width - this.catcher.width, this.catcher.x + dx));
    this.touchX = touch.clientX;
  }

  _onTouchEnd(e) {
    e.preventDefault();
    this.touchX = null;
  }

  // ============================================================
  // STATE TRANSITIONS
  // ============================================================

  _startGame() {
    // Full reset
    this.state           = STATES.PLAYING;
    this.score           = 0;
    this.levelStartScore = 0;
    this.levelIndex      = 0;
    this.lives           = CONFIG.game.startingLives;
    this.combo           = 0;
    this.fallingObjects  = [];
    this.particles       = [];
    this.catcher.x       = (CONFIG.canvas.width - CONFIG.catcher.width) / 2;
    this.keys.left = this.keys.right = false;

    // Update the start-screen theme label for next visit
    document.getElementById('start-theme-name').textContent =
      `Theme: ${CONFIG.themes[0].name}`;

    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('gameover-screen').classList.add('hidden');
    document.getElementById('levelup-screen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');

    this._updateHUD();
    this._scheduleSpawn();
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(t => this._loop(t));
  }

  _pauseGame() {
    if (this.state !== STATES.PLAYING) return;
    this.state = STATES.PAUSED;
    cancelAnimationFrame(this.rafId);
    this._clearSpawn();
    document.getElementById('pause-screen').classList.remove('hidden');
  }

  _resumeGame() {
    if (this.state !== STATES.PAUSED) return;
    this.state = STATES.PLAYING;
    document.getElementById('pause-screen').classList.add('hidden');
    this._scheduleSpawn();
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(t => this._loop(t));
  }

  _gameOver() {
    this.state = STATES.GAME_OVER;
    this._clearSpawn();
    cancelAnimationFrame(this.rafId);

    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem('catcherHS', String(this.highScore));
    }

    document.getElementById('final-score').textContent        = this.score;
    document.getElementById('high-score-display').textContent = this.highScore;
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('gameover-screen').classList.remove('hidden');

    // Final frame with death flash
    this._render(true);
  }

  _levelUp() {
    this.state = STATES.LEVEL_UP;
    this._clearSpawn();
    cancelAnimationFrame(this.rafId);

    this.levelIndex      = (this.levelIndex + 1) % CONFIG.themes.length;
    this.levelStartScore = this.score;
    this.combo           = 0;
    this.fallingObjects  = [];

    const next = CONFIG.themes[this.levelIndex];
    document.getElementById('levelup-theme').textContent = `Next: ${next.name}`;
    document.getElementById('levelup-screen').classList.remove('hidden');

    setTimeout(() => {
      if (this.state !== STATES.LEVEL_UP) return; // guard for rapid events
      document.getElementById('levelup-screen').classList.add('hidden');
      this.particles = [];
      this.state     = STATES.PLAYING;
      this._updateHUD();
      this._scheduleSpawn();
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(t => this._loop(t));
    }, 2500);
  }

  // ============================================================
  // OBJECT SPAWNING
  // ============================================================

  _spawnInterval() {
    const iv = CONFIG.game.spawnInterval
             - this.levelIndex * CONFIG.game.spawnDecreasePerLevel;
    return Math.max(iv, CONFIG.game.minSpawnInterval);
  }

  _scheduleSpawn() {
    this._clearSpawn();
    const tick = () => {
      if (this.state === STATES.PLAYING) {
        this._spawnObject();
        this.spawnTimer = setTimeout(tick, this._spawnInterval());
      }
    };
    this.spawnTimer = setTimeout(tick, this._spawnInterval());
  }

  _clearSpawn() {
    if (this.spawnTimer !== null) {
      clearTimeout(this.spawnTimer);
      this.spawnTimer = null;
    }
  }

  _spawnObject() {
    const theme = CONFIG.themes[this.levelIndex];

    // Pick a trap OR a theme object
    let def;
    if (Math.random() < CONFIG.objects.trapChance && theme.traps.length > 0) {
      def = theme.traps[Math.floor(Math.random() * theme.traps.length)];
    } else {
      def = theme.objects[Math.floor(Math.random() * theme.objects.length)];
    }

    const base  = CONFIG.speed.base + this.levelIndex * CONFIG.speed.increasePerLevel;
    const speed = Math.min(
      base + (Math.random() * 2 - 1) * CONFIG.speed.variance,
      CONFIG.speed.maxSpeed
    );
    const size = CONFIG.objects.size;
    const x    = Math.random() * (CONFIG.canvas.width - size);

    this.fallingObjects.push({
      x, y: -size, size, speed,
      id:         def.id,
      imagePath:  def.imagePath,
      isBad:      def.isBad,
      pointValue: def.pointValue
    });
  }

  // ============================================================
  // GAME LOOP
  // ============================================================

  _loop(timestamp) {
    if (this.state !== STATES.PLAYING) return;

    // Normalise delta to ~60 fps; cap at 3 to avoid jumps on focus restore
    const dt = Math.min((timestamp - this.lastTime) / 16.667, 3);
    this.lastTime = timestamp;

    this._update(dt);
    this._render(false);

    this.rafId = requestAnimationFrame(t => this._loop(t));
  }

  // ============================================================
  // UPDATE — move everything, detect collisions, check progress
  // ============================================================

  _update(dt) {
    // ── Move catcher ──
    const spd = CONFIG.catcher.speed * dt;
    if (this.keys.left)  this.catcher.x -= spd;
    if (this.keys.right) this.catcher.x += spd;
    this.catcher.x = Math.max(0,
      Math.min(CONFIG.canvas.width - this.catcher.width, this.catcher.x));

    // ── Move falling objects; check collisions ──
    for (let i = this.fallingObjects.length - 1; i >= 0; i--) {
      const obj = this.fallingObjects[i];
      obj.y += obj.speed * dt;

      if (this._hits(obj)) {
        this._onCatch(obj);
        this.fallingObjects.splice(i, 1);
        continue;
      }

      // Missed — good-object miss resets combo
      if (obj.y > CONFIG.canvas.height) {
        if (!obj.isBad) this.combo = 0;
        this.fallingObjects.splice(i, 1);
      }
    }

    // ── Animate floating score particles ──
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.y      -= 1.5 * dt;
      p.opacity -= 0.02 * dt;
      if (p.opacity <= 0) this.particles.splice(i, 1);
    }

    // ── Check level-up threshold ──
    if (this.score - this.levelStartScore >= CONFIG.game.levelUpScore) {
      this._levelUp();
    }
  }

  /** AABB collision between a falling object and the catcher */
  _hits(obj) {
    const c = this.catcher;
    return obj.x            < c.x + c.width  &&
           obj.x + obj.size > c.x             &&
           obj.y            < c.y + c.height  &&
           obj.y + obj.size > c.y;
  }

  _onCatch(obj) {
    let pts = obj.pointValue;

    if (!obj.isBad) {
      // Good catch — increment combo; apply multiplier if threshold met
      this.combo++;
      if (this.combo >= CONFIG.scoring.comboThreshold) {
        pts = Math.round(pts * CONFIG.scoring.comboMultiplier);
      }
    } else {
      // Bad catch — reset combo, lose a life
      this.combo = 0;
      this.lives = Math.max(0, this.lives - 1);
    }

    this.score = Math.max(0, this.score + pts);
    this._updateHUD();

    // Floating feedback particle
    this.particles.push({
      x:       obj.x + obj.size / 2,
      y:       obj.y,
      text:    (pts >= 0 ? '+' : '') + pts,
      color:   pts >= 0 ? '#2ecc71' : '#e74c3c',
      opacity: 1.0
    });

    if (this.lives <= 0) {
      this._gameOver();
    }
  }

  // ============================================================
  // RENDER
  // ============================================================

  _render(flash) {
    const { ctx } = this;
    ctx.clearRect(0, 0, CONFIG.canvas.width, CONFIG.canvas.height);

    this._renderBg();

    if (flash) {
      // Red overlay on game over
      ctx.fillStyle = 'rgba(200, 0, 0, 0.25)';
      ctx.fillRect(0, 0, CONFIG.canvas.width, CONFIG.canvas.height);
    }

    // Falling objects
    for (const obj of this.fallingObjects) {
      drawImgOrFallback(ctx, obj.imagePath,
        obj.x, obj.y, obj.size, obj.size, obj.id, obj.isBad);
    }

    // Catcher
    drawImgOrFallback(ctx, CONFIG.catcher.imagePath,
      this.catcher.x, this.catcher.y,
      this.catcher.width, this.catcher.height,
      'basket', false);

    // Floating score particles
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha  = p.opacity;
      ctx.fillStyle    = p.color;
      ctx.font         = 'bold 22px sans-serif';
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor  = p.color;
      ctx.shadowBlur   = 6;
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }
  }

  /**
   * Draw the theme background: full-width image in the top 42 %,
   * fading into a dark play area below.
   */
  _renderBg() {
    const { ctx }  = this;
    const theme    = CONFIG.themes[this.levelIndex];
    const bgWrap   = _loadImg(theme.backgroundImage);
    const bgH      = Math.round(CONFIG.canvas.height * 0.42);
    const fadeStart = bgH - 70;

    if (bgWrap.loaded) {
      ctx.drawImage(bgWrap.img, 0, 0, CONFIG.canvas.width, bgH);
    } else {
      // Gradient placeholder so the game looks decent without images
      const g = ctx.createLinearGradient(0, 0, 0, bgH);
      g.addColorStop(0, '#1a3a5c');
      g.addColorStop(1, '#2980b9');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, CONFIG.canvas.width, bgH);

      ctx.fillStyle    = 'rgba(255,255,255,0.18)';
      ctx.font         = `bold 26px sans-serif`;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(theme.name, CONFIG.canvas.width / 2, bgH / 2);
    }

    // Gradient fade from scene into dark play area
    const fade = ctx.createLinearGradient(0, fadeStart, 0, bgH);
    fade.addColorStop(0, 'rgba(10, 10, 28, 0)');
    fade.addColorStop(1, 'rgba(10, 10, 28, 1)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, fadeStart, CONFIG.canvas.width, bgH - fadeStart);

    // Solid dark background for the gameplay area
    ctx.fillStyle = '#0a0a1c';
    ctx.fillRect(0, bgH, CONFIG.canvas.width, CONFIG.canvas.height - bgH);
  }

  /** Single static background frame — shown before the game starts */
  _drawIdleFrame() {
    this._renderBg();
  }

  // ============================================================
  // HUD — update DOM elements that overlay the canvas
  // ============================================================

  _updateHUD() {
    document.getElementById('hud-score').textContent =
      `Score: ${this.score}`;

    document.getElementById('hud-theme').textContent =
      `Theme: ${CONFIG.themes[this.levelIndex].name}`;

    document.getElementById('hud-level').textContent =
      `Lv ${this.levelIndex + 1}`;

    // Lives displayed as filled / empty hearts
    const maxLives = CONFIG.game.startingLives;
    document.getElementById('hud-lives').textContent =
      '❤️'.repeat(this.lives) + '🖤'.repeat(Math.max(0, maxLives - this.lives));

    // Combo indicator
    const comboEl = document.getElementById('hud-combo');
    if (this.combo >= CONFIG.scoring.comboThreshold) {
      comboEl.textContent = `COMBO ×${this.combo}`;
      comboEl.classList.remove('hidden');
    } else {
      comboEl.classList.add('hidden');
    }
  }
}

// ============================================================
// BOOT — create the game once the DOM is ready
// ============================================================
window.addEventListener('DOMContentLoaded', () => {
  window.game = new CatcherGame(); // exposed for browser-console debugging
});
