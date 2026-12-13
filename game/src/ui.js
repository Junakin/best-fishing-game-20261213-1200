// Interface drawn over the lake: HUD, shop, journal, quests, map, settings,
// help, toasts and the catch card. Buttons register hit-regions each frame;
// main.js routes mouse and keyboard into them.

import { ACHIEVEMENTS, BOATS, COOLERS, LINES, LOCATIONS, LURES, RARITIES, RODS, SPECIES, locationById, rarityById, speciesById, weatherById } from './data.js';
import { canTravel, coolerOf, currentStoryQuest, inventoryValue, lineOf, locationOf, lureOf, marketMultiplier, rankOf, rodOf, storyProgressOf, xpForLevel } from './state.js';
import { timeLabel } from './fishing.js';
import { drawFish } from './scene.js';

export const INK = '#17303c';
export const PAPER = 'rgba(250,246,232,0.96)';
export const PAPER_DIM = 'rgba(238,230,210,0.96)';
export const ACCENT = '#1d7a6e';
export const GOLD = '#c98f1f';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, title) {
  ctx.save();
  ctx.shadowColor = 'rgba(10,30,40,0.35)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 6;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, w, h, 16);
  ctx.strokeStyle = 'rgba(23,48,60,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (title) {
    ctx.fillStyle = ACCENT;
    roundRect(ctx, x, y, w, 46, 16);
    ctx.fill();
    ctx.fillRect(x, y + 30, w, 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 21px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, x + 20, y + 24);
  }
}

export class Ui {
  constructor() {
    this.regions = [];
    this.mouse = { x: -99, y: -99 };
    this.toasts = [];
  }
  beginFrame() { this.regions = []; }
  toast(title, body, color = ACCENT) {
    this.toasts.push({ title, body, color, life: 0, ttl: 4.6 });
    if (this.toasts.length > 4) this.toasts.shift();
  }
  update(dt) {
    for (const t of this.toasts) t.life += dt;
    this.toasts = this.toasts.filter((t) => t.life < t.ttl);
  }
  button(ctx, x, y, w, h, label, onClick, opts = {}) {
    const hover = this.mouse.x >= x && this.mouse.x <= x + w && this.mouse.y >= y && this.mouse.y <= y + h;
    const disabled = !!opts.disabled;
    roundRect(ctx, x, y, w, h, opts.radius ?? 9);
    ctx.fillStyle = disabled ? '#cfd4cd' : opts.primary ? (hover ? '#24917f' : ACCENT) : hover ? '#fffdf4' : PAPER_DIM;
    ctx.fill();
    ctx.strokeStyle = disabled ? 'rgba(23,48,60,0.18)' : 'rgba(23,48,60,0.4)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = disabled ? '#7d877f' : opts.primary ? '#ffffff' : INK;
    ctx.font = `${opts.bold ? '700' : '600'} ${opts.fontSize ?? 15}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = opts.align ?? 'center';
    ctx.textBaseline = 'middle';
    const tx = opts.align === 'left' ? x + 12 : x + w / 2;
    ctx.fillText(label, tx, y + h / 2 + 1, w - 14);
    if (!disabled && onClick) this.regions.push({ x, y, w, h, onClick });
    return hover;
  }
  click(x, y) {
    for (let i = this.regions.length - 1; i >= 0; i--) {
      const r = this.regions[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) { r.onClick(); return true; }
    }
    return false;
  }
  drawToasts(ctx) {
    let y = 86;
    for (const t of this.toasts) {
      const slide = Math.min(1, t.life * 5);
      const fade = t.life > t.ttl - 0.6 ? (t.ttl - t.life) / 0.6 : 1;
      const x = 1280 - 356 + (1 - slide) * 380;
      ctx.save();
      ctx.globalAlpha = fade;
      roundRect(ctx, x, y, 336, 62, 12);
      ctx.fillStyle = 'rgba(23,48,60,0.92)';
      ctx.fill();
      ctx.fillStyle = t.color;
      ctx.fillRect(x, y + 10, 5, 42);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(t.title, x + 18, y + 26, 306);
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.font = '500 13.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(t.body, x + 18, y + 47, 306);
      ctx.restore();
      y += 72;
    }
  }
}

function coinText(ctx, x, y, amount, size = 17) {
  ctx.fillStyle = '#e8b33a';
  ctx.beginPath(); ctx.arc(x + size * 0.42, y, size * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b8861f'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#8a6410';
  ctx.font = `800 ${size * 0.62}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('c', x + size * 0.42, y + 1);
  ctx.fillStyle = INK;
  ctx.font = `700 ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText(amount.toLocaleString('en-US'), x + size + 5, y + 1);
}

export function drawHud(ctx, ui, game) {
  const { save, sim } = game;
  const loc = locationOf(save);
  // Top-left: purse, level, rank.
  roundRect(ctx, 14, 12, 300, 66, 13);
  ctx.fillStyle = PAPER; ctx.fill();
  ctx.strokeStyle = 'rgba(23,48,60,0.3)'; ctx.lineWidth = 1.4; ctx.stroke();
  coinText(ctx, 28, 34, save.coins, 19);
  ctx.fillStyle = INK;
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`Lv ${save.level} · ${rankOf(save)}`, 158, 34);
  // XP bar.
  roundRect(ctx, 28, 54, 272, 11, 5);
  ctx.fillStyle = '#ddd5ba'; ctx.fill();
  const frac = Math.min(1, save.xp / xpForLevel(save.level));
  if (frac > 0) {
    roundRect(ctx, 28, 54, Math.max(11, 272 * frac), 11, 5);
    ctx.fillStyle = '#3fae8c'; ctx.fill();
  }
  ctx.fillStyle = 'rgba(23,48,60,0.75)';
  ctx.font = '600 10.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${save.xp} / ${xpForLevel(save.level)} XP`, 34, 60);

