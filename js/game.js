// Game state, rules, input and HUD.
(function () {
  const { TILE, T, byId, buildings, tileAt, collides } = window.Village;
  const Render = window.Render;

  const PATH_SPEED = 160;
  const GRASS_SPEED = 115;
  const HITBOX = { w: 16, h: 12 };
  const REACH = 34;
  const START = { x: 15 * TILE, y: 11 * TILE };

  const LEVELS = [
    {
      name: 'Tutorial',
      timeLimit: null,
      letters: [['post', 'bakery'], ['library', 'florist']],
    },
    {
      name: 'Morning Round',
      timeLimit: 90,
      letters: [['post', 'mill'], ['smithy', 'clinic'], ['library', 'bakery'],
        ['florist', 'school'], ['mill', 'post'], ['clinic', 'smithy']],
    },
    {
      name: 'Evening Rush',
      timeLimit: 100,
      letters: [['post', 'smithy'], ['bakery', 'school'], ['mill', 'library'], ['florist', 'clinic'],
        ['school', 'bakery'], ['smithy', 'mill'], ['library', 'florist'], ['clinic', 'post']],
    },
  ];

  const $ = (id) => document.getElementById(id);
  const ctx = $('canvas').getContext('2d');
  const background = Render.createBackground();

  const keys = new Set();
  const player = { x: START.x, y: START.y, facing: 'down', step: 0, moving: false };
  let state = 'menu'; // menu | playing | paused | done
  let levelIndex = 0;
  let level = LEVELS[0];
  let letterIndex = 0;
  let carrying = false;
  let score = 0;
  let streak = 0;
  let elapsed = 0;
  let letterTime = 0;
  let walked = 0;
  let clock = 0;
  let toastTimer = 0;
  let buttonTimer = 0;

  // ---------- Rules ----------

  function targetBuilding() {
    const letter = level.letters[letterIndex];
    return letter ? byId[letter[carrying ? 1 : 0]] : null;
  }

  function nearbyBuilding() {
    return buildings.find((b) =>
      Math.abs(player.x - b.door.x) <= REACH &&
      player.y >= b.door.y && player.y - b.door.y <= REACH);
  }

  function startLevel(index) {
    levelIndex = index;
    level = LEVELS[index];
    Object.assign(player, { x: START.x, y: START.y, facing: 'down', step: 0, moving: false });
    letterIndex = 0;
    carrying = false;
    score = 0;
    streak = 0;
    elapsed = 0;
    letterTime = 0;
    walked = 0;
    toastTimer = 0;
    $('toast').classList.add('hidden');
    keys.clear();
    hideOverlay();
    state = 'playing';
    updateHud();
  }

  function interact() {
    const here = nearbyBuilding();
    if (!here) return;
    const target = targetBuilding();
    const [from, to] = level.letters[letterIndex];

    if (here !== target) {
      if (level.timeLimit === null) {
        toast(`This is the ${here.name}. Follow the arrow to the ${target.name}.`);
      } else {
        streak = 0;
        score = Math.max(0, score - 10);
        toast(carrying ? `Wrong door! This letter isn't for the ${here.name}. −10`
          : `No letter waiting at the ${here.name}. −10`);
      }
      return;
    }

    if (!carrying) {
      carrying = true;
      letterTime = 0;
      toast(`Letter collected from the ${byId[from].name}. Take it to the ${byId[to].name}!`);
      return;
    }

    // Speed bonus is full within "par" time and fades to zero at twice par.
    const a = byId[from].door;
    const b = byId[to].door;
    const par = (Math.abs(a.x - b.x) + Math.abs(a.y - b.y)) / PATH_SPEED + 1.5;
    const speedBonus = Math.round(100 * Math.max(0, Math.min(1, 2 - letterTime / par)));
    const streakBonus = streak * 20;
    const gained = 100 + speedBonus + streakBonus;
    score += gained;
    streak += 1;
    carrying = false;
    letterIndex += 1;
    toast(`Delivered! +${gained}` + (streakBonus ? ` (streak ×${streak})` : ''));
    if (letterIndex >= level.letters.length) finish(true);
  }

  function finish(won) {
    state = 'done';
    keys.clear();
    $('tip').classList.add('hidden');
    const timeBonus = won && level.timeLimit !== null
      ? Math.floor(level.timeLimit - elapsed) * 5 : 0;
    score += timeBonus;
    updateHud();

    if (levelIndex === 0) {
      showPanel('Tutorial complete!',
        '<p>You know the job. Now the clock is running: deliver every letter before time is up. Wrong doors cost points.</p>',
        [['Start Morning Round', () => startLevel(1)], ['Replay tutorial', () => startLevel(0)]]);
      return;
    }

    const best = saveBest(levelIndex, score);
    const rows = `<table>
      <tr><td>Letters delivered</td><td>${letterIndex} / ${level.letters.length}</td></tr>
      <tr><td>Time bonus</td><td>${timeBonus}</td></tr>
      <tr><td>Score</td><td>${score}</td></tr>
      <tr><td>Best</td><td>${best}</td></tr>
    </table>`;
    const retry = ['Retry round', () => startLevel(levelIndex)];
    const menu = ['Main menu', showMenu];
    let buttons = [retry, menu];
    if (won && levelIndex + 1 < LEVELS.length) {
      buttons = [['Next: ' + LEVELS[levelIndex + 1].name, () => startLevel(levelIndex + 1)], retry, menu];
    }
    const title = !won ? "Time's up!" : levelIndex === LEVELS.length - 1 ? 'All post delivered!' : 'Round complete!';
    showPanel(title, rows, buttons);
  }

  function saveBest(index, value) {
    // Storage can be unavailable (private mode, some file:// setups).
    try {
      const key = 'village-post-best-' + index;
      const best = Math.max(value, Number(localStorage.getItem(key)) || 0);
      localStorage.setItem(key, best);
      return best;
    } catch (err) {
      return value;
    }
  }

  // ---------- Movement ----------

  function blocked(x, y) {
    return collides(x - HITBOX.w / 2, y - HITBOX.h, HITBOX.w, HITBOX.h);
  }

  // Move one axis in 1px steps so the messenger stops flush and can slide along walls.
  function moveAxis(axis, distance) {
    let remaining = Math.abs(distance);
    const sign = Math.sign(distance);
    while (remaining > 0) {
      const amount = Math.min(1, remaining) * sign;
      const x = axis === 'x' ? player.x + amount : player.x;
      const y = axis === 'y' ? player.y + amount : player.y;
      if (blocked(x, y)) return;
      player.x = x;
      player.y = y;
      remaining -= Math.abs(amount);
    }
  }

  const held = (...codes) => codes.some((c) => keys.has(c));

  function update(dt) {
    let dx = held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA');
    let dy = held('ArrowDown', 'KeyS') - held('ArrowUp', 'KeyW');
    player.moving = dx !== 0 || dy !== 0;

    if (player.moving) {
      if (dx) player.facing = dx < 0 ? 'left' : 'right';
      else player.facing = dy < 0 ? 'up' : 'down';

      const speed = tileAt(player.x, player.y - HITBOX.h / 2) === T.PATH ? PATH_SPEED : GRASS_SPEED;
      const length = Math.hypot(dx, dy);
      const oldX = player.x;
      const oldY = player.y;
      moveAxis('x', (dx / length) * speed * dt);
      moveAxis('y', (dy / length) * speed * dt);
      walked += Math.hypot(player.x - oldX, player.y - oldY);
      player.step += dt * 14;
    }

    elapsed += dt;
    if (carrying) letterTime += dt;
    if (level.timeLimit !== null && elapsed >= level.timeLimit) {
      elapsed = level.timeLimit;
      finish(false);
      return;
    }
    updateHud();
  }

  // ---------- HUD ----------

  function setText(id, text) {
    const el = $(id);
    if (el.textContent !== text) el.textContent = text;
  }

  function formatTime(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function tutorialTip() {
    if (walked < 90) return 'Step 1: Walk with WASD or the arrow keys. Roads are faster than grass.';
    const near = nearbyBuilding() === targetBuilding();
    if (letterIndex === 0 && !carrying) {
      return near ? 'Press E or Space to collect the letter.'
        : 'Step 2: A yellow "!" marks a letter waiting. Walk to the Post Office door.';
    }
    if (letterIndex === 0) {
      return near ? 'Press E or Space to deliver it.'
        : 'Step 3: The red envelope marks the destination. Take the letter to the Bakery.';
    }
    return carrying ? 'Deliver it. Walls, water, trees and fences block the way, so plan your route.'
      : 'Step 4: One more on your own. The arrow around you points to the next door.';
  }

  function updateHud() {
    const target = targetBuilding();
    const timed = level.timeLimit !== null;
    const left = timed ? level.timeLimit - elapsed : null;

    setText('hud-level', level.name);
    setText('hud-score', String(score));
    setText('hud-letters', `${letterIndex} / ${level.letters.length}`);
    setText('hud-timer', timed ? formatTime(left) : 'No limit');
    $('timer-box').classList.toggle('low', timed && left <= 15);

    if (target) {
      const [from, to] = level.letters[letterIndex];
      setText('hud-task', carrying ? `Deliver to the ${byId[to].name}`
        : `Collect from the ${byId[from].name} → ${byId[to].name}`);
    } else {
      setText('hud-task', 'Round finished');
    }

    let tip = '';
    if (state === 'playing') {
      if (!timed) tip = tutorialTip();
      else if (nearbyBuilding() === target) tip = `Press E or Space to ${carrying ? 'deliver' : 'collect'}`;
    }
    setText('tip', tip);
    $('tip').classList.toggle('hidden', !tip);
  }

  function toast(message) {
    setText('toast', message);
    $('toast').classList.remove('hidden');
    toastTimer = 2.2;
  }

  // ---------- Overlay ----------

  function showPanel(title, html, buttons) {
    $('panel-title').textContent = title;
    $('panel-body').innerHTML = html;
    const holder = $('panel-buttons');
    holder.replaceChildren(...buttons.map(([label, action]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', action);
      return button;
    }));
    $('overlay').classList.remove('hidden');
    // Delay focus so a held interact key can't skip the screen by accident.
    clearTimeout(buttonTimer);
    buttonTimer = setTimeout(() => holder.firstChild && holder.firstChild.focus(), 500);
  }

  function hideOverlay() {
    clearTimeout(buttonTimer);
    if (document.activeElement) document.activeElement.blur();
    $('overlay').classList.add('hidden');
  }

  function showMenu() {
    state = 'menu';
    $('tip').classList.add('hidden');
    showPanel('Village Post',
      '<p>You are the village messenger. Collect letters from one house and deliver them to another. Quick deliveries and unbroken streaks score more.</p>',
      [['Play tutorial', () => startLevel(0)],
        ['Morning Round', () => startLevel(1)],
        ['Evening Rush', () => startLevel(2)]]);
  }

  function pause() {
    if (state !== 'playing') return;
    state = 'paused';
    keys.clear();
    showPanel('Paused', '<p>Press P or Esc to resume.</p>',
      [['Resume', resume], ['Restart round', () => startLevel(levelIndex)], ['Main menu', showMenu]]);
  }

  function resume() {
    hideOverlay();
    state = 'playing';
  }

  // ---------- Input ----------

  const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (e.repeat) return;
      if (state === 'playing') pause();
      else if (state === 'paused') resume();
      return;
    }
    if (state !== 'playing') return; // Let menu buttons handle their own keys.

    if (GAME_KEYS.has(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyE' || e.code === 'Space') {
      e.preventDefault();
      interact();
    }
    if (e.code === 'KeyR') startLevel(levelIndex);
  });

  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); pause(); });

  // ---------- Loop ----------

  function draw() {
    ctx.drawImage(background, 0, 0);

    // Evening tint goes under the markers so they stay bright.
    if (levelIndex === 2) {
      ctx.fillStyle = 'rgba(60, 40, 110, 0.28)';
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    }

    const target = targetBuilding();
    Render.messenger(ctx, player, carrying);
    if (target && state !== 'menu') {
      Render.marker(ctx, target.door, clock, carrying);
      Render.compass(ctx, player, target.door, carrying);
    }
  }

  let previous = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - previous) / 1000);
    previous = now;

    if (state !== 'paused') {
      clock += dt;
      if (toastTimer > 0) {
        toastTimer -= dt;
        if (toastTimer <= 0) $('toast').classList.add('hidden');
      }
    }
    if (state === 'playing') update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  updateHud();
  showMenu();
  requestAnimationFrame(frame);
})();
