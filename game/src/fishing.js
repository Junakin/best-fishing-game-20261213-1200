// The cast-to-catch simulation: aiming, the flying bobber, nibbles you must
// read (strike at a fake and the fish spooks), the bite window, and the reel
// fight where tension, steering and the fish's own runs decide the catch.

import { SPECIES, rarityById, speciesById, weatherById } from './data.js';
import { fishValue, lineOf, locationOf, lureOf, rodOf } from './state.js';

export const PHASE = {
  IDLE: 'idle', AIM: 'aim', CHARGE: 'charge', FLYING: 'flying',
  WAITING: 'waiting', BITE: 'bite', REELING: 'reeling', CAUGHT: 'caught',
};

export function isNight(clock) { return clock >= 21 || clock < 4; }
export function timeLabel(clock) {
  const h = Math.floor(clock) % 24;
  const m = Math.floor((clock % 1) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
export function daypart(clock) {
  if (clock >= 5 && clock < 8) return 'dawn';
  if (clock >= 8 && clock < 17) return 'day';
  if (clock >= 17 && clock < 20.5) return 'dusk';
  return 'night';
}

function hourInWindow(clock, [from, to]) {
  if (from <= to) return clock >= from && clock <= to;
  return clock >= from || clock <= to;
}

// Which species takes the bait: location pool first, then rarity weight bent
// by lure luck, weather, the species' feeding hours and its favourite bait.
export function pickSpecies(save, rng, castDistance) {
  const lure = lureOf(save);
  const weather = weatherById[save.weatherId];
  const luck = lure.luck + weather.luck + Math.min(0.12, save.level * 0.008)
    + Math.max(0, (castDistance - 30)) * 0.004; // farther casts reach rarer water
  const pairs = [];
  for (const sp of SPECIES) {
    if (!sp.spots.includes(save.locationId)) continue;
    let w = rarityById[sp.rarity].weight;
    const rarityIndex = ['common', 'uncommon', 'rare', 'epic', 'legendary'].indexOf(sp.rarity);
    w *= Math.pow(1 + luck * 6, rarityIndex);
    if (sp.bait.includes(lure.id)) w *= 2.6;
    if (hourInWindow(save.clock, sp.hours)) w *= 1.9; else w *= 0.45;
    if (sp.weather.includes(save.weatherId)) w *= 1.8;
    pairs.push([sp, w]);
  }
  return rng.weighted(pairs);
}

export function rollFish(save, rng, species) {
  const frac = Math.pow(rng.bell(), 1.25);
  const cm = Math.round((species.minCm + frac * (species.maxCm - species.minCm)) * 10) / 10;
  const trophy = frac > 0.9;
  const kg = Math.round(Math.pow(cm / 38, 2.6) * 10) / 10;
  const value = Math.round(fishValue(species, cm, save.day) * (trophy ? 2 : 1));
  return { speciesId: species.id, cm, kg, value, trophy };
}

export class FishingSim {
  constructor(save, rng, events) {
    this.save = save;
    this.rng = rng;
    this.events = events; // { onSplash(x,y,big), onBite(), onNibble(), onCatch(fish,ctx), onEscape(why), onSnap() }
    this.phase = PHASE.IDLE;
    this.aimAngle = -0.72;      // radians from horizontal, negative = up
    this.power = 0;             // 0..100 while charging
    this.powerDir = 1;
    this.bobber = { x: 0, y: 0, vx: 0, vy: 0 };
    this.castDistance = 0;      // metres from the dock
    this.waitTimer = 0;
    this.nibbleTimer = 0;
    this.nibbling = 0;          // seconds of fake-bite animation left
    this.biteTimer = 0;
    this.pendingSpecies = null;
    this.fishShadow = { x: 0, y: 0, dir: 1, visible: false };
    this.fight = null;
    this.message = '';
    this.messageTimer = 0;
    this.lastCatch = null;
  }

  get busy() { return ![PHASE.IDLE, PHASE.AIM].includes(this.phase); }

  say(text, seconds = 2.6) { this.message = text; this.messageTimer = seconds; }

  startAim() { if (this.phase === PHASE.IDLE) this.phase = PHASE.AIM; }
  cancelAim() { if (this.phase === PHASE.AIM || this.phase === PHASE.CHARGE) this.phase = PHASE.IDLE; }

  startCharge() {
    if (this.phase !== PHASE.AIM) return false;
    const lure = lureOf(this.save);
    if (lure.consumable && (this.save.bait[lure.id] || 0) <= 0) {
      this.say(`Out of ${lure.name}! Buy more at the shop (B).`);
      return false;
    }
    this.phase = PHASE.CHARGE;
    this.power = 0;
    this.powerDir = 1;
    return true;
  }

  releaseCast(originX, originY) {
    if (this.phase !== PHASE.CHARGE) return;
    const rod = rodOf(this.save);
    const lure = lureOf(this.save);
    if (lure.consumable) this.save.bait[lure.id] -= 1;
    this.save.stats.casts += 1;
    // Power maps to distance; angle shapes the arc. Sweet spot near 78%.
    const sweet = 1 - Math.abs(this.power - 78) / 160;
    this.castDistance = Math.max(6, rod.cast * (0.25 + 0.75 * (this.power / 100)) * sweet);
    const speed = 330 + this.power * 5.4;
    this.bobber = {
      x: originX, y: originY,
      vx: Math.cos(this.aimAngle) * speed,
      vy: Math.sin(this.aimAngle) * speed,
    };
    this.phase = PHASE.FLYING;
    this.events.onCast?.();
  }

  // The one button: hook during a bite, spook during a nibble, reel while fighting.
  pressAction() {
    if (this.phase === PHASE.WAITING) {
      if (this.nibbling > 0) {
        this.say('Too soon — that was only a nibble. It spooked!');
        this.events.onSpook?.(this.bobber.x);
        this.resetToIdle();
      } else {
        this.say('Nothing there yet. Wait for the splash and the bell.');
      }
      return;
    }
    if (this.phase === PHASE.BITE) {
      const perfect = this.biteTimer > 0.55;
      this.beginFight(perfect);
    }
  }

  beginFight(perfect) {
    const species = this.pendingSpecies;
    const rarityIndex = ['common', 'uncommon', 'rare', 'epic', 'legendary'].indexOf(species.rarity);
    const sizeFrac = this.rng.bell();
    this.fight = {
      species,
      perfect,
      distance: Math.max(10, this.castDistance * 0.92),
      tension: 34,
      strain: 0,
      stamina: 46 + rarityIndex * 30 + sizeFrac * 26,
      maxStamina: 46 + rarityIndex * 30 + sizeFrac * 26,
      power: 0.55 + rarityIndex * 0.34 + sizeFrac * 0.3,
      mode: 'calm',           // calm | run | surge | rest
      modeTimer: this.rng.range(0.8, 1.6),
      fishDir: this.rng.chance(0.5) ? -1 : 1,
      fishX: this.bobber.x,
      fishDepth: 60 + rarityIndex * 22,
      jumpTimer: 0,
      jumpPhase: 0,
      reelHeld: false,
      steer: 0,
      hookQuality: perfect ? 'PERFECT HOOK!' : 'Hooked!',
    };
    this.phase = PHASE.REELING;
    this.events.onHook?.(perfect, this.bobber.x);
    this.say(perfect ? 'PERFECT HOOK! Reel with SPACE, steer with A/D.' : 'Hooked! Keep the tension in the green.', 3);
  }

  resetToIdle() {
    this.phase = PHASE.IDLE;
    this.fight = null;
    this.pendingSpecies = null;
    this.fishShadow.visible = false;
  }

  update(dt, waterY, dockX) {
    if (this.messageTimer > 0) this.messageTimer -= dt;
    switch (this.phase) {
      case PHASE.CHARGE: {
        this.power += this.powerDir * dt * 95;
        if (this.power >= 100) { this.power = 100; this.powerDir = -1; }
        if (this.power <= 0) { this.power = 0; this.powerDir = 1; }
        break;
      }
      case PHASE.FLYING: {
        const b = this.bobber;
        b.vy += 620 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y >= waterY) {
          b.y = waterY;
          this.phase = PHASE.WAITING;
          const lure = lureOf(this.save);
          const weather = weatherById[this.save.weatherId];
          const base = this.rng.range(3.2, 8.5);
          this.waitTimer = base / (lure.bite * weather.bite);
          this.nibbleTimer = this.rng.range(1.2, 2.6);
          this.nibbling = 0;
          this.pendingSpecies = pickSpecies(this.save, this.rng, this.castDistance);
          this.fishShadow = { x: b.x + this.rng.range(180, 320), y: waterY + this.rng.range(46, 110), dir: -1, visible: true };
          this.events.onSplash?.(b.x, waterY, false);
          this.say('Bobber down. Watch it… strike only on the real bite.');
        }
        break;
      }
      case PHASE.WAITING: {
        this.waitTimer -= dt;
        this.nibbleTimer -= dt;
        if (this.nibbling > 0) this.nibbling -= dt;
        // The shadow circles in as the bite approaches.
        const s = this.fishShadow;
        if (s.visible) {
          const targetX = this.bobber.x + Math.sin(this.waitTimer * 1.7) * 46;
          s.x += (targetX - s.x) * Math.min(1, dt * 0.55);
          s.dir = targetX >= s.x ? 1 : -1;
        }
        if (this.nibbleTimer <= 0 && this.waitTimer > 1.1) {
          this.nibbling = 0.55;
          this.nibbleTimer = this.rng.range(1.6, 3.4);
          this.events.onNibble?.(this.bobber.x);
        }
        if (this.waitTimer <= 0) {
          this.phase = PHASE.BITE;
          this.biteTimer = 0.95;
          this.events.onBite?.(this.bobber.x);
          this.say('BITE! Strike now!', 1.2);
        }
        break;
      }
      case PHASE.BITE: {
        this.biteTimer -= dt;
        if (this.biteTimer <= 0) {
          this.say('It slipped the hook… a breath faster next time.');
          this.events.onEscape?.('missed');
          this.resetToIdle();
        }
        break;
      }
      case PHASE.REELING: this.updateFight(dt, waterY, dockX); break;
      default: break;
    }
  }

  updateFight(dt, waterY, dockX) {
    const f = this.fight;
    const rod = rodOf(this.save);
    const line = lineOf(this.save);
    f.modeTimer -= dt;
    if (f.modeTimer <= 0) {
      const tired = 1 - f.stamina / f.maxStamina;
      const roll = this.rng.next();
      if (f.mode === 'run' || f.mode === 'surge') {
        f.mode = roll < 0.55 + tired * 0.3 ? 'rest' : 'calm';
        f.modeTimer = this.rng.range(0.9, 1.9);
      } else if (roll < 0.34 - tired * 0.14) {
        f.mode = 'surge'; f.modeTimer = this.rng.range(0.55, 1.0);
        f.fishDir = this.rng.chance(0.5) ? -1 : 1;
        f.jumpTimer = 0.001; // surge often breaks the surface
        this.events.onSurge?.(f.fishX);
      } else if (roll < 0.72) {
        f.mode = 'run'; f.modeTimer = this.rng.range(0.9, 1.8);
        f.fishDir = this.rng.chance(0.5) ? -1 : 1;
      } else {
        f.mode = 'calm'; f.modeTimer = this.rng.range(0.8, 1.7);
      }
    }

    const pull = { calm: 0.35, rest: 0.12, run: 1.0, surge: 1.75 }[f.mode] * f.power;
    const steerHelp = f.steer === f.fishDir ? 0.62 : f.steer === -f.fishDir ? 1.3 : 1.0;

    if (f.reelHeld) {
      const gain = (5.2 * rod.control) / (1 + pull * 0.55);
      f.distance -= gain * dt;
      f.tension += (26 + pull * 34 * steerHelp) * dt / line.strength;
      if (f.tension >= 38 && f.tension <= 82) f.stamina -= dt * (7 + rod.control * 3);
      else if (f.tension < 38) f.stamina -= dt * 2.5;
      this.events.onReel?.();
    } else {
      f.tension -= 46 * dt;
      if (f.mode === 'run' || f.mode === 'surge') f.distance += pull * 3.4 * dt;
      else f.distance += 0.35 * dt;
      f.stamina += dt * 1.1; // it catches its breath
    }
    f.tension = Math.max(0, Math.min(112, f.tension));
    f.stamina = Math.max(0, Math.min(f.maxStamina, f.stamina));
    f.distance = Math.max(0, f.distance);

    // Strain: time spent in the red frays the line; stronger line frays slower.
    if (f.tension > 86) {
      f.strain += dt * (f.tension - 86) * 0.055 / line.strength;
      if (f.strain > 0.35) this.events.onStrain?.();
    } else {
      f.strain = Math.max(0, f.strain - dt * 0.16);
    }

    // Fish position on screen follows distance + lateral runs.
    const metresToPx = 13;
    const targetX = dockX + 120 + f.distance * metresToPx;
    f.fishX += (targetX - f.fishX) * Math.min(1, dt * 2.2) + f.fishDir * (f.mode === 'run' ? 46 : 12) * dt;
    f.fishX = Math.max(dockX + 150, Math.min(1230, f.fishX));
    if (f.jumpTimer > 0) {
      f.jumpPhase += dt * 2.4;
      if (f.jumpPhase >= 1) { f.jumpTimer = 0; f.jumpPhase = 0; this.events.onSplash?.(f.fishX, waterY, true); }
    }

    if (f.strain >= 1) {
      this.say('The line snapped! Ease off when it surges.');
      this.events.onSnap?.(f.fishX);
      this.save.stats.escaped += 1;
      this.resetToIdle();
      return;
    }
    if (f.distance > rod.cast + 26) {
      this.say('It ran out of line and was gone…');
      this.events.onEscape?.('ran');
      this.save.stats.escaped += 1;
      this.resetToIdle();
      return;
    }
    if (f.distance <= 1.6 || (f.stamina <= 0 && f.distance <= 6)) {
      const fish = rollFish(this.save, this.rng, f.species);
      // Perfect hooks and tired fish skew bigger.
      if (f.perfect && fish.cm < f.species.maxCm * 0.55) {
        fish.cm = Math.round(f.species.maxCm * this.rng.range(0.55, 0.8) * 10) / 10;
        fish.value = Math.round(fishValue(f.species, fish.cm, this.save.day) * (fish.trophy ? 2 : 1));
      }
      this.lastCatch = fish;
      this.phase = PHASE.CAUGHT;
      this.events.onCatch?.(fish, { perfect: f.perfect, weatherId: this.save.weatherId, night: isNight(this.save.clock) });
    }
  }

  dismissCatch() {
    if (this.phase === PHASE.CAUGHT) this.resetToIdle();
  }
}

export function speciesName(id) { return speciesById[id]?.name || id; }