  // Top-centre: place, clock, weather, forecast.
  roundRect(ctx, 330, 12, 428, 66, 13);
  ctx.fillStyle = PAPER; ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '800 19px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(loc.name, 544, 33);
  const weather = weatherById[save.weatherId];
  ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(23,48,60,0.85)';
  const forecast = save.forecast.map((w) => weatherById[w].label).join(' → ');
  ctx.fillText(`Day ${save.day} · ${timeLabel(save.clock)} · ${weather.label}   ·   later: ${forecast}`, 544, 58);

  // Top-right: menu buttons.
  const buttons = [
    ['Map (M)', () => game.openPanel('map')],
    ['Shop (B)', () => game.openPanel('shop')],
    ['Journal (J)', () => game.openPanel('journal')],
    ['Quests (Q)', () => game.openPanel('quests')],
    ['⚙', () => game.openPanel('settings')],
  ];
  let bx = 1280 - 14;
  for (let i = buttons.length - 1; i >= 0; i--) {
    const w = i === buttons.length - 1 ? 44 : 104;
    bx -= w;
    ui.button(ctx, bx, 12, w, 44, buttons[i][0], buttons[i][1], { fontSize: 14.5 });
    bx -= 8;
  }

  // Bottom-left: equipped gear + bait.
  const lure = lureOf(save);
  const baitCount = lure.consumable ? ` ×${save.bait[lure.id] || 0}` : ' (reusable)';
  roundRect(ctx, 14, 720 - 92, 330, 78, 13);
  ctx.fillStyle = 'rgba(23,48,60,0.78)'; ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(`🎣 ${rodOf(save).name}`, 28, 720 - 62, 306);
  ctx.font = '600 13.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText(`Line: ${lineOf(save).name} · Cooler ${save.inventory.length}/${coolerOf(save).capacity}`, 28, 720 - 40, 306);
  ctx.fillText(`Bait: ${lure.name}${baitCount}  —  Tab to change`, 28, 720 - 20, 306);

  // Bottom-right: today's haul + quest tracker.
  const { quest, progress, target } = storyProgressOf(save);
  roundRect(ctx, 1280 - 344, 720 - 92, 330, 78, 13);
  ctx.fillStyle = 'rgba(23,48,60,0.78)'; ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`🧺 Cooler: ${save.inventory.length} fish · worth ${inventoryValue(save)} coins`, 1280 - 330, 720 - 62, 308);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 13.5px "Segoe UI", system-ui, sans-serif';
  if (quest) {
    ctx.fillText(`★ ${quest.title}: ${Math.min(progress, target)}/${target}`, 1280 - 330, 720 - 40, 308);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(quest.text, 1280 - 330, 720 - 20, 308);
  } else {
    ctx.fillText('★ Story complete — the lake is yours.', 1280 - 330, 720 - 40, 308);
  }

  // Centre message from the simulation.
  if (sim.messageTimer > 0 && sim.message) {
    ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
    const wdt = Math.min(760, ctx.measureText(sim.message).width + 44);
    roundRect(ctx, 640 - wdt / 2, 92, wdt, 42, 21);
    ctx.fillStyle = 'rgba(23,48,60,0.85)'; ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(sim.message, 640, 114, wdt - 30);
  }
}

// ---- Fight + cast meters -------------------------------------------------

