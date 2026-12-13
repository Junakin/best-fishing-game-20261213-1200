// Painting the lake: sky and light by the clock, six biomes, layered water,
// the angler and rod, procedural fish for every species shape, and particles
// for splashes, rain, fireflies and rare-catch sparkle. All canvas, no images.

export const W = 1280;
export const H = 720;
export const DOCK_X = 218;

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a, b, t) {
  const A = hexRgb(a); const B = hexRgb(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
export function alpha(hex, a) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

// Light rigs for the four dayparts; the clock blends between neighbours.
const LIGHT = {
  dawn:  { skyTop: '#7d9fd4', skyBot: '#f7c98b', sun: '#ffd9a0', glow: 0.85, dark: 0.12, waterTint: '#e8a87a' },
  day:   { skyTop: null,      skyBot: null,      sun: '#fff3c4', glow: 0.55, dark: 0,    waterTint: '#ffffff' },
  dusk:  { skyTop: '#5a5a9e', skyBot: '#f08a5a', sun: '#ffb27a', glow: 0.95, dark: 0.3,  waterTint: '#e87a5a' },
  night: { skyTop: '#101a38', skyBot: '#2c3d63', sun: '#e8eefc', glow: 0.4,  dark: 0.72, waterTint: '#5a74b8' },
};
export function lightFor(clock) {
  // keyframes: [hour, rig]
  const keys = [[0, 'night'], [4.6, 'night'], [6.4, 'dawn'], [8.6, 'day'], [16.8, 'day'], [18.9, 'dusk'], [20.6, 'night'], [24, 'night']];
  let a = keys[0]; let b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (clock >= keys[i][0] && clock <= keys[i + 1][0]) { a = keys[i]; b = keys[i + 1]; break; }
  }
  const t = b[0] === a[0] ? 0 : (clock - a[0]) / (b[0] - a[0]);
  const A = LIGHT[a[1]]; const B = LIGHT[b[1]];
  const out = {};
  for (const k of ['glow', 'dark']) out[k] = A[k] + (B[k] - A[k]) * t;
  out.sun = mix(A.sun, B.sun, t);
  out.waterTint = mix(A.waterTint, B.waterTint, t);
  out.skyTop = A.skyTop && B.skyTop ? mix(A.skyTop, B.skyTop, t) : (A.skyTop || B.skyTop);
  out.skyBot = A.skyBot && B.skyBot ? mix(A.skyBot, B.skyBot, t) : (A.skyBot || B.skyBot);
  out.skyBlend = A.skyTop && B.skyTop ? 1 : t;
  out.nightAmount = Math.max(0, Math.min(1, (out.dark - 0.25) / 0.47));
  return out;
}

export class Particles {
  constructor() { this.items = []; }
  splash(x, y, big, rng) {
    const n = big ? 46 : 22;
    for (let i = 0; i < n; i++) {
      this.items.push({
        kind: 'drop', x: x + rng.range(-8, 8), y,
        vx: rng.range(-70, 70) * (big ? 1.5 : 1), vy: rng.range(-260, -70) * (big ? 1.25 : 1),
        life: 0, ttl: rng.range(0.4, 0.85), size: rng.range(1.6, 3.6),
      });
    }
    this.items.push({ kind: 'ring', x, y, life: 0, ttl: 1.1, size: big ? 14 : 8 });
    this.items.push({ kind: 'ring', x, y, life: -0.18, ttl: 1.3, size: big ? 8 : 5 });
  }
  sparkle(x, y, color, rng, n = 30) {
    for (let i = 0; i < n; i++) {
      this.items.push({
        kind: 'spark', x, y, vx: rng.range(-130, 130), vy: rng.range(-190, -20),
        life: 0, ttl: rng.range(0.7, 1.5), size: rng.range(2, 4.5), color,
      });
    }
  }
  update(dt) {
    for (const p of this.items) {
      p.life += dt;
      if (p.kind === 'drop' || p.kind === 'spark') {
        p.vy += (p.kind === 'drop' ? 780 : 260) * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
    }
    this.items = this.items.filter((p) => p.life < p.ttl);
  }
  draw(ctx) {
    for (const p of this.items) {
      if (p.life < 0) continue;
      const t = p.life / p.ttl;
      if (p.kind === 'ring') {
        ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - t)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size + t * 64, (p.size + t * 64) * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 1 - t;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - t * 0.5), 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = `rgba(235,248,255,${0.9 * (1 - t)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

// Deterministic scenery scatter per location (trees, reeds, rocks, coral…).
function scatter(seed, n, x0, x1) {
  let a = seed >>> 0;
  const rnd = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
  return Array.from({ length: n }, () => ({ x: x0 + rnd() * (x1 - x0), s: 0.6 + rnd() * 0.9, v: rnd() }));
}
const SCATTER = {};
function sceneryFor(locationId) {
  if (!SCATTER[locationId]) {
    const seed = [...locationId].reduce((s, c) => s * 31 + c.charCodeAt(0), 7);
    SCATTER[locationId] = {
      far: scatter(seed, 26, -40, W + 40),
      near: scatter(seed * 3 + 1, 34, -20, W + 20),
      stars: scatter(seed * 7 + 2, 130, 0, W),
      reeds: scatter(seed * 5 + 3, 60, 330, W),
      lilies: scatter(seed * 11 + 4, 16, 380, W - 60),
    };
  }
  return SCATTER[locationId];
}

function hillPath(ctx, baseY, amp, seed, t) {
  ctx.beginPath();
  ctx.moveTo(-20, baseY + 90);
  for (let x = -20; x <= W + 20; x += 40) {
    const y = baseY - Math.abs(Math.sin(x * 0.004 + seed)) * amp - Math.sin(x * 0.013 + seed * 2) * amp * 0.32;
    ctx.lineTo(x, y + Math.sin(t * 0.05 + x * 0.002) * 0.4);
  }
  ctx.lineTo(W + 20, baseY + 90);
  ctx.closePath();
}

function drawTree(ctx, x, y, s, color, kind) {
  ctx.fillStyle = color;
  if (kind === 'pine') {
    ctx.fillRect(x - 2 * s, y - 16 * s, 4 * s, 16 * s);
    for (let i = 0; i < 3; i++) {
      const wdt = (26 - i * 6) * s; const yy = y - 14 * s - i * 15 * s;
      ctx.beginPath(); ctx.moveTo(x - wdt / 2, yy); ctx.lineTo(x + wdt / 2, yy); ctx.lineTo(x, yy - 22 * s); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'palm' || kind === 'mangrove') {
    ctx.strokeStyle = color; ctx.lineWidth = 4 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 8 * s, y - 30 * s, x + 16 * s, y - 52 * s); ctx.stroke();
    ctx.lineWidth = 3 * s;
    for (let i = 0; i < 6; i++) {
      const a = -0.4 - i * 0.42;
      ctx.beginPath(); ctx.moveTo(x + 16 * s, y - 52 * s);
      ctx.quadraticCurveTo(x + 16 * s + Math.cos(a) * 26 * s, y - 52 * s + Math.sin(a) * 20 * s - 8 * s,
        x + 16 * s + Math.cos(a) * 40 * s, y - 52 * s + Math.sin(a) * 26 * s + 8 * s);
      ctx.stroke();
    }
    if (kind === 'mangrove') { // root stilts
      ctx.lineWidth = 2.4 * s;
      for (const dx of [-14, -6, 4, 12]) {
        ctx.beginPath(); ctx.moveTo(x, y - 12 * s); ctx.lineTo(x + dx * s, y + 8 * s); ctx.stroke();
      }
    }
  } else { // round willow-ish canopy
    ctx.fillRect(x - 2.5 * s, y - 26 * s, 5 * s, 26 * s);
    ctx.beginPath();
    ctx.arc(x, y - 42 * s, 24 * s, 0, Math.PI * 2);
    ctx.arc(x - 18 * s, y - 30 * s, 16 * s, 0, Math.PI * 2);
    ctx.arc(x + 18 * s, y - 30 * s, 17 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawSky(ctx, save, location, light, t) {
  const pal = location.palette;
  const top = light.skyTop ? mix(pal.skyTop, light.skyTop, light.skyBlend) : pal.skyTop;
  const bot = light.skyBot ? mix(pal.skyBot, light.skyBot, light.skyBlend) : pal.skyBot;
  const grad = ctx.createLinearGradient(0, 0, 0, location.waterY);
  grad.addColorStop(0, top); grad.addColorStop(1, bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, location.waterY + 2);

  const sc = sceneryFor(location.id);
  if (light.nightAmount > 0.05) {
    ctx.fillStyle = '#ffffff';
    for (const s of sc.stars) {
      ctx.globalAlpha = light.nightAmount * (0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + s.v * 20)));
      ctx.fillRect(s.x, s.v * 300, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // Sun or moon rides an arc across the day.
  const clock = save.clock;
  const isDayArc = clock >= 5.2 && clock <= 20.2;
  const frac = isDayArc ? (clock - 5.2) / 15 : ((clock + 24 - 20.2) % 24) / 9;
  const sx = 130 + frac * (W - 260);
  const sy = location.waterY - 60 - Math.sin(Math.min(1, frac) * Math.PI) * 300;
  const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 190);
  glow.addColorStop(0, alpha('#ffffff', 0.0));
  glow.addColorStop(0.12, light.sun.startsWith('#') ? alpha(light.sun, 0.5 * light.glow) : 'rgba(255,220,160,0.35)');
  glow.addColorStop(1, 'rgba(255,220,160,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 200, sy - 200, 400, 400);
  ctx.fillStyle = light.sun;
  ctx.beginPath(); ctx.arc(sx, sy, isDayArc ? 30 : 24, 0, Math.PI * 2); ctx.fill();
  if (!isDayArc) { // crescent shadow, tinted like the sky around it
    ctx.fillStyle = mix('#2c3d63', '#101a38', 0.55);
    ctx.beginPath(); ctx.arc(sx + 9, sy - 5, 20, 0, Math.PI * 2); ctx.fill();
  }

  // Clouds drift; storm clouds darken and lower.
  const storm = save.weatherId === 'storm';
  const cloudy = ['cloudy', 'rain', 'storm', 'fog'].includes(save.weatherId);
  const cloudBase = storm ? '#464e60' : mix('#ffffff', '#3a4a6e', light.dark * 0.85);
  const cloudColor = cloudBase.startsWith('rgb')
    ? cloudBase.replace('rgb', 'rgba').replace(')', `,${cloudy ? 0.9 : 0.74})`)
    : alpha(cloudBase, 0.92);
  ctx.fillStyle = cloudColor;
  const cloudCount = storm ? 9 : cloudy ? 7 : 4;
  for (let i = 0; i < cloudCount; i++) {
    const cx = ((i * 263 + t * (6 + i * 1.7)) % (W + 360)) - 180;
    const cy = 52 + (i % 4) * 44 + (storm ? 26 : 0);
    const s = 0.8 + (i % 3) * 0.35;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74 * s, 24 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 44 * s, cy + 8 * s, 48 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 48 * s, cy + 7 * s, 52 * s, 19 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Birds by day, bats-ish silhouettes at dusk.
  if (light.dark < 0.45 && save.weatherId !== 'storm') {
    ctx.strokeStyle = `rgba(40,50,60,${0.65 - light.dark})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const bx = ((i * 331 + t * 26) % (W + 200)) - 100;
      const by = 96 + (i % 3) * 36 + Math.sin(t * 2 + i * 2) * 6;
      const flap = Math.sin(t * 9 + i * 1.7) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 11, by - flap); ctx.quadraticCurveTo(bx - 4, by + 3, bx, by);
      ctx.quadraticCurveTo(bx + 4, by + 3, bx + 11, by - flap);
      ctx.stroke();
    }
  }
  return { sunX: sx, sunY: sy };
}

