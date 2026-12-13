// Tidebell Anglers — boot, input, the frame loop and shot staging. The lake
// itself lives in scene.js, the fight in fishing.js, the interface in ui.js.

import { ACHIEVEMENTS, BOATS, COOLERS, LINES, LOCATIONS, LURES, RODS, SPECIES, locationById, rarityById, speciesById, weatherById } from './data.js';
import { FishingSim, PHASE, daypart, isNight } from './fishing.js';
import { Particles, W, H, DOCK_X, drawAngler, drawFish, drawLand, drawSky, drawWater, drawWeather, lightFor } from './scene.js';
import { canTravel, checkAchievements, coolerOf, freshSave, loadSave, locationOf, recordCatch, rollDailyQuests, storeSave, wipeSave } from './state.js';
import { Ui, drawCatchCard, drawFightMeters, drawHelp, drawHud, drawJournal, drawMap, drawPowerMeter, drawQuests, drawSettings, drawShop, drawTitle } from './ui.js';
import { audioSettings, initAudio, setAmbientMood, setVolume, sfx, updateMusic } from './audio.js';
import { makeRng } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 20261213);

class Game {
  constructor() {
    this.rng = makeRng(seed);
    this.save = shotName ? freshSave() : loadSave();
    this.ui = new Ui();
    this.particles = new Particles();
    this.t = 0;
    this.screen = 'title';       // title | play
    this.panel = null;           // shop | journal | quests | map | settings | help
    this.shopTab = 'sell';
    this.confirmWipe = false;
    this.shake = 0;
    this.keys = new Set();
    this.mouseDown = false;
    this.lastCatchInfo = null;
    this.catchCounted = false;
    this.weatherTimer = 150;
    this.sim = new FishingSim(this.save, this.rng, {
      onCast: () => sfx.cast(),
      onSplash: (x, y, big) => { this.particles.splash(x, y, big, this.rng); sfx.plop(); },
      onNibble: () => sfx.nibble(),
      onBite: (x) => { this.particles.splash(x, locationOf(this.save).waterY, true, this.rng); sfx.bite(); this.shake = Math.max(this.shake, 3); },
      onSpook: (x) => { this.particles.splash(x, locationOf(this.save).waterY, false, this.rng); sfx.escape(); },
      onHook: (perfect) => { if (perfect) sfx.hookPerfect(); },
      onSurge: (x) => { this.particles.splash(x, locationOf(this.save).waterY, true, this.rng); this.shake = Math.max(this.shake, 4); },
      onReel: () => { if (this.rng.chance(0.3)) sfx.reelClick(); },
      onStrain: () => { if (this.rng.chance(0.08)) sfx.strain(); },
      onSnap: () => { sfx.snap(); this.shake = Math.max(this.shake, 6); storeSave(this.save); },
      onEscape: () => { sfx.escape(); storeSave(this.save); },
      onCatch: (fish, context) => this.handleCatch(fish, context),
    });
    rollDailyQuests(this.save);
    this.applySettings();
    if (shotName) this.stageShot(shotName);
    else if (!this.save.seenHelp) { /* title first; help is one click away */ }
  }

  applySettings() {
    audioSettings.sound = this.save.settings.sound;
    audioSettings.music = this.save.settings.music;
    setVolume(this.save.settings.volume);
  }

  announce(text) { if (statusEl) statusEl.textContent = text; }

  startPlaying() {
    initAudio();
    this.screen = 'play';
    this.panel = null;
    sfx.uiClick();
    if (!this.save.seenHelp) { this.panel = 'help'; this.save.seenHelp = true; storeSave(this.save); }
  }

  openPanel(name) {
    initAudio();
    this.panel = this.panel === name ? null : name;
    this.confirmWipe = false;
    sfx.uiClick();
  }