export function drawPowerMeter(ctx, sim, rod) {
  const x = 640 - 210; const y = 600; const w = 420; const h = 30;
  roundRect(ctx, x - 8, y - 34, w + 16, h + 52, 14);
  ctx.fillStyle = 'rgba(23,48,60,0.85)'; ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('CAST POWER — release in the gold for max distance', 640, y - 16);
  // Gradient bar with the sweet spot marked.
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#3fae8c'); grad.addColorStop(0.62, '#e8c95a'); grad.addColorStop(0.78, '#ffb454'); grad.addColorStop(1, '#e05a4a');
  roundRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = grad; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(x + w * 0.78 - 2, y - 4, 4, h + 8);
  const px = x + (sim.power / 100) * w;
  ctx.fillStyle = '#17303c';
  ctx.beginPath(); ctx.moveTo(px, y - 8); ctx.lineTo(px - 8, y - 20); ctx.lineTo(px + 8, y - 20); ctx.closePath(); ctx.fill();
  ctx.fillRect(px - 2.5, y - 6, 5, h + 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  const dist = Math.round(rod.cast * (0.25 + 0.75 * (sim.power / 100)));
  ctx.fillText(`≈ ${dist} m`, 640, y + h + 16);
}

export function drawFightMeters(ctx, sim, t) {
  const f = sim.fight;
  if (!f) return;
  const x = 640 - 250; const y = 586; const w = 500;
  roundRect(ctx, x - 14, y - 46, w + 28, 128, 15);
  ctx.fillStyle = 'rgba(23,48,60,0.88)'; ctx.fill();
  const sp = f.species;
  ctx.fillStyle = rarityById[sp.rarity].color;
  ctx.font = '800 19px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`${sp.name} — ${rarityById[sp.rarity].label}`, x, y - 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${f.distance.toFixed(1)} m`, x + w, y - 24);
  // Tension bar: green zone 38-82, red beyond 86.
  ctx.textAlign = 'left';
  ctx.font = '600 12.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('TENSION', x, y + 2);
  const barY = y + 12; const barH = 20;
  roundRect(ctx, x, barY, w, barH, 7);
  ctx.fillStyle = '#31454f'; ctx.fill();
  ctx.fillStyle = 'rgba(63,174,140,0.75)';
  ctx.fillRect(x + w * 0.38, barY, w * 0.44, barH);
  ctx.fillStyle = 'rgba(224,90,74,0.8)';
  ctx.fillRect(x + w * 0.86, barY, w * 0.14, barH);
  const tx = x + Math.min(1, f.tension / 112) * w;
  ctx.fillStyle = f.tension > 86 ? '#ff6a55' : '#ffffff';
  ctx.fillRect(tx - 3, barY - 4, 6, barH + 8);
  // Fish stamina + line strain.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('FISH STAMINA', x, barY + barH + 16);
  roundRect(ctx, x + 108, barY + barH + 7, w - 108, 13, 6);
  ctx.fillStyle = '#31454f'; ctx.fill();
  roundRect(ctx, x + 108, barY + barH + 7, Math.max(8, (w - 108) * (f.stamina / f.maxStamina)), 13, 6);
  ctx.fillStyle = '#e8b33a'; ctx.fill();
  if (f.strain > 0.04) {
    ctx.fillStyle = '#ff8a75';
    ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`⚠ LINE FRAYING ${Math.round(f.strain * 100)}% — ease off!`, x, barY + barH + 42);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    const hint = f.mode === 'surge' ? 'It surges! Release SPACE, steer with A/D.'
      : f.mode === 'run' ? `Running ${f.fishDir < 0 ? '◀ left' : 'right ▶'} — steer into it, reel gently.`
      : f.mode === 'rest' ? 'It rests — reel now, hard!' : 'Steady… hold SPACE to reel.';
    ctx.fillText(hint, x, barY + barH + 42);
  }
  // Direction arrow over the fish is drawn in main; here a pulse on surge.
  if (f.mode === 'surge') {
    ctx.strokeStyle = `rgba(255,106,85,${0.5 + Math.sin(t * 16) * 0.4})`;
    ctx.lineWidth = 3;
    roundRect(ctx, x - 14, y - 46, w + 28, 128, 15);
    ctx.stroke();
  }
}

// ---- Catch card ----------------------------------------------------------