export function drawLand(ctx, save, location, light, t) {
  const pal = location.palette;
  const wy = location.waterY;
  const sc = sceneryFor(location.id);
  const treeKind = { pond: 'round', marsh: 'round', quarry: 'pine', coral: 'palm', mangrove: 'mangrove', caldera: 'pine' }[location.id];

  ctx.fillStyle = mix(pal.hillFar, '#1c2a44', light.dark * 0.75);
  hillPath(ctx, wy - 96, 86, location.id.length * 1.7, t); ctx.fill();
  for (const tr of sc.far) {
    if (tr.v < 0.45) continue;
    const y = wy - 84 - Math.abs(Math.sin(tr.x * 0.004 + location.id.length * 1.7)) * 60;
    drawTree(ctx, tr.x, y + 16, tr.s * 0.62, mix(pal.hillFar, '#16233a', 0.25 + light.dark * 0.6), treeKind);
  }
  ctx.fillStyle = mix(pal.hillNear, '#14203a', light.dark * 0.78);
  hillPath(ctx, wy - 34, 46, location.id.length * 3.1 + 2, t); ctx.fill();
  for (const tr of sc.near) {
    if (tr.v < 0.35) continue;
    const y = wy - 26 - Math.abs(Math.sin(tr.x * 0.004 + location.id.length * 3.1 + 2)) * 34;
    drawTree(ctx, tr.x, y + 14, tr.s * 0.95, mix(pal.hillNear, '#101c30', 0.3 + light.dark * 0.6), treeKind);
  }
  if (location.id === 'caldera') { // ember glow vents on the rim
    for (let i = 0; i < 7; i++) {
      const x = 180 + i * 160 + Math.sin(i * 7) * 30;
      const y = wy - 92 - Math.abs(Math.sin(x * 0.004 + 12.4)) * 70;
      const g = ctx.createRadialGradient(x, y, 1, x, y, 26);
      g.addColorStop(0, 'rgba(255,140,60,0.8)'); g.addColorStop(1, 'rgba(255,80,30,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 28, y - 28, 56, 56);
    }
  }
  // Shoreline strip the dock stands on.
  ctx.fillStyle = mix(pal.land, '#101c2c', light.dark * 0.7);
  ctx.beginPath();
  ctx.moveTo(0, wy - 6);
  ctx.quadraticCurveTo(180, wy - 16, 330, wy + 4);
  ctx.lineTo(330, wy + 26); ctx.lineTo(0, wy + 26);
  ctx.closePath(); ctx.fill();
}

export function drawWater(ctx, save, location, light, t, sunX) {
  const pal = location.palette;
  const wy = location.waterY;
  const grad = ctx.createLinearGradient(0, wy, 0, H);
  grad.addColorStop(0, mix(pal.waterTop, '#0e1e3a', light.dark * 0.55));
  grad.addColorStop(1, mix(pal.waterBot, '#060f22', light.dark * 0.6));
  ctx.fillStyle = grad;
  ctx.fillRect(0, wy, W, H - wy);

  // Sun/moon glitter path.
  const glitter = ctx.createLinearGradient(sunX - 90, 0, sunX + 90, 0);
  glitter.addColorStop(0, 'rgba(255,235,190,0)');
  glitter.addColorStop(0.5, `rgba(255,235,190,${0.16 * light.glow + 0.05})`);
  glitter.addColorStop(1, 'rgba(255,235,190,0)');
  ctx.fillStyle = glitter;
  ctx.fillRect(sunX - 90, wy, 180, H - wy);

  // Layered wave strokes, faster and taller in a storm.
  const rough = save.weatherId === 'storm' ? 2.2 : save.weatherId === 'rain' ? 1.4 : 1;
  for (let row = 0; row < 9; row++) {
    const y = wy + 12 + row * ((H - wy - 16) / 9);
    ctx.strokeStyle = `rgba(255,255,255,${0.16 - row * 0.012})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 26) {
      const yy = y + Math.sin(x * 0.02 + t * (1.6 + row * 0.22) * rough + row * 1.9) * (2.2 + row * 0.35) * rough;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Sparkle flecks.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 42; i++) {
    const x = (i * 173 + Math.sin(t * 0.7 + i) * 30 + W) % W;
    const y = wy + 8 + ((i * 67) % (H - wy - 24));
    const tw = Math.abs(Math.sin(t * 2.2 + i * 2.7));
    if (tw > 0.72) ctx.fillRect(x, y, 7 * tw, 1.8);
  }

  const sc = sceneryFor(location.id);
  if (location.id === 'pond' || location.id === 'marsh' || location.id === 'mangrove') {
    // Lily pads with the odd flower.
    for (const pad of sc.lilies) {
      const y = wy + 26 + pad.v * (H - wy - 70);
      const bob = Math.sin(t * 1.3 + pad.x) * 1.6;
      ctx.fillStyle = mix('#4a8a52', '#0e2438', light.dark * 0.6);
      ctx.beginPath(); ctx.ellipse(pad.x, y + bob, 17 * pad.s, 5.5 * pad.s, 0, 0.35, Math.PI * 2 - 0.35); ctx.fill();
      if (pad.v > 0.78) {
        ctx.fillStyle = '#f2a8c4';
        ctx.beginPath(); ctx.arc(pad.x + 6, y + bob - 4, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f7d774';
        ctx.beginPath(); ctx.arc(pad.x + 6, y + bob - 4, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Reeds along the far bank.
    ctx.strokeStyle = mix('#4d7a44', '#0d2036', light.dark * 0.6);
    ctx.lineWidth = 2.4;
    for (const reed of sc.reeds) {
      if (reed.v < 0.4) continue;
      const sway = Math.sin(t * 1.5 + reed.x * 0.05) * 3;
      ctx.beginPath();
      ctx.moveTo(reed.x, wy + 8);
      ctx.quadraticCurveTo(reed.x + sway, wy - 22 * reed.s, reed.x + sway * 1.8, wy - 40 * reed.s);
      ctx.stroke();
      if (reed.v > 0.8) { ctx.fillStyle = '#7a5a3a'; ctx.fillRect(reed.x + sway * 1.8 - 2, wy - 48 * reed.s, 4, 12 * reed.s); }
    }
  }
  if (location.id === 'coral') { // reef shadows under the shallows
    for (let i = 0; i < 12; i++) {
      const x = 380 + i * 78 + Math.sin(i * 9) * 22;
      const y = H - 26 - (i % 3) * 16;
      ctx.fillStyle = `rgba(255,${120 + (i % 4) * 26},110,${0.34 - light.dark * 0.2})`;
      ctx.beginPath(); ctx.ellipse(x, y, 30, 13, 0, Math.PI, 0); ctx.fill();
      ctx.fillRect(x - 3, y - 22, 6, 22);
      ctx.fillRect(x - 14, y - 15, 5, 15);
      ctx.fillRect(x + 10, y - 17, 5, 17);
    }
  }
}

// Procedural fish: silhouette by shape family, colours from the species card.
export function drawFish(ctx, species, x, y, length, dir, t, opts = {}) {
  const { shadow = false, wiggle = 1, alpha: a = 1 } = opts;
  const L = length;
  const bodyH = { dart: 0.26, perch: 0.42, cat: 0.34, carp: 0.4, deep: 0.58, bass: 0.4, pike: 0.24, trout: 0.34, sturgeon: 0.3, eel: 0.16, ray: 0.5 }[species.shape] || 0.36;
  const Hh = L * bodyH;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = a;
  const tailSwing = Math.sin(t * 9) * 0.16 * wiggle;
  const body = shadow ? 'rgba(10,26,34,0.55)' : species.body;
  const belly = shadow ? 'rgba(10,26,34,0.4)' : species.belly;
  const fin = shadow ? 'rgba(10,26,34,0.5)' : species.fin;

  if (species.shape === 'ray') {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.quadraticCurveTo(0, -Hh * (0.9 + Math.sin(t * 5) * 0.14 * wiggle), -L * 0.42, -Hh * 0.2);
    ctx.quadraticCurveTo(-L * 0.2, Hh * 0.5, L * 0.5, 0);
    ctx.fill();
    ctx.strokeStyle = fin; ctx.lineWidth = Math.max(2, L * 0.03); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-L * 0.42, -Hh * 0.1);
    ctx.quadraticCurveTo(-L * 0.8, Hh * 0.3 + Math.sin(t * 5) * 6, -L * 1.05, Hh * 0.55);
    ctx.stroke();
  } else if (species.shape === 'eel') {
    ctx.strokeStyle = body; ctx.lineCap = 'round';
    ctx.lineWidth = Hh;
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const px = L * 0.5 - (i / 10) * L;
      const py = Math.sin(t * 7 - i * 0.85) * Hh * 0.85 * wiggle * (i / 10);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = belly;
    ctx.beginPath(); ctx.ellipse(L * 0.46, 2, L * 0.09, Hh * 0.34, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    // Tail fin.
    ctx.fillStyle = fin;
    ctx.save();
    ctx.translate(-L * 0.44, 0);
    ctx.rotate(tailSwing);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-L * 0.24, -Hh * 0.62);
    ctx.quadraticCurveTo(-L * 0.16, 0, -L * 0.24, Hh * 0.62);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    // Body.
    const grad = ctx.createLinearGradient(0, -Hh / 2, 0, Hh / 2);
    grad.addColorStop(0, body); grad.addColorStop(0.62, body); grad.addColorStop(1, belly);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.quadraticCurveTo(L * 0.28, -Hh * 0.58, -L * 0.05, -Hh * 0.5);
    ctx.quadraticCurveTo(-L * 0.36, -Hh * 0.4, -L * 0.46, 0);
    ctx.quadraticCurveTo(-L * 0.36, Hh * 0.42, -L * 0.05, Hh * 0.5);
    ctx.quadraticCurveTo(L * 0.28, Hh * 0.56, L * 0.5, 0);
    ctx.fill();
    // Dorsal + pectoral fins.
    ctx.fillStyle = fin;
    ctx.beginPath();
    ctx.moveTo(L * 0.08, -Hh * 0.48);
    ctx.quadraticCurveTo(-L * 0.08, -Hh * 0.92, -L * 0.26, -Hh * 0.44);
    ctx.closePath(); ctx.fill();
    ctx.save();
    ctx.translate(L * 0.16, Hh * 0.22);
    ctx.rotate(0.6 + Math.sin(t * 9) * 0.25 * wiggle);
    ctx.beginPath(); ctx.ellipse(0, Hh * 0.2, L * 0.05, Hh * 0.3, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (!shadow) {
      // Scale arcs + lateral stripe.
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = Math.max(1, L * 0.012);
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(L * (0.22 - i * 0.15), 0, Hh * 0.42, -1.1, 1.1);
        ctx.stroke();
      }
      ctx.strokeStyle = fin;
      ctx.globalAlpha = a * 0.55;
      ctx.beginPath(); ctx.moveTo(L * 0.42, -Hh * 0.06); ctx.quadraticCurveTo(0, Hh * 0.05, -L * 0.44, 0); ctx.stroke();
      ctx.globalAlpha = a;
      if (species.shape === 'cat') { // whiskers
        ctx.strokeStyle = belly; ctx.lineWidth = Math.max(1.2, L * 0.014);
        for (const s of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(L * 0.46, Hh * 0.1);
          ctx.quadraticCurveTo(L * 0.66, Hh * (0.1 + 0.24 * s), L * 0.8, Hh * (0.05 + 0.4 * s));
          ctx.stroke();
        }
      }
      if (species.id === 'lanternfish' || species.id === 'mooneel') { // glow lure dots
        ctx.fillStyle = '#ffe89a';
        for (let i = 0; i < 5; i++) {
          ctx.beginPath(); ctx.arc(L * (0.3 - i * 0.16), Hh * 0.28, Math.max(1.6, L * 0.022), 0, Math.PI * 2); ctx.fill();
        }
      }
      // Eye + gill.
      ctx.fillStyle = '#12202a';
      ctx.beginPath(); ctx.arc(L * 0.34, -Hh * 0.14, Math.max(2, L * 0.032), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(L * 0.35, -Hh * 0.18, Math.max(0.9, L * 0.013), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = Math.max(1.2, L * 0.014);
      ctx.beginPath(); ctx.arc(L * 0.26, 0, Hh * 0.4, -1.2, 1.2); ctx.stroke();
    }
  }
  ctx.restore();
}

// Dock, boat and the angler. rodAngle/rodBend animate the cast and the fight;
// returns the rod tip so the line can be drawn to the bobber or fish.
export function drawAngler(ctx, location, light, t, pose) {
  const wy = location.waterY;
  const dockY = wy - 14;
  // Dock planks + posts (or the boat hull at boat spots).
  ctx.fillStyle = mix('#8a6a48', '#14203a', light.dark * 0.6);
  if (location.boat > 0) {
    ctx.beginPath();
    ctx.moveTo(96, wy + 6); ctx.lineTo(330, wy + 6); ctx.lineTo(296, wy + 42); ctx.lineTo(140, wy + 42);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = mix('#a37f56', '#1a2a44', light.dark * 0.6);
    ctx.fillRect(96, wy - 2, 234, 10);
    ctx.fillStyle = mix('#6d5136', '#101c30', light.dark * 0.6);
    ctx.fillRect(150, wy + 14, 130, 6);
  } else {
    for (let i = 0; i < 7; i++) ctx.fillRect(58 + i * 42, dockY, 38, 9);
    ctx.fillStyle = mix('#6d5136', '#101c30', light.dark * 0.6);
    for (const px of [84, 196, 308]) ctx.fillRect(px, dockY + 6, 11, 54);
  }
  // Tackle box + bucket of the day's catch beside the angler.
  ctx.fillStyle = '#b84a3e';
  ctx.fillRect(112, dockY - 22, 44, 22);
  ctx.fillStyle = '#8f362c';
  ctx.fillRect(112, dockY - 26, 44, 7);
  ctx.fillStyle = '#d8dde2';
  ctx.fillRect(128, dockY - 32, 12, 7);
  ctx.fillStyle = mix('#5d7d94', '#16263e', light.dark * 0.5);
  ctx.beginPath();
  ctx.moveTo(258, dockY - 26); ctx.lineTo(292, dockY - 26); ctx.lineTo(287, dockY); ctx.lineTo(263, dockY);
  ctx.closePath(); ctx.fill();
  if (pose.bucketFish > 0) { // a tail sticking out of the bucket
    ctx.fillStyle = '#7fae5a';
    ctx.save(); ctx.translate(276, dockY - 28); ctx.rotate(-0.5 + Math.sin(t * 6) * 0.14);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-12, -16); ctx.lineTo(4, -18); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  const ax = DOCK_X;
  const ay = dockY; // feet
  const lean = pose.lean || 0;
  const hipY = ay - 52;
  const shoulderX = ax + lean * 16;
  const shoulderY = ay - 96;
  // Legs + boots.
  ctx.strokeStyle = '#3d4a63'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax - 4, hipY); ctx.lineTo(ax - 12, ay - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax + 6, hipY); ctx.lineTo(ax + 20, ay - 4); ctx.stroke();
  ctx.fillStyle = '#2c3444';
  ctx.fillRect(ax - 24, ay - 8, 22, 8);
  ctx.fillRect(ax + 12, ay - 8, 24, 8);
  // Jacket torso.
  ctx.strokeStyle = '#2e7d74'; ctx.lineWidth = 25;
  ctx.beginPath(); ctx.moveTo(ax + 1, hipY + 4); ctx.lineTo(shoulderX, shoulderY + 8); ctx.stroke();
  ctx.strokeStyle = '#f2b04a'; ctx.lineWidth = 5; // vest stripe
  ctx.beginPath(); ctx.moveTo(ax + 3, hipY - 12); ctx.lineTo(shoulderX + 2, shoulderY + 22); ctx.stroke();
  // Head + hat.
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(shoulderX + 3, shoulderY - 16, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c9a24a';
  ctx.beginPath(); ctx.ellipse(shoulderX + 3, shoulderY - 26, 27, 7, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(shoulderX + 3, shoulderY - 27, 15, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#8a6a2a';
  ctx.fillRect(shoulderX - 12, shoulderY - 30, 30, 5);
  // Arms to the rod grip.
  const gripX = shoulderX + 34 + lean * 10;
  const gripY = shoulderY + 26;
  ctx.strokeStyle = '#2e7d74'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(shoulderX, shoulderY + 10); ctx.quadraticCurveTo(shoulderX + 22, shoulderY + 30, gripX, gripY); ctx.stroke();
  ctx.strokeStyle = '#276a62';
  ctx.beginPath(); ctx.moveTo(shoulderX - 2, shoulderY + 14); ctx.quadraticCurveTo(shoulderX + 14, shoulderY + 42, gripX - 12, gripY + 12); ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(gripX, gripY, 6, 0, Math.PI * 2); ctx.fill();

  // Rod: a tapered curve from grip to tip, bent by pose.rodBend (0..1).
  const rodLen = 218;
  const ang = pose.rodAngle;
  const tipX = gripX + Math.cos(ang) * rodLen;
  const tipY = gripY + Math.sin(ang) * rodLen + pose.rodBend * 58;
  const midX = gripX + Math.cos(ang) * rodLen * 0.55;
  const midY = gripY + Math.sin(ang) * rodLen * 0.55 + pose.rodBend * 20;
  ctx.strokeStyle = '#4a3826'; ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(gripX - Math.cos(ang) * 26, gripY - Math.sin(ang) * 26 + 6);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY); ctx.stroke();
  ctx.strokeStyle = '#7a5c38'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(midX, midY); ctx.quadraticCurveTo((midX + tipX) / 2, (midY + tipY) / 2 + pose.rodBend * 8, tipX, tipY); ctx.stroke();
  // Reel.
  ctx.fillStyle = '#c9ced6';
  ctx.beginPath(); ctx.arc(gripX - 4, gripY + 13, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d6672';
  ctx.beginPath(); ctx.arc(gripX - 4, gripY + 13, 4.5, 0, Math.PI * 2); ctx.fill();
  if (pose.reeling) {
    const ra = t * 14;
    ctx.strokeStyle = '#5d6672'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(gripX - 4, gripY + 13);
    ctx.lineTo(gripX - 4 + Math.cos(ra) * 13, gripY + 13 + Math.sin(ra) * 13); ctx.stroke();
  }
  return { tipX, tipY, gripX, gripY };
}

// Weather overlays drawn over the whole frame.
export function drawWeather(ctx, save, location, light, t, rng) {
  const wy = location.waterY;
  if (save.weatherId === 'rain' || save.weatherId === 'storm') {
    const storm = save.weatherId === 'storm';
    ctx.strokeStyle = storm ? 'rgba(200,220,240,0.55)' : 'rgba(200,220,240,0.42)';
    ctx.lineWidth = 1.6;
    const slant = storm ? 14 : 6;
    ctx.beginPath();
    for (let i = 0; i < (storm ? 190 : 120); i++) {
      const x = (i * 97 + t * (storm ? 620 : 420)) % (W + 120) - 60;
      const y = (i * 61 + t * (storm ? 980 : 760)) % H;
      ctx.moveTo(x, y); ctx.lineTo(x - slant, y + (storm ? 30 : 22));
    }
    ctx.stroke();
    // Rain rings on the water.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 26; i++) {
      const x = (i * 211 + Math.floor(t * 3) * 37) % W;
      const y = wy + 10 + ((i * 83) % (H - wy - 30));
      const r = 3 + ((t * 22 + i * 7) % 9);
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (storm && Math.sin(t * 0.7) > 0.996) { // lightning flash frames
      ctx.fillStyle = 'rgba(230,238,255,0.4)';
      ctx.fillRect(0, 0, W, H);
    }
  }
  if (save.weatherId === 'fog') {
    for (let i = 0; i < 5; i++) {
      const y = wy - 90 + i * 52;
      const xoff = Math.sin(t * 0.14 + i * 2.1) * 90;
      const g = ctx.createLinearGradient(0, y - 34, 0, y + 34);
      g.addColorStop(0, 'rgba(232,240,244,0)');
      g.addColorStop(0.5, `rgba(232,240,244,${0.34 - i * 0.03})`);
      g.addColorStop(1, 'rgba(232,240,244,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-100 + xoff, y - 34, W + 200, 68);
    }
  }
  if (light.nightAmount > 0.35 && (location.id === 'mangrove' || location.id === 'pond')) {
    for (let i = 0; i < 34; i++) {
      const x = (i * 149 + Math.sin(t * 0.6 + i * 1.9) * 46 + W) % W;
      const y = wy - 30 - ((i * 53) % 150) + Math.cos(t * 0.9 + i) * 14;
      const glowA = light.nightAmount * Math.max(0, Math.sin(t * 2.4 + i * 2.2));
      if (glowA <= 0.03) continue;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 13);
      g.addColorStop(0, `rgba(255,240,160,${0.85 * glowA})`);
      g.addColorStop(1, 'rgba(255,240,160,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 14, y - 14, 28, 28);
    }
  }
  // Night vignette.
  if (light.dark > 0.04) {
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    v.addColorStop(0, 'rgba(6,10,26,0)');
    v.addColorStop(1, `rgba(6,10,26,${light.dark * 0.5})`);
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
  }
}