  handleCatch(fish, context) {
    const sp = speciesById[fish.speciesId];
    const wy = locationOf(this.save).waterY;
    this.particles.splash(DOCK_X + 130, wy, true, this.rng);
    const rarityIndex = ['common', 'uncommon', 'rare', 'epic', 'legendary'].indexOf(sp.rarity);
    if (rarityIndex >= 2 || fish.trophy) {
      this.particles.sparkle(DOCK_X + 150, wy - 90, rarityById[sp.rarity].color, this.rng, 42);
    }
    sfx.catchJingle(rarityIndex);
    if (this.save.inventory.length >= coolerOf(this.save).capacity) {
      // Cooler full: the fish goes back, but the journal still remembers it.
      this.ui.toast('Cooler full!', `${sp.name} released — sell some fish first.`, '#e05a4a');
      this.lastCatchInfo = { ...context, released: true };
      storeSave(this.save);
      return;
    }
    const events = recordCatch(this.save, fish, context);
    this.lastCatchInfo = { ...context, ...events };
    if (events.isNewSpecies) this.ui.toast('New species!', `${sp.name} added to the journal.`, rarityById[sp.rarity].color);
    if (events.questDone) {
      this.ui.toast('Quest complete!', `${events.questDone.title} — +${events.questDone.reward} coins`, '#c98f1f');
      sfx.questDone();
    }
    for (const d of this.save.daily) {
      if (d.justDone) { this.ui.toast('Daily quest done!', `${d.text} — +${d.reward} coins`, '#c98f1f'); d.justDone = false; }
    }
    for (const id of events.achievements) {
      const a = ACHIEVEMENTS.find((x) => x.id === id);
      if (a) this.ui.toast('Achievement!', a.name, '#c98f1f');
    }
    if (events.levels > 0) {
      this.ui.toast('Level up!', `You are now level ${this.save.level}. New spots may be open.`, '#3fae8c');
      sfx.levelUp();
    }
    this.announce(`Caught a ${sp.name}, ${fish.cm} centimetres, worth ${fish.value} coins.`);
    storeSave(this.save);
  }

  dismissCatch() {
    this.sim.dismissCatch();
    sfx.uiClick();
  }