export function drawCatchCard(ctx, ui, game, t) {
  const fish = game.sim.lastCatch;
  if (!fish) return;
  const sp = speciesById[fish.speciesId];
  const rarity = rarityById[sp.rarity];
  const x = 640 - 270; const y = 128; const w = 540; const h = 356;
  ctx.fillStyle = 'rgba(10,26,36,0.45)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, x, y, w, h, null);
  ctx.fillStyle = rarity.color;
  roundRect(ctx, x, y, w, 58, 16); ctx.fill();
  ctx.fillRect(x, y + 42, w, 16);
  ctx.fillStyle = '#17303c';
  ctx.font = '800 27px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`${fish.trophy ? '★ TROPHY ' : ''}${sp.name}`, 640, y + 30);
  // The fish, swimming in its card.
  const bob = Math.sin(t * 2.2) * 5;
  const waterGrad = ctx.createLinearGradient(0, y + 74, 0, y + 226);
  waterGrad.addColorStop(0, '#bfe6ea'); waterGrad.addColorStop(1, '#5d9db5');
  roundRect(ctx, x + 26, y + 74, w - 52, 152, 12);
  ctx.fillStyle = waterGrad; ctx.fill();
  ctx.save();
  roundRect(ctx, x + 26, y + 74, w - 52, 152, 12);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    for (let px = x + 26; px <= x + w - 26; px += 24) {
      const py = y + 92 + i * 36 + Math.sin(px * 0.03 + t * 2.4 + i) * 3;
      if (px === x + 26) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  drawFish(ctx, sp, 640, y + 152 + bob, Math.min(400, 150 + fish.cm * 1.5), 1, t, { wiggle: 0.8 });
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
  const stars = fish.trophy ? '★★★' : fish.cm > sp.maxCm * 0.72 ? '★★' : '★';
  ctx.fillText(`${rarity.label} · ${fish.cm} cm · ${fish.kg} kg · ${stars}`, 640, y + 256);
  ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(23,48,60,0.85)';
  const ctxInfo = game.lastCatchInfo || {};
  const bits = [`Worth ${fish.value} coins at today's market`];
  if (ctxInfo.isNewSpecies) bits.push('NEW species for the journal!');
  if (ctxInfo.perfect) bits.push('Perfect hook bonus');
  if (ctxInfo.xp) bits.push(`+${ctxInfo.xp} XP`);
  ctx.fillText(bits.join(' · '), 640, y + 286, w - 40);
  ui.button(ctx, 640 - 110, y + h - 56, 220, 42, 'Keep it  (Space)', () => game.dismissCatch(), { primary: true, bold: true });
}

// ---- Panels --------------------------------------------------------------

function closeButton(ctx, ui, x, y, game) {
  ui.button(ctx, x, y, 40, 40, '✕', () => game.openPanel(null), { fontSize: 17, bold: true });
}

export function drawShop(ctx, ui, game) {
  const { save } = game;
  const x = 190; const y = 66; const w = 900; const h = 588;
  ctx.fillStyle = 'rgba(10,26,36,0.45)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, x, y, w, h, '🛒  The Tackle Shop — sell the day, gear up for tomorrow');
  closeButton(ctx, ui, x + w - 54, y + 4, game);
  coinText(ctx, x + w - 210, y + 24, save.coins, 18);
  const tabs = [['sell', `Sell fish (${save.inventory.length})`], ['gear', 'Rods · Lines · Boats'], ['bait', 'Bait & Lures']];
  tabs.forEach(([id, label], i) => {
    ui.button(ctx, x + 20 + i * 216, y + 58, 204, 38, label, () => { game.shopTab = id; },
      { primary: game.shopTab === id, bold: game.shopTab === id });
  });

  if (game.shopTab === 'sell') {
    ctx.fillStyle = INK;
    ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('Today\'s market prices drift each morning — a ★ means the price is hot (×1.25+).', x + 22, y + 122);
    const rows = [...save.inventory].sort((a, b) => b.value - a.value);
    if (rows.length === 0) {
      ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('Your cooler is empty. The lake is waiting.', x + 22, y + 180);
    }
    rows.slice(0, 9).forEach((fish, i) => {
      const ry = y + 148 + i * 42;
      const sp = speciesById[fish.speciesId];
      roundRect(ctx, x + 20, ry, w - 40, 37, 9);
      ctx.fillStyle = i % 2 ? PAPER_DIM : '#ffffff'; ctx.fill();
      drawFish(ctx, sp, x + 62, ry + 19, 58, 1, game.t, { wiggle: 0.25 });
      ctx.fillStyle = rarityById[sp.rarity].color;
      ctx.beginPath(); ctx.arc(x + 106, ry + 19, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = INK;
      ctx.font = '700 15.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${sp.name}${fish.trophy ? ' ★' : ''}`, x + 122, ry + 19);
      ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(23,48,60,0.8)';
      const hot = marketMultiplier(save.day, sp.id) >= 1.25 ? ' ★ hot price' : '';
      ctx.fillText(`${fish.cm} cm · ${fish.kg} kg${hot}`, x + 400, ry + 19);
      coinText(ctx, x + w - 190, ry + 19, fish.value, 16);
      ui.button(ctx, x + w - 108, ry + 4, 78, 29, 'Sell', () => game.sellFish(fish), { fontSize: 14 });
    });
    if (rows.length > 9) {
      ctx.fillStyle = 'rgba(23,48,60,0.75)';
      ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`…and ${rows.length - 9} more in the cooler.`, x + 22, y + 148 + 9 * 42 + 14);
    }
    ui.button(ctx, x + w - 300, y + h - 58, 280, 42, `Sell all — ${inventoryValue(save)} coins`,
      () => game.sellAll(), { primary: true, bold: true, disabled: save.inventory.length === 0 });
  }

  if (game.shopTab === 'gear') {
    const groups = [
      ['Rods — cast farther, steer the fight', RODS, 'rodId'],
      ['Lines — survive the surge', LINES, 'lineId'],
      ['Boats & coolers', [...BOATS.slice(1), ...COOLERS.slice(1)], null],
    ];
    let gy = y + 116;
    for (const [title, items, field] of groups) {
      ctx.fillStyle = INK;
      ctx.font = '800 16px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(title, x + 22, gy);
      gy += 14;
      items.forEach((item, i) => {
        const ix = x + 20 + (i % 3) * 292;
        const iy = gy + Math.floor(i / 3) * 86;
        const owned = save.ownedGear.includes(item.id);
        const equipped = field ? save[field] === item.id : (save.boatId === item.id || save.coolerId === item.id);
        roundRect(ctx, ix, iy, 280, 78, 11);
        ctx.fillStyle = equipped ? '#e2f0e6' : '#ffffff'; ctx.fill();
        ctx.strokeStyle = equipped ? ACCENT : 'rgba(23,48,60,0.25)';
        ctx.lineWidth = equipped ? 2.2 : 1.3; ctx.stroke();
        ctx.fillStyle = INK;
        ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(item.name, ix + 12, iy + 18, 190);
        ctx.font = '500 12.5px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = 'rgba(23,48,60,0.78)';
        ctx.fillText(item.blurb, ix + 12, iy + 38, 256);
        const stat = item.cast ? `cast ${item.cast} m · control ×${item.control}`
          : item.strength ? `strength ×${item.strength}`
          : item.capacity ? `holds ${item.capacity} fish` : `boat tier ${item.tier}`;
        ctx.fillText(stat, ix + 12, iy + 56, 160);
        if (equipped) {
          ctx.fillStyle = ACCENT; ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'right'; ctx.fillText('EQUIPPED', ix + 268, iy + 58); ctx.textAlign = 'left';
        } else if (owned) {
          ui.button(ctx, ix + 188, iy + 42, 80, 28, 'Equip', () => game.equipGear(item), { fontSize: 13.5 });
        } else {
          ui.button(ctx, ix + 168, iy + 42, 100, 28, `${item.price} coins`, () => game.buyGear(item),
            { fontSize: 13.5, disabled: save.coins < item.price, primary: save.coins >= item.price });
        }
      });
      gy += Math.ceil(items.length / 3) * 86 + 26;
    }
  }

  if (game.shopTab === 'bait') {
    ctx.fillStyle = INK;
    ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('Bait is eaten per cast. Lures are forever — and pull rarer fish. Tab cycles your equipped bait.', x + 22, y + 122);
    LURES.forEach((lure, i) => {
      const ix = x + 20 + (i % 2) * 438;
      const iy = y + 146 + Math.floor(i / 2) * 104;
      const owned = !lure.consumable && save.ownedLures.includes(lure.id);
      const equipped = save.lureId === lure.id;
      roundRect(ctx, ix, iy, 426, 92, 11);
      ctx.fillStyle = equipped ? '#e2f0e6' : '#ffffff'; ctx.fill();
      ctx.strokeStyle = equipped ? ACCENT : 'rgba(23,48,60,0.25)';
      ctx.lineWidth = equipped ? 2.2 : 1.3; ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = '700 16.5px "Segoe UI", system-ui, sans-serif';
      const count = lure.consumable ? `  ×${save.bait[lure.id] || 0} in pouch` : owned ? '  (owned)' : '  (reusable)';
      ctx.fillText(lure.name + count, ix + 14, iy + 22, 300);
      ctx.font = '500 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(23,48,60,0.8)';
      ctx.fillText(lure.blurb, ix + 14, iy + 46, 398);
      const favs = SPECIES.filter((s) => s.bait.includes(lure.id)).slice(0, 3).map((s) => s.name).join(', ');
      ctx.fillText(`Loved by: ${favs}`, ix + 14, iy + 68, 280);
      if (lure.consumable) {
        ui.button(ctx, ix + 300, iy + 52, 112, 30, `Buy 10 · ${lure.price * 10}c`, () => game.buyBait(lure),
          { fontSize: 13.5, disabled: save.coins < lure.price * 10 });
      } else if (!owned) {
        ui.button(ctx, ix + 300, iy + 52, 112, 30, `${lure.price} coins`, () => game.buyLure(lure),
          { fontSize: 13.5, disabled: save.coins < lure.price, primary: save.coins >= lure.price });
      }
      if (!equipped && (owned || lure.consumable)) {
        ui.button(ctx, ix + 316, iy + 12, 96, 28, 'Equip', () => game.equipLure(lure.id), { fontSize: 13.5 });
      } else if (equipped) {
        ctx.fillStyle = ACCENT; ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'right'; ctx.fillText('EQUIPPED', ix + 412, iy + 22); ctx.textAlign = 'left';
      }
    });
  }
}

export function drawJournal(ctx, ui, game) {
  const { save } = game;
  const x = 120; const y = 56; const w = 1040; const h = 608;
  ctx.fillStyle = 'rgba(10,26,36,0.45)'; ctx.fillRect(0, 0, 1280, 720);
  const known = Object.keys(save.journal).length;
  panel(ctx, x, y, w, h, `📖  Catch Journal — ${known} of ${SPECIES.length} species recorded`);
  closeButton(ctx, ui, x + w - 54, y + 4, game);
  ctx.fillStyle = INK;
  ctx.font = '600 14.5px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`Total caught: ${save.stats.caught} · Biggest: ${save.stats.biggestCm || '—'} cm · Perfect hooks: ${save.stats.perfect} · Earned: ${save.stats.earned} coins`, x + 22, y + 68);
  SPECIES.forEach((sp, i) => {
    const col = i % 4; const row = Math.floor(i / 4);
    const ix = x + 18 + col * 256; const iy = y + 88 + row * 84;
    const entry = save.journal[sp.id];
    roundRect(ctx, ix, iy, 244, 76, 11);
    ctx.fillStyle = entry ? '#ffffff' : 'rgba(23,48,60,0.08)'; ctx.fill();
    ctx.strokeStyle = entry ? rarityById[sp.rarity].color : 'rgba(23,48,60,0.18)';
    ctx.lineWidth = entry ? 2 : 1.2; ctx.stroke();
    drawFish(ctx, sp, ix + 62, iy + 34, 96, 1, game.t + i, { shadow: !entry, wiggle: entry ? 0.5 : 0.15 });
    ctx.fillStyle = entry ? INK : 'rgba(23,48,60,0.55)';
    ctx.font = '700 14.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(entry ? sp.name : '??? undiscovered', ix + 118, iy + 24, 120);
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = rarityById[sp.rarity].color;
    ctx.fillText(rarityById[sp.rarity].label, ix + 118, iy + 43);
    ctx.fillStyle = 'rgba(23,48,60,0.78)';
    ctx.fillText(entry ? `×${entry.count} · best ${entry.bestCm} cm` : sp.spots.map((s) => locationById[s].name.split(' ')[0]).join(' · '), ix + 118, iy + 61, 120);
  });
}

export function drawQuests(ctx, ui, game) {
  const { save } = game;
  const x = 240; const y = 66; const w = 800; const h = 588;
  ctx.fillStyle = 'rgba(10,26,36,0.45)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, x, y, w, h, '★  Quests & Achievements');
  closeButton(ctx, ui, x + w - 54, y + 4, game);
  const { quest, progress, target } = storyProgressOf(save);
  ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Story — the road to the Tidebell', x + 22, y + 72);
  if (quest) {
    roundRect(ctx, x + 20, y + 90, w - 40, 84, 12);
    ctx.fillStyle = '#fff7dd'; ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${quest.title}  (${save.storyIndex + 1} of 10)`, x + 38, y + 114);
    ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(quest.text, x + 38, y + 140, w - 220);
    roundRect(ctx, x + 38, y + 152, 380, 13, 6);
    ctx.fillStyle = '#e3d9b8'; ctx.fill();
    roundRect(ctx, x + 38, y + 152, Math.max(10, 380 * Math.min(1, progress / target)), 13, 6);
    ctx.fillStyle = '#3fae8c'; ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${Math.min(progress, target)} / ${target}`, x + 430, y + 159);
    coinText(ctx, x + w - 170, y + 126, quest.reward, 18);
    ctx.font = '600 12.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(23,48,60,0.75)';
    ctx.fillText('reward', x + w - 168, y + 150);
  } else {
    ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('The Tidebell has rung. Every legend is yours to chase again.', x + 22, y + 116);
  }
  ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText(`Today's quests (day ${save.day})`, x + 22, y + 208);
  save.daily.forEach((d, i) => {
    const ry = y + 228 + i * 52;
    roundRect(ctx, x + 20, ry, w - 40, 44, 10);
    ctx.fillStyle = d.done ? '#e2f0e6' : '#ffffff'; ctx.fill();
    ctx.strokeStyle = 'rgba(23,48,60,0.22)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '700 15.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${d.done ? '✓' : '○'} ${d.text}`, x + 38, ry + 22, 480);
    ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(23,48,60,0.8)';
    ctx.fillText(`${Math.min(d.progress, d.target)} / ${d.target}`, x + w - 240, ry + 22);
    coinText(ctx, x + w - 150, ry + 22, d.reward, 15);
  });
  ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText(`Achievements — ${save.achievements.length} of ${ACHIEVEMENTS.length}`, x + 22, y + 228 + 3 * 52 + 26);
  ACHIEVEMENTS.forEach((a, i) => {
    const col = i % 3; const row = Math.floor(i / 3);
    const ix = x + 20 + col * 258; const iy = y + 228 + 3 * 52 + 44 + row * 40;
    const got = save.achievements.includes(a.id);
    roundRect(ctx, ix, iy, 248, 34, 9);
    ctx.fillStyle = got ? '#fff3cf' : 'rgba(23,48,60,0.07)'; ctx.fill();
    ctx.fillStyle = got ? INK : 'rgba(23,48,60,0.5)';
    ctx.font = '700 13.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${got ? '🏅' : '·'} ${a.name}`, ix + 10, iy + 17, 232);
  });
}

