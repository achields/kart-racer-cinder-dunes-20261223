// Cinder Dunes Kart GP: a top-down desert kart racer.
// Eight karts, three laps, item crates, boost pads, drifting
// and a podium. The player starts fifth on the grid; seven AI
// rivals pick lanes, brake for bends, use items and rubber-band
// gently so the pack stays a race instead of a parade.
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const LAPS = 3;
const KART_COUNT = 8;

const COLOURS = [
  { name: 'Ember', body: '#d8432f', trim: '#ffd23f' },
  { name: 'Turquoise', body: '#17a2a8', trim: '#e8fbff' },
  { name: 'Violet', body: '#7b4fd0', trim: '#ffd6f2' },
  { name: 'Cactus', body: '#3f9e4d', trim: '#fff3b0' },
  { name: 'Midnight', body: '#2b3a67', trim: '#9fd8ff' },
  { name: 'Sandstorm', body: '#e09f3e', trim: '#5b3413' },
  { name: 'Rose', body: '#e56399', trim: '#ffffff' },
  { name: 'Slate', body: '#5a6570', trim: '#ffd23f' },
];
const RIVAL_NAMES = ['Prickly', 'Dusty', 'Mirage', 'Coyote',
  'Sirocco', 'Tumble', 'Agave'];
const DIFFICULTIES = [
  { name: 'Sunday Drive', aiSpeed: 0.90, aiSkill: 0.75 },
  { name: 'Desert GP', aiSpeed: 0.985, aiSkill: 0.92 },
  { name: 'Cinder Cup', aiSpeed: 1.045, aiSkill: 1.0 },
];
const ITEMS = ['turbo', 'triple', 'shield', 'oil', 'comet'];
const ITEM_LABEL = {
  turbo: 'Turbo Pepper', triple: 'Triple Pepper',
  shield: 'Bubble Shield', oil: 'Oil Slick', comet: 'Seeker Comet',
};

const game = {
  mode: 'menu',           // menu | countdown | race | podium
  difficulty: 1,
  colour: 0,
  time: 0,
  countdown: 0,
  lastCount: 4,
  karts: [],
  oils: [],
  comets: [],
  particles: [],
  camera: { x: 0, y: 0, zoom: 1 },
  message: '',
  messageUntil: 0,
  paused: false,
  finishedAt: 0,
};

const keys = {};
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  Audio2.unlock();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyM') Audio2.toggleMute();
  if (e.code === 'KeyP' && game.mode === 'race') {
    game.paused = !game.paused;
  }
  handleMenuKey(e.code);
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('pointerdown', (e) => {
  Audio2.unlock();
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * W / r.width;
  const y = (e.clientY - r.top) * H / r.height;
  handleMenuClick(x, y);
});

function handleMenuKey(code) {
  if (game.mode === 'menu') {
    if (code === 'ArrowLeft' || code === 'KeyA') {
      game.colour = (game.colour + COLOURS.length - 1) % COLOURS.length;
    }
    if (code === 'ArrowRight' || code === 'KeyD') {
      game.colour = (game.colour + 1) % COLOURS.length;
    }
    if (code === 'ArrowUp' || code === 'KeyW') {
      game.difficulty = Math.max(0, game.difficulty - 1);
    }
    if (code === 'ArrowDown' || code === 'KeyS') {
      game.difficulty = Math.min(DIFFICULTIES.length - 1,
        game.difficulty + 1);
    }
    if (code === 'Enter' || code === 'Space') startRace();
  } else if (game.mode === 'podium') {
    if (code === 'Enter' || code === 'Space') game.mode = 'menu';
  }
}

function handleMenuClick(x, y) {
  if (game.mode === 'menu') {
    if (x > W / 2 - 150 && x < W / 2 + 150 && y > 520 && y < 590) {
      startRace();
    }
    if (y > 330 && y < 400) {
      const i = Math.floor((x - (W / 2 - 320)) / 80);
      if (i >= 0 && i < COLOURS.length) game.colour = i;
    }
    if (y > 430 && y < 500) {
      const i = Math.floor((x - (W / 2 - 300)) / 200);
      if (i >= 0 && i < DIFFICULTIES.length) game.difficulty = i;
    }
  } else if (game.mode === 'podium') {
    game.mode = 'menu';
  }
}

function makeKart(i, isPlayer) {
  // Grid: two columns behind the start line, player in P5.
  const row = Math.floor(i / 2);
  const col = i % 2;
  const back = 6 + row * 7;
  const lateral = col === 0 ? -38 : 38;
  const spot = TRACK.pointAt(TRACK.startIndex - back, lateral);
  const colour = isPlayer
    ? COLOURS[game.colour]
    : COLOURS[(game.colour + 1 + i) % COLOURS.length];
  return {
    id: i,
    isPlayer,
    name: isPlayer ? 'You' : RIVAL_NAMES[i < 4 ? i : i - 1],
    colour,
    x: spot.x, y: spot.y, angle: spot.heading,
    vx: 0, vy: 0, speed: 0,
    trackIndex: ((TRACK.startIndex - back) % TRACK.count +
      TRACK.count) % TRACK.count,
    lateral,
    progress: -back,       // centre points travelled, can be < 0
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    bestLap: Infinity,
    finished: false,
    finishTime: 0,
    place: i + 1,
    item: null,
    itemCount: 0,
    roulette: 0,
    boost: 0,
    shield: 0,
    spin: 0,
    drift: 0,
    driftCharge: 0,
    offroad: false,
    aiLane: (i % 3 - 1) * 34,
    aiPhase: i * 1.7,
    wrongWay: false,
  };
}

