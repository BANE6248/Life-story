// ===================== SIM ENGINE =====================
'use strict';
const NEEDS = [['hunger', '🍔', 'Hunger'], ['energy', '⚡', 'Energy'], ['bladder', '🚽', 'Bladder'], ['hygiene', '🛁', 'Hygiene'], ['fun', '🎉', 'Fun'], ['social', '💬', 'Social']];
const DECAY = { hunger: 6.2, energy: 4.4, bladder: 7.4, hygiene: 3.8, fun: 5.5, social: 4.2 }; // per game hour
const POS_EMO = ['happy', 'confident', 'energized', 'flirty', 'focused', 'inspired', 'playful'];
const SPAN = { baby: 3, child: 7, teen: 7, ya: 14, adult: 14, elder: 10 };
const NEXT_AGE = { baby: 'child', child: 'teen', teen: 'ya', ya: 'adult', adult: 'elder', elder: null };
const AGE_N = { baby: 'Baby', child: 'Child', teen: 'Teen', ya: 'Young Adult', adult: 'Adult', elder: 'Elder' };
const isAdultish = s => ['ya', 'adult', 'elder'].includes(s.age);

function makeSim(o) {
  const g = o.gender || (Math.random() < .5 ? 'f' : 'm'); const age = o.age || 'ya';
  const s = Object.assign({
    id: G.nextId++, first: choice(g === 'f' ? NAMES_F : NAMES_M), last: choice(SURNAMES), gender: g, age, ageDays: rint(0, 4),
    look: AV.randomLook(g, age), outfits: AV.randomOutfits(g, age), outfitCat: 'everyday', traits: [], asp: choice(Object.keys(ASP)), aspMs: 0, sat: 0, rewards: [],
    needs: { hunger: rand(60, 95), energy: rand(60, 95), bladder: rand(60, 95), hygiene: rand(60, 95), fun: rand(50, 90), social: rand(50, 90) },
    moodlets: [], emotion: 'fine', moodVal: 0, skills: {}, stats: {}, fat: 40, muscle: 30, calBal: 0, job: null, school: null, hh: null, lotId: null,
    x: 1, y: 1, face: 0, anim: 'idle', queue: [], cur: null, path: null, parents: [], whims: [], autonomy: true, lastAuto: 0,
  }, o);
  if (age === 'baby' && o.ageDays === undefined) s.ageDays = 0;
  s.look.gender = g; s.fat = s.look.fat ?? s.fat; s.muscle = s.look.muscle ?? s.muscle;
  if (!s.traits.length) s.traits = shuffle(Object.keys(TRAITS)).slice(0, age === 'child' ? 1 : age === 'teen' ? 2 : 3);
  G.sims.push(s); G.simMap[s.id] = s; return s;
}
const hasTrait = (s, t) => s.traits.includes(t) || (s.rewards || []).includes(t);
// ---------- needs & mood ----------
function addMoodlet(s, emo, w, mins, n, id) {
  id = id || n; const ex = s.moodlets.find(m => m.id === id);
  if (ex) { ex.until = mins ? G.t + mins : null; ex.w = Math.max(ex.w, w); return; }
  s.moodlets.push({ id, n, emo, w, until: mins ? G.t + mins : null });
}
function removeMoodlet(s, id) { s.moodlets = s.moodlets.filter(m => m.id !== id); }
function computeEmotion(s) {
  s.moodlets = s.moodlets.filter(m => !m.until || m.until > G.t);
  const nd = s.needs; const auto = [];
  if (s.age !== 'baby') {
    if (nd.hunger < 12) auto.push(['uncomfortable', 3, 'Starving']); else if (nd.hunger < 28) auto.push(['uncomfortable', 1, 'Hungry']);
    if (nd.energy < 10) auto.push(['tense', 2, 'Exhausted']); else if (nd.energy < 25) auto.push(['uncomfortable', 1, 'Tired']);
    if (nd.bladder < 15) auto.push(['uncomfortable', 3, 'Bursting']); else if (nd.bladder < 30) auto.push(['uncomfortable', 1, 'Gotta Go']);
    if (nd.hygiene < 20) auto.push(['embarrassed', 1, 'Smelly']);
    if (nd.fun < 15) auto.push(['bored', 2, 'Bored Stiff']); else if (nd.fun < 30) auto.push(['bored', 1, 'Bored']);
    if (nd.social < 15) auto.push(['sad', 2, 'Lonely']); else if (nd.social < 30) auto.push(['sad', 1, 'Lonely']);
    if (Object.values(nd).every(v => v > 70)) auto.push(['happy', 1, 'Content']);
    if (hasTrait(s, 'cheerful')) auto.push(['happy', 1, 'Cheerful']); if (hasTrait(s, 'gloomy') && Math.random() < .002) addMoodlet(s, 'sad', 1, 240, 'Gloomy Thoughts');
    if (hasTrait(s, 'self_assured')) auto.push(['confident', 1, 'Self-Assured']);
  }
  s.autoMoodlets = auto.map(a => ({ emo: a[0], w: a[1], n: a[2], auto: 1 }));
  const sum = {}; for (const m of [...s.moodlets, ...s.autoMoodlets]) sum[m.emo] = (sum[m.emo] || 0) + m.w;
  let best = 'fine', bw = 0; for (const e in sum) if (sum[e] > bw || (sum[e] === bw && POS_EMO.includes(e))) { best = e; bw = sum[e]; }
  if (bw < 1) best = 'fine';
  s.emotion = best; s.moodVal = 0; for (const e in sum) s.moodVal += POS_EMO.includes(e) || e === 'fine' ? sum[e] : -sum[e];
}
function decayNeeds(s, dtm) {
  const h = dtm / 60; const sleeping = s.cur && s.cur.sleeping;
  for (const k in DECAY) {
    let r = DECAY[k];
    for (const t of s.traits) if (TRAITS[t] && TRAITS[t].decay && TRAITS[t].decay[k]) r *= TRAITS[t].decay[k];
    if (hasTrait(s, 'steel_bladder') && k === 'bladder') r *= .5; if (hasTrait(s, 'never_weary') && k === 'energy') r *= .6; if (hasTrait(s, 'iron_stomach') && k === 'hunger') r *= .6;
    if (sleeping) r *= k === 'energy' ? 0 : k === 'bladder' ? .45 : k === 'hunger' ? .45 : k === 'fun' || k === 'social' ? .15 : .3;
    if (s.age === 'baby') r *= k === 'fun' ? 0 : 1.2;
    if (s.atWork) r *= k === 'fun' ? .7 : k === 'social' ? .2 : k === 'hygiene' ? .8 : .85;
    if (G.gathering && G.gathering.perks && G.gathering.perks.includes('energy') && k === 'energy') r *= .7;
    s.needs[k] = clamp(s.needs[k] - r * h, 0, 100);
    if (s.atWork && (k === 'bladder' || k === 'hunger')) s.needs[k] = Math.max(s.needs[k], 55);
  }
  // calories burn
  s.calBal -= 72 * h;
  if (s.needs.bladder <= 0 && s.age !== 'baby' && !s.atWork) { s.needs.bladder = 70; addMoodlet(s, 'embarrassed', 3, 240, 'Had an Accident'); notify(`${s.first} had an accident! 💦`, '💦', s.id); if (W3.lot && s.lotId === W3.lot.id) spawnDyn(W3.lot, 'puddle', Math.floor(s.x), Math.floor(s.y)); cancelAll(s); }
  if (s.needs.energy <= 0 && !sleeping && !s.atWork && s.age !== 'baby') { s.needs.energy = 20; addMoodlet(s, 'tense', 2, 300, 'Passed Out'); notify(`${s.first} passed out from exhaustion! 😵`, '😵', s.id); cancelAll(s); }
}
function gainSkill(s, id, xpPerHour, dtm) {
  if (!SKILLS[id]) return; let m = 1;
  for (const t of s.traits) if (TRAITS[t] && TRAITS[t].skill && TRAITS[t].skill[id]) m *= TRAITS[t].skill[id];
  const emoBoost = { fitness: 'energized', charisma: 'confident', logic: 'focused', programming: 'focused', writing: 'inspired', painting: 'inspired', music: 'inspired', comedy: 'playful', dancing: 'playful', social_media: 'playful', handiness: 'focused', cooking: 'inspired', gaming: 'focused', gardening: 'happy', mixology: 'confident' }[id];
  if (s.emotion === emoBoost) m *= 1.5; if (hasTrait(s, 'fast_learner')) m *= 1.3;
  if (G.gathering && G.gathering.perks && G.gathering.perks.includes('skill') && G.gathering.members.includes(s.id)) m *= 1.25;
  if (s.age === 'child') m *= 1.2;
  const before = skillLvl(s, id); s.skills[id] = (s.skills[id] || 0) + xpPerHour * dtm / 60 * m; const after = skillLvl(s, id);
  if (after > before) { notify(`${s.first} reached ${SKILLS[id].n} level ${after}! ${SKILLS[id].i}`, SKILLS[id].i, s.id); addMoodlet(s, 'confident', 1, 240, 'Learned Something'); sfx('level'); }
}
function bodyChange(s, workoutMin, kind) { // per minute of workout
  const fit = hasTrait(s, 'fit_to_t') ? 1.5 : 1;
  s.calBal -= workoutMin * 5.5 * fit;
  if (kind === 'strength') s.muscle = clamp(s.muscle + workoutMin / 60 * 1.6 * fit, 0, 100);
  else s.muscle = clamp(s.muscle + workoutMin / 60 * .6 * fit, 0, 100);
}
function dailyBody(s) {
  const k = hasTrait(s, 'glutton') ? 1.4 : 1;
  const delta = clamp(s.calBal / 900 * (s.calBal > 0 ? k : 1), -4, 4);
  s.fat = clamp(s.fat + delta, 0, 100); s.calBal = 0;
  if (!st(s, 'workedOutToday')) s.muscle = clamp(s.muscle - .35, 15, 100); s.stats.workedOutToday = 0;
}
// ---------- actions ----------
const ACT = {}; // filled in acts.js
function queueAct(s, id, opts = {}) {
  const def = ACT[id]; if (!def) { console.warn('no act', id); return null; }
  if (s.queue.length >= 8) return null;
  const it = Object.assign({ id, n: opts.label || (typeof def.n === 'function' ? def.n(opts) : def.n), i: opts.icon || def.i, si: 0, t: 0, uid: G.nextId++ }, opts);
  if (opts.front) s.queue.unshift(it); else s.queue.push(it);
  if (opts.interrupt && s.cur && s.cur.auto) cancelCur(s);
  return it;
}
function cancelCur(s, reason) {
  const it = s.cur; if (!it) return; const def = ACT[it.id];
  if (def && def.cancel) try { def.cancel(s, it); } catch (e) { console.error(e); }
  finishCleanup(s, it); s.cur = null; s.path = null; s.anim = 'idle';
}
function cancelAll(s) { cancelCur(s); s.queue = []; }
function finishCleanup(s, it) {
  if (it.objId) { const o = curLotObj(it.objId); if (o && o.users) for (let i = 0; i < o.users.length; i++) if (o.users[i] === s.id) o.users[i] = 0; }
  if (it.prevOutfit && s.outfitCat !== it.prevOutfit && !it.keepOutfit) s.outfitCat = it.prevOutfit;
  s.lift = 0; s.seatH = undefined; if (it.sleeping) it.sleeping = false;
  if (s.sitAt) { s.x = s.sitAt[0]; s.y = s.sitAt[1]; s.sitAt = null; }
}
function curLotObj(id) { return W3.lot && W3.lot.objMap ? W3.lot.objMap[id] : null; }
function curLot() { return lotById(G.lotId); }
function startNext(s) {
  if (!s.queue.length) return false;
  const it = s.queue.shift(); const def = ACT[it.id];
  if (def.cond) { const o = it.objId ? curLotObj(it.objId) : null; const r = def.cond(s, o, it); if (r !== true && r !== undefined) { if (!it.auto) { s.bubble = '🚫'; s.bubbleUntil = G.t + 20; if (typeof r === 'string' && isPlayable(s)) notify(`${s.first}: ${r}`, '🚫', s.id); } return true; } }
  it.steps = def.steps(s, it); it.si = 0; it.t = 0; s.cur = it;
  if (def.outfit && s.age !== 'baby') { it.prevOutfit = s.outfitCat; s.outfitCat = typeof def.outfit === 'function' ? def.outfit(s, it) : def.outfit; }
  return true;
}
function failAct(s, msg) {
  if (s.cur && !s.cur.auto && isPlayable(s) && msg) notify(`${s.first} ${msg}`, '🤷', s.id);
  if (isPlayable(s)) { s.bubble = '❓'; s.bubbleUntil = G.t + 15; } cancelCur(s);
}
const isPlayable = s => s.hh === G.activeHH;
// path following
function setPath(s, path) { s.path = path.slice(1).map(p => [p[0] + .5, p[1] + .5]); }
function moveAlong(s, dtm) {
  if (!s.path || !s.path.length) return true;
  let speed = (s.running ? 3.2 : 1.9) * dtm; if (s.age === 'child') speed *= .85; if (s.age === 'elder') speed *= .8;
  while (speed > 0 && s.path.length) {
    const [tx, ty] = s.path[0]; const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
    if (d < 1e-3) { s.path.shift(); continue; }
    s.face = Math.atan2(dx, dy);
    if (d <= speed) { s.x = tx; s.y = ty; s.path.shift(); speed -= d; } else { s.x += dx / d * speed; s.y += dy / d * speed; speed = 0; }
  }
  s.anim = s.running ? 'run' : 'walk';
  return !s.path.length;
}
function runCur(s, dtm) {
  const it = s.cur; const st_ = it.steps[it.si];
  if (!st_) { const def = ACT[it.id]; if (def.end) try { def.end(s, it); } catch (e) { console.error(e); } finishCleanup(s, it); s.cur = null; s.anim = 'idle'; if (def.ev) fireEvent(s, def.ev); return; }
  const lot = W3.lot;
  if (st_.go) {
    if (!it.pathed) {
      it.pathed = true; let goals, ig;
      if (st_.go === 'obj') {
        const o = curLotObj(st_.objId || it.objId); if (!o) return failAct(s, 'couldn\'t find that object.');
        let si = st_.slot !== undefined ? st_.slot : freeSlot(o, s.id); if (si < 0) return failAct(s, `can't — the ${objDef(o).name} is in use.`);
        o.users = o.users || []; o.users[si] = s.id; it.objId = o.id; it.slot = si;
        const info = slotInfo(lot, o, si); it.info = info;
        if (!info.tiles.length) return failAct(s, `can't reach the ${objDef(o).name}.`);
        goals = info.tiles;
      } else if (st_.go === 'sim') {
        const t = simById(st_.simId || it.target); if (!t || t.lotId !== s.lotId || t.offlot || t.atWork) return failAct(s, 'couldn\'t find them.');
        const tx = Math.floor(t.x), ty = Math.floor(t.y); goals = [[tx + 1, ty], [tx - 1, ty], [tx, ty + 1], [tx, ty - 1], [tx + 1, ty + 1], [tx - 1, ty - 1], [tx + 1, ty - 1], [tx - 1, ty + 1]].filter(g => walkable(lot, g[0], g[1]));
        if (Math.hypot(t.x - s.x, t.y - s.y) < 1.6) goals = [[Math.floor(s.x), Math.floor(s.y)]];
        if (!goals.length) return failAct(s, 'couldn\'t get close enough.');
      } else if (st_.go === 'pet') {
        const p = petById(st_.petId || it.pet); if (!p || p.lotId !== s.lotId) return failAct(s, 'couldn\'t find the pet.');
        const tx = Math.floor(p.x), ty = Math.floor(p.y); goals = [[tx + 1, ty], [tx - 1, ty], [tx, ty + 1], [tx, ty - 1]].filter(g => walkable(lot, g[0], g[1])); if (Math.hypot(p.x - s.x, p.y - s.y) < 1.5) goals = [[Math.floor(s.x), Math.floor(s.y)]];
      } else if (st_.go === 'tile') goals = [[st_.x, st_.y]];
      else if (st_.go === 'entry') { const e = entryPoint(lot); goals = [e, [e[0] - 1, e[1]], [e[0] + 1, e[1]]]; }
      const p = findPath(lot, s.x, s.y, goals, ig); if (!p) return failAct(s, 'can\'t get there — the route is blocked.');
      setPath(s, p); it.dest = p[p.length - 1];
    }
    if (moveAlong(s, dtm)) {
      it.pathed = false;
      if (st_.go === 'obj' && it.info) {
        const info = it.info, o = curLotObj(it.objId); const def = o && objDef(o);
        s.face = info.face;
        if (info.on) {
          s.sitAt = [s.x, s.y];
          let sx = info.stand[0], sy = info.stand[1];
          if (info.lie) { sx += Math.sin(info.face) * .85; sy += Math.cos(info.face) * .85; s.lift = def.bed ? .5 : def.id === 'bathtub' ? .3 : .52; }
          else if (def.seat || def.seatH) { sx -= Math.sin(info.face) * .08; sy -= Math.cos(info.face) * .08; s.seatH = def.seatH || (def.id === 'stool_bar' ? .72 : def.id === 'beanbag' ? .28 : .45); }
          else if (def.id === 'treadmill' || def.id === 'yoga_mat' || def.id === 'dance_floor') s.lift = def.id === 'treadmill' ? .2 : .02;
          s.x = sx; s.y = sy;
        }
      }
      if (st_.go === 'sim') { const t = simById(st_.simId || it.target); if (t) s.face = Math.atan2(t.x - s.x, t.y - s.y); }
      if (st_.go === 'pet') { const p = petById(st_.petId || it.pet); if (p) s.face = Math.atan2(p.x - s.x, p.y - s.y); }
      it.si++;
    }
    return;
  }
  if (st_.fn) { const r = st_.fn(s, it); if (r === 'fail') return failAct(s); if (r === 'wait') return; it.si++; it.t = 0; return; }
  if (st_.do) {
    s.anim = typeof st_.do === 'function' ? st_.do(s, it) : st_.do; if (st_.bubble && (isPlayable(s) || it.id === 'social')) { s.bubble = st_.bubble; s.bubbleUntil = G.t + 2; }
    if (st_.sleeping) it.sleeping = true;
    if (st_.face) { const t = simById(it.target); if (t) s.face = Math.atan2(t.x - s.x, t.y - s.y); }
    it.t += dtm; const h = dtm / 60;
    if (st_.rate) for (const k in st_.rate) { let v = st_.rate[k]; if (k === 'fun' && G.gathering && G.gathering.perks && G.gathering.perks.includes('fun') && G.gathering.members.includes(s.id)) v *= 1.3; if (s.needs[k] !== undefined) s.needs[k] = clamp(s.needs[k] + v * h, 0, 100); }
    if (st_.skill) gainSkill(s, st_.skill[0], st_.skill[1], dtm);
    if (st_.skill2) gainSkill(s, st_.skill2[0], st_.skill2[1], dtm);
    if (st_.workout) { bodyChange(s, dtm, st_.workout); s.stats.workedOutToday = 1; }
    if (st_.fx) st_.fx(s, it, dtm);
    const dur = typeof st_.dur === 'function' ? st_.dur(s, it) : st_.dur;
    if ((dur && it.t >= dur) || (st_.until && st_.until(s, it))) { it.si++; it.t = 0; if (st_.after) st_.after(s, it); }
    return;
  }
  it.si++;
}
function simTick(s, dtm) {
  if (s.dead) return;
  if (s.offlot || s.lotId !== G.lotId) { offlotTick(s, dtm); return; }
  if (s.atWork) { decayNeeds(s, dtm); return; }
  decayNeeds(s, dtm);
  if (s.age === 'baby') { babyTick(s, dtm); return; }
  if (s.socialUntil && s.socialUntil > G.t) { const t = simById(s.socialWith); if (t) s.face = Math.atan2(t.x - s.x, t.y - s.y); s.anim = s.socialAnim || 'talk2'; return; }
  if (s.cur && !s.cur.sleeping && G.settings.freeWill && !s.cur.crit && s.cur.id !== 'go_work' && s.cur.id !== 'leave_lot') {
    const crit = ['bladder', 'hunger', 'energy'].find(k => s.needs[k] < (k === 'energy' ? 8 : 14));
    const def = ACT[s.cur.id];
    if (crit && !(def && def.adv && def.adv[crit] > 0) && !(s.cur.id === 'eat' && crit === 'hunger')) { cancelCur(s); s.idleT = 0; autonomy(s, true); }
  }
  if (!s.cur) { if (s.queue.length) { startNext(s); } }
  if (s.cur) { try { runCur(s, dtm); } catch (e) { console.error('act error', s.cur && s.cur.id, e); cancelCur(s); } return; }
  // idle
  s.anim = 'idle'; s.idleT = (s.idleT || 0) + dtm;
  const playable = isPlayable(s);
  const waitT = playable ? (s.id === G.selId ? 6 : 2.5) : .8;
  if ((s.autonomy !== false || !playable) && (G.settings.freeWill || !playable) && s.idleT > waitT) { s.idleT = 0; autonomy(s); }
}
function offlotTick(s, dtm) {
  if (s.atWork) { decayNeeds(s, dtm); return; }
  // off-screen sims are assumed to take care of themselves
  const h = dtm / 60; for (const k in s.needs) s.needs[k] = clamp(s.needs[k] + (70 - s.needs[k]) * .08 * h, 0, 100);
  if (s.age === 'baby') { for (const k in s.needs) s.needs[k] = clamp(s.needs[k] + (60 - s.needs[k]) * .2 * h, 0, 100); }
}
// ---------- autonomy ----------
function needUrgency(v) { const d = (100 - v) / 100; return d * d * 3.2 + d * .4; }
function autonomy(s, urgent) {
  const lot = W3.lot; if (!lot) return;
  const cands = [];
  const prefOf = tags => { let m = 1; for (const t of s.traits) { const p = TRAITS[t] && TRAITS[t].pref; if (p) for (const tg of tags || []) if (p[tg]) m *= p[tg]; } return m; };
  const nearSims = G.sims.filter(o => o !== s && o.lotId === lot.id && !o.offlot && !o.atWork && !o.dead && o.age !== 'baby');
  for (const o of lot.objects) {
    const d = objDef(o); if (!d || !d.acts) continue;
    const c = objCenter(o); const dist = Math.hypot(c[0] - s.x, c[1] - s.y);
    for (const aid of d.acts) {
      const a = ACT[aid]; if (!a || a.noAuto || !a.adv) continue;
      if (a.ages && !a.ages.includes(s.age)) continue;
      if (a.cond) { const r = a.cond(s, o, { auto: true }); if (r !== true && r !== undefined) continue; }
      if (freeSlot(o, s.id) < 0) continue;
      if (!isPlayable(s) && a.cost) continue;
      let sc = 0; for (const k in a.adv) { const nv = s.needs[k] !== undefined ? s.needs[k] : 50; sc += a.adv[k] * needUrgency(nv); }
      if (a.base) sc += a.base;
      sc *= prefOf(a.tags);
      if (G.gathering && G.gathering.members.includes(s.id) && a.tags && a.tags.some(t => G.gathering.tags.includes(t))) sc *= 2.2;
      if (s.emotion === 'energized' && a.tags && a.tags.includes('fitness')) sc *= 1.5;
      if (s.emotion === 'inspired' && a.tags && a.tags.includes('creative')) sc *= 1.5;
      if (s.emotion === 'focused' && a.tags && a.tags.includes('logic')) sc *= 1.5;
      if (s.emotion === 'playful' && a.tags && a.tags.includes('fun')) sc *= 1.3;
      sc = sc / (1 + dist * .06) * rand(.75, 1.25);
      if (sc > .5) cands.push([sc, aid, o]);
    }
  }
  // social
  if (nearSims.length && s.age !== 'baby') {
    for (const t of nearSims) {
      if (t.cur && t.cur.sleeping) continue; const r = rel(s.id, t.id);
      let sc = 22 * needUrgency(s.needs.social) * (hasTrait(s, 'outgoing') ? 1.6 : hasTrait(s, 'loner') ? .5 : 1) * (1 + Math.max(0, r.f) / 100);
      sc /= (1 + Math.hypot(t.x - s.x, t.y - s.y) * .08);
      cands.push([sc * rand(.7, 1.3), 'social', t]);
    }
  }
  // pets
  for (const p of G.pets) if (p.lotId === lot.id && !p.offlot && (p.hh === s.hh || !isPlayable(s))) cands.push([10 * needUrgency(s.needs.fun) * (hasTrait(s, p.kind === 'cat' ? 'cat_lover' : 'dog_lover') ? 2 : 1) * rand(.5, 1.2), 'pet', p]);
  // visitors leave
  if (s.visitUntil && G.t > s.visitUntil) { queueAct(s, 'leave_lot', { auto: true }); return; }
  if (!cands.length) { wander(s); return; }
  cands.sort((a, b) => b[0] - a[0]);
  const pickc = cands[Math.random() < .7 ? 0 : Math.min(cands.length - 1, rint(0, 2))];
  if (pickc[1] === 'social') { const t = pickc[2]; const sid = pickSocialAuto(s, t); if (sid) queueSocial(s, t, sid, true); return; }
  if (pickc[1] === 'pet') { const p = pickc[2]; queueAct(s, choice(['pet_pet', 'play_pet']), { pet: p.id, auto: true }); return; }
  const [, aid, o] = pickc; const a = ACT[aid];
  let opts = { objId: o.id, auto: true, front: !!urgent, crit: !!urgent };
  if (a.autoOpts) Object.assign(opts, a.autoOpts(s, o));
  queueAct(s, aid, opts);
}
function wander(s) { const lot = W3.lot; const t = randomFreeTile(lot, [s.x, s.y], 4); queueAct(s, 'goto', { x: t[0], y: t[1], auto: true, label: 'Wander' }); }
function spawnDyn(lot, type, x, y, state, z) {
  if (!inLot(lot, x, y)) return null;
  const o = { id: G.nextId++, type, x, y, rot: 0, v: 0, users: [], state: state || {} }; if (z !== undefined) o.z = z;
  lot.objects.push(o); rebuildOcc(lot); if (W3.lot === lot) W3.addObj(o); return o;
}
function despawnObj(lot, o) { removeObj(lot, o); if (W3.lot === lot) W3.removeObj(o); }
function nearestObj(lot, s, pred) { let best = null, bd = 1e9; for (const o of lot.objects) { if (!pred(o)) continue; const c = objCenter(o); const d = Math.hypot(c[0] - s.x, c[1] - s.y); if (d < bd) { bd = d; best = o; } } return best; }
function freeSurfaceNear(lot, x, y) {
  let best = null, bd = 1e9;
  for (const k in lot.surf) { const [sx, sy] = k.split(',').map(Number); if (lot.objects.some(o => (objDef(o).food || o.type === 'dirty' || objDef(o).onSurface) && o.x === sx && o.y === sy)) continue; const d = Math.hypot(sx - x, sy - y); if (d < bd && d < 8) { bd = d; best = [sx, sy]; } }
  return best;
}
// ---------- events, whims, aspirations ----------
const WHIMS = [
  { ev: 'social', n: 'Chat with someone', i: '💬', pts: 100 }, { ev: 'eat', n: 'Eat a good meal', i: '🍽️', pts: 100 }, { ev: 'workout', n: 'Work out', i: '🏋️', pts: 150 },
  { ev: 'tv', n: 'Watch TV', i: '📺', pts: 80 }, { ev: 'joke', n: 'Tell a joke', i: '😂', pts: 120 }, { ev: 'flirt', n: 'Flirt with someone', i: '😘', pts: 150 },
  { ev: 'cook', n: 'Cook a meal', i: '🍳', pts: 150 }, { ev: 'read', n: 'Read a book', i: '📖', pts: 120 }, { ev: 'dance', n: 'Dance', i: '💃', pts: 150 },
  { ev: 'paint', n: 'Paint something', i: '🎨', pts: 150 }, { ev: 'shower', n: 'Take a shower', i: '🚿', pts: 80 }, { ev: 'hug', n: 'Hug someone', i: '🤗', pts: 120 },
  { ev: 'pet', n: 'Play with a pet', i: '🐾', pts: 120 }, { ev: 'outfit', n: 'Change outfits', i: '👗', pts: 80 }, { ev: 'travel', n: 'Go somewhere fun', i: '🚗', pts: 150 },
  { ev: 'music', n: 'Play music', i: '🎵', pts: 150 }, { ev: 'games', n: 'Play a game', i: '🎮', pts: 120 }, { ev: 'garden', n: 'Do some gardening', i: '🌱', pts: 120 },
];
function refreshWhims(s) { while (s.whims.length < 2) { const w = choice(WHIMS); if (!s.whims.some(x => x.ev === w.ev)) s.whims.push(Object.assign({}, w)); } }
function fireEvent(s, ev) {
  if (!isPlayable(s)) return;
  const i = s.whims.findIndex(w => w.ev === ev);
  if (i >= 0) { const w = s.whims[i]; s.sat += w.pts; s.whims.splice(i, 1); addMoodlet(s, 'happy', 1, 180, 'Fulfilled a Want', 'whim'); notify(`${s.first} fulfilled a want: ${w.n} (+${w.pts} pts)`, '✨', s.id); sfx('whim'); refreshWhims(s); }
  if (G.gathering && G.gathering.members.includes(s.id) && G.gathering.tags.includes(ev)) { const c = G.clubs.find(c => c.id === G.gathering.club); if (c) c.points += 15; }
}
function checkAspiration(s) {
  const asp = ASP[s.asp]; if (!asp || s.aspMs >= asp.ms.length) return;
  const goals = asp.ms[s.aspMs]; if (goals.every(g => { try { return g[1](s); } catch (e) { return false; } })) {
    s.aspMs++; const pts = 400 + s.aspMs * 250; s.sat += pts; addMoodlet(s, 'confident', 2, 480, 'Milestone Reached');
    notify(`${s.first} completed an aspiration milestone in ${asp.n}! +${pts} satisfaction`, '🏆', s.id); sfx('level');
    if (s.aspMs >= asp.ms.length) { notify(`🎉 ${s.first} completed the ${asp.n} aspiration!`, '🌟', s.id); s.stats.aspDone = (s.stats.aspDone || 0) + 1; }
  }
}