  // ---- economy actions ---------------------------------------------------
  sellFish(fish) {
    const i = this.save.inventory.indexOf(fish);
    if (i < 0) return;
    this.save.inventory.splice(i, 1);
    this.save.coins += fish.value;
    this.save.stats.earned += fish.value;
    sfx.coin();
    this.afterEarn(fish.value);
  }
  sellAll() {
    if (!this.save.inventory.length) return;
    const total = this.save.inventory.reduce((s, f) => s + f.value, 0);
    this.save.inventory = [];
    this.save.coins += total;
    this.save.stats.earned += total;
    sfx.coin();
    this.ui.toast('Market day!', `Sold the whole cooler for ${total} coins.`, '#c98f1f');
    this.afterEarn(total);
  }
  afterEarn(amount) {
    // Daily earn quests + rich achievement react to selling.
    for (const d of this.save.daily) {
      if (!d.done && d.kind === 'earn') {
        d.progress += amount;
        if (d.progress >= d.target) {
          d.done = true;
          this.save.coins += d.reward;
          this.ui.toast('Daily quest done!', `${d.text} — +${d.reward} coins`, '#c98f1f');
        }
      }
    }
    for (const id of checkAchievements(this.save)) {
      const a = ACHIEVEMENTS.find((x) => x.id === id);
      if (a) this.ui.toast('Achievement!', a.name, '#c98f1f');
    }
    storeSave(this.save);
  }
  buyGear(item) {
    if (this.save.coins < item.price || this.save.ownedGear.includes(item.id)) { sfx.denied(); return; }
    this.save.coins -= item.price;
    this.save.ownedGear.push(item.id);
    this.equipGear(item);
    sfx.buy();
    this.ui.toast('New gear!', `${item.name} equipped.`, '#1d7a6e');
    storeSave(this.save);
  }
  equipGear(item) {
    if (RODS.some((r) => r.id === item.id)) this.save.rodId = item.id;
    else if (LINES.some((l) => l.id === item.id)) this.save.lineId = item.id;
    else if (BOATS.some((b) => b.id === item.id)) this.save.boatId = item.id;
    else if (COOLERS.some((c) => c.id === item.id)) this.save.coolerId = item.id;
    sfx.uiClick();
    storeSave(this.save);
  }
  buyBait(lure) {
    const cost = lure.price * 10;
    if (this.save.coins < cost) { sfx.denied(); return; }
    this.save.coins -= cost;
    this.save.bait[lure.id] = (this.save.bait[lure.id] || 0) + 10;
    sfx.buy();
    storeSave(this.save);
  }
  buyLure(lure) {
    if (this.save.coins < lure.price) { sfx.denied(); return; }
    this.save.coins -= lure.price;
    this.save.ownedLures.push(lure.id);
    this.save.lureId = lure.id;
    sfx.buy();
    this.ui.toast('New lure!', `${lure.name} tied on.`, '#1d7a6e');
    storeSave(this.save);
  }
  equipLure(id) { this.save.lureId = id; sfx.uiClick(); storeSave(this.save); }
  cycleBait() {
    const usable = LURES.filter((l) => l.consumable ? (this.save.bait[l.id] || 0) > 0 : this.save.ownedLures.includes(l.id));
    if (!usable.length) { this.ui.toast('No bait!', 'Buy worms at the shop (B).', '#e05a4a'); return; }
    const i = usable.findIndex((l) => l.id === this.save.lureId);
    const next = usable[(i + 1) % usable.length];
    this.save.lureId = next.id;
    this.ui.toast('Bait changed', next.name, '#1d7a6e');
    sfx.uiClick();
    storeSave(this.save);
  }
  travelTo(loc) {
    const travel = canTravel(this.save, loc);
    if (!travel.ok) { sfx.denied(); return; }
    if (travel.unlockCost) {
      this.save.coins -= travel.unlockCost;
      this.save.unlockedSpots.push(loc.id);
      this.ui.toast('New spot unlocked!', loc.name, '#c98f1f');
    }
    this.save.locationId = loc.id;
    this.sim.resetToIdle();
    this.panel = null;
    sfx.buy();
    storeSave(this.save);
  }
  toggleSetting(key) {
    this.save.settings[key] = !this.save.settings[key];
    this.applySettings();
    sfx.uiClick();
    storeSave(this.save);
  }
  setVolume(v) {
    this.save.settings.volume = Math.round(v * 10) / 10;
    this.applySettings();
    storeSave(this.save);
  }
  wipe() {
    if (!this.confirmWipe) { this.confirmWipe = true; return; }
    wipeSave();
    this.save = freshSave();
    this.sim.save = this.save;
    rollDailyQuests(this.save);
    this.panel = null;
    this.screen = 'title';
    this.confirmWipe = false;
    storeSave(this.save);
  }