function startRace() {
  game.karts = [];
  for (let i = 0; i < KART_COUNT; i++) {
    game.karts.push(makeKart(i, i === 4));
  }
  game.oils = [];
  game.comets = [];
  game.particles = [];
  for (const crate of TRACK.crates) crate.taken = 0;
  game.time = 0;
  game.countdown = 3.6;
  game.lastCount = 4;
  game.mode = 'countdown';
  game.paused = false;
  game.message = '';
  const player = playerKart();
  game.camera.x = player.x;
  game.camera.y = player.y;
}

function playerKart() {
  return game.karts.find((k) => k.isPlayer);
}

function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function say(text, seconds) {
  game.message = text;
  game.messageUntil = game.time + (seconds || 2.2);
}

// ---- driving -------------------------------------------------

function drivePlayer(kart, dt) {
  const up = keys.ArrowUp || keys.KeyW;
  const down = keys.ArrowDown || keys.KeyS;
  const left = keys.ArrowLeft || keys.KeyA;
  const right = keys.ArrowRight || keys.KeyD;
  const wantDrift = keys.ShiftLeft || keys.ShiftRight;
  return {
    throttle: up ? 1 : down ? -0.55 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
    drift: !!wantDrift,
    useItem: !!keys.Space,
  };
}

function driveAI(kart, dt) {
  const diff = DIFFICULTIES[game.difficulty];
  // Aim at a point ahead on the racing line, in this kart's
  // lane, wandering slowly so rivals do not form a train.
  const look = 9 + Math.abs(kart.speed) * 0.028;
  const lane = kart.aiLane +
    Math.sin(game.time * 0.35 + kart.aiPhase) * 18;
  const target = TRACK.pointAt(kart.trackIndex + look, lane);
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const delta = angleDelta(want, kart.angle);
  // Brake when the road bends hard ahead.
  const ahead = TRACK.pointAt(kart.trackIndex + 30, 0);
  const bend = Math.abs(angleDelta(ahead.heading,
    TRACK.centre[kart.trackIndex].heading));
  let throttle = diff.aiSpeed;
  if (bend > 0.55) throttle = Math.min(throttle, 0.52);
  else if (bend > 0.34) throttle = Math.min(throttle, 0.72);
  if (Math.abs(delta) > 0.7) throttle = Math.min(throttle, 0.45);
  // Gentle rubber-banding around the player keeps it a race.
  const player = playerKart();
  if (player && !kart.finished) {
    const gap = kart.progress - player.progress;
    if (gap > 130) throttle *= 0.94;
    else if (gap < -130) throttle *= 1.05;
  }
  // Overtake: if a slower kart is right ahead, swing wide.
  let steer = Math.max(-1, Math.min(1, delta * 3.1));
  for (const other of game.karts) {
    if (other === kart) continue;
    const dx = other.x - kart.x;
    const dy = other.y - kart.y;
    const aheadDist = dx * Math.cos(kart.angle) +
      dy * Math.sin(kart.angle);
    const sideDist = -dx * Math.sin(kart.angle) +
      dy * Math.cos(kart.angle);
    if (aheadDist > 0 && aheadDist < 64 && Math.abs(sideDist) < 30) {
      steer += sideDist > 0 ? -0.8 : 0.8;
    }
  }
  const useItem = kart.item && Math.random() < dt * 0.55 *
    diff.aiSkill;
  return {
    throttle,
    steer: Math.max(-1, Math.min(1, steer)),
    drift: Math.abs(delta) > 0.5 && kart.speed > 240,
    useItem,
  };
}

const MAX_SPEED = 430;
const ACCEL = 330;
const REVERSE_MAX = 120;