export function drawMap(ctx, ui, game) {
  const { save } = game;
  const x = 110; const y = 62; const w = 1060; const h = 596;
  ctx.fillStyle = 'rgba(10,26,36,0.45)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, x, y, w, h, '🗺  Fishing Spots — where will the day take you?');
  closeButton(ctx, ui, x + w - 54, y + 4, game);
  LOCATIONS.forEach((loc, i) => {
    const col = i % 3; const row = Math.floor(i / 3);
    const ix = x + 20 + col * 346; const iy = y + 64 + row * 262;
    const here = save.locationId === loc.id;
    const travel = canTravel(save, loc);
    roundRect(ctx, ix, iy, 332, 246, 13);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.strokeStyle = here ? ACCENT : 'rgba(23,48,60,0.25)';
    ctx.lineWidth = here ? 3 : 1.4; ctx.stroke();
    // Mini landscape preview in the spot's own palette.
    ctx.save();
    roundRect(ctx, ix + 10, iy + 10, 312, 104, 9);
    ctx.clip();
    const sky = ctx.createLinearGradient(0, iy + 10, 0, iy + 80);
    sky.addColorStop(0, loc.palette.skyTop); sky.addColorStop(1, loc.palette.skyBot);
    ctx.fillStyle = sky; ctx.fillRect(ix + 10, iy + 10, 312, 74);
    ctx.fillStyle = loc.palette.accent;
    ctx.beginPath(); ctx.arc(ix + 262, iy + 42, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = loc.palette.hillFar;
    ctx.beginPath();
    ctx.moveTo(ix + 10, iy + 84);
    for (let px = 0; px <= 312; px += 26) ctx.lineTo(ix + 10 + px, iy + 84 - Math.abs(Math.sin(px * 0.03 + i * 2)) * 30);
    ctx.lineTo(ix + 322, iy + 84); ctx.closePath(); ctx.fill();
    ctx.fillStyle = loc.palette.hillNear;
    ctx.beginPath();
    ctx.moveTo(ix + 10, iy + 92);
    for (let px = 0; px <= 312; px += 26) ctx.lineTo(ix + 10 + px, iy + 92 - Math.abs(Math.cos(px * 0.025 + i)) * 18);
    ctx.lineTo(ix + 322, iy + 92); ctx.closePath(); ctx.fill();
    const wat = ctx.createLinearGradient(0, iy + 84, 0, iy + 114);
    wat.addColorStop(0, loc.palette.waterTop); wat.addColorStop(1, loc.palette.waterBot);
    ctx.fillStyle = wat; ctx.fillRect(ix + 10, iy + 84, 312, 30);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.6;
    for (let r2 = 0; r2 < 3; r2++) {
      ctx.beginPath();
      for (let px = 0; px <= 312; px += 20) {
        const py = iy + 90 + r2 * 9 + Math.sin(px * 0.06 + game.t * 2 + r2) * 1.8;
        if (px === 0) ctx.moveTo(ix + 10 + px, py); else ctx.lineTo(ix + 10 + px, py);
      }
      ctx.stroke();
    }
    const pool = SPECIES.filter((s) => s.spots.includes(loc.id));
    const star = pool[pool.length - 1];
    drawFish(ctx, star, ix + 120, iy + 99, 86, 1, game.t + i * 2, { wiggle: 0.6 });
    ctx.restore();
    ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(loc.name, ix + 14, iy + 134, 300);
    ctx.font = '500 13.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(23,48,60,0.82)';
    ctx.fillText(loc.blurb, ix + 14, iy + 157, 306);
    const pool2 = SPECIES.filter((s) => s.spots.includes(loc.id));
    const knownHere = pool2.filter((s) => save.journal[s.id]).length;
    ctx.fillText(`${pool2.length} species (${knownHere} recorded) · depth ${loc.depth} m`, ix + 14, iy + 180, 306);
    // Rarity dots for the pool.
    let dx = ix + 14;
    const shortLabel = { common: 'Common', uncommon: 'Unc.', rare: 'Rare', epic: 'Epic', legendary: 'Legend' };
    for (const r of RARITIES) {
      const n = pool2.filter((s) => s.rarity === r.id).length;
      if (!n) continue;
      ctx.fillStyle = r.color;
      ctx.beginPath(); ctx.arc(dx + 5, iy + 202, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(23,48,60,0.8)';
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      const text = `${shortLabel[r.id]} ×${n}`;
      ctx.fillText(text, dx + 14, iy + 202);
      dx += 14 + ctx.measureText(text).width + 10;
    }
    if (here) {
      ui.button(ctx, ix + 14, iy + 214, 304, 26, '🎣 You are fishing here', null, { disabled: true, fontSize: 14 });
    } else if (travel.ok) {
      const label = travel.unlockCost ? `Unlock & travel — ${travel.unlockCost} coins` : 'Travel here';
      ui.button(ctx, ix + 14, iy + 214, 304, 26, label, () => game.travelTo(loc), { primary: true, fontSize: 14 });
    } else {
      ui.button(ctx, ix + 14, iy + 214, 304, 26, `🔒 ${travel.reason}`, null, { disabled: true, fontSize: 14 });
    }
  });
}

export function drawSettings(ctx, ui, game) {
  const { save } = game;
  const x = 440; const y = 120; const w = 400; const h = 430;
  ctx.fillStyle = 'rgba(10,26,36,0.45)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, x, y, w, h, '⚙  Settings');
  closeButton(ctx, ui, x + w - 54, y + 4, game);
  const rows = [
    ['Sound effects', save.settings.sound, () => game.toggleSetting('sound')],
    ['Music & ambience', save.settings.music, () => game.toggleSetting('music')],
    ['Screen shake', save.settings.shake, () => game.toggleSetting('shake')],
  ];
  rows.forEach(([label, on, fn], i) => {
    const ry = y + 76 + i * 58;
    ctx.fillStyle = INK;
    ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 26, ry + 18);
    ui.button(ctx, x + w - 126, ry, 100, 38, on ? 'ON' : 'OFF', fn, { primary: on, bold: true });
  });
  const vy = y + 76 + 3 * 58;
  ctx.fillStyle = INK;
  ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Volume', x + 26, vy + 18);
  ui.button(ctx, x + w - 226, vy, 44, 38, '−', () => game.setVolume(Math.max(0, save.settings.volume - 0.1)), { bold: true });
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(save.settings.volume * 100)}%`, x + w - 140, vy + 19);
  ui.button(ctx, x + w - 96, vy, 44, 38, '+', () => game.setVolume(Math.min(1, save.settings.volume + 0.1)), { bold: true });
  ctx.textAlign = 'left';
  ui.button(ctx, x + 26, y + h - 118, w - 52, 42, 'How to play', () => game.openPanel('help'), { bold: true });
  ui.button(ctx, x + 26, y + h - 64, w - 52, 42,
    game.confirmWipe ? 'Really erase everything? Click again' : 'Erase save & start over',
    () => game.wipe(), { bold: true });
}

export function drawHelp(ctx, ui, game) {
  const x = 290; const y = 74; const w = 700; const h = 572;
  ctx.fillStyle = 'rgba(10,26,36,0.5)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, x, y, w, h, '🎣  How to fish the Tidebell way');
  closeButton(ctx, ui, x + w - 54, y + 4, game);
  const lines = [
    ['1 · Aim & cast', 'Move the mouse (or ←/→) to aim. Hold SPACE or the mouse to charge, release to cast. Gold zone = longest cast; far water hides rarer fish.'],
    ['2 · Read the bobber', 'Little dips are nibbles — striking then spooks the fish. Wait for the splash, the bell and the big "!" — that is the real bite.'],
    ['3 · Strike fast', 'Press SPACE the instant it bites. Under a blink is a PERFECT HOOK: bigger fish, bonus XP.'],
    ['4 · Fight fair', 'Hold SPACE to reel, release when it surges. Keep tension in the green: red frays your line until it snaps. Steer with A/D into its runs.'],
    ['5 · Sell & grow', 'Fish keep in your cooler. Sell at the shop (B) — prices drift daily. Buy rods, lines, lures, a boat; unlock new spots on the map (M).'],
    ['6 · Time & weather', 'Species feed at their own hours; rain, fog and storms wake the rare ones. Check the forecast, plan the day, chase the journal (J) and quests (Q).'],
  ];
  lines.forEach(([head, body], i) => {
    const ly = y + 82 + i * 74;
    ctx.fillStyle = ACCENT;
    ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(head, x + 28, ly);
    ctx.fillStyle = INK;
    ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
    // Simple two-line wrap.
    const words = body.split(' ');
    let line = ''; let row = 0;
    for (const word of words) {
      if (ctx.measureText(`${line} ${word}`).width > w - 60 && line) {
        ctx.fillText(line, x + 28, ly + 24 + row * 21);
        line = word; row += 1;
      } else line = line ? `${line} ${word}` : word;
    }
    if (line) ctx.fillText(line, x + 28, ly + 24 + row * 21);
  });
  ui.button(ctx, x + w / 2 - 130, y + h - 58, 260, 42, 'Back to the water', () => game.openPanel(null), { primary: true, bold: true });
}

export function drawTitle(ctx, ui, game, t) {
  ctx.fillStyle = 'rgba(10,26,36,0.34)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '600 19px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('— a quiet lake, twenty-four species, one old bell —', 640, 150);
  ctx.save();
  ctx.shadowColor = 'rgba(10,30,40,0.55)';
  ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 92px Georgia, "Times New Roman", serif';
  ctx.fillText('TIDEBELL', 640, 238);
  ctx.font = '900 54px Georgia, "Times New Roman", serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('A N G L E R S', 640, 302);
  ctx.restore();
  const { save } = game;
  const hasProgress = save.stats.caught > 0 || save.level > 1 || save.coins !== 120;
  ui.button(ctx, 640 - 170, 356, 340, 58, hasProgress ? `▶  Continue — Day ${save.day}, Lv ${save.level}` : '▶  Start fishing',
    () => game.startPlaying(), { primary: true, bold: true, fontSize: 20, radius: 14 });
  ui.button(ctx, 640 - 170, 428, 340, 48, 'How to play', () => game.openPanel('help'), { bold: true, fontSize: 17, radius: 12 });
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '600 15.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Mouse aims · hold & release SPACE to cast · strike on the splash · A/D steers the fight', 640, 528);
  ctx.fillText('Progress saves automatically in your browser.', 640, 554);
}