  // ---- time & weather ----------------------------------------------------
  advanceClock(dt) {
    const before = this.save.day;
    this.save.clock += dt * (24 / 480);
    if (this.save.clock >= 24) {
      this.save.clock -= 24;
      this.save.day += 1;
    }
    if (this.save.day !== before) {
      rollDailyQuests(this.save);
      this.ui.toast(`Day ${this.save.day}`, 'New market prices, new daily quests.', '#1d7a6e');
      storeSave(this.save);
    }
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = this.rng.range(130, 240);
      this.save.weatherId = this.save.forecast[0];
      const pool = ['clear', 'clear', 'cloudy', 'cloudy', 'rain', 'fog', 'storm'];
      this.save.forecast = [this.save.forecast[1], this.rng.pick(pool)];
      if (this.save.weatherId === 'storm') sfx.thunder();
      this.ui.toast('Weather turns', `Now ${weatherById[this.save.weatherId].label.toLowerCase()}.`, '#5d7d94');
      storeSave(this.save);
    }
  }

  // ---- input -------------------------------------------------------------
  actionDown() {
    initAudio();
    if (this.screen === 'title') return;
    if (this.panel) return;
    const phase = this.sim.phase;
    if (phase === PHASE.CAUGHT) { this.dismissCatch(); return; }
    if (phase === PHASE.IDLE) {
      this.sim.startAim();
      this.sim.startCharge();
    } else if (phase === PHASE.AIM) {
      this.sim.startCharge();
    } else if (phase === PHASE.WAITING || phase === PHASE.BITE) {
      this.sim.pressAction();
    } else if (phase === PHASE.REELING) {
      this.sim.fight.reelHeld = true;
    }
  }
  actionUp() {
    const phase = this.sim.phase;
    if (phase === PHASE.CHARGE) {
      const loc = locationOf(this.save);
      this.sim.releaseCast(DOCK_X + 120, loc.waterY - 150);
    } else if (phase === PHASE.REELING && this.sim.fight) {
      this.sim.fight.reelHeld = false;
    }
  }

  update(dt) {
    this.t += dt;
    this.ui.update(dt);
    this.particles.update(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 14);
    if (this.screen !== 'play' || this.panel) return;
    this.advanceClock(dt);
    // Aiming follows the mouse; arrows nudge it for keyboard players.
    if (this.sim.phase === PHASE.IDLE || this.sim.phase === PHASE.AIM || this.sim.phase === PHASE.CHARGE) {
      if (this.keys.has('ArrowLeft')) this.sim.aimAngle = Math.max(-1.25, this.sim.aimAngle - dt * 0.9);
      if (this.keys.has('ArrowRight')) this.sim.aimAngle = Math.min(-0.18, this.sim.aimAngle + dt * 0.9);
    }
    if (this.sim.phase === PHASE.REELING && this.sim.fight) {
      const left = this.keys.has('a') || this.keys.has('ArrowLeft');
      const right = this.keys.has('d') || this.keys.has('ArrowRight');
      this.sim.fight.steer = left ? -1 : right ? 1 : 0;
      this.sim.fight.reelHeld = this.keys.has(' ') || this.mouseDown;
    }
    const loc = locationOf(this.save);
    this.sim.update(dt, loc.waterY, DOCK_X);
    const light = lightFor(this.save.clock);
    setAmbientMood(this.save.weatherId === 'rain' || this.save.weatherId === 'storm' ? 1 : 0, light.nightAmount);
    updateMusic(dt, light.nightAmount);
    if (light.dark < 0.2 && this.rng.chance(dt * 0.05)) sfx.birdChirp();
  }

  // ---- rendering ---------------------------------------------------------
  render() {
    const save = this.save;
    const loc = locationOf(save);
    const light = lightFor(save.clock);
    const wy = loc.waterY;
    ctx.save();
    if (this.shake > 0 && save.settings.shake) {
      ctx.translate((this.rng.next() - 0.5) * this.shake, (this.rng.next() - 0.5) * this.shake);
    }
    const { sunX } = drawSky(ctx, save, loc, light, this.t);
    drawLand(ctx, save, loc, light, this.t);
    drawWater(ctx, save, loc, light, this.t, sunX);
    this.drawUnderwater(loc, light);
    this.drawFishingLayer(loc, light);
    drawWeather(ctx, save, loc, light, this.t, this.rng);
    ctx.restore();

    this.ui.beginFrame();
    if (this.screen === 'title' && !this.panel) {
      drawTitle(ctx, this.ui, this, this.t);
    } else {
      drawHud(ctx, this.ui, this);
      if (this.sim.phase === PHASE.CHARGE) drawPowerMeter(ctx, this.sim, RODS.find((r) => r.id === save.rodId));
      if (this.sim.phase === PHASE.REELING) drawFightMeters(ctx, this.sim, this.t);
      if (this.sim.phase === PHASE.CAUGHT && !this.panel) drawCatchCard(ctx, this.ui, this, this.t);
    }
    if (this.panel === 'shop') drawShop(ctx, this.ui, this);
    else if (this.panel === 'journal') drawJournal(ctx, this.ui, this);
    else if (this.panel === 'quests') drawQuests(ctx, this.ui, this);
    else if (this.panel === 'map') drawMap(ctx, this.ui, this);
    else if (this.panel === 'settings') drawSettings(ctx, this.ui, this);
    else if (this.panel === 'help') drawHelp(ctx, this.ui, this);
    this.ui.drawToasts(ctx);
  }

  drawUnderwater(loc, light) {
    const wy = loc.waterY;
    const sim = this.sim;
    // Ambient fish silhouettes drifting through the spot's pool.
    const pool = SPECIES.filter((s) => s.spots.includes(loc.id));
    for (let i = 0; i < 5; i++) {
      const sp = pool[i % pool.length];
      const speed = 14 + i * 5;
      const span = W + 320;
      const x = ((i * 337 + this.t * speed * (i % 2 ? -1 : 1)) % span + span) % span - 160;
      const y = wy + 52 + (i % 3) * 58 + Math.sin(this.t * 0.9 + i * 2) * 9;
      drawFish(ctx, sp, x, y, 64 + (i % 3) * 26, i % 2 ? -1 : 1, this.t + i * 3, { shadow: true, wiggle: 0.7, alpha: 0.5 });
    }
    // The one that is coming for your bait.
    if ((sim.phase === PHASE.WAITING || sim.phase === PHASE.BITE) && sim.fishShadow.visible && sim.pendingSpecies) {
      const s = sim.fishShadow;
      drawFish(ctx, sim.pendingSpecies, s.x, s.y, 118, s.dir, this.t, { shadow: true, wiggle: 1, alpha: 0.75 });
    }
  }

  drawFishingLayer(loc, light) {
    const wy = loc.waterY;
    const sim = this.sim;
    // Pose from the phase.
    let rodAngle = -0.62;
    let rodBend = 0.06;
    let lean = 0;
    if (sim.phase === PHASE.AIM || sim.phase === PHASE.CHARGE) {
      rodAngle = sim.aimAngle - 0.12;
      rodBend = sim.phase === PHASE.CHARGE ? 0.1 + sim.power / 220 : 0.08;
      lean = sim.phase === PHASE.CHARGE ? -0.25 : 0;
    } else if (sim.phase === PHASE.FLYING) {
      rodAngle = -0.28; rodBend = 0.3; lean = 0.5;
    } else if (sim.phase === PHASE.WAITING || sim.phase === PHASE.BITE) {
      rodAngle = -0.55 + Math.sin(this.t * 1.6) * 0.012;
      rodBend = sim.nibbling > 0 ? 0.22 : sim.phase === PHASE.BITE ? 0.55 : 0.12;
      lean = 0.12;
    } else if (sim.phase === PHASE.REELING && sim.fight) {
      rodAngle = -0.72 + sim.fight.steer * 0.14;
      rodBend = 0.25 + (sim.fight.tension / 112) * 0.75;
      lean = 0.3 + sim.fight.tension / 420;
    } else if (sim.phase === PHASE.CAUGHT) {
      rodAngle = -1.05; rodBend = 0.35; lean = -0.15;
    }
    const { tipX, tipY } = drawAngler(ctx, loc, light, this.t, {
      rodAngle, rodBend, lean,
      reeling: sim.phase === PHASE.REELING && sim.fight?.reelHeld,
      bucketFish: this.save.inventory.length,
    });

    const lineTo = (x, y, sag) => {
      ctx.strokeStyle = 'rgba(240,248,252,0.9)';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.quadraticCurveTo((tipX + x) / 2, (tipY + y) / 2 + sag, x, y);
      ctx.stroke();
    };

    if (sim.phase === PHASE.FLYING) {
      lineTo(sim.bobber.x, sim.bobber.y, 12);
      this.drawBobber(sim.bobber.x, sim.bobber.y);
    } else if (sim.phase === PHASE.WAITING || sim.phase === PHASE.BITE) {
      const dip = sim.phase === PHASE.BITE ? 9 : sim.nibbling > 0 ? Math.sin(this.t * 26) * 4 + 3 : Math.sin(this.t * 2.1) * 2.2;
      const bx = sim.bobber.x;
      const by = wy + dip;
      lineTo(bx, by - 6, 26);
      this.drawBobber(bx, by);
      if (sim.phase === PHASE.BITE) {
        const pulse = 1 + Math.sin(this.t * 18) * 0.16;
        ctx.save();
        ctx.translate(bx, by - 66);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#e05a4a';
        ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4; ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 34px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('!', 0, 2);
        ctx.restore();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('BITE!', bx, by - 108);
      }
    } else if (sim.phase === PHASE.REELING && sim.fight) {
      const f = sim.fight;
      const jumpY = f.jumpTimer > 0 ? Math.sin(f.jumpPhase * Math.PI) * 118 : 0;
      const fishY = wy + 26 - jumpY + Math.sin(this.t * 7) * 3;
      lineTo(f.fishX, fishY - 8, Math.max(2, 30 - f.tension * 0.28));
      const len = 120 + Math.min(150, f.species.maxCm * 0.75);
      ctx.save();
      ctx.translate(f.fishX, fishY);
      ctx.rotate(f.jumpTimer > 0 ? (f.fishDir > 0 ? -0.5 : 0.5) * Math.cos(f.jumpPhase * Math.PI) : Math.sin(this.t * 8) * 0.1);
      ctx.translate(-f.fishX, -fishY);
      drawFish(ctx, f.species, f.fishX, fishY, len, f.fishDir, this.t, { wiggle: 1.5 });
      ctx.restore();
      if (f.jumpTimer > 0 && f.jumpPhase < 0.12) this.particles.splash(f.fishX, wy, true, this.rng);
      // Run-direction arrow.
      ctx.fillStyle = f.mode === 'surge' ? '#ff6a55' : 'rgba(255,255,255,0.9)';
      ctx.font = '900 34px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const arrow = f.fishDir < 0 ? '◀◀' : '▶▶';
      ctx.fillText(arrow, f.fishX, fishY - 74 + Math.sin(this.t * 6) * 3);
    } else if (sim.phase === PHASE.CAUGHT && sim.lastCatch) {
      const sp = speciesById[sim.lastCatch.speciesId];
      const fx = DOCK_X + 150;
      const fy = wy - 96 + Math.sin(this.t * 3.4) * 7;
      lineTo(fx, fy - 14, 6);
      drawFish(ctx, sp, fx, fy, Math.min(230, 110 + sim.lastCatch.cm * 0.9), 1, this.t, { wiggle: 1.7 });
    } else if (sim.phase === PHASE.AIM || sim.phase === PHASE.CHARGE) {
      // Aim guide: dotted predicted arc.
      const rod = RODS.find((r) => r.id === this.save.rodId);
      const power = sim.phase === PHASE.CHARGE ? sim.power : 62;
      const speed = 330 + power * 5.4;
      let px = DOCK_X + 120; let py = wy - 150;
      let vx = Math.cos(sim.aimAngle) * speed;
      let vy = Math.sin(sim.aimAngle) * speed;
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 46; i++) {
        vy += 620 * 0.045;
        px += vx * 0.045; py += vy * 0.045;
        if (py >= wy) break;
        if (i % 2 === 0) { ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.strokeStyle = 'rgba(255,217,138,0.95)';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(px, wy + 3, 30, 8, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const dist = Math.round(rod.cast * (0.25 + 0.75 * (power / 100)));
      ctx.fillText(`≈ ${dist} m`, px, wy + 30);
    }
    this.particles.draw(ctx);
  }

  drawBobber(x, y) {
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e05a4a';
    ctx.beginPath(); ctx.arc(x, y, 9, Math.PI, 0); ctx.fill();
    ctx.fillRect(x - 1.6, y - 20, 3.2, 12);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(x, y - 21, 3.6, 0, Math.PI * 2); ctx.fill();
  }

  // ---- screenshot staging --------------------------------------------------
  // Deterministic scenes rendered by the real game code: a rich save, a
  // pinned clock and a fight/bite/panel posed mid-action.
  stageShot(name) {
    const save = this.save;
    this.screen = 'play';
    save.seenHelp = true;
    save.coins = 2840;
    save.level = 7;
    save.xp = 310;
    save.rodId = 'carbon';
    save.lineId = 'braid';
    save.boatId = 'skiff';
    save.coolerId = 'box';
    save.ownedGear = ['twig', 'bamboo', 'fiberglass', 'carbon', 'twine', 'mono', 'braid', 'none', 'skiff', 'basket', 'box'];
    save.ownedLures = ['spinner', 'minnow'];
    save.lureId = 'spinner';
    save.bait = { worm: 18, cricket: 9, dough: 6, shrimp: 7 };
    save.unlockedSpots = ['pond', 'marsh', 'quarry', 'coral', 'mangrove'];
    save.day = 9;
    save.storyIndex = 6;
    save.storyProgress = 4;
    save.stats = { caught: 87, perfect: 11, earned: 6340, escaped: 9, casts: 140, biggestCm: 168, spotsFished: ['pond', 'marsh', 'quarry', 'coral'], stormCatch: 2, nightCatch: 6, rarePlus: 14, legendary: 0, trophy: 5, epic: 3 };
    save.achievements = ['first', 'ten', 'perfect5', 'trophy', 'rich', 'explorer', 'epic', 'storm'];
    const journalSeed = [['sunminnow', 14, 13], ['reedperch', 11, 30], ['mudcat', 6, 52], ['pondcarp', 9, 66], ['duskbream', 5, 37],
      ['stonebass', 7, 58], ['silverpike', 4, 96], ['willowtrout', 3, 61], ['marshsturgeon', 1, 168], ['glassgoby', 8, 10],
      ['coralgrouper', 4, 71], ['tidejack', 2, 84], ['gildedperch', 1, 77], ['lanternfish', 3, 24]];
    for (const [id, count, bestCm] of journalSeed) save.journal[id] = { count, bestCm };
    save.inventory = [
      { speciesId: 'gildedperch', cm: 77, kg: 8.4, value: 612, trophy: true },
      { speciesId: 'willowtrout', cm: 61, kg: 4.6, value: 148, trophy: false },
      { speciesId: 'stonebass', cm: 58, kg: 3.9, value: 52, trophy: false },
      { speciesId: 'pondcarp', cm: 66, kg: 5.2, value: 31, trophy: false },
      { speciesId: 'reedperch', cm: 30, kg: 0.6, value: 14, trophy: false },
      { speciesId: 'duskbream', cm: 37, kg: 0.9, value: 17, trophy: false },
    ];
    rollDailyQuests(save);

    if (name === 'cover') {
      // Golden hour at the quarry, an epic gilded perch mid-leap on the line.
      save.locationId = 'quarry';
      save.clock = 18.35;
      save.weatherId = 'clear';
      save.forecast = ['cloudy', 'rain'];
      this.t = 12.4;
      const sim = this.sim;
      sim.phase = PHASE.REELING;
      sim.castDistance = 41;
      sim.fight = {
        species: speciesById.gildedperch, perfect: true, distance: 17.5, tension: 68,
        strain: 0, stamina: 52, maxStamina: 96, power: 1.45, mode: 'surge', modeTimer: 0.6,
        fishDir: 1, fishX: 880, fishDepth: 80, jumpTimer: 1, jumpPhase: 0.34,
        reelHeld: true, steer: 1, hookQuality: 'PERFECT HOOK!',
      };
      sim.say('PERFECT HOOK! A Gilded Perch — keep it in the green!', 9);
      this.particles.splash(880, locationOf(save).waterY, true, this.rng);
      this.particles.sparkle(880, locationOf(save).waterY - 110, '#ffb454', this.rng, 26);
      for (let i = 0; i < 22; i++) this.particles.update(1 / 60);
      this.ui.toast('Achievement!', 'Epic Tale — catch an epic fish', '#c98f1f');
    } else if (name === 'shop') {
      save.locationId = 'pond';
      save.clock = 10.4;
      save.weatherId = 'cloudy';
      save.forecast = ['rain', 'clear'];
      this.t = 7.2;
      this.panel = 'shop';
      this.shopTab = 'sell';
    } else if (name === 'map') {
      save.locationId = 'coral';
      save.clock = 17.6;
      save.weatherId = 'clear';
      save.forecast = ['clear', 'fog'];
      this.t = 9.8;
      this.panel = 'map';
    } else if (name === 'bite') {
      // Rainy night in the mangrove: the bite, the bell, the shadow.
      save.locationId = 'mangrove';
      save.clock = 21.7;
      save.weatherId = 'rain';
      save.forecast = ['storm', 'fog'];
      save.lureId = 'glow';
      save.ownedLures = ['spinner', 'minnow', 'glow'];
      this.t = 15.6;
      const sim = this.sim;
      const wy = locationOf(save).waterY;
      sim.phase = PHASE.BITE;
      sim.biteTimer = 0.8;
      sim.bobber = { x: 812, y: wy, vx: 0, vy: 0 };
      sim.pendingSpecies = speciesById.mooneel;
      sim.fishShadow = { x: 790, y: wy + 74, dir: 1, visible: true };
      sim.say('BITE! Strike now!', 9);
      this.particles.splash(812, wy, true, this.rng);
      for (let i = 0; i < 16; i++) this.particles.update(1 / 60);
    } else {
      save.locationId = 'pond';
      save.clock = 8.2;
      this.t = 4;
      this.screen = 'title';
    }
  }
}

const game = new Game();

// ---- canvas sizing + input wiring -----------------------------------------
function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (W / rect.width),
    y: (event.clientY - rect.top) * (H / rect.height),
  };
}