function stepKart(kart, input, dt) {
  if (kart.boost > 0) kart.boost -= dt;
  if (kart.shield > 0) kart.shield -= dt;
  if (kart.roulette > 0) {
    kart.roulette -= dt;
    if (kart.roulette <= 0) {
      kart.item = pickItem(kart);
      kart.itemCount = kart.item === 'triple' ? 3 : 1;
      if (kart.isPlayer) {
        say(ITEM_LABEL[kart.item] + ' ready', 1.6);
        Audio2.pickup();
      }
    } else if (kart.isPlayer && Math.random() < dt * 14) {
      Audio2.roulette();
    }
  }

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.angle += dt * 11;
    kart.speed *= Math.pow(0.12, dt);
  } else {
    const grip = kart.offroad ? 0.55 : 1;
    const top = (kart.boost > 0 ? MAX_SPEED * 1.38 : MAX_SPEED) *
      grip;
    if (input.throttle > 0) {
      kart.speed += ACCEL * input.throttle * dt *
        (kart.speed < top ? 1 : 0.25);
    } else if (input.throttle < 0) {
      kart.speed += ACCEL * input.throttle * dt;
    }
    // Rolling drag, stronger in the sand.
    const drag = kart.offroad ? 1.5 : 0.42;
    kart.speed -= kart.speed * drag * dt;
    kart.speed = Math.max(-REVERSE_MAX,
      Math.min(top * 1.05, kart.speed));

    const speedRatio = Math.abs(kart.speed) / MAX_SPEED;
    const steerPower = 2.55 * Math.min(1, speedRatio * 2.2) *
      (kart.speed < 0 ? -1 : 1);
    const drifting = input.drift && Math.abs(input.steer) > 0 &&
      kart.speed > 190;
    if (drifting) {
      kart.drift = input.steer;
      kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);
      kart.angle += input.steer * steerPower * 1.45 * dt;
      kart.speed -= kart.speed * 0.16 * dt;
      spawnParticles(kart, '#f4e2c0', 2, 60);
    } else {
      if (kart.drift !== 0 && kart.driftCharge > 0.55) {
        kart.boost = Math.max(kart.boost,
          0.45 + kart.driftCharge * 0.5);
        if (kart.isPlayer) Audio2.boost();
        spawnParticles(kart, '#ffb347', 14, 130);
      }
      kart.drift = 0;
      kart.driftCharge = 0;
      kart.angle += input.steer * steerPower * dt;
    }
  }

  kart.x += Math.cos(kart.angle) * kart.speed * dt;
  kart.y += Math.sin(kart.angle) * kart.speed * dt;

  // Where are we on the circuit now?
  const near = TRACK.nearest(kart.x, kart.y, kart.trackIndex);
  let advanced = near.index - kart.trackIndex;
  if (advanced > TRACK.count / 2) advanced -= TRACK.count;
  if (advanced < -TRACK.count / 2) advanced += TRACK.count;
  kart.progress += advanced;
  kart.trackIndex = near.index;
  kart.lateral = near.lateral;
  kart.offroad = Math.abs(near.lateral) >
    TRACK.ROAD_HALF + TRACK.SHOULDER;
  const roadHeading = TRACK.centre[near.index].heading;
  kart.wrongWay = Math.abs(angleDelta(kart.angle, roadHeading)) >
    2.2 && kart.speed > 60;

  // Lap counting from total progress around the loop.
  const lapNow = Math.floor(kart.progress / TRACK.count) + 1;
  if (lapNow > kart.lap && !kart.finished) {
    const lapTime = game.time - kart.lapStart;
    kart.lapTimes.push(lapTime);
    kart.bestLap = Math.min(kart.bestLap, lapTime);
    kart.lapStart = game.time;
    kart.lap = lapNow;
    if (kart.lap > LAPS) {
      kart.finished = true;
      kart.finishTime = game.time;
      if (kart.isPlayer) {
        say('Finished P' + kart.place + '!', 4);
        Audio2.fanfare();
        game.finishedAt = game.time;
      }
    } else if (kart.isPlayer) {
      say(kart.lap === LAPS ? 'Final lap!' :
        'Lap ' + kart.lap + ' of ' + LAPS, 2.2);
      Audio2.lap();
    }
  }

  if (input.useItem && kart.item && kart.roulette <= 0) {
    useItem(kart);
  }
}

function pickItem(kart) {
  // Rubber-banded roulette: leaders get defence, trailers get
  // speed, so a crate is never a dead draw.
  const roll = Math.random();
  if (kart.place <= 2) {
    return roll < 0.4 ? 'shield' : roll < 0.75 ? 'oil' : 'turbo';
  }
  if (kart.place >= 6) {
    return roll < 0.4 ? 'triple' : roll < 0.7 ? 'comet' : 'turbo';
  }
  return ITEMS[Math.floor(roll * ITEMS.length)];
}

function useItem(kart) {
  const item = kart.item;
  if (item === 'turbo' || item === 'triple') {
    kart.boost = Math.max(kart.boost, 1.15);
    spawnParticles(kart, '#ff7847', 16, 150);
    if (kart.isPlayer) Audio2.boost();
  } else if (item === 'shield') {
    kart.shield = 9;
    if (kart.isPlayer) Audio2.shield();
  } else if (item === 'oil') {
    game.oils.push({
      x: kart.x - Math.cos(kart.angle) * 34,
      y: kart.y - Math.sin(kart.angle) * 34,
      age: 0, owner: kart.id,
    });
  } else if (item === 'comet') {
    const ahead = game.karts
      .filter((k) => k !== kart && k.progress > kart.progress &&
        !k.finished)
      .sort((a, b) => a.progress - b.progress)[0];
    game.comets.push({
      x: kart.x, y: kart.y, angle: kart.angle,
      target: ahead ? ahead.id : null, age: 0, owner: kart.id,
    });
  }
  kart.itemCount--;
  if (kart.itemCount <= 0) kart.item = null;
  if (kart.isPlayer) keys.Space = false;
}

function spawnParticles(kart, colour, n, spread) {
  for (let i = 0; i < n; i++) {
    game.particles.push({
      x: kart.x - Math.cos(kart.angle) * 20,
      y: kart.y - Math.sin(kart.angle) * 20,
      vx: -Math.cos(kart.angle) * spread * (0.4 + Math.random()) +
        (Math.random() - 0.5) * 70,
      vy: -Math.sin(kart.angle) * spread * (0.4 + Math.random()) +
        (Math.random() - 0.5) * 70,
      life: 0.45 + Math.random() * 0.4,
      colour,
      size: 2.5 + Math.random() * 3.5,
    });
  }
}

// ---- race simulation -----------------------------------------

function updateRace(dt) {
  game.time += dt;
  for (const kart of game.karts) {
    const input = kart.finished
      ? driveAI(kart, dt)
      : kart.isPlayer ? drivePlayer(kart, dt) : driveAI(kart, dt);
    stepKart(kart, input, dt);
  }
  collideKarts();
  updatePickups(dt);
  updateHazards(dt);
  updateParticles(dt);
  rankKarts();

  const player = playerKart();
  Audio2.engine(
    Math.abs(player.speed) / MAX_SPEED, player.drift !== 0);

  // Camera follows the player with a little look-ahead.
  const lookX = player.x + Math.cos(player.angle) * 90;
  const lookY = player.y + Math.sin(player.angle) * 90;
  game.camera.x += (lookX - game.camera.x) * Math.min(1, dt * 4.5);
  game.camera.y += (lookY - game.camera.y) * Math.min(1, dt * 4.5);

  const allDone = game.karts.every((k) => k.finished);
  const playerDoneLong = player.finished &&
    game.time - game.finishedAt > 6;
  if (allDone || playerDoneLong) {
    game.mode = 'podium';
    Audio2.engineOff();
  }
}

