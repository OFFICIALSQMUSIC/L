/**
 * LUMEN: SWARM — Expanded Edition
 * Neon top-down survivor with more weapons, enemies, bosses, pickups, combos & juice.
 */

(() => {
  "use strict";

  // ============================================================
  //  CANVAS & CORE STATE
  // ============================================================
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  let W = 480, H = 820;
  let dpr = Math.min(devicePixelRatio || 1, 2);

  const state = {
    mode: "menu",
    time: 0,
    kills: 0,
    xp: 0,
    xpToLevel: 35,
    level: 1,
    combo: 1,
    comboTimer: 0,
    maxCombo: 1,
    bestTime: Number(localStorage.getItem("lumen_best") || 0),
    bestKills: Number(localStorage.getItem("lumen_kills") || 0),
    shake: 0,
    hitstop: 0,
  };

  // ============================================================
  //  PLAYER
  // ============================================================
  const player = {
    x: W / 2, y: H / 2, r: 15,
    hp: 100, maxHp: 100,
    speed: 3.35, angle: 0, invuln: 0,
    weapons: [],
    passives: {
      damage: 1, attackSpeed: 1, area: 1,
      projectileSpeed: 1, magnet: 1, armor: 0, regen: 0
    },
  };

  // ============================================================
  //  WEAPON & UPGRADE DEFINITIONS
  // ============================================================
  const WEAPONS = {
    pulse: {
      name: "Pulse Orb", desc: "Homing energy spheres",
      cd: 0.5, dmg: 11, count: 1, speed: 6.5, life: 1.5, color: "#00f5d4",
      maxLevel: 5
    },
    nova: {
      name: "Nova Shell", desc: "Exploding orbs on impact",
      cd: 0.75, dmg: 16, count: 1, speed: 5, life: 1.2, color: "#00bbf9", aoe: 60,
      maxLevel: 5
    },
    arc: {
      name: "Arc Lightning", desc: "Chains between enemies",
      cd: 1.0, dmg: 20, count: 1, range: 170, color: "#ffd166",
      maxLevel: 5
    },
    blade: {
      name: "Orbit Blades", desc: "Spinning blades around you",
      cd: 0.05, dmg: 7, count: 2, radius: 50, color: "#f72585",
      maxLevel: 5
    },
    barrage: {
      name: "Photon Barrage", desc: "Wide cone of rapid shots",
      cd: 0.85, dmg: 8, count: 5, speed: 9, life: 0.85, color: "#b5179e", spread: 0.42,
      maxLevel: 5
    },
    beam: {
      name: "Lumen Beam", desc: "Piercing continuous laser",
      cd: 0.08, dmg: 4, count: 1, speed: 0, life: 0.12, color: "#4cc9f0", pierce: true,
      maxLevel: 5
    },
    mine: {
      name: "Void Mines", desc: "Drops proximity mines",
      cd: 1.6, dmg: 35, count: 1, life: 6, color: "#f72585", aoe: 70,
      maxLevel: 4
    },
    drone: {
      name: "Echo Drone", desc: "Orbiting drone that shoots",
      cd: 0.9, dmg: 10, count: 1, speed: 6, life: 1.3, color: "#90e0ef",
      maxLevel: 4
    },
  };

  const UPGRADES = [
    // Weapons
    { id: "pulse", type: "weapon", name: "Pulse Orb", desc: "Unlock homing energy orbs", tag: "weapon" },
    { id: "nova", type: "weapon", name: "Nova Shell", desc: "Unlock exploding shells", tag: "weapon" },
    { id: "arc", type: "weapon", name: "Arc Lightning", desc: "Unlock chain lightning", tag: "weapon" },
    { id: "blade", type: "weapon", name: "Orbit Blades", desc: "Unlock spinning blades", tag: "weapon" },
    { id: "barrage", type: "weapon", name: "Photon Barrage", desc: "Unlock cone multi-shot", tag: "weapon" },
    { id: "beam", type: "weapon", name: "Lumen Beam", desc: "Unlock piercing laser", tag: "weapon" },
    { id: "mine", type: "weapon", name: "Void Mines", desc: "Unlock proximity mines", tag: "weapon" },
    { id: "drone", type: "weapon", name: "Echo Drone", desc: "Unlock attacking drone", tag: "weapon" },
    // Weapon levels
    { id: "wlevel", type: "wlevel", name: "Weapon Boost", desc: "Level up a random owned weapon", tag: "weapon" },
    // Passives
    { id: "damage", type: "passive", name: "Overcharge", desc: "+20% damage", tag: "passive" },
    { id: "attackSpeed", type: "passive", name: "Rapid Core", desc: "+18% attack speed", tag: "passive" },
    { id: "area", type: "passive", name: "Expansion", desc: "+22% area / radius", tag: "passive" },
    { id: "projectileSpeed", type: "passive", name: "Acceleration", desc: "+25% projectile speed", tag: "passive" },
    { id: "magnet", type: "passive", name: "Gravity Well", desc: "+35% XP magnet range", tag: "passive" },
    { id: "maxHp", type: "passive", name: "Reinforced Shell", desc: "+30 max HP and heal", tag: "passive" },
    { id: "armor", type: "passive", name: "Hard Light", desc: "+1 armor (reduce damage)", tag: "passive" },
    { id: "regen", type: "passive", name: "Nanorepair", desc: "+0.4 HP/sec regeneration", tag: "passive" },
    { id: "speed", type: "passive", name: "Thrusters", desc: "+12% movement speed", tag: "passive" },
    // Instant
    { id: "heal", type: "instant", name: "Emergency Repair", desc: "Restore 45 HP", tag: "passive" },
    { id: "bomb", type: "instant", name: "Purge Pulse", desc: "Damage all enemies on screen", tag: "weapon" },
  ];

  // ============================================================
  //  ENTITY POOLS
  // ============================================================
  let enemies = [];
  let projectiles = [];
  let xpGems = [];
  let particles = [];
  let floatingTexts = [];
  let orbitBlades = [];
  let mines = [];
  let drones = [];
  let pickups = [];
  let boss = null;

  // ============================================================
  //  INPUT
  // ============================================================
  const mouse = { x: W / 2, y: H / 2 };

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((cx - rect.left) / rect.width) * W,
      y: ((cy - rect.top) / rect.height) * H,
    };
  }

  canvas.addEventListener("mousemove", e => { const p = getPos(e); mouse.x = p.x; mouse.y = p.y; });
  canvas.addEventListener("touchstart", e => { e.preventDefault(); const p = getPos(e); mouse.x = p.x; mouse.y = p.y; }, { passive: false });
  canvas.addEventListener("touchmove", e => { e.preventDefault(); const p = getPos(e); mouse.x = p.x; mouse.y = p.y; }, { passive: false });

  // ============================================================
  //  AUDIO
  // ============================================================
  let actx = null;
  function ensureAudio() {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === "suspended") actx.resume();
  }

  function tone(freq, dur, type = "sine", vol = 0.06, slide = 0) {
    try {
      ensureAudio();
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, actx.currentTime);
      if (slide) o.frequency.linearRampToValueAtTime(freq + slide, actx.currentTime + dur);
      g.gain.setValueAtTime(vol, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(); o.stop(actx.currentTime + dur);
    } catch (e) {}
  }

  // ============================================================
  //  UTILS
  // ============================================================
  const rand = (a, b) => a + Math.random() * (b - a);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const ang = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function spawnParticles(x, y, color, count = 8, speed = 3.5) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * rand(0.35, 1.15);
      particles.push({
        x, y, vx: Math.cos(a)*s, vy: Math.sin(a)*s,
        life: rand(0.35, 0.9), max: 0.9, r: rand(1.5, 4.2), color, drag: 0.92
      });
    }
  }

  function floatText(x, y, text, color = "#fff", size = 14) {
    floatingTexts.push({ x, y, text, color, life: 1.05, vy: -1.5, size });
  }

  function formatTime(t) {
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  // ============================================================
  //  GAME FLOW
  // ============================================================
  function startGame() {
    state.mode = "playing";
    state.time = 0; state.kills = 0; state.xp = 0;
    state.xpToLevel = 35; state.level = 1;
    state.combo = 1; state.comboTimer = 0; state.maxCombo = 1;
    state.shake = 0; state.hitstop = 0;

    Object.assign(player, {
      x: W/2, y: H/2, hp: 100, maxHp: 100, invuln: 0, speed: 3.35, angle: 0,
      passives: { damage:1, attackSpeed:1, area:1, projectileSpeed:1, magnet:1, armor:0, regen:0 },
      weapons: [{ id: "pulse", cd: 0, level: 1 }]
    });

    enemies = []; projectiles = []; xpGems = []; particles = [];
    floatingTexts = []; orbitBlades = []; mines = []; drones = []; pickups = [];
    boss = null;

    document.getElementById("menu").classList.add("hidden");
    document.getElementById("gameover").classList.add("hidden");
    document.getElementById("levelup").classList.add("hidden");
    document.getElementById("hud").classList.remove("hidden");
    document.getElementById("boss-bar-wrap").classList.add("hidden");
    updateHUD();
  }

  function gameOver() {
    state.mode = "gameover";
    state.shake = 16;
    if (state.time > state.bestTime) {
      state.bestTime = state.time;
      localStorage.setItem("lumen_best", state.bestTime);
    }
    if (state.kills > state.bestKills) {
      state.bestKills = state.kills;
      localStorage.setItem("lumen_kills", state.bestKills);
    }
    document.getElementById("go-time").textContent = formatTime(state.time);
    document.getElementById("go-kills").textContent = state.kills;
    document.getElementById("go-lvl").textContent = state.level;
    document.getElementById("go-combo").textContent = "x" + state.maxCombo;
    document.getElementById("best-time").textContent = formatTime(state.bestTime);
    document.getElementById("best-kills").textContent = state.bestKills;
    document.getElementById("hud").classList.add("hidden");
    document.getElementById("gameover").classList.remove("hidden");
    tone(80, 0.45, "sawtooth", 0.1, -50);
  }

  function updateHUD() {
    document.getElementById("lvl").textContent = state.level;
    document.getElementById("time").textContent = formatTime(state.time);
    document.getElementById("kills").textContent = state.kills;
    document.getElementById("xp-bar").style.width = (state.xp / state.xpToLevel * 100) + "%";
    document.getElementById("hp-bar").style.width = (player.hp / player.maxHp * 100) + "%";
    document.getElementById("hp-text").textContent = Math.ceil(player.hp) + "/" + player.maxHp;

    const comboEl = document.getElementById("combo-display");
    if (state.combo > 1) {
      comboEl.classList.remove("hidden");
      document.getElementById("combo").textContent = state.combo;
    } else comboEl.classList.add("hidden");

    if (boss && boss.hp > 0) {
      document.getElementById("boss-bar-wrap").classList.remove("hidden");
      document.getElementById("boss-bar").style.width = (boss.hp / boss.maxHp * 100) + "%";
      document.getElementById("boss-name").textContent = boss.name || "ELITE THREAT";
    } else {
      document.getElementById("boss-bar-wrap").classList.add("hidden");
    }
  }

  function levelUp() {
    state.mode = "levelup";
    state.level++;
    state.xp = 0;
    state.xpToLevel = Math.floor(35 + state.level * 26);

    const owned = player.weapons.map(w => w.id);
    const choices = [];
    const pool = [...UPGRADES].sort(() => Math.random() - 0.5);

    for (const u of pool) {
      if (choices.length >= 3) break;
      if (u.type === "weapon" && owned.includes(u.id)) continue;
      if (u.type === "wlevel" && owned.length === 0) continue;
      // limit max weapons
      if (u.type === "weapon" && owned.length >= 6) continue;
      choices.push(u);
    }
    while (choices.length < 3) {
      const fallbacks = UPGRADES.filter(u => u.type === "passive" || u.type === "instant");
      choices.push(fallbacks[Math.floor(Math.random() * fallbacks.length)]);
    }

    const container = document.getElementById("upgrade-choices");
    container.innerHTML = "";
    choices.forEach(u => {
      const card = document.createElement("div");
      card.className = "upgrade-card";
      card.innerHTML = `
        <div class="name">${u.name}</div>
        <div class="desc">${u.desc}</div>
        <span class="tag ${u.tag || ""}">${u.tag || "upgrade"}</span>`;
      card.onclick = () => applyUpgrade(u);
      container.appendChild(card);
    });

    document.getElementById("levelup").classList.remove("hidden");
    tone(620, 0.08, "sine", 0.09);
    tone(820, 0.12, "sine", 0.07);
  }

  function applyUpgrade(u) {
    if (u.type === "weapon") {
      player.weapons.push({ id: u.id, cd: 0, level: 1 });
      if (u.id === "blade") {
        for (let i = 0; i < 2; i++) orbitBlades.push({ angle: (Math.PI*2/2)*i, r: 50 });
      }
      if (u.id === "drone") {
        drones.push({ angle: 0, r: 70, cd: 0 });
      }
    } else if (u.type === "wlevel") {
      const w = player.weapons[Math.floor(Math.random() * player.weapons.length)];
      if (w && w.level < (WEAPONS[w.id]?.maxLevel || 5)) {
        w.level++;
        if (w.id === "blade") {
          orbitBlades.push({ angle: Math.random()*Math.PI*2, r: 50 });
        }
      } else {
        player.passives.damage *= 1.12;
      }
    } else if (u.type === "passive") {
      if (u.id === "damage") player.passives.damage *= 1.2;
      if (u.id === "attackSpeed") player.passives.attackSpeed *= 1.18;
      if (u.id === "area") player.passives.area *= 1.22;
      if (u.id === "projectileSpeed") player.passives.projectileSpeed *= 1.25;
      if (u.id === "magnet") player.passives.magnet *= 1.35;
      if (u.id === "maxHp") { player.maxHp += 30; player.hp = Math.min(player.hp + 30, player.maxHp); }
      if (u.id === "armor") player.passives.armor += 1;
      if (u.id === "regen") player.passives.regen += 0.4;
      if (u.id === "speed") player.speed *= 1.12;
    } else if (u.type === "instant") {
      if (u.id === "heal") player.hp = Math.min(player.hp + 45, player.maxHp);
      if (u.id === "bomb") {
        for (const e of enemies) {
          e.hp -= 40 * player.passives.damage;
          e.hitFlash = 0.2;
        }
        if (boss) boss.hp -= 60 * player.passives.damage;
        spawnParticles(player.x, player.y, "#00f5d4", 30, 7);
        state.shake = 10;
        tone(200, 0.2, "sawtooth", 0.1);
      }
    }

    document.getElementById("levelup").classList.add("hidden");
    state.mode = "playing";
    updateHUD();
  }

  document.getElementById("btn-start").onclick = () => { ensureAudio(); startGame(); };
  document.getElementById("btn-again").onclick = startGame;
  document.getElementById("btn-menu").onclick = () => {
    state.mode = "menu";
    document.getElementById("gameover").classList.add("hidden");
    document.getElementById("menu").classList.remove("hidden");
  };

  // ============================================================
  //  SPAWNING
  // ============================================================
  let spawnTimer = 0;
  let bossTimer = 45;

  function spawnEnemy() {
    const side = Math.floor(Math.random() * 4);
    let x, y;
    if (side === 0) { x = rand(-30, W+30); y = -40; }
    else if (side === 1) { x = W+40; y = rand(-30, H+30); }
    else if (side === 2) { x = rand(-30, W+30); y = H+40; }
    else { x = -40; y = rand(-30, H+30); }

    const t = state.time;
    let type = "basic", hp = 18 + t * 1.6, speed = 1.05 + Math.min(t * 0.014, 1.7);
    let r = 11, color = "#f72585", score = 1, xp = 3;

    const roll = Math.random();
    if (t > 25 && roll < 0.18) {
      type = "fast"; hp *= 0.55; speed *= 1.85; r = 8; color = "#ff6b6b"; score = 2; xp = 4;
    } else if (t > 50 && roll < 0.28) {
      type = "tank"; hp *= 3.2; speed *= 0.5; r = 18; color = "#7209b7"; score = 4; xp = 8;
    } else if (t > 80 && roll < 0.36) {
      type = "spitter"; hp *= 1.4; speed *= 0.75; r = 13; color = "#4cc9f0"; score = 3; xp = 6;
    } else if (t > 110 && roll < 0.42) {
      type = "splitter"; hp *= 1.8; speed *= 0.9; r = 14; color = "#f72585"; score = 3; xp = 7;
    }

    enemies.push({
      x, y, r, hp, maxHp: hp, speed, type, color, score, xp,
      hitFlash: 0, shootCd: rand(1.5, 3)
    });
  }

  function spawnBoss() {
    const names = ["VOID HERALD", "NEON COLOSSUS", "ECHO TYRANT", "PRISM WARDEN"];
    boss = {
      x: W/2, y: -80,
      r: 32, hp: 400 + state.time * 8, maxHp: 400 + state.time * 8,
      speed: 0.7, color: "#ffd166", name: names[Math.floor(Math.random()*names.length)],
      hitFlash: 0, phase: 0, shootCd: 0, pattern: 0
    };
    state.shake = 8;
    floatText(W/2, H/2 - 40, "⚠ ELITE INCOMING", "#ffd166", 18);
    tone(150, 0.3, "sawtooth", 0.12);
    updateHUD();
  }

  // ============================================================
  //  COMBAT SYSTEMS
  // ============================================================
  function findNearest(maxD) {
    let best = null, bestD = maxD;
    for (const e of enemies) {
      const d = dist(player, e);
      if (d < bestD) { bestD = d; best = e; }
    }
    if (boss && boss.hp > 0) {
      const d = dist(player, boss);
      if (d < bestD) best = boss;
    }
    return best;
  }

  function fireWeapons(dt) {
    for (const w of player.weapons) {
      const def = WEAPONS[w.id];
      if (!def) continue;
      w.cd -= dt * player.passives.attackSpeed;
      if (w.cd > 0) continue;
      w.cd = def.cd * (1 - (w.level - 1) * 0.06);

      const dmgMul = player.passives.damage * (1 + (w.level - 1) * 0.15);
      const nearest = findNearest(240 * player.passives.area);

      if (w.id === "pulse" || w.id === "nova" || w.id === "barrage" || w.id === "drone") {
        const count = def.count + Math.floor((w.level - 1) / 2);
        const baseA = nearest ? ang(player, nearest) : player.angle;
        for (let i = 0; i < count; i++) {
          let a = baseA;
          if (def.spread) a += (i - (count-1)/2) * def.spread;
          else if (count > 1) a += (i - (count-1)/2) * 0.22;
          projectiles.push({
            x: player.x, y: player.y,
            vx: Math.cos(a) * def.speed * player.passives.projectileSpeed,
            vy: Math.sin(a) * def.speed * player.passives.projectileSpeed,
            r: 5, damage: def.dmg * dmgMul, life: def.life,
            color: def.color, type: w.id, aoe: def.aoe ? def.aoe * player.passives.area : 0,
            pierce: false
          });
        }
        tone(500 + rand(0,100), 0.035, "square", 0.035);
      }

      if (w.id === "arc") {
        const targets = [...enemies, ...(boss && boss.hp > 0 ? [boss] : [])]
          .filter(e => dist(player, e) < def.range * player.passives.area)
          .sort((a,b) => dist(player,a) - dist(player,b))
          .slice(0, 2 + w.level);
        for (const t of targets) {
          damageEntity(t, def.dmg * dmgMul);
          projectiles.push({
            x: player.x, y: player.y, tx: t.x, ty: t.y,
            life: 0.16, color: def.color, type: "lightning", r: 0, damage: 0
          });
        }
        if (targets.length) tone(780, 0.05, "sawtooth", 0.045);
      }

      if (w.id === "beam" && nearest) {
        const a = ang(player, nearest);
        projectiles.push({
          x: player.x, y: player.y,
          vx: Math.cos(a) * 22, vy: Math.sin(a) * 22,
          r: 4, damage: def.dmg * dmgMul, life: 0.14,
          color: def.color, type: "beam", pierce: true, aoe: 0
        });
      }

      if (w.id === "mine") {
        mines.push({
          x: player.x + rand(-20,20), y: player.y + rand(-20,20),
          r: 10, damage: def.dmg * dmgMul, life: def.life,
          aoe: def.aoe * player.passives.area, armed: 0.4, color: def.color
        });
      }
    }

    // Orbit blades
    if (player.weapons.some(w => w.id === "blade")) {
      const bladeW = player.weapons.find(w => w.id === "blade");
      const count = 2 + Math.floor((bladeW.level - 1));
      while (orbitBlades.length < count) orbitBlades.push({ angle: Math.random()*Math.PI*2, r: 50 });
      for (const b of orbitBlades) {
        b.angle += 0.1 * player.passives.attackSpeed;
        b.r = 48 * player.passives.area + bladeW.level * 3;
        const bx = player.x + Math.cos(b.angle) * b.r;
        const by = player.y + Math.sin(b.angle) * b.r;
        for (const e of enemies) {
          if (dist({x:bx,y:by}, e) < 12 + e.r) {
            damageEntity(e, 6 * player.passives.damage * (1 + bladeW.level * 0.1));
          }
        }
        if (boss && boss.hp > 0 && dist({x:bx,y:by}, boss) < 14 + boss.r) {
          damageEntity(boss, 6 * player.passives.damage * (1 + bladeW.level * 0.1));
        }
      }
    }

    // Drones
    for (const d of drones) {
      d.angle += 0.04;
      d.cd -= dt;
      if (d.cd <= 0) {
        d.cd = 0.7 / player.passives.attackSpeed;
        const nearest = findNearest(200);
        if (nearest) {
          const a = ang({ x: player.x + Math.cos(d.angle)*d.r, y: player.y + Math.sin(d.angle)*d.r }, nearest);
          projectiles.push({
            x: player.x + Math.cos(d.angle)*d.r,
            y: player.y + Math.sin(d.angle)*d.r,
            vx: Math.cos(a)*7, vy: Math.sin(a)*7,
            r: 4, damage: 9 * player.passives.damage, life: 1.1,
            color: "#90e0ef", type: "drone", aoe: 0
          });
        }
      }
    }
  }

  function damageEntity(e, amount) {
    e.hp -= amount;
    e.hitFlash = 0.12;
    if (e === boss) updateHUD();
  }

  function killEnemy(e, idx) {
    state.kills += e.score || 1;
    state.combo = Math.min(state.combo + 1, 30);
    state.comboTimer = 2.2;
    if (state.combo > state.maxCombo) state.maxCombo = state.combo;

    const xpVal = (e.xp || 3) * (1 + Math.floor(state.combo / 5) * 0.15);
    xpGems.push({
      x: e.x, y: e.y, r: 5 + (e.score > 2 ? 2 : 0),
      value: xpVal, life: 14, magnet: false
    });

    // Chance for pickup
    if (Math.random() < 0.06) {
      const types = ["heal", "magnet", "bomb"];
      pickups.push({
        x: e.x, y: e.y, r: 9,
        type: types[Math.floor(Math.random()*types.length)],
        life: 10
      });
    }

    // Splitter special
    if (e.type === "splitter" && e.r > 8) {
      for (let k = 0; k < 2; k++) {
        enemies.push({
          x: e.x + rand(-15,15), y: e.y + rand(-15,15),
          r: e.r * 0.6, hp: e.maxHp * 0.35, maxHp: e.maxHp * 0.35,
          speed: e.speed * 1.3, type: "basic", color: e.color,
          score: 1, xp: 2, hitFlash: 0, shootCd: 99
        });
      }
    }

    spawnParticles(e.x, e.y, e.color, 10, 4.5);
    floatText(e.x, e.y - 10, "+" + (e.score || 1), e.color);
    enemies.splice(idx, 1);
    tone(280 + rand(0,180), 0.04, "triangle", 0.04);
    updateHUD();
  }

  // ============================================================
  //  UPDATE
  // ============================================================
  function update(dt) {
    if (state.mode !== "playing") return;
    if (state.hitstop > 0) { state.hitstop -= dt; return; }

    state.time += dt;
    state.shake *= 0.88;

    // Combo decay
    if (state.combo > 1) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = Math.max(1, state.combo - 1);
        state.comboTimer = 0.6;
        updateHUD();
      }
    }

    // Regen
    if (player.passives.regen > 0 && player.hp < player.maxHp) {
      player.hp = Math.min(player.maxHp, player.hp + player.passives.regen * dt);
    }

    if (player.invuln > 0) player.invuln -= dt;

    // Movement
    const dx = mouse.x - player.x, dy = mouse.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 10) {
      player.x += (dx / d) * player.speed;
      player.y += (dy / d) * player.speed;
      player.angle = Math.atan2(dy, dx);
    }
    player.x = clamp(player.x, 18, W - 18);
    player.y = clamp(player.y, 18, H - 18);

    // Spawn enemies
    spawnTimer -= dt;
    const rate = Math.max(0.12, 0.9 - state.time * 0.007);
    if (spawnTimer <= 0) {
      const n = 1 + Math.floor(state.time / 35);
      for (let i = 0; i < n; i++) spawnEnemy();
      spawnTimer = rate;
    }

    // Boss timer
    bossTimer -= dt;
    if (bossTimer <= 0 && (!boss || boss.hp <= 0)) {
      spawnBoss();
      bossTimer = 50 + Math.random() * 25;
    }

    fireWeapons(dt);

    // Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.life -= dt;
      if (p.type === "lightning") {
        if (p.life <= 0) projectiles.splice(i, 1);
        continue;
      }
      p.x += p.vx; p.y += p.vy;
      if (p.life <= 0 || p.x < -60 || p.x > W+60 || p.y < -60 || p.y > H+60) {
        projectiles.splice(i, 1); continue;
      }

      let hit = false;
      for (let j = enemies.length - 1; j >= 0; j--) {
        const e = enemies[j];
        if (dist(p, e) < p.r + e.r) {
          damageEntity(e, p.damage);
          spawnParticles(p.x, p.y, p.color, 4, 2.5);
          if (p.aoe) {
            for (const e2 of enemies) {
              if (e2 !== e && dist(p, e2) < p.aoe) damageEntity(e2, p.damage * 0.55);
            }
            spawnParticles(p.x, p.y, p.color, 14, 5);
          }
          if (!p.pierce) { projectiles.splice(i, 1); hit = true; break; }
        }
      }
      if (hit) continue;

      if (boss && boss.hp > 0 && dist(p, boss) < p.r + boss.r) {
        damageEntity(boss, p.damage);
        spawnParticles(p.x, p.y, p.color, 6, 3);
        if (!p.pierce) projectiles.splice(i, 1);
      }
    }

    // Mines
    for (let i = mines.length - 1; i >= 0; i--) {
      const m = mines[i];
      m.life -= dt;
      m.armed -= dt;
      if (m.life <= 0) { mines.splice(i, 1); continue; }
      if (m.armed > 0) continue;
      let triggered = false;
      for (const e of enemies) {
        if (dist(m, e) < m.aoe * 0.6) { triggered = true; break; }
      }
      if (boss && boss.hp > 0 && dist(m, boss) < m.aoe * 0.6) triggered = true;
      if (triggered) {
        for (const e of enemies) {
          if (dist(m, e) < m.aoe) damageEntity(e, m.damage);
        }
        if (boss && boss.hp > 0 && dist(m, boss) < m.aoe) damageEntity(boss, m.damage);
        spawnParticles(m.x, m.y, m.color, 20, 6);
        state.shake = 6;
        tone(180, 0.15, "sawtooth", 0.08);
        mines.splice(i, 1);
      }
    }

    // Enemies AI
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;

      const a = ang(e, player);
      e.x += Math.cos(a) * e.speed;
      e.y += Math.sin(a) * e.speed;

      // Spitter shoots
      if (e.type === "spitter") {
        e.shootCd -= dt;
        if (e.shootCd <= 0 && dist(e, player) < 280) {
          e.shootCd = 2.2;
          const sa = ang(e, player);
          projectiles.push({
            x: e.x, y: e.y,
            vx: Math.cos(sa)*4.5, vy: Math.sin(sa)*4.5,
            r: 6, damage: 12, life: 2.5, color: "#4cc9f0",
            type: "enemyShot", aoe: 0, enemy: true
          });
        }
      }

      // Contact damage
      if (dist(e, player) < e.r + player.r && player.invuln <= 0) {
        let dmg = e.type === "tank" ? 14 : e.type === "fast" ? 8 : 10;
        dmg = Math.max(1, dmg - player.passives.armor);
        player.hp -= dmg;
        player.invuln = 0.65;
        state.shake = 7;
        spawnParticles(player.x, player.y, "#f72585", 8, 3.5);
        tone(110, 0.09, "sawtooth", 0.07);
        if (player.hp <= 0) { player.hp = 0; gameOver(); return; }
        updateHUD();
      }

      if (e.hp <= 0) killEnemy(e, i);
    }

    // Enemy projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      if (!p.enemy) continue;
      if (dist(p, player) < p.r + player.r && player.invuln <= 0) {
        player.hp -= Math.max(1, p.damage - player.passives.armor);
        player.invuln = 0.5;
        state.shake = 5;
        projectiles.splice(i, 1);
        if (player.hp <= 0) { player.hp = 0; gameOver(); return; }
        updateHUD();
      }
    }

    // Boss
    if (boss && boss.hp > 0) {
      boss.phase += dt;
      if (boss.hitFlash > 0) boss.hitFlash -= dt;
      const a = ang(boss, player);
      boss.x += Math.cos(a) * boss.speed;
      boss.y += Math.sin(a) * boss.speed;
      boss.shootCd -= dt;
      if (boss.shootCd <= 0) {
        boss.shootCd = 1.4;
        for (let k = 0; k < 8; k++) {
          const sa = (Math.PI * 2 / 8) * k + boss.phase;
          projectiles.push({
            x: boss.x, y: boss.y,
            vx: Math.cos(sa)*3.2, vy: Math.sin(sa)*3.2,
            r: 7, damage: 15, life: 3, color: "#ffd166",
            type: "enemyShot", enemy: true, aoe: 0
          });
        }
      }
      if (dist(boss, player) < boss.r + player.r && player.invuln <= 0) {
        player.hp -= Math.max(1, 16 - player.passives.armor);
        player.invuln = 0.8;
        state.shake = 10;
        if (player.hp <= 0) { player.hp = 0; gameOver(); return; }
        updateHUD();
      }
      if (boss.hp <= 0) {
        state.kills += 25;
        for (let k = 0; k < 5; k++) {
          xpGems.push({ x: boss.x+rand(-30,30), y: boss.y+rand(-30,30), r: 8, value: 15, life: 16, magnet: false });
        }
        spawnParticles(boss.x, boss.y, "#ffd166", 40, 8);
        floatText(boss.x, boss.y, "ELITE DOWN", "#ffd166", 20);
        state.shake = 14;
        boss = null;
        tone(300, 0.25, "square", 0.1);
        updateHUD();
      }
    }

    // XP gems
    const magRange = 50 * player.passives.magnet;
    for (let i = xpGems.length - 1; i >= 0; i--) {
      const g = xpGems[i];
      g.life -= dt;
      const dd = dist(g, player);
      if (dd < magRange) g.magnet = true;
      if (g.magnet) {
        const a = ang(g, player);
        g.x += Math.cos(a) * 8; g.y += Math.sin(a) * 8;
      }
      if (dd < player.r + 10) {
        state.xp += g.value;
        xpGems.splice(i, 1);
        tone(880, 0.03, "sine", 0.035);
        if (state.xp >= state.xpToLevel) levelUp();
        updateHUD();
        continue;
      }
      if (g.life <= 0) xpGems.splice(i, 1);
    }

    // Pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.life -= dt;
      if (dist(p, player) < player.r + p.r + 4) {
        if (p.type === "heal") {
          player.hp = Math.min(player.maxHp, player.hp + 30);
          floatText(player.x, player.y - 30, "+30 HP", "#4ade80");
        } else if (p.type === "magnet") {
          for (const g of xpGems) g.magnet = true;
          floatText(player.x, player.y - 30, "MAGNET", "#00f5d4");
        } else if (p.type === "bomb") {
          for (const e of enemies) { e.hp -= 55; e.hitFlash = 0.2; }
          if (boss) boss.hp -= 80;
          spawnParticles(player.x, player.y, "#f72585", 25, 7);
          state.shake = 9;
          floatText(player.x, player.y - 30, "PURGE", "#f72585");
        }
        pickups.splice(i, 1);
        updateHUD();
        continue;
      }
      if (p.life <= 0) pickups.splice(i, 1);
    }

    // Particles & texts
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx; p.y += p.vy;
      p.vx *= p.drag; p.vy *= p.drag;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      floatingTexts[i].y += floatingTexts[i].vy;
      floatingTexts[i].life -= dt;
      if (floatingTexts[i].life <= 0) floatingTexts.splice(i, 1);
    }
  }

  // ============================================================
  //  RENDER
  // ============================================================
  function draw() {
    ctx.save();
    if (state.shake > 0.35) {
      ctx.translate((Math.random()-0.5)*state.shake, (Math.random()-0.5)*state.shake);
    }

    // Background
    const bg = ctx.createRadialGradient(W/2, H/2, 0, W/2, H/2, H*0.85);
    bg.addColorStop(0, "#0a1525");
    bg.addColorStop(1, "#02040a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Stars / particles bg
    ctx.fillStyle = "rgba(140,210,255,0.22)";
    for (let i = 0; i < 70; i++) {
      const sx = (i * 71 + state.time * 4) % W;
      const sy = (i * 97 + 40) % H;
      ctx.fillRect(sx, sy, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
    }

    // Soft vignette
    const vg = ctx.createRadialGradient(W/2, H/2, H*0.25, W/2, H/2, H*0.9);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    // XP gems
    for (const g of xpGems) {
      ctx.beginPath(); ctx.arc(g.x, g.y, g.r + 5, 0, Math.PI*2);
      ctx.fillStyle = "rgba(0,245,212,0.18)"; ctx.fill();
      ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, Math.PI*2);
      ctx.fillStyle = "#00f5d4"; ctx.fill();
    }

    // Pickups
    for (const p of pickups) {
      const colors = { heal: "#4ade80", magnet: "#00f5d4", bomb: "#f72585" };
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 4, 0, Math.PI*2);
      ctx.fillStyle = (colors[p.type] || "#fff") + "33"; ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
      ctx.fillStyle = colors[p.type] || "#fff"; ctx.fill();
    }

    // Mines
    for (const m of mines) {
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI*2);
      ctx.fillStyle = m.armed > 0 ? "#666" : m.color; ctx.fill();
      if (m.armed <= 0) {
        ctx.beginPath(); ctx.arc(m.x, m.y, m.aoe * 0.5, 0, Math.PI*2);
        ctx.strokeStyle = m.color + "44"; ctx.lineWidth = 1; ctx.stroke();
      }
    }

    // Projectiles
    for (const p of projectiles) {
      if (p.type === "lightning") {
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.tx, p.ty);
        ctx.strokeStyle = p.color; ctx.lineWidth = 2.5;
        ctx.globalAlpha = Math.max(0, p.life * 6); ctx.stroke();
        ctx.globalAlpha = 1; continue;
      }
      if (p.type === "beam") {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 3, 0, Math.PI*2);
        ctx.fillStyle = p.color + "55"; ctx.fill();
      }
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
      ctx.fillStyle = p.color; ctx.fill();
    }

    // Orbit blades
    for (const b of orbitBlades) {
      const bx = player.x + Math.cos(b.angle) * b.r;
      const by = player.y + Math.sin(b.angle) * b.r;
      ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI*2);
      ctx.fillStyle = "#f72585"; ctx.fill();
      ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI*2);
      ctx.fillStyle = "rgba(247,37,133,0.22)"; ctx.fill();
    }

    // Drones
    for (const d of drones) {
      const dx = player.x + Math.cos(d.angle) * d.r;
      const dy = player.y + Math.sin(d.angle) * d.r;
      ctx.beginPath(); ctx.arc(dx, dy, 8, 0, Math.PI*2);
      ctx.fillStyle = "#90e0ef"; ctx.fill();
      ctx.beginPath(); ctx.arc(dx, dy, 13, 0, Math.PI*2);
      ctx.fillStyle = "rgba(144,224,239,0.2)"; ctx.fill();
    }

    // Enemies
    for (const e of enemies) {
      const flash = e.hitFlash > 0;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI*2);
      ctx.fillStyle = flash ? "#fff" : e.color; ctx.fill();
      if (e.type === "tank" || e.type === "spitter" || e.type === "splitter") {
        const pct = e.hp / e.maxHp;
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        ctx.fillRect(e.x - 12, e.y - e.r - 9, 24, 3);
        ctx.fillStyle = e.color;
        ctx.fillRect(e.x - 12, e.y - e.r - 9, 24 * pct, 3);
      }
    }

    // Boss
    if (boss && boss.hp > 0) {
      const flash = boss.hitFlash > 0;
      ctx.beginPath(); ctx.arc(boss.x, boss.y, boss.r + 12, 0, Math.PI*2);
      ctx.fillStyle = "rgba(255,209,102,0.15)"; ctx.fill();
      ctx.beginPath(); ctx.arc(boss.x, boss.y, boss.r, 0, Math.PI*2);
      ctx.fillStyle = flash ? "#fff" : boss.color; ctx.fill();
      // crown / detail
      ctx.beginPath(); ctx.arc(boss.x, boss.y - 8, 6, 0, Math.PI*2);
      ctx.fillStyle = "#fff"; ctx.fill();
    }

    // Player
    const inv = player.invuln > 0 && Math.floor(player.invuln * 14) % 2 === 0;
    if (!inv) {
      ctx.beginPath(); ctx.arc(player.x, player.y, player.r + 11, 0, Math.PI*2);
      ctx.fillStyle = "rgba(0,245,212,0.14)"; ctx.fill();
      ctx.beginPath(); ctx.arc(player.x, player.y, player.r, 0, Math.PI*2);
      ctx.fillStyle = "#00f5d4"; ctx.fill();
      ctx.beginPath();
      ctx.arc(player.x + Math.cos(player.angle)*4, player.y + Math.sin(player.angle)*4, 4.5, 0, Math.PI*2);
      ctx.fillStyle = "#fff"; ctx.fill();
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = p.life / p.max;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
      ctx.fillStyle = p.color; ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating texts
    ctx.textAlign = "center";
    for (const t of floatingTexts) {
      ctx.globalAlpha = Math.max(0, t.life);
      ctx.font = `bold ${t.size || 14}px Orbitron, sans-serif`;
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "left";

    ctx.restore();
  }

  // ============================================================
  //  LOOP
  // ============================================================
  function resize() {
    const maxW = Math.min(window.innerWidth, 520);
    const maxH = window.innerHeight;
    const aspect = W / H;
    let cw = maxW, ch = maxW / aspect;
    if (ch > maxH) { ch = maxH; cw = maxH * aspect; }
    canvas.style.width = cw + "px";
    canvas.style.height = ch + "px";
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resize);
  resize();

  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  document.getElementById("best-time").textContent = formatTime(state.bestTime);
  document.getElementById("best-kills").textContent = state.bestKills;
  requestAnimationFrame(loop);
})();