canvas.addEventListener('mousemove', (event) => {
  const p = toGameCoords(event);
  game.ui.mouse = p;
  if (game.screen === 'play' && !game.panel
    && [PHASE.IDLE, PHASE.AIM, PHASE.CHARGE].includes(game.sim.phase)) {
    const loc = locationOf(game.save);
    const dx = p.x - (DOCK_X + 120);
    const dy = p.y - (loc.waterY - 150);
    if (dx > 30) game.sim.aimAngle = Math.max(-1.25, Math.min(-0.18, Math.atan2(dy, dx)));
  }
});
canvas.addEventListener('mousedown', (event) => {
  initAudio();
  const p = toGameCoords(event);
  game.ui.mouse = p;
  if (game.ui.click(p.x, p.y)) return;
  if (game.screen === 'play' && !game.panel) {
    game.mouseDown = true;
    game.actionDown();
  }
});
window.addEventListener('mouseup', () => {
  if (game.mouseDown) { game.mouseDown = false; game.actionUp(); }
});
canvas.addEventListener('touchstart', (event) => {
  event.preventDefault();
  const touch = event.touches[0];
  const p = toGameCoords(touch);
  game.ui.mouse = p;
  if (game.ui.click(p.x, p.y)) return;
  if (game.screen === 'play' && !game.panel) { game.mouseDown = true; game.actionDown(); }
}, { passive: false });
canvas.addEventListener('touchend', (event) => {
  event.preventDefault();
  if (game.mouseDown) { game.mouseDown = false; game.actionUp(); }
}, { passive: false });

window.addEventListener('keydown', (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (key === ' ' || key === 'Tab' || key.startsWith('Arrow')) event.preventDefault();
  if (event.repeat) { game.keys.add(key); return; }
  game.keys.add(key);
  initAudio();
  if (key === 'Escape') { game.openPanel(null); return; }
  if (game.screen === 'title' && !game.panel) {
    if (key === ' ' || key === 'Enter') game.startPlaying();
    return;
  }
  const panelKeys = { m: 'map', b: 'shop', j: 'journal', q: 'quests', h: 'help' };
  if (panelKeys[key] && game.sim.phase !== PHASE.REELING) { game.openPanel(panelKeys[key]); return; }
  if (key === 'Tab' && !game.panel) { game.cycleBait(); return; }
  if (key === ' ' && !game.panel) game.actionDown();
});
window.addEventListener('keyup', (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  game.keys.delete(key);
  if (key === ' ' && !game.panel) game.actionUp();
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotName) game.update(dt);
  else game.particles.update(0); // staged frame: frozen, deterministic
  game.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