function rankKarts() {
  const sorted = [...game.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((kart, i) => { kart.place = i + 1; });
  game.standings = sorted;
}

function collideKarts() {
  for (let i = 0; i < game.karts.length; i++) {
    for (let j = i + 1; j < game.karts.length; j++) {
      const a = game.karts[i];
      const b = game.karts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0 && dist < 42) {
        const push = (42 - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const exchange = (a.speed - b.speed) * 0.22;
        a.speed -= exchange;
        b.speed += exchange;
        if ((a.isPlayer || b.isPlayer) &&
          Math.abs(exchange) > 26) Audio2.bump();
      }
    }
  }
}

function updatePickups(dt) {
  for (const crate of TRACK.crates) {
    if (crate.taken > 0) { crate.taken -= dt; continue; }
    for (const kart of game.karts) {
      if (kart.item || kart.roulette > 0 || kart.finished) continue;
      const dx = kart.x - crate.x;
      const dy = kart.y - crate.y;
      if (dx * dx + dy * dy < 40 * 40) {
        crate.taken = 6;
        kart.roulette = 0.9;
        if (kart.isPlayer) say('Item roulette...', 0.9);
        break;
      }
    }
  }
  for (const pad of TRACK.pads) {
    for (const kart of game.karts) {
      const dx = kart.x - pad.x;
      const dy = kart.y - pad.y;
      if (dx * dx + dy * dy < 52 * 52 && kart.boost <= 0.2) {
        kart.boost = 0.85;
        spawnParticles(kart, '#ffe066', 10, 120);
        if (kart.isPlayer) Audio2.boost();
      }
    }
  }
}

function hitKart(kart) {
  if (kart.shield > 0 && atX === undefined) {
    kart.shield = 0;
    spawnParticles(kart, '#9fd8ff', 16, 120);
    if (kart.isPlayer) say('Shield saved you!', 1.6);
    return;
  }
  kart.spin = 1.15;
  kart.speed *= 0.25;
  spawnParticles(kart, '#333333', 14, 90);
  if (kart.isPlayer) {
    say('You spun out!', 1.8);
    Audio2.slip();
  }
}

function updateHazards(dt) {
  for (const oil of game.oils) oil.age += dt;
  game.oils = game.oils.filter((o) => o.age < 26);
  for (const oil of game.oils) {
    if (oil.age < 0.8) continue;
    for (const kart of game.karts) {
      if (kart.id === oil.owner || kart.spin > 0) continue;
      const dx = kart.x - oil.x;
      const dy = kart.y - oil.y;
      if (dx * dx + dy * dy < 30 * 30) {
        oil.age = 99;
        hitKart(kart);
      }
    }
  }
  for (const comet of game.comets) {
    comet.age += dt;
    const target = game.karts.find((k) => k.id === comet.target);
    if (target) {
      const want = Math.atan2(target.y - comet.y,
        target.x - comet.x);
      comet.angle += Math.max(-2.6 * dt,
        Math.min(2.6 * dt, angleDelta(want, comet.angle)));
    }
    comet.x += Math.cos(comet.angle) * 560 * dt;
    comet.y += Math.sin(comet.angle) * 560 * dt;
    spawnParticles(
      { x: comet.x, y: comet.y, angle: comet.angle },
      '#ffd23f', 1, 40);
    for (const kart of game.karts) {
      if (kart.id === comet.owner || kart.spin > 0) continue;
      const dx = kart.x - comet.x;
      const dy = kart.y - comet.y;
      if (dx * dx + dy * dy < 36 * 36) {
        comet.age = 99;
        hitKart(kart);
      }
    }
  }
  game.comets = game.comets.filter((c) => c.age < 7);
}

function updateParticles(dt) {
  for (const p of game.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.1, dt);
    p.vy *= Math.pow(0.1, dt);
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

function formatTime(seconds) {
  if (!isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}

// ---- drawing ---------------------------------------------------

function worldToScreen(x, y) {
  return [
    W / 2 + (x - game.camera.x) * game.camera.zoom,
    H / 2 + (y - game.camera.y) * game.camera.zoom,
  ];
}

function drawWorld() {
  // Desert floor with dune bands.
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#eebd7d');
  grad.addColorStop(1, '#dd9a52');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(game.camera.zoom, game.camera.zoom);
  ctx.translate(-game.camera.x, -game.camera.y);

  // Dune shading: broad soft ellipses under everything.
  ctx.fillStyle = 'rgba(190,120,55,0.20)';
  for (let i = 0; i < 26; i++) {
    const x = -1000 + (i * 379) % 2400;
    const y = -1000 + (i * 613) % 1900;
    ctx.beginPath();
    ctx.ellipse(x, y, 300, 90, i * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  drawRoad();
  drawScenery();
  drawPickups();
  for (const oil of game.oils) drawOil(oil);
  for (const kart of game.karts) drawKart(kart);
  for (const comet of game.comets) drawComet(comet);
  drawParticles();
  ctx.restore();
}

function roadPath(halfWidth) {
  ctx.beginPath();
  for (let i = 0; i <= TRACK.count; i++) {
    const p = TRACK.centre[i % TRACK.count];
    const x = p.x + p.nx * halfWidth;
    const y = p.y + p.ny * halfWidth;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawRoad() {
  // Shoulder, asphalt, then painted edges and centre dashes.
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#b5522f';
  ctx.lineWidth = (TRACK.ROAD_HALF + TRACK.SHOULDER) * 2;
  centrePath();
  ctx.stroke();
  ctx.strokeStyle = '#4a423c';
  ctx.lineWidth = TRACK.ROAD_HALF * 2;
  centrePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,244,214,0.85)';
  ctx.lineWidth = 5;
  roadPath(TRACK.ROAD_HALF - 6);
  ctx.stroke();
  roadPath(-TRACK.ROAD_HALF + 6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,210,63,0.55)';
  ctx.lineWidth = 6;
  ctx.setLineDash([34, 42]);
  centrePath();
  ctx.stroke();
  ctx.setLineDash([]);
  drawStartLine();
}

function centrePath() {
  ctx.beginPath();
  for (let i = 0; i <= TRACK.count; i++) {
    const p = TRACK.centre[i % TRACK.count];
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

function drawStartLine() {
  const p = TRACK.centre[TRACK.startIndex];
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.heading);
  const rows = 8;
  const cell = TRACK.ROAD_HALF * 2 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#f7f3ea' : '#232323';
      ctx.fillRect(c * cell - cell, -TRACK.ROAD_HALF + r * cell,
        cell, cell);
    }
  }
  ctx.restore();
}

function drawScenery() {
  for (const item of TRACK.scenery) {
    if (Math.abs(item.x - game.camera.x) > 900 ||
      Math.abs(item.y - game.camera.y) > 620) continue;
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.lean);
    ctx.scale(item.size, item.size);
    if (item.kind === 'cactus') {
      ctx.fillStyle = '#2e7d46';
      roundRect(-7, -34, 14, 58, 7); ctx.fill();
      roundRect(-22, -18, 10, 26, 5); ctx.fill();
      roundRect(12, -26, 10, 32, 5); ctx.fill();
      ctx.fillStyle = '#e56399';
      ctx.beginPath(); ctx.arc(0, -38, 6, 0, Math.PI * 2); ctx.fill();
    } else if (item.kind === 'rock') {
      ctx.fillStyle = '#9a6a4a';
      ctx.beginPath();
      ctx.moveTo(-24, 12); ctx.lineTo(-10, -14); ctx.lineTo(14, -20);
      ctx.lineTo(26, 8); ctx.lineTo(8, 16); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,220,180,0.35)';
      ctx.beginPath();
      ctx.moveTo(-10, -14); ctx.lineTo(14, -20); ctx.lineTo(6, -2);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.strokeStyle = '#a8842f';
      ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 10);
        ctx.quadraticCurveTo(i * 7, -8, i * 11, -22);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPickups() {
  for (const pad of TRACK.pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.heading);
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.moveTo(30, 0); ctx.lineTo(-6, -34); ctx.lineTo(-20, 0);
    ctx.lineTo(-6, 34); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.moveTo(14, 0); ctx.lineTo(-8, -18); ctx.lineTo(-14, 0);
    ctx.lineTo(-8, 18); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  const bob = Math.sin(game.time * 4) * 4;
  for (const crate of TRACK.crates) {
    if (crate.taken > 0) continue;
    ctx.save();
    ctx.translate(crate.x, crate.y + bob);
    ctx.rotate(Math.sin(game.time * 2 + crate.index) * 0.16);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 24 - bob, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createLinearGradient(-22, -22, 22, 22);
    grad.addColorStop(0, '#7be0d3');
    grad.addColorStop(0.55, '#3a86ff');
    grad.addColorStop(1, '#8338ec');
    ctx.fillStyle = grad;
    roundRect(-22, -22, 44, 44, 9);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

function drawOil(oil) {
  ctx.save();
  ctx.translate(oil.x, oil.y);
  ctx.fillStyle = 'rgba(18,16,28,0.82)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 30, 21, oil.x * 0.01, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(120,160,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-8, -6, 12, 6, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawComet(comet) {
  ctx.save();
  ctx.translate(comet.x, comet.y);
  ctx.rotate(comet.angle);
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff7847';
  ctx.beginPath();
  ctx.moveTo(-10, 0); ctx.lineTo(-38, -9); ctx.lineTo(-30, 0);
  ctx.lineTo(-38, 9); ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawParticles() {
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawKart(kart, atX, atY, atAngle) {
  const px = atX === undefined ? kart.x : atX;
  const py = atY === undefined ? kart.y : atY;
  const heading = atAngle === undefined ? kart.angle : atAngle;
  ctx.save();
  ctx.translate(px, py);
  // Soft shadow first, then the kart rotated to its heading.
  ctx.fillStyle = 'rgba(60,30,5,0.30)';
  ctx.beginPath();
  ctx.ellipse(3, 7, 30, 17, heading, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(heading);
  if (kart.boost > 0) {
    const flame = 26 + Math.random() * 22;
    ctx.fillStyle = '#ff9e2c';
    ctx.beginPath();
    ctx.moveTo(-24, -8); ctx.lineTo(-24 - flame, 0);
    ctx.lineTo(-24, 8); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.moveTo(-24, -4); ctx.lineTo(-24 - flame * 0.6, 0);
    ctx.lineTo(-24, 4); ctx.closePath();
    ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = '#1d1d1d';
  for (const [wx, wy] of [[16, -19], [16, 12], [-19, -20],
    [-19, 13]]) {
    roundRect(wx, wy, 15, 8, 3);
    ctx.fill();
  }
  // Body: nose, cockpit and rear wing in the kart's colours.
  ctx.fillStyle = kart.colour.body;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(28, -15, 8, -16);
  ctx.lineTo(-20, -15);
  ctx.quadraticCurveTo(-29, -14, -29, 0);
  ctx.quadraticCurveTo(-29, 14, -20, 15);
  ctx.lineTo(8, 16);
  ctx.quadraticCurveTo(28, 15, 30, 0);
  ctx.fill();
  ctx.fillStyle = kart.colour.trim;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(20, -7, 6, -7);
  ctx.lineTo(6, 7);
  ctx.quadraticCurveTo(20, 7, 30, 0);
  ctx.fill();
  roundRect(-31, -19, 8, 38, 3);
  ctx.fill();
  // Driver: suit, helmet and visor.
  ctx.fillStyle = '#333f50';
  ctx.beginPath(); ctx.arc(-6, 0, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.colour.trim;
  ctx.beginPath(); ctx.arc(-4, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#16202e';
  ctx.beginPath();
  ctx.ellipse(1, 0, 5, 7, 0, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.restore();

  if (kart.shield > 0 && atX === undefined) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.strokeStyle = 'rgba(130,210,255,0.9)';
    ctx.fillStyle = 'rgba(130,210,255,0.18)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 42 + Math.sin(game.time * 6) * 3, 0,
      Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  if (kart.isPlayer && atX === undefined) {
    // A bouncing marker so the player never loses their kart.
    const bob = Math.sin(game.time * 5) * 5;
    ctx.save();
    ctx.translate(kart.x, kart.y - 52 + bob);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#b5522f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 14); ctx.lineTo(-11, -4); ctx.lineTo(11, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

// ---- HUD -------------------------------------------------------

function panel(x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(28,17,8,${alpha || 0.62})`;
  roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,170,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(str, x, y, size, colour, align, weight) {
  ctx.fillStyle = colour || '#fff7e8';
  ctx.font = `${weight || 'bold'} ${size}px Trebuchet MS, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawHUD() {
  const player = playerKart();
  // Position and lap, top left.
  panel(22, 20, 238, 104);
  text('P' + player.place, 42, 58, 52, '#ffd23f');
  text('of ' + KART_COUNT, 132, 66, 22, '#e8cfa8');
  text('LAP ' + Math.min(player.lap, LAPS) + ' / ' + LAPS,
    42, 104, 24);
  // Times, top right.
  panel(W - 286, 20, 264, 104);
  text('TIME  ' + formatTime(game.time), W - 262, 48, 24);
  text('BEST  ' + formatTime(player.bestLap), W - 262, 80, 24,
    '#9fd8ff');
  text(DIFFICULTIES[game.difficulty].name.toUpperCase(),
    W - 262, 108, 17, '#e8cfa8');
  drawStandings();
  drawMinimap();
  drawSpeedometer(player);
  drawItemSlot(player);
  if (player.wrongWay && game.mode === 'race') {
    text('WRONG WAY!', W / 2, 120, 44, '#ff5347', 'center');
  }
  if (game.message && game.time < game.messageUntil) {
    panel(W / 2 - 260, 148, 520, 58, 0.55);
    text(game.message, W / 2, 178, 30, '#fff7e8', 'center');
  }
  if (game.paused) {
    ctx.fillStyle = 'rgba(20,10,4,0.55)';
    ctx.fillRect(0, 0, W, H);
    text('PAUSED', W / 2, H / 2 - 20, 64, '#ffd23f', 'center');
    text('Press P to keep racing', W / 2, H / 2 + 36, 24,
      '#fff7e8', 'center', 'normal');
  }
}

function drawStandings() {
  const rows = game.standings || game.karts;
  panel(22, 140, 238, 34 + rows.length * 30);
  text('STANDINGS', 40, 162, 18, '#e8cfa8');
  rows.forEach((kart, i) => {
    const y = 192 + i * 30;
    ctx.fillStyle = kart.colour.body;
    roundRect(40, y - 9, 18, 18, 4);
    ctx.fill();
    const label = (i + 1) + '. ' + kart.name +
      (kart.finished ? '  ' + formatTime(kart.finishTime) : '');
    text(label, 68, y, 19,
      kart.isPlayer ? '#ffd23f' : '#fff7e8');
  });
}

function drawMinimap() {
  const box = { x: W - 252, y: H - 252, w: 230, h: 230 };
  panel(box.x, box.y, box.w, box.h, 0.5);
  const b = TRACK.bounds;
  const sx = (x) => box.x + 14 +
    (x - b.minX) / (b.maxX - b.minX) * (box.w - 28);
  const sy = (y) => box.y + 14 +
    (y - b.minY) / (b.maxY - b.minY) * (box.h - 28);
  ctx.strokeStyle = 'rgba(255,240,210,0.85)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  TRACK.centre.forEach((p, i) => {
    if (i === 0) ctx.moveTo(sx(p.x), sy(p.y));
    else ctx.lineTo(sx(p.x), sy(p.y));
  });
  ctx.closePath();
  ctx.stroke();
  for (const kart of game.karts) {
    ctx.fillStyle = kart.isPlayer ? '#ffffff' : kart.colour.body;
    ctx.beginPath();
    ctx.arc(sx(kart.x), sy(kart.y), kart.isPlayer ? 6 : 4.5, 0,
      Math.PI * 2);
    ctx.fill();
    if (kart.isPlayer) {
      ctx.strokeStyle = '#b5522f';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawSpeedometer(player) {
  const cx = 118;
  const cy = H - 112;
  panel(22, H - 208, 192, 186, 0.5);
  ctx.strokeStyle = 'rgba(255,240,210,0.35)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 66, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();
  const ratio = Math.min(1.15,
    Math.abs(player.speed) / MAX_SPEED);
  ctx.strokeStyle = player.boost > 0 ? '#ff7847' : '#ffd23f';
  ctx.beginPath();
  ctx.arc(cx, cy, 66, Math.PI * 0.75,
    Math.PI * (0.75 + 1.5 * Math.min(1, ratio)));
  ctx.stroke();
  const kmh = Math.round(Math.abs(player.speed) * 0.42);
  text(String(kmh), cx, cy - 4, 44, '#fff7e8', 'center');
  text('km/h', cx, cy + 34, 18, '#e8cfa8', 'center', 'normal');
  if (player.driftCharge > 0.1) {
    ctx.fillStyle = player.driftCharge > 0.55
      ? '#ffb347' : 'rgba(255,240,210,0.5)';
    roundRect(cx - 56, cy + 56,
      112 * Math.min(1, player.driftCharge / 1.2), 9, 4);
    ctx.fill();
  }
}

function drawItemSlot(player) {
  const x = W / 2 - 62;
  const y = H - 148;
  panel(x, y, 124, 124, 0.58);
  if (player.roulette > 0) {
    const spin = ITEMS[Math.floor(game.time * 14) % ITEMS.length];
    text('?', W / 2, y + 52, 56, '#7be0d3', 'center');
    text(ITEM_LABEL[spin], W / 2, y + 98, 16, '#e8cfa8',
      'center', 'normal');
  } else if (player.item) {
    const icons = {
      turbo: '>>', triple: '>>>', shield: 'O',
      oil: '~', comet: '*',
    };
    text(icons[player.item] || '★', W / 2, y + 50, 46,
      '#fff7e8', 'center');
    const label = ITEM_LABEL[player.item] +
      (player.itemCount > 1 ? ' x' + player.itemCount : '');
    text(label, W / 2, y + 98, 17, '#ffd23f', 'center');
  } else {
    text('ITEM', W / 2, y + 62, 22, 'rgba(232,207,168,0.55)',
      'center');
  }
}

// ---- screens ---------------------------------------------------

function drawMenu() {
  // A slow orbit over the circuit behind the menu.
  game.camera.x = 120 + Math.cos(game.time * 0.07) * 520;
  game.camera.y = -60 + Math.sin(game.time * 0.07) * 380;
  game.camera.zoom = 0.62;
  if (!game.karts.length) {
    game.karts = [];
    for (let i = 0; i < KART_COUNT; i++) {
      game.karts.push(makeKart(i, i === 4));
    }
    rankKarts();
  }
  drawWorld();
  ctx.fillStyle = 'rgba(28,14,4,0.42)';
  ctx.fillRect(0, 0, W, H);

  text('CINDER DUNES', W / 2, 96, 84, '#ffd23f', 'center');
  text('K A R T   G P', W / 2, 164, 44, '#fff7e8', 'center');
  text('Eight karts. Three laps. One very smug cactus.',
    W / 2, 214, 24, '#ffe9c4', 'center', 'normal');

  text('YOUR KART  (left / right)', W / 2, 292, 20, '#e8cfa8',
    'center');
  COLOURS.forEach((colour, i) => {
    const x = W / 2 - 320 + i * 80 + 8;
    ctx.fillStyle = colour.body;
    roundRect(x, 322, 64, 64, 14);
    ctx.fill();
    if (i === game.colour) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      roundRect(x - 4, 318, 72, 72, 16);
      ctx.stroke();
    }
  });
  text(COLOURS[game.colour].name, W / 2, 414, 24, '#ffd23f',
    'center');

  DIFFICULTIES.forEach((diff, i) => {
    const x = W / 2 - 300 + i * 200;
    panel(x + 8, 442, 184, 52,
      i === game.difficulty ? 0.85 : 0.45);
    text(diff.name, x + 100, 468, 21,
      i === game.difficulty ? '#ffd23f' : '#fff7e8', 'center');
  });

  ctx.fillStyle = '#d8432f';
  roundRect(W / 2 - 150, 528, 300, 62, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.stroke();
  text('START RACE', W / 2, 560, 32, '#ffffff', 'center');
  text('Arrows / WASD drive · Shift drift for a mini-turbo · ' +
    'Space uses your item', W / 2, 632, 20, '#ffe9c4',
    'center', 'normal');
  text('Grab the ? crates, hit the gold pads, mind the sand.',
    W / 2, 664, 20, '#ffe9c4', 'center', 'normal');
}

function drawCountdown() {
  game.camera.zoom = 1;
  drawWorld();
  drawHUD();
  const n = Math.ceil(game.countdown);
  // Start lights: three reds, then green.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = n > 0 && i < 4 - n ? '#ff3b30' : '#3a2a1a';
    ctx.beginPath();
    ctx.arc(W / 2 - 90 + i * 90, 120, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,210,0.6)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  text(n > 0 ? String(n) : 'GO!', W / 2, H / 2 - 90, 110,
    n > 0 ? '#fff7e8' : '#7ee787', 'center');
  text('You start P5 · ' + DIFFICULTIES[game.difficulty].name +
    ' · ' + LAPS + ' laps', W / 2, H / 2 + 10, 26, '#ffe9c4',
    'center', 'normal');
}

function drawPodium() {
  game.camera.zoom = 0.8;
  drawWorld();
  ctx.fillStyle = 'rgba(28,14,4,0.55)';
  ctx.fillRect(0, 0, W, H);
  const player = playerKart();
  text('CINDER CUP', W / 2, 92, 58, '#ffd23f', 'center');
  text(player.place === 1
    ? 'You win the Cinder Cup!'
    : 'You finished P' + player.place + ' of ' + KART_COUNT,
  W / 2, 148, 30, '#fff7e8', 'center');

  // Podium blocks for the top three.
  const order = [1, 0, 2];
  const heights = [150, 205, 112];
  order.forEach((placeIndex, slot) => {
    const kart = game.standings[placeIndex];
    if (!kart) return;
    const x = W / 2 - 270 + slot * 190;
    const top = 520 - heights[slot];
    ctx.fillStyle = ['#c0c6cc', '#ffd23f', '#d98a4b'][slot];
    roundRect(x, top, 160, heights[slot], 10);
    ctx.fill();
    text(String(placeIndex + 1), x + 80, top + 44, 52,
      '#3a2410', 'center');
    // The kart itself, parked on its block.
    ctx.save();
    ctx.translate(x + 80, top - 42);
    ctx.scale(1.35, 1.35);
    ctx.translate(-(x + 80), -(top - 42));
    drawKart(kart, x + 80, top - 42, -0.35);
    ctx.restore();
    text(kart.name, x + 80, top - 96, 26,
      kart.isPlayer ? '#ffd23f' : '#fff7e8', 'center');
  });

  // Full classification on the right.
  panel(W - 360, 196, 318, 44 + game.standings.length * 36);
  text('CLASSIFICATION', W - 332, 222, 19, '#e8cfa8');
  game.standings.forEach((kart, i) => {
    const y = 258 + i * 36;
    ctx.fillStyle = kart.colour.body;
    roundRect(W - 332, y - 10, 20, 20, 5);
    ctx.fill();
    text((i + 1) + '. ' + kart.name, W - 300, y, 21,
      kart.isPlayer ? '#ffd23f' : '#fff7e8');
    text(kart.finished ? formatTime(kart.finishTime)
      : 'best ' + formatTime(kart.bestLap),
    W - 62, y, 19, '#e8cfa8', 'right', 'normal');
  });
  text('Your laps: ' +
    (player.lapTimes.map(formatTime).join('  ·  ') || 'none'),
  W / 2, 596, 22, '#ffe9c4', 'center', 'normal');
  text('Press Enter for the menu', W / 2, 648, 24, '#fff7e8',
    'center');
}

// ---- main loop -------------------------------------------------

let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (game.mode === 'menu') {
    game.time += dt;
    drawMenu();
  } else if (game.mode === 'countdown') {
    game.countdown -= dt;
    const n = Math.ceil(game.countdown);
    if (n !== game.lastCount && n >= 0) {
      game.lastCount = n;
      Audio2.countBeep(n === 0);
    }
    const player = playerKart();
    game.camera.x = player.x;
    game.camera.y = player.y;
    drawCountdown();
    if (game.countdown <= 0) {
      game.mode = 'race';
      game.time = 0;
      for (const kart of game.karts) kart.lapStart = 0;
      say('GO! GO! GO!', 1.4);
    }
  } else if (game.mode === 'race') {
    if (!game.paused) updateRace(dt);
    game.camera.zoom = 1;
    drawWorld();
    drawHUD();
  } else if (game.mode === 'podium') {
    game.time += dt;
    drawPodium();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Demo hooks for screenshots and scripted play-tests: ?demo=race
// drops straight into a race with the player on autopilot,
// ?demo=grid shows the countdown, ?demo=podium the results.
const demo = new URLSearchParams(location.search).get('demo');
if (demo && demo !== 'menu') {
  startRace();
  if (demo === 'grid') {
    game.mode = 'countdown';
    game.countdown = 2.4;
  } else if (demo === 'podium') {
    for (const kart of game.karts) {
      kart.finished = true;
      kart.finishTime = 96 + kart.id * 3.7;
      kart.bestLap = 31 + kart.id * 0.9;
      kart.lapTimes = [33.2, 31.8, 32.4];
    }
    game.karts[4].finishTime = 92.5;
    rankKarts();
    game.mode = 'podium';
  } else {
    game.mode = 'race';
    const player = playerKart();
    player.item = 'shield';
    player.itemCount = 1;
    player.shield = 30;
    // Pre-run ten seconds so screenshots show a race in
    // full flow, then keep the autopilot driving.
    for (let step = 0; step < 60 * 10; step++) {
      const input = driveAI(player, 1 / 60);
      keys.ArrowUp = input.throttle > 0.2;
      keys.ArrowLeft = input.steer < -0.25;
      keys.ArrowRight = input.steer > 0.25;
      keys.ShiftLeft = input.drift;
      updateRace(1 / 60);
      if (game.mode !== 'race') break;
    }
    player.shield = Math.max(player.shield, 6);
    setInterval(() => {
      if (game.mode !== 'race') return;
      const input = driveAI(player, 0.05);
      keys.ArrowUp = input.throttle > 0.2;
      keys.ArrowLeft = input.steer < -0.25;
      keys.ArrowRight = input.steer > 0.25;
      keys.ShiftLeft = input.drift;
    }, 50);
  }
}
