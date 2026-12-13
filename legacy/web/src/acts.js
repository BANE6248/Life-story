// ===================== INTERACTIONS =====================
'use strict';
const ADULTS = ['teen', 'ya', 'adult', 'elder'], ALL = ['child', 'teen', 'ya', 'adult', 'elder'], KIDS = ['child'];
function U(id, n, i, o) { // standard "go to object, do something" interaction
  ACT[id] = Object.assign({ n, i, steps: (s, it) => [{ go: 'obj' }, ...(o.pre || []), { do: o.anim || 'idle', dur: o.dur, until: o.until, rate: o.rate, skill: o.skill, skill2: o.skill2, fx: o.fx, workout: o.workout, sleeping: o.sleeping, bubble: o.bubble }, ...(o.post || [])] }, o);
}
const powerOK = (s, o) => { const h = hhById(s.hh); if (h && h.powerOff && W3.lot && W3.lot.ownerHH === h.id) return 'The power is shut off — pay your bills!'; return true; };
const notBroken = (s, o) => o && o.state && o.state.broken ? 'It\'s broken — needs repair.' : true;
const both = (...fs) => (s, o, it) => { for (const f of fs) { const r = f(s, o, it); if (r !== true && r !== undefined) return r; } return true; };
const charge = (s, amt) => { const h = hhById(s.hh); if (!h) return true; if (h.funds < amt) { notify(`Not enough Simoleons (${fmt(amt)} needed).`, '💸'); return false; } h.funds -= amt; return true; };
const breakChance = (s, o, p = .006) => { if (o && objDef(o).breakable && Math.random() < p) { o.state.broken = true; notify(`The ${objDef(o).name} broke!`, '🔧'); s.bubble = '💥'; s.bubbleUntil = G.t + 20; } };
// ----- basic -----
ACT.goto = { n: 'Go Here', i: '👣', noAuto: 1, steps: (s, it) => [{ go: 'tile', x: it.x, y: it.y }] };
ACT.leave_lot = { n: 'Leave', i: '👋', noAuto: 1, steps: (s, it) => [{ go: 'entry' }, { fn: s => { s.lotId = null; s.offlot = true; s.visitUntil = 0; s.queue = []; } }] };
ACT.go_work = { n: 'Go to Work', i: '💼', noAuto: 1, outfit: s => s.job && !CAREERS[s.job.id].teen ? 'formal' : 'everyday', keepOutfit: 1, steps: (s, it) => [{ go: 'entry' }, { fn: s => { s.atWork = true; s.workEnd = it.end; s.queue = []; notify(`${s.first} left for ${it.school ? 'school' : 'work'}.`, it.school ? '🎒' : '💼', s.id); } }] };
// ----- seating -----
U('sit', 'Sit', '🪑', { anim: (s, it) => s.cur && s.cur.target ? 'talk_sit' : 'sit', dur: 40, rate: { energy: 2 }, adv: { energy: 4 }, base: 1, ages: ALL });
ACT.sit.steps = (s, it) => [{ go: 'obj' }, { do: 'sit', dur: it.auto ? rint(20, 60) : 600, rate: { energy: 2 }, until: s => s.queue.length > 0 }];
U('nap', 'Nap', '😪', { anim: 'sleep', until: s => s.needs.energy >= 95, dur: 120, rate: { energy: 9 }, sleeping: 1, adv: { energy: 22 }, tags: ['nap'], ages: ALL, cond: (s, o, it) => !(it && it.auto) || s.needs.energy < 40 || 'no' });
U('play_cards', 'Play Solitaire', '🃏', { anim: 'counter', dur: 45, rate: { fun: 16 }, skill: ['logic', 25], adv: { fun: 12 }, tags: ['games', 'fun'], ages: ALL, ev: 'games' });
U('admire', 'Admire', '😍', { anim: 'admire', dur: 12, rate: { fun: 10 }, adv: { fun: 3 }, ages: ALL, fx: (s, it, d) => { if (it.t + d >= 11) addMoodlet(s, 'inspired', 1, 120, 'Appreciated Decor'); } });
U('homework', 'Do Homework', '📝', { anim: 'type', dur: 50, rate: { fun: -4 }, skill: ['logic', 15], ages: ['child', 'teen'], cond: (s, o, it) => !s.school ? 'No homework.' : (it && it.auto && (s.school.hw || 0) >= 70) ? 'done' : true, adv: { fun: 0 }, base: 16, fx: (s, it, d) => { s.school.hw = Math.min(100, (s.school.hw || 0) + d * 2.2); s.school.perf = clamp(s.school.perf + d * .25, -100, 100); }, end: s => { addMoodlet(s, 'confident', 1, 240, 'Homework Done'); } });
U('study_desk', 'Study', '📚', { anim: 'read_sit', dur: 60, skill: ['logic', 40], rate: { fun: -2 }, adv: { fun: 1 }, base: 1, tags: ['logic'], ages: ALL });
U('prep_food', 'Prep a Salad', '🥗', { anim: 'counter', dur: 25, skill: ['cooking', 35], adv: { hunger: 20 }, ages: ADULTS, cond: (s) => charge(s, 0) ? true : '', end: s => { serveMeal(s, MEALS.find(m => m.id === 'salad'), 1); } });
U('wash_dishes', 'Wash Dishes', '🧽', { anim: 'wash', dur: 15, adv: { hygiene: 1 }, base: 0, tags: ['clean'], ages: ADULTS, cond: (s) => W3.lot.objects.some(o => o.type === 'dirty') ? true : 'No dirty dishes.', end: s => { const d = W3.lot.objects.filter(o => o.type === 'dirty'); d.slice(0, 3).forEach(o => despawnObj(W3.lot, o)); if (hasTrait(s, 'neat')) addMoodlet(s, 'happy', 1, 120, 'Squeaky Clean'); } });
U('wash_hands', 'Wash Hands', '🧼', { anim: 'wash', dur: 5, rate: { hygiene: 80 }, adv: { hygiene: 6 }, ages: ALL });
U('drink_water', 'Drink Water', '💧', { anim: 'drink', dur: 5, rate: { hunger: 20 }, adv: { hunger: 2 }, ages: ALL });
U('brush_teeth', 'Brush Teeth', '🪥', { anim: 'wash', dur: 8, rate: { hygiene: 70 }, adv: { hygiene: 7 }, ages: ALL, end: s => addMoodlet(s, 'confident', 1, 240, 'Fresh Breath') });
// ----- beds -----
ACT.sleep = { n: 'Sleep', i: '😴', adv: { energy: 60 }, ages: ALL, outfit: 'sleep', steps: (s, it) => [{ go: 'obj' }, { do: 'sleep', sleeping: 1, until: s => s.needs.energy >= 99 || (it.wakeAt && G.t >= it.wakeAt), dur: 900, rate: { energy: 13 }, bubble: '💤', fx: (s, it, d) => { const o = curLotObj(it.objId); const m = o ? (objDef(o).energyMult || 1) : 1; s.needs.energy = clamp(s.needs.energy + 13 * (m - 1) * d / 60, 0, 100); } }], end: s => { const o = curLotObj(s.cur.objId); if (o && objDef(o).comfort >= 8) addMoodlet(s, 'happy', 1, 300, 'Slept Like Royalty'); addMoodlet(s, 'energized', 1, 180, 'Well Rested'); }, cond: (s, o, it) => { const hr = hourOf(G.t); if (it && it.auto) return s.needs.energy < 35 || ((hr >= 21 || hr < 7) && s.needs.energy < 80) || 'no'; return s.needs.energy < 92 || 'Not sleepy.'; } };
U('relax_bed', 'Relax', '🛌', { anim: 'lie', dur: 40, rate: { energy: 5, fun: 4 }, adv: { energy: 5, fun: 3 }, ages: ALL });
U('jump_bed', 'Jump on Bed', '🤸', { anim: 'jump', dur: 15, rate: { fun: 45, energy: -10 }, adv: { fun: 18 }, ages: ['child', 'teen'], tags: ['fun'], pre: [{ fn: (s, it) => { s.lift = .5; } }], ev: 'games' });
ACT.cuddle = { n: 'Cuddle', i: '🥰', noAuto: 1, ages: ADULTS, targetSim: 1, cond: (s, o, it) => it.target ? true : 'Choose someone to cuddle.', steps: (s, it) => bedPair(s, it, 'lie', 40, 4, { social: 40, fun: 20 }), end: (s, it) => { const t = simById(it.target); rel(s.id, t.id).r = clamp(rel(s.id, t.id).r + 5, 0, 100); addMoodlet(s, 'happy', 2, 240, 'Cozy Cuddles'); addMoodlet(t, 'happy', 2, 240, 'Cozy Cuddles'); } };
ACT.woohoo = { n: 'WooHoo', i: '💞', noAuto: 1, ages: ['ya', 'adult', 'elder'], targetSim: 1, cond: (s, o, it) => { const t = simById(it.target); if (!t) return 'Choose your partner.'; const r = rel(s.id, t.id); return r.r >= 45 || 'Romance too low.'; }, steps: (s, it) => bedPair(s, it, 'lie', 30, 1, { fun: 60, social: 50, energy: -6, hygiene: -10 }, '💕'), end: (s, it) => { const t = simById(it.target); const r = rel(s.id, t.id); r.r = clamp(r.r + 10, 0, 100); for (const x of [s, t]) { addMoodlet(x, 'happy', 3, 360, 'Afterglow'); bump(x, 'woohoo'); } if (it.baby) tryBaby(s, t); } };
ACT.try_baby = Object.assign({}, ACT.woohoo, { n: 'Try for Baby', i: '👶', steps: (s, it) => { it.baby = 1; return bedPair(s, it, 'lie', 30, 1, { fun: 50, social: 50 }, '💕'); }, cond: (s, o, it) => { const t = simById(it.target); if (!t) return 'Choose your partner.'; const r = rel(s.id, t.id); if (!(r.partner || r.engaged || r.married)) return 'Must be partners first.'; if (s.age === 'elder' && t.age === 'elder') return 'Too old for babies.'; return true; } });
function bedPair(s, it, anim, dur, _, rate, bubble) {
  const t = simById(it.target);
  return [{ go: 'obj' }, { fn: (s, it) => { if (!t || t.lotId !== s.lotId) return 'fail'; const o = curLotObj(it.objId); const other = objSlots(o).findIndex((sl, i) => i !== it.slot); if (other < 0) return 'fail'; cancelCur(t); t.queue = []; const ti = queueAct(t, 'join_bed', { objId: o.id, slot: other, front: 1, dur, label: it.n, icon: it.i }); } },
    { do: anim, dur, rate, bubble: bubble || '💗' }];
}
ACT.join_bed = { n: 'Join', i: '💗', noAuto: 1, steps: (s, it) => [{ go: 'obj', slot: it.slot }, { do: 'lie', dur: it.dur || 30, rate: { social: 40, fun: 40 }, bubble: '💗' }] };
function tryBaby(a, b) {
  const mom = a.gender === 'f' && a.age !== 'elder' ? a : b.gender === 'f' && b.age !== 'elder' ? b : null;
  if (!mom || a.gender === b.gender) { notify(`${a.first} and ${b.first} can't conceive together — try adopting via the phone!`, '💡'); return; }
  if (mom.pregnant) return;
  if (Math.random() < .55) { mom.pregnant = { t0: G.t, partner: mom === a ? b.id : a.id }; addMoodlet(mom, 'happy', 2, 600, 'Expecting!'); setTimeout(() => notify(`🍼 ${mom.first} is pregnant!`, '🤰', mom.id), 400); }
  else notify(`No baby this time for ${a.first} and ${b.first}… keep trying!`, '💭');
}
ACT.check_baby = { n: 'Check on Baby', i: '👶', ages: ADULTS, adv: { social: 5 }, base: 0, cond: (s, o) => babyInCrib(o) ? true : 'The crib is empty.', steps: (s, it) => [{ go: 'obj' }, { do: 'hold_baby', dur: 20, rate: { social: 20 }, fx: (s, it, d) => { const b = babyInCrib(curLotObj(it.objId)); if (b) { b.needs.hunger = clamp(b.needs.hunger + d * 2.5, 0, 100); b.needs.hygiene = clamp(b.needs.hygiene + d * 2.5, 0, 100); b.needs.social = clamp(b.needs.social + d * 3, 0, 100); b.needs.energy = clamp(b.needs.energy + d * 1.2, 0, 100); rel(s.id, b.id).f = clamp(rel(s.id, b.id).f + d * .2, -100, 100); } } }], end: s => addMoodlet(s, 'happy', 1, 240, 'Baby Snuggles') };
function babyInCrib(o) { return o && G.sims.find(b => b.age === 'baby' && b.cribId === o.id && !b.dead); }
function babyTick(s, dtm) { s.anim = s.needs.energy < 55 ? 'sleep' : 'lie'; const crib = W3.lot && W3.lot.objMap[s.cribId]; if (crib) { const c = objCenter(crib); s.face = crib.rot * Math.PI / 2; s.x = c[0] + Math.sin(s.face) * .25; s.y = c[1] + Math.cos(s.face) * .25; s.lift = .42; } s.needs.energy = clamp(s.needs.energy + (s.anim === 'sleep' ? .25 : -.02) * dtm, 0, 100); if (s.needs.hunger < 20 || s.needs.hygiene < 15 || s.needs.social < 15) { s.bubble = '😭'; s.bubbleUntil = G.t + 2; if (Math.random() < dtm * .02) for (const p of hhMembers(s)) if (isAdultish(p)) addMoodlet(p, 'tense', 1, 120, 'Crying Baby'); } }
// ----- plumbing -----
U('use_toilet', 'Use Toilet', '🚽', { anim: 'toilet', until: s => s.needs.bladder >= 99, dur: 15, rate: { bladder: 420 }, adv: { bladder: 75 }, ages: ALL, cond: notBroken, end: (s, it) => breakChance(s, curLotObj(it.objId), .03), pre: [{ fn: s => { s.seatH = .42; } }] });
U('shower', 'Take Shower', '🚿', { anim: 'shower', until: s => s.needs.hygiene >= 99, dur: 30, rate: { hygiene: 300 }, adv: { hygiene: 55 }, ages: ALL, cond: notBroken, outfit: 'swim', bubble: '🫧', end: (s, it) => { addMoodlet(s, 'energized', 1, 120, 'Invigorating Shower'); breakChance(s, curLotObj(it.objId), .02); }, ev: 'shower' });
U('bath', 'Take Bath', '🛁', { anim: 'bath', until: s => s.needs.hygiene >= 99, dur: 50, rate: { hygiene: 160, fun: 15, energy: 3 }, adv: { hygiene: 45, fun: 5 }, ages: ALL, outfit: 'swim', end: s => addMoodlet(s, 'happy', 1, 180, 'Relaxing Bath'), ev: 'shower' });
U('bubble_bath', 'Bubble Bath', '🫧', { anim: 'bath', dur: 60, rate: { hygiene: 140, fun: 25, energy: 4 }, adv: { hygiene: 40, fun: 10 }, ages: ALL, outfit: 'swim', bubble: '🫧', end: s => addMoodlet(s, 'happy', 2, 240, 'Bubble Bliss'), ev: 'shower' });
U('soak', 'Soak', '♨️', { anim: 'sit', dur: 60, rate: { hygiene: 30, fun: 40, social: 15 }, adv: { fun: 20, hygiene: 6 }, ages: ADULTS, outfit: 'swim', pre: [{ fn: s => { s.seatH = .1; } }], end: s => addMoodlet(s, 'happy', 2, 240, 'Hot Tub Bliss'), tags: ['fun', 'party'] });
U('repair', 'Repair', '🔧', { anim: 'crouch', dur: s => 90 - skillLvl(s, 'handiness') * 6, skill: ['handiness', 90], ages: ADULTS, noAuto: 0, adv: { fun: 0 }, base: 14, cond: (s, o) => o && o.state.broken ? true : 'Nothing to repair.', end: (s, it) => { const o = curLotObj(it.objId); if (o) o.state.broken = false; notify(`${s.first} repaired the ${o ? objDef(o).name : 'object'}.`, '🔧', s.id); addMoodlet(s, 'confident', 1, 180, 'Handy Work'); } });
// ----- kitchen / food -----
ACT.cook = { n: 'Cook…', i: '🍳', ages: ADULTS, adv: { hunger: 60 }, base: 0, tags: ['cook'], menu: 'meals', autoOpts: (s) => { const ms = MEALS.filter(m => m.lvl <= skillLvl(s, 'cooking') && !m.dessert); return { meal: choice(ms).id, servings: hhMembers(s).length > 1 ? 4 : 1, label: 'Cook' }; },
  cond: (s, o, it) => { if (!W3.lot.objects.some(x => objDef(x).id === 'stove' && !x.state.broken)) return 'Need a working stove.'; if (it && it.meal) { const m = MEALS.find(m => m.id === it.meal); if (m && !it.auto && !charge(s, m.cost * (it.servings > 1 ? 2.2 : 1))) return 'Can\'t afford ingredients.'; } return true; },
  n_: 1, steps: (s, it) => { const meal = MEALS.find(m => m.id === it.meal) || MEALS[0]; const fridge = nearestObj(W3.lot, s, o => o.type === 'fridge'); const stove = nearestObj(W3.lot, s, o => o.type === 'stove' && !o.state.broken); it.mealObj = meal;
    const st = []; if (fridge) st.push({ go: 'obj', objId: fridge.id }, { do: 'fridge', dur: 4 }, { fn: (s, it) => { finishCleanup(s, it); it.objId = null; } });
    if (stove) st.push({ go: 'obj', objId: stove.id }, { do: 'cook', dur: meal.t * (1 - skillLvl(s, 'cooking') * .04), skill: ['cooking', 60], bubble: meal.i, fx: (s, it, d) => { if (Math.random() < d * .0015 * (1 - skillLvl(s, 'cooking') / 6) && !it.burnt) { it.burnt = true; s.bubble = '🔥'; s.bubbleUntil = G.t + 10; } } });
    st.push({ fn: (s, it) => { serveMeal(s, meal, it.servings || 1, it.burnt); bump(s, 'cooked'); } }); return st; }, ev: 'cook' };
ACT.grill = Object.assign({}, ACT.cook, { n: 'Grill…', i: '🔥', menu: 'grill', cond: (s, o, it) => { if (it && it.meal) { const m = GRILL_MEALS.find(m => m.id === it.meal); if (m && !it.auto && !charge(s, m.cost * (it.servings > 1 ? 2.2 : 1))) return 'Can\'t afford ingredients.'; } return true; }, autoOpts: s => ({ meal: choice(GRILL_MEALS.filter(m => m.lvl <= skillLvl(s, 'cooking'))).id, servings: 4 }),
  steps: (s, it) => { const meal = GRILL_MEALS.find(m => m.id === it.meal) || GRILL_MEALS[0]; return [{ go: 'obj' }, { do: 'cook', dur: meal.t, skill: ['cooking', 70], bubble: meal.i }, { fn: (s, it) => { serveMeal(s, meal, it.servings || 4); bump(s, 'grilled'); bump(s, 'cooked'); } }]; } });
function serveMeal(s, meal, servings, burnt) {
  const lot = W3.lot; const sp = freeSurfaceNear(lot, s.x, s.y);
  const q = burnt ? 0 : clamp(meal.q + skillLvl(s, 'cooking') * .5 + (s.emotion === 'inspired' ? 1 : 0) + rand(-1, 1), 0, 10);
  const state = { meal: meal.id, name: burnt ? 'Burnt ' + meal.n : meal.n, icon: burnt ? '🔥' : meal.i, servings, q, cal: meal.cal, cook: s.id };
  let o; if (sp) o = spawnDyn(lot, 'plate', sp[0], sp[1], state); else { const t = randomFreeTile(lot, [s.x, s.y], 2); o = spawnDyn(lot, 'plate', t[0], t[1], state); }
  if (q >= 8) bump(s, 'excellentMeal');
  if (o && s.needs.hunger < 70) queueAct(s, 'eat', { objId: o.id, front: 1, auto: s.cur && s.cur.auto });
  if (o) for (const m of hhMembers(s)) if (m !== s && m.lotId === s.lotId && m.needs.hunger < 60 && !m.queue.length && !m.cur && servings > 1) queueAct(m, 'eat', { objId: o.id, auto: true });
}
ACT.eat = { n: 'Eat', i: '🍽️', adv: { hunger: 75 }, ages: ALL, tags: ['eat'], cond: (s, o) => o && o.state.servings > 0 ? true : 'Nothing left.',
  steps: (s, it) => { const o = curLotObj(it.objId); return [{ go: 'obj' }, { fn: (s, it) => { const o = curLotObj(it.objId); if (!o || o.state.servings <= 0) return 'fail'; o.state.servings--; it.meal = Object.assign({}, o.state); finishCleanup(s, it); it.objId = null; if (o.state.servings <= 0) { despawnObj(W3.lot, o); } else if (W3.objMeshes.get(o.id)) { } const seat = nearestObj(W3.lot, s, x => objDef(x).seat && x.type !== 'beanbag' && freeSlot(x, s.id) >= 0 && Object.keys(W3.lot.surf).some(k => { const [a, b] = k.split(',').map(Number); const c = objCenter(x); return Math.hypot(a + .5 - c[0], b + .5 - c[1]) < 1.3; })); it.seat = seat ? seat.id : null; } },
    { fn: (s, it) => { if (it.seat) { it.steps.splice(it.si + 1, 0, { go: 'obj', objId: it.seat }); } } }, { do: s => (s.seatH ? 'eat' : 'eat'), dur: 25, rate: {}, fx: (s, it, d) => { s.needs.hunger = clamp(s.needs.hunger + d * 3.4, 0, 100); }, bubble: '😋' },
    { fn: (s, it) => { const m = it.meal; s.calBal += m.cal || 500; const q = m.q || 3; if (q >= 8) addMoodlet(s, 'happy', 2, 300, 'Delicious Meal'); else if (q >= 5) addMoodlet(s, 'happy', 1, 240, 'Tasty Food'); else if (q < 1) addMoodlet(s, 'uncomfortable', 1, 180, 'Ate Burnt Food'); if (m.healthy) addMoodlet(s, 'energized', 1, 180, 'Healthy Eating'); if (m.cook && m.cook !== s.id) { const c = simById(m.cook); if (c) rel(s.id, c.id).f = clamp(rel(s.id, c.id).f + 2, -100, 100); } bump(s, 'meals'); const lot = W3.lot; const sp = freeSurfaceNear(lot, s.x, s.y) || [Math.floor(s.x), Math.floor(s.y)]; if (Math.random() < .8) spawnDyn(lot, 'dirty', sp[0], sp[1]); } }]; }, ev: 'eat' };
U('quick_meal', 'Grab a Quick Meal', '🥣', { anim: 'fridge', dur: 3, ages: ALL, adv: { hunger: 35 }, cond: (s) => true, post: [{ do: 'eat', dur: 15, rate: { hunger: 140 }, bubble: '🥣' }], end: s => { s.calBal += 380; charge(s, 5); } });
U('snack', 'Have a Snack', '🍪', { anim: 'fridge', dur: 3, ages: ALL, adv: { hunger: 18, fun: 3 }, tags: ['eat'], post: [{ do: 'eat', dur: 8, rate: { hunger: 140, fun: 20 }, bubble: '🍪' }], end: s => { s.calBal += 250; } });
U('microwave_meal', 'Microwave Dinner', '🍲', { anim: 'counter', dur: 8, ages: ADULTS.concat(['child']), adv: { hunger: 40 }, cond: powerOK, end: s => { serveMeal(s, { id: 'tv_dinner', n: 'TV Dinner', i: '🍲', cal: 520, q: 2, cost: 6 }, 1); charge(s, 6); } });
U('make_tea', 'Make Tea', '🍵', { anim: 'counter', dur: 8, ages: ALL, adv: { energy: 6, fun: 3 }, post: [{ do: 'drink', dur: 10, rate: { energy: 30 }, bubble: '🍵' }], end: s => addMoodlet(s, 'focused', 1, 120, 'Calming Tea') });
U('make_coffee', 'Make Espresso', '☕', { anim: 'counter', dur: 6, ages: ADULTS, adv: { energy: 14 }, post: [{ do: 'drink', dur: 8, rate: { energy: 70 }, bubble: '☕' }], end: s => addMoodlet(s, 'energized', 2, 180, 'Caffeinated'), skill: ['mixology', 10] });
U('empty_trash', 'Empty Trash', '🗑️', { anim: 'clean', dur: 6, ages: ['child', ...ADULTS], adv: { fun: 0 }, base: 5, cond: (s, o) => o && o.state.full ? true : 'The trash isn\'t full.', end: (s, it) => { const o = curLotObj(it.objId); if (o) o.state.full = false; } });
U('dive_trash', 'Dive for Treasure', '🦝', { anim: 'clean', dur: 20, ages: ADULTS, rate: { hygiene: -40, fun: 20 }, adv: { fun: 2 }, base: 0, noAuto: 1, end: s => { if (Math.random() < .4) { const v = rint(10, 80); hhById(s.hh).funds += v; notify(`${s.first} found ${fmt(v)} worth of treasure in the trash!`, '💰', s.id); } else notify(`${s.first} found nothing but banana peels.`, '🍌', s.id); } });
U('buy_snack', 'Buy Snack (§5)', '🍫', { anim: 'counter', dur: 3, ages: ALL, adv: { hunger: 15 }, cost: 5, cond: s => charge(s, 5) || '', post: [{ do: 'eat', dur: 6, rate: { hunger: 160 } }], end: s => { s.calBal += 230; } });
U('put_away', 'Put Away', '📦', { anim: 'clean', dur: 3, ages: ALL, noAuto: 1, end: (s, it) => { const o = curLotObj(it.objId); if (o) despawnObj(W3.lot, o); } });
U('clean_dish', 'Clean Up', '🧽', { anim: 'clean', dur: 5, ages: ['child', ...ADULTS], adv: { hygiene: 2 }, base: 1.2, tags: ['clean'], end: (s, it) => { const o = curLotObj(it.objId); if (o) despawnObj(W3.lot, o); if (hasTrait(s, 'neat')) addMoodlet(s, 'happy', 1, 90, 'Tidied Up'); } });
U('mop', 'Mop Up', '🧹', { anim: 'mop', dur: 8, ages: ['child', ...ADULTS], adv: { hygiene: 2 }, base: 1.5, tags: ['clean'], end: (s, it) => { const o = curLotObj(it.objId); if (o) despawnObj(W3.lot, o); } });
U('open_gift', 'Open Gift', '🎁', { anim: 'cheer', dur: 5, ages: ALL, adv: { fun: 25 }, end: (s, it) => { const o = curLotObj(it.objId); if (o) despawnObj(W3.lot, o); const v = rint(20, 300); hhById(s.hh).funds += v; addMoodlet(s, 'happy', 2, 300, 'Got a Gift'); notify(`${s.first} opened a gift: ${fmt(v)}!`, '🎁', s.id); } });
// ----- electronics -----
const TV_CH = [['Comedy', '😂', 'playful'], ['Romance', '💕', 'flirty'], ['Cooking Show', '👩‍🍳', null], ['Sports', '⚽', 'energized'], ['Nature Docs', '🐋', 'focused'], ['Drama', '🎭', 'inspired'], ['Kids TV', '🦖', 'playful']];
ACT.watch_tv = { n: 'Watch TV', i: '📺', adv: { fun: 25, energy: 2 }, ages: ALL, tags: ['tv', 'fun'], cond: both(powerOK, notBroken), menu: 'tv',
  steps: (s, it) => { const ch = TV_CH[it.ch ?? rint(0, TV_CH.length - 1)]; it.chan = ch; return [{ fn: (s, it) => { const tv = curLotObj(it.objId); tv.state.on = true; W3.refreshObj(tv); const c = objCenter(tv); const seat = nearestObj(W3.lot, s, o => objDef(o).seat && freeSlot(o, s.id) >= 0 && Math.hypot(objCenter(o)[0] - c[0], objCenter(o)[1] - c[1]) < 5.5); it.tvId = tv.id; if (seat) { it.steps.splice(it.si + 1, 0, { go: 'obj', objId: seat.id }); } else it.steps.splice(it.si + 1, 0, { go: 'obj', objId: tv.id }); } },
    { do: s => s.seatH ? 'sit' : 'idle', dur: it.auto ? rint(45, 90) : 120, rate: { fun: 22 }, bubble: ch[1], fx: (s, it, d) => { const tv = curLotObj(it.tvId); if (tv) { const c = objCenter(tv); s.face = Math.atan2(c[0] - s.x, c[1] - s.y); } if (ch[0] === 'Cooking Show') gainSkill(s, 'cooking', 12, d); }, after: (s, it) => { if (ch[2]) addMoodlet(s, ch[2], 1, 120, 'Watched ' + ch[0]); } }]; },
  end: (s, it) => { const tv = curLotObj(it.tvId); if (tv && !G.sims.some(x => x !== s && x.cur && x.cur.tvId === tv.id)) { tv.state.on = false; W3.refreshObj(tv); } }, cancel: (s, it) => { const tv = curLotObj(it.tvId); if (tv) { tv.state.on = false; W3.refreshObj(tv); } }, ev: 'tv' };
const pcAct = (id, n, i, o) => U(id, n, i, Object.assign({ anim: 'type', cond: both(powerOK, notBroken), ages: ALL, pre: [{ fn: (s, it) => { const c = curLotObj(it.objId); if (c) { c.state.on = true; W3.refreshObj(c); } } }], end: (s, it) => { const c = curLotObj(it.objId); if (c) { c.state.on = false; W3.refreshObj(c); } if (o.end2) o.end2(s, it); } }, o));
pcAct('browse_web', 'Browse Web', '🌐', { dur: 40, rate: { fun: 18 }, adv: { fun: 14 }, skill: ['logic', 8], tags: ['fun'] });
pcAct('play_pc', 'Play Games', '🎮', { dur: 60, rate: { fun: 32 }, adv: { fun: 24 }, skill: ['gaming', 55], tags: ['games', 'fun'], ev: 'games', end2: s => { bump(s, 'pcGame'); if (s.emotion === 'playful') addMoodlet(s, 'happy', 1, 120, 'Epic Win'); } });
pcAct('write_book', 'Write a Book', '✍️', { dur: 120, rate: { fun: 6 }, adv: { fun: 6 }, base: 1, skill: ['writing', 55], tags: ['creative'], ages: ['teen', 'ya', 'adult', 'elder'], end2: s => { const lvl = skillLvl(s, 'writing'); const v = Math.round((40 + lvl * lvl * 35) * rand(.7, 1.4)); const h = hhById(s.hh); h.royalties = h.royalties || []; h.royalties.push({ v: Math.round(v / 6), days: 7 + lvl, title: `${choice(['The', 'A', 'My'])} ${choice(['Secret', 'Summer', 'Last', 'Velvet', 'Midnight', 'Silent', 'Golden'])} ${choice(['Garden', 'Promise', 'Heart', 'Storm', 'Letter', 'Kingdom', 'Romance'])}` }); notify(`${s.first} finished writing a book! It will earn royalties for ${7 + lvl} days.`, '📚', s.id); bump(s, 'books'); } });
pcAct('program', 'Program App', '💻', { dur: 90, rate: { fun: 4 }, adv: { fun: 4 }, base: .8, skill: ['programming', 55], skill2: ['logic', 15], tags: ['logic'], ages: ['teen', 'ya', 'adult', 'elder'], end2: s => { bump(s, 'programmed'); const lvl = skillLvl(s, 'programming'); if (lvl >= 2) { const v = Math.round(lvl * 40 * rand(.5, 1.5)); hhById(s.hh).funds += v; notify(`${s.first} sold a little app for ${fmt(v)}.`, '💻', s.id); } } });
pcAct('find_job', 'Find a Job', '💼', { dur: 5, noAuto: 1, ages: ['teen', 'ya', 'adult', 'elder'], end2: s => UI.openJobs(s) });
pcAct('social_media', 'Post on Social Media', '📱', { dur: 30, rate: { social: 20, fun: 12 }, adv: { social: 10, fun: 6 }, skill: ['social_media', 45], tags: ['fun'], ages: ['teen', 'ya', 'adult', 'elder'], end2: s => { if (skillLvl(s, 'social_media') >= 4 && Math.random() < .3) { const v = skillLvl(s, 'social_media') * 25; hhById(s.hh).funds += v; notify(`${s.first}'s post went viral! Sponsorship: ${fmt(v)}`, '📈', s.id); } } });
pcAct('shop_online', 'Shop Online', '🛍️', { dur: 10, noAuto: 1, end2: s => UI.openShopOnline(s) });
U('listen_music', 'Listen to Music', '🎵', { anim: 'idle', dur: 45, rate: { fun: 18 }, adv: { fun: 12 }, tags: ['music', 'fun'], ages: ALL, cond: powerOK, bubble: '🎶', end: s => { if (hasTrait(s, 'music_lover')) addMoodlet(s, 'inspired', 1, 180, 'Moved by Music'); } });
U('dance', 'Dance', '💃', { anim: s => choice(['dance', 'dance2', 'dance3']), dur: 40, rate: { fun: 30, energy: -6 }, adv: { fun: 22 }, skill: ['dancing', 50], tags: ['dance', 'party', 'fun'], ages: ALL, cond: powerOK, ev: 'dance', end: s => { bump(s, 'danced'); addMoodlet(s, 'playful', 1, 120, 'Danced It Out'); } });
ACT.dance.steps = (s, it) => [{ go: 'obj' }, { fn: s => { const t = randomFreeTile(W3.lot, [s.x, s.y], 2); it.steps.splice(it.si + 1, 0, { go: 'tile', x: t[0], y: t[1] }); } }, { do: choice(['dance', 'dance2', 'dance3']), dur: 40, rate: { fun: 30, energy: -6 }, skill: ['dancing', 50], bubble: '🎵' }];
U('dance_floor', 'Dance', '🪩', { anim: 'dance', dur: 45, rate: { fun: 36, energy: -7, social: 10 }, adv: { fun: 26, social: 4 }, skill: ['dancing', 60], tags: ['dance', 'party', 'fun'], ages: ALL, ev: 'dance', end: s => { bump(s, 'danced'); addMoodlet(s, 'playful', 2, 150, 'Dance Floor Fever'); } });
ACT.dance_floor.steps = (s, it) => [{ go: 'obj' }, { do: choice(['dance', 'dance2', 'dance3']), dur: 45, rate: { fun: 36, energy: -7, social: 10 }, skill: ['dancing', 60] }];
U('play_arcade', 'Play Arcade', '🕹️', { anim: 'game', dur: 40, rate: { fun: 34 }, adv: { fun: 22 }, skill: ['gaming', 40], tags: ['games', 'fun'], ages: ALL, cond: both(powerOK, notBroken), pre: [{ fn: (s, it) => { s.seatH = 0; } }], ev: 'games' });
ACT.play_arcade.steps = (s, it) => [{ go: 'obj' }, { do: 'type', dur: 40, rate: { fun: 34 }, skill: ['gaming', 40] }];
U('play_console', 'Play Video Games', '🎮', { anim: 'game', dur: 60, rate: { fun: 34 }, adv: { fun: 24 }, skill: ['gaming', 50], tags: ['games', 'fun'], ages: ALL, cond: powerOK, ev: 'games' });
ACT.play_console.steps = (s, it) => [{ go: 'obj' }, { fn: (s, it) => { const c = objCenter(curLotObj(it.objId)); const seat = nearestObj(W3.lot, s, o => objDef(o).seat && freeSlot(o, s.id) >= 0 && Math.hypot(objCenter(o)[0] - c[0], objCenter(o)[1] - c[1]) < 5); if (seat) it.steps.splice(it.si + 1, 0, { go: 'obj', objId: seat.id }); } }, { do: s => s.seatH ? 'game' : 'game', dur: 60, rate: { fun: 34 }, skill: ['gaming', 50], bubble: '🎮' }];
U('dj', 'DJ a Set', '🎧', { anim: 'dance2', dur: 60, rate: { fun: 30, social: 10 }, adv: { fun: 18 }, skill: ['music', 40], skill2: ['dancing', 20], tags: ['music', 'party'], ages: ADULTS, end: s => { bump(s, 'dj'); addMoodlet(s, 'confident', 2, 180, 'Dropped the Beat'); }, ev: 'music' });
U('toggle_light', 'Turn On/Off', '💡', { anim: 'idle', dur: 1, ages: ALL, noAuto: 1, end: (s, it) => { const o = curLotObj(it.objId); if (o) o.state.on = o.state.on === false ? true : false; } });
// ----- decor -----
U('water_plant', 'Water', '💧', { anim: 'crouch', dur: 8, skill: ['gardening', 20], ages: ALL, adv: { fun: 3 }, tags: ['garden'], ev: 'garden' });
U('practice_speech', 'Practice Speech', '🗣️', { anim: 'mirror', dur: 45, skill: ['charisma', 60], rate: { fun: 4 }, adv: { fun: 3 }, base: .8, ages: ['teen', 'ya', 'adult', 'elder'], end: s => addMoodlet(s, 'confident', 1, 180, 'Pep Talk') });
U('admire_self', 'Admire Self', '🪞', { anim: 'mirror', dur: 8, rate: { fun: 15 }, adv: { fun: 4 }, ages: ALL, end: s => addMoodlet(s, 'confident', 1, 120, 'Looking Good') });
ACT.change_outfit = { n: 'Change Outfit…', i: '👗', ages: ALL, noAuto: 1, menu: 'outfits', steps: (s, it) => [{ go: 'obj' }, { do: 'admire', dur: 3 }, { fn: (s, it) => { if (it.cat) s.outfitCat = it.cat; else s.outfitCat = s.outfitCat === 'everyday' ? 'party' : 'everyday'; } }], ev: 'outfit' };
ACT.plan_outfit = { n: 'Plan Outfit (Wardrobe)', i: '👚', ages: ALL, noAuto: 1, steps: (s, it) => [{ go: 'obj' }, { fn: s => UI.openCAS({ mode: 'wardrobe', simId: s.id }) }] };
U('check_time', 'Check Time', '🕒', { anim: 'think', dur: 2, ages: ALL, noAuto: 1, end: s => notify(`It's ${clockStr(G.t)}, ${DAYN[dow(G.t)]}.`, '🕒') });
U('watch_fish', 'Watch Fish', '🐠', { anim: 'admire', dur: 25, rate: { fun: 14 }, adv: { fun: 9 }, ages: ALL, end: s => addMoodlet(s, 'focused', 1, 120, 'Peaceful Fish') });
U('feed_fish', 'Feed Fish', '🐟', { anim: 'counter', dur: 4, ages: ALL, adv: { fun: 2 } });
U('warm_up', 'Enjoy the Fire', '🔥', { anim: 'idle', dur: 30, rate: { fun: 14, energy: 3 }, adv: { fun: 10 }, ages: ALL, end: s => addMoodlet(s, 'happy', 1, 120, 'Cozy Fire') });
const BOOKS = [['Mystery Novel', '🔍', null, 'fun'], ['Romance Novel', '💘', 'flirty', 'fun'], ['Cookbook', '📗', 'cooking', 'skill'], ['Fitness Guide', '📘', 'fitness', 'skill'], ['Logic Puzzles', '📕', 'logic', 'skill'], ['Joke Book', '📒', 'comedy', 'skill'], ['Art History', '📙', 'painting', 'skill'], ['Charm School', '📔', 'charisma', 'skill'], ['Gardening Almanac', '📗', 'gardening', 'skill']];
ACT.read_book = { n: 'Read a Book…', i: '📖', adv: { fun: 16 }, ages: ALL, tags: ['read', 'fun'], menu: 'books', steps: (s, it) => { const b = BOOKS[it.book ?? (Math.random() < .5 ? rint(0, 1) : rint(0, BOOKS.length - 1))]; it.bk = b; return [{ go: 'obj' }, { fn: (s, it) => { finishCleanup(s, it); it.objId = null; const seat = nearestObj(W3.lot, s, o => objDef(o).seat && freeSlot(o, s.id) >= 0 && Math.hypot(objCenter(o)[0] - s.x, objCenter(o)[1] - s.y) < 7); if (seat) it.steps.splice(it.si + 1, 0, { go: 'obj', objId: seat.id }); } }, { do: s => s.seatH ? 'read_sit' : 'read_sit', dur: 50, rate: { fun: b[3] === 'fun' ? 20 : 8 }, bubble: b[1], fx: (s, it, d) => { if (b[3] === 'skill') gainSkill(s, b[2], 45, d); else gainSkill(s, 'writing', 10, d); } }, { fn: s => { if (b[2] === 'flirty') addMoodlet(s, 'flirty', 1, 120, 'Read a Romance'); if (hasTrait(s, 'bookworm')) addMoodlet(s, 'happy', 1, 180, 'Lost in a Book'); } }]; }, ev: 'read' };
ACT.browse_books = Object.assign({}, ACT.read_book, { n: 'Read Something', i: '📚', menu: null });
U('mourn', 'Mourn', '🕊️', { anim: 'cry', dur: 30, rate: { fun: -5 }, ages: ALL, noAuto: 1, end: s => addMoodlet(s, 'sad', 2, 480, 'Grieving') });
U('check_mail', 'Check Mail', '📬', { anim: 'idle', dur: 3, ages: ALL, noAuto: 1, end: s => { const h = hhById(s.hh); const due = (h.bills || []).reduce((a, b) => a + b.amount, 0); notify(due ? `You have ${fmt(due)} in unpaid bills.` : 'No bills right now. 📭', '📬'); } });
ACT.pay_bills = { n: 'Pay Bills', i: '🧾', ages: ADULTS, adv: { fun: 0 }, base: 0, cond: s => (hhById(s.hh).bills || []).length ? true : 'No bills to pay.', steps: (s, it) => [{ go: 'obj' }, { do: 'idle', dur: 3 }, { fn: s => payBills(s) }] };
U('kick_gnome', 'Kick Gnome', '🦶', { anim: 'fight', dur: 3, ages: ALL, noAuto: 1, end: s => { addMoodlet(s, 'playful', 1, 60, 'Gnome Kicker'); if (Math.random() < .3) { addMoodlet(s, 'tense', 2, 240, 'Gnome Curse?'); notify('The gnome seems… displeased. 👀', '🧙'); } } });
U('climb_tree', 'Climb Tree', '🌳', { anim: 'jump', dur: 20, rate: { fun: 30, hygiene: -10 }, adv: { fun: 12 }, ages: ['child', 'teen'], tags: ['outdoor', 'fun'] });
// ----- fitness -----
const gymBonus = (s, it) => { if (W3.lot.type === 'gym') bump(s, 'gymWorkout'); bump(s, 'workout'); if (hasTrait(s, 'active')) addMoodlet(s, 'energized', 2, 240, 'Endorphin Rush'); addMoodlet(s, 'confident', 1, 180, 'Feeling Fit'); };
const FIT = { ages: ['child', ...ADULTS], tags: ['fitness'], outfit: 'athletic', ev: 'workout', end: gymBonus };
U('run_treadmill', 'Run on Treadmill', '🏃', Object.assign({ anim: 'treadmill', dur: 60, rate: { energy: -14, hygiene: -12, fun: 4 }, adv: { fun: 4 }, base: 2.2, skill: ['fitness', 70], workout: 'cardio', cond: both(powerOK, notBroken) }, FIT));
U('lift_weights', 'Lift Weights', '🏋️', Object.assign({ anim: 'lift', dur: 50, rate: { energy: -16, hygiene: -12 }, adv: { fun: 2 }, base: 2.2, skill: ['fitness', 75], workout: 'strength' }, FIT, { ages: ADULTS }));
U('punch_bag', 'Punch Bag', '🥊', Object.assign({ anim: 'punch', dur: 40, rate: { energy: -15, hygiene: -10, fun: 10 }, adv: { fun: 6 }, base: 1.8, skill: ['fitness', 70], workout: 'strength', end: (s, it) => { gymBonus(s, it); removeMoodlet(s, 'Insulted'); s.moodlets = s.moodlets.filter(m => m.emo !== 'angry'); } }, FIT, { end: undefined }));
ACT.punch_bag.end = (s, it) => { gymBonus(s, it); s.moodlets = s.moodlets.filter(m => m.emo !== 'angry'); };
U('yoga', 'Do Yoga', '🧘', Object.assign({ anim: 'yoga', dur: 50, rate: { energy: -5, fun: 8 }, adv: { fun: 4 }, base: 2, skill: ['fitness', 50], workout: 'cardio' }, FIT, { end: (s, it) => { gymBonus(s, it); s.moodlets = s.moodlets.filter(m => m.emo !== 'tense'); addMoodlet(s, 'focused', 1, 180, 'Zen'); } }));
U('meditate_mat', 'Meditate', '🕉️', { anim: 'yoga', dur: 40, rate: { fun: 6, energy: 4 }, adv: { fun: 3 }, base: 1, ages: ['teen', ...ADULTS], end: s => { s.moodlets = s.moodlets.filter(m => !['tense', 'angry', 'sad'].includes(m.emo)); addMoodlet(s, 'focused', 2, 240, 'Inner Peace'); } });
U('cycle', 'Cycle', '🚴', Object.assign({ anim: 'cycle', dur: 50, rate: { energy: -13, hygiene: -12, fun: 6 }, adv: { fun: 4 }, base: 2.1, skill: ['fitness', 65], workout: 'cardio' }, FIT));
U('pullups', 'Do Pull-Ups', '💪', Object.assign({ anim: 'pullup', dur: 30, rate: { energy: -15, hygiene: -10 }, adv: { fun: 2 }, base: 1.8, skill: ['fitness', 80], workout: 'strength' }, FIT, { ages: ADULTS }));
U('shoot_hoops', 'Shoot Hoops', '🏀', Object.assign({ anim: 'jump', dur: 40, rate: { energy: -10, hygiene: -8, fun: 22 }, adv: { fun: 14 }, skill: ['fitness', 45], workout: 'cardio' }, FIT, { outfit: null }));
// ----- hobbies -----
U('paint', 'Paint', '🎨', { anim: 'paint', dur: 90, rate: { fun: 10 }, adv: { fun: 10 }, base: 1, skill: ['painting', 65], tags: ['creative'], ages: ALL, ev: 'paint', end: s => { const lvl = skillLvl(s, 'painting'); const master = lvl >= 8 && Math.random() < .25 + (s.emotion === 'inspired' ? .2 : 0); const v = Math.round((25 + lvl * lvl * 22) * (master ? 4 : 1) * rand(.7, 1.3)); const name = `${master ? 'Masterpiece: ' : ''}${choice(['Sunset', 'Portrait', 'Still Life', 'Dreamscape', 'Abstract', 'Garden', 'City Lights', 'Ocean'])} ${choice(['No.', 'in Blue', 'of Joy', 'Study', '#'])}${rint(1, 99)}`; hhById(s.hh).inv.push({ kind: 'painting', name, value: v, art: rint(1, 999999), by: s.first }); bump(s, 'painted'); if (master) bump(s, 'masterpiece'); notify(`${s.first} finished a painting "${name}" worth ${fmt(v)}. It's in your household inventory.`, '🖼️', s.id); } });
U('play_guitar', 'Play Guitar', '🎸', { anim: 'guitar', dur: 45, rate: { fun: 22 }, adv: { fun: 14 }, skill: ['music', 60], tags: ['music', 'creative'], ages: ALL, ev: 'music', bubble: '🎶' });
U('play_piano', 'Play Piano', '🎹', { anim: 'piano', dur: 45, rate: { fun: 22 }, adv: { fun: 14 }, skill: ['music', 60], tags: ['music', 'creative'], ages: ALL, ev: 'music', bubble: '🎶', pre: [{ fn: s => { s.seatH = .45; } }] });
ACT.play_chess = { n: 'Play Chess', i: '♟️', adv: { fun: 14 }, ages: ALL, tags: ['logic', 'games'], steps: (s, it) => [{ go: 'obj' }, { do: 'think', dur: 50, rate: { fun: 16 }, skill: ['logic', 55], fx: (s, it, d) => { const o = curLotObj(it.objId); const opp = o && o.users && o.users.find(u => u && u !== s.id); if (opp) { s.needs.social = clamp(s.needs.social + d * .3, 0, 100); rel(s.id, opp).f = clamp(rel(s.id, opp).f + d * .03, -100, 100); } } }], ev: 'games' };
U('stargaze', 'Stargaze', '🔭', { anim: 'stargaze', dur: 45, rate: { fun: 16 }, adv: { fun: 10 }, skill: ['logic', 40], tags: ['logic', 'outdoor'], ages: ALL, end: s => { if (hourOf(G.t) > 20 || hourOf(G.t) < 5) addMoodlet(s, 'inspired', 1, 180, 'Starry Night'); } });
U('make_drink', 'Mix a Drink', '🍸', { anim: 'counter', dur: 10, skill: ['mixology', 60], ages: ['ya', 'adult', 'elder'], adv: { fun: 8 }, tags: ['party'], post: [{ do: 'drink', dur: 12, rate: { fun: 40, social: 5 }, bubble: '🍹' }], end: s => { bump(s, 'drinks'); const d = choice(DRINKS.filter(d => d.lvl <= skillLvl(s, 'mixology'))); addMoodlet(s, choice(['happy', 'playful', 'flirty', 'confident']), 1, 180, d.n); } });
ACT.order_drink = { n: 'Order Drink (§12)', i: '🍹', adv: { fun: 12, social: 4 }, ages: ['ya', 'adult', 'elder'], tags: ['party'], cost: 12, cond: (s, o, it) => it && it.auto && !isPlayable(s) ? true : charge(s, 12) || '', steps: (s, it) => [{ go: 'obj' }, { do: 'drink', dur: 20, rate: { fun: 35, social: 8 }, bubble: '🍹' }], end: s => { bump(s, 'drinks'); addMoodlet(s, choice(['happy', 'playful', 'flirty', 'confident']), 1, 180, choice(DRINKS).n); }, ev: 'social' };
U('practice_comedy', 'Practice Routine', '🎤', { anim: 'talk', dur: 45, skill: ['comedy', 60], rate: { fun: 10 }, adv: { fun: 6 }, ages: ['teen', ...ADULTS], tags: ['fun'], end: s => { if (W3.lot.type !== 'home' && skillLvl(s, 'comedy') >= 3) { const v = skillLvl(s, 'comedy') * 20; hhById(s.hh).funds += v; notify(`${s.first} killed it at open mic! Tips: ${fmt(v)}`, '🎤', s.id); addMoodlet(s, 'confident', 2, 240, 'Crowd Pleaser'); } }, ev: 'joke' });
U('sing', 'Sing', '🎙️', { anim: 'talk', dur: 30, skill: ['music', 40], rate: { fun: 18 }, adv: { fun: 8 }, ages: ALL, tags: ['music'], bubble: '🎤', ev: 'music' });
U('tinker', 'Tinker', '🔧', { anim: 'counter', dur: 60, skill: ['handiness', 60], rate: { fun: 8 }, adv: { fun: 5 }, base: .8, ages: ['teen', ...ADULTS] });
U('build_gadget', 'Build a Gadget', '⚙️', { anim: 'counter', dur: 120, skill: ['handiness', 55], rate: { fun: 6 }, adv: { fun: 3 }, ages: ['teen', ...ADULTS], noAuto: 1, end: s => { const lvl = skillLvl(s, 'handiness'); const v = 40 + lvl * lvl * 15; hhById(s.hh).inv.push({ kind: 'gadget', name: choice(['Robo-Vac Prototype', 'Smart Lamp', 'Wind-Up Bird', 'Drone Kit', 'Toy Robot']), value: v }); notify(`${s.first} built a gadget worth ${fmt(v)}!`, '⚙️', s.id); } });
U('plant_seed', 'Plant Seeds', '🌱', { anim: 'garden', dur: 15, skill: ['gardening', 40], ages: ALL, adv: { fun: 4 }, tags: ['garden', 'outdoor'], cond: (s, o) => o && !o.state.crop ? true : 'Already planted.', end: (s, it) => { const o = curLotObj(it.objId); if (o) { o.state.crop = rint(0, CROPS.length - 1); o.state.grow = 0; o.state.water = 60; } }, ev: 'garden' });
U('water_garden', 'Water Garden', '💧', { anim: 'garden', dur: 10, skill: ['gardening', 30], ages: ALL, adv: { fun: 4 }, tags: ['garden'], cond: (s, o) => o && o.state.crop !== undefined && o.state.crop !== null && o.state.water < 80 ? true : 'Doesn\'t need water.', end: (s, it) => { const o = curLotObj(it.objId); if (o) o.state.water = 100; }, ev: 'garden' });
U('harvest', 'Harvest', '🧺', { anim: 'garden', dur: 10, skill: ['gardening', 40], ages: ALL, adv: { fun: 8 }, base: 2, tags: ['garden'], cond: (s, o) => o && o.state.grow >= 100 ? true : 'Not ready yet.', end: (s, it) => { const o = curLotObj(it.objId); const c = CROPS[o.state.crop]; const n = 1 + Math.floor(skillLvl(s, 'gardening') / 3); for (let i = 0; i < n; i++) hhById(s.hh).inv.push({ kind: 'produce', name: c.n, icon: c.i, value: Math.round(c.v * (1 + skillLvl(s, 'gardening') * .15)) }); o.state.crop = null; o.state.grow = 0; notify(`${s.first} harvested ${n} ${c.n}${n > 1 ? 's' : ''} ${c.i}`, c.i, s.id); }, ev: 'garden' });
ACT.play_pool = { n: 'Play Pool', i: '🎱', adv: { fun: 18 }, ages: ADULTS, tags: ['games', 'party', 'fun'], steps: () => [{ go: 'obj' }, { do: 'counter', dur: 40, rate: { fun: 26 }, skill: ['logic', 20], fx: (s, it, d) => { const o = curLotObj(it.objId); const opp = o && o.users && o.users.find(u => u && u !== s.id); if (opp) s.needs.social = clamp(s.needs.social + d * .3, 0, 100); } }], ev: 'games' };
U('play_darts', 'Play Darts', '🎯', { anim: 'wave', dur: 25, rate: { fun: 24 }, adv: { fun: 12 }, ages: ADULTS, tags: ['games', 'party'], ev: 'games' });
U('roast_marshmallows', 'Roast Marshmallows', '🍡', { anim: 'idle', dur: 25, rate: { fun: 20, hunger: 12 }, adv: { fun: 12, hunger: 4 }, ages: ALL, tags: ['outdoor', 'fun'], end: s => { s.calBal += 200; addMoodlet(s, 'happy', 1, 180, 'S\'mores!'); } });
U('tell_stories', 'Tell Spooky Stories', '👻', { anim: 'talk', dur: 30, rate: { fun: 18, social: 12 }, adv: { fun: 10, social: 6 }, skill: ['comedy', 20], ages: ALL, tags: ['outdoor', 'social'] });
// ----- kids -----
U('play_toys', 'Play with Toys', '🧸', { anim: 'crouch', dur: 40, rate: { fun: 35 }, adv: { fun: 24 }, ages: ['child'], skill: ['logic', 15], tags: ['fun', 'games'] });
U('play_dollhouse', 'Play Dollhouse', '🏠', { anim: 'crouch', dur: 40, rate: { fun: 35, social: 6 }, adv: { fun: 24 }, ages: ['child'], skill: ['charisma', 15], tags: ['fun'] });
U('play_pretend', 'Play Pretend Kitchen', '🧁', { anim: 'counter', dur: 35, rate: { fun: 32 }, adv: { fun: 22 }, ages: ['child'], skill: ['cooking', 15], tags: ['fun'] });
U('swing', 'Swing', '🛝', { anim: 'swing', dur: 30, rate: { fun: 38 }, adv: { fun: 22 }, ages: ALL, tags: ['outdoor', 'fun'] });
U('draw_chalk', 'Draw on Chalkboard', '🖍️', { anim: 'paint', dur: 30, rate: { fun: 25 }, adv: { fun: 18 }, ages: ['child', 'teen'], skill: ['painting', 25], tags: ['creative', 'fun'] });
U('celebrate_bday', 'Celebrate Birthday', '🎂', { anim: 'cheer', dur: 10, ages: ALL, noAuto: 1, cond: s => NEXT_AGE[s.age] ? true : 'Already an Elder.', end: (s, it) => { ageUp(s, true); const o = curLotObj(it.objId); if (o && o.type === 'cake_stand') despawnObj(W3.lot, o); } });
U('eat_cake', 'Eat Cake', '🍰', { anim: 'eat', dur: 15, rate: { hunger: 100, fun: 20 }, adv: { hunger: 18, fun: 6 }, ages: ALL, end: s => { s.calBal += 450; addMoodlet(s, 'happy', 1, 120, 'Sweet Treat'); } });
// ----- venue purchases -----
U('browse_clothes', 'Browse Clothes', '👗', { anim: 'admire', dur: 10, ages: ALL, adv: { fun: 6 }, tags: ['fun'], noAuto: 0, end: s => { if (isPlayable(s)) UI.openBoutique(s); else addMoodlet(s, 'happy', 1, 120, 'Retail Therapy'); } });
U('buy_food', 'Buy a Meal (§18)', '🥪', { anim: 'counter', dur: 4, ages: ALL, adv: { hunger: 50 }, cost: 18, cond: (s, o, it) => (it && it.auto && !isPlayable(s)) || charge(s, 18) || '', end: s => serveMeal(s, choice([{ id: 'sandwich', n: 'Club Sandwich', i: '🥪', cal: 560, q: 5 }, { id: 'bagel', n: 'Bagel', i: '🥯', cal: 380, q: 4 }, { id: 'croissant', n: 'Croissant', i: '🥐', cal: 420, q: 6 }]), 1) });
U('buy_coffee', 'Buy Coffee (§6)', '☕', { anim: 'counter', dur: 4, ages: ALL, adv: { energy: 12, fun: 4 }, cost: 6, cond: (s, o, it) => (it && it.auto && !isPlayable(s)) || charge(s, 6) || '', post: [{ do: 'drink', dur: 10, rate: { energy: 60 }, bubble: '☕' }], end: s => addMoodlet(s, 'energized', 1, 180, 'Coffee Buzz') });
U('buy_smoothie', 'Buy Smoothie (§9)', '🥤', { anim: 'counter', dur: 4, ages: ALL, adv: { hunger: 18, energy: 8 }, cost: 9, cond: (s, o, it) => (it && it.auto && !isPlayable(s)) || charge(s, 9) || '', post: [{ do: 'drink', dur: 10, rate: { hunger: 90, energy: 30 }, bubble: '🥤' }], end: s => { s.calBal += 220; addMoodlet(s, 'energized', 1, 180, 'Protein Smoothie'); } });
U('research_kiosk', 'Research', '🔎', { anim: 'type', dur: 40, skill: ['logic', 40], rate: { fun: 6 }, adv: { fun: 3 }, base: .5, ages: ALL, tags: ['logic'] });
// ----- pets objects -----
U('fill_bowl', 'Fill Pet Bowl', '🥣', { anim: 'crouch', dur: 4, ages: ['child', ...ADULTS], adv: { fun: 0 }, base: 16, cond: (s, o, it) => G.pets.some(p => p.hh === s.hh) ? ((o.state.food || 0) >= (it && it.auto ? 35 : 60) ? 'Bowl is full.' : true) : 'You have no pets.', end: (s, it) => { const o = curLotObj(it.objId); if (o) o.state.food = 100; charge(s, 3); } });
U('clean_litter', 'Clean Litter Box', '🧹', { anim: 'clean', dur: 8, ages: ['child', ...ADULTS], adv: { hygiene: 0 }, base: 8, tags: ['clean'], cond: (s, o, it) => o && o.state.dirty > (it && it.auto ? 50 : 30) ? true : 'It\'s clean.', end: (s, it) => { const o = curLotObj(it.objId); if (o) o.state.dirty = 0; } });
// ----- cars -----
for (const k in OBJ) if (OBJ[k].car) OBJ[k].acts = ['drive_to', 'joyride', 'wash_car', 'tinker_car', 'show_off_car'];
ACT.drive_to = { n: 'Drive Somewhere…', i: '🗺️', noAuto: 1, ages: ['teen', ...ADULTS], steps: (s, it) => [{ go: 'obj' }, { fn: s => UI.openMap() }] };
U('joyride', 'Go for a Joyride', '🏎️', { anim: 'idle', dur: 1, ages: ['teen', ...ADULTS], adv: { fun: 20 }, tags: ['fun'], noAuto: 1, post: [{ fn: (s, it) => { const o = curLotObj(it.objId); const car = o ? objDef(o).car : { fun: 3 }; s.offlot = true; s.returnAt = G.t + 60; s.needs.fun = clamp(s.needs.fun + car.fun * 6, 0, 100); addMoodlet(s, car.prestige >= 3 ? 'confident' : 'happy', 2, 240, 'Joyride Thrills'); notify(`${s.first} went on a joyride! Back in an hour.`, '🏎️', s.id); } }], ev: 'travel' });
U('wash_car', 'Wash Car', '🧽', { anim: 'clean', dur: 30, rate: { fun: 10, hygiene: -15 }, adv: { fun: 4 }, ages: ['child', ...ADULTS], tags: ['outdoor'], end: s => addMoodlet(s, 'confident', 1, 180, 'Shiny Ride') });
U('tinker_car', 'Tinker with Engine', '🔧', { anim: 'crouch', dur: 50, skill: ['handiness', 60], rate: { fun: 8, hygiene: -12 }, adv: { fun: 4 }, ages: ['teen', ...ADULTS] });
U('show_off_car', 'Show Off Car', '😎', { anim: 'admire', dur: 10, rate: { fun: 12 }, adv: { fun: 6 }, ages: ['teen', ...ADULTS], end: (s, it) => { const o = curLotObj(it.objId); addMoodlet(s, 'confident', o && objDef(o).car.prestige >= 3 ? 2 : 1, 180, 'Proud Car Owner'); } });

// ===================== SELF INTERACTIONS =====================
const SELF = [
  ['self_pushups', 'Do Push-Ups', '💪', s => s.age !== 'baby'], ['self_situps', 'Do Sit-Ups', '🤸', s => s.age !== 'baby'], ['self_jog', 'Go Jogging', '🏃', s => s.age !== 'baby'],
  ['self_meditate', 'Meditate', '🧘', s => s.age !== 'child'], ['self_cry', 'Have a Good Cry', '😢', s => ['sad', 'tense'].includes(s.emotion)], ['self_calm', 'Calm Down', '😮‍💨', s => ['angry', 'tense'].includes(s.emotion)],
  ['self_homework', 'Do Homework', '📝', s => !!s.school], ['self_phone', 'Browse Phone', '📱', s => s.age !== 'child'], ['self_dance', 'Dance Solo', '💃', s => true], ['self_daydream', 'Daydream', '💭', s => true],
];
U('_dummy', '', '', {});
ACT.self_pushups = { n: 'Do Push-Ups', i: '💪', noAuto: 1, outfit: 'athletic', steps: () => [{ do: 'pushup', dur: 30, rate: { energy: -14, hygiene: -10 }, skill: ['fitness', 60], workout: 'strength' }], end: gymBonus, ev: 'workout' };
ACT.self_situps = { n: 'Do Sit-Ups', i: '🤸', noAuto: 1, outfit: 'athletic', steps: () => [{ do: 'situp', dur: 30, rate: { energy: -12, hygiene: -8 }, skill: ['fitness', 55], workout: 'cardio' }], end: gymBonus, ev: 'workout' };
ACT.self_jog = { n: 'Go Jogging', i: '🏃', noAuto: 1, outfit: 'athletic', keepOutfit: 0, steps: (s, it) => [{ go: 'entry' }, { fn: s => { s.offlot = true; s.returnAt = G.t + 60; s.jogging = true; notify(`${s.first} went for a jog. Back in an hour!`, '🏃', s.id); } }], ev: 'workout' };
ACT.self_meditate = { n: 'Meditate', i: '🧘', noAuto: 1, steps: () => [{ do: 'yoga', dur: 30, rate: { fun: 5 } }], end: s => { s.moodlets = s.moodlets.filter(m => !['tense', 'angry'].includes(m.emo)); addMoodlet(s, 'focused', 1, 180, 'Mindful'); } };
ACT.self_cry = { n: 'Have a Good Cry', i: '😢', noAuto: 1, steps: () => [{ do: 'cry', dur: 20 }], end: s => { s.moodlets = s.moodlets.filter(m => m.emo !== 'sad'); addMoodlet(s, 'fine', 0, 60, 'Let It Out'); } };
ACT.self_calm = { n: 'Calm Down', i: '😮‍💨', noAuto: 1, steps: () => [{ do: 'think', dur: 15 }], end: s => { s.moodlets = s.moodlets.filter(m => !['angry', 'tense'].includes(m.emo)); } };
ACT.self_homework = { n: 'Do Homework', i: '📝', noAuto: 1, steps: () => [{ do: 'read_sit', dur: 45, skill: ['logic', 12], fx: (s, it, d) => { if (s.school) { s.school.hw = Math.min(100, (s.school.hw || 0) + d * 2.2); s.school.perf = clamp(s.school.perf + d * .2, -100, 100); } } }] };
ACT.self_phone = { n: 'Browse Phone', i: '📱', noAuto: 0, adv: { fun: 6 }, steps: () => [{ do: 'phone', dur: 25, rate: { fun: 15, social: 6 }, skill: ['social_media', 25] }] };
ACT.self_dance = { n: 'Dance Solo', i: '💃', noAuto: 1, steps: () => [{ do: choice(['dance', 'dance2', 'dance3']), dur: 20, rate: { fun: 25 }, skill: ['dancing', 35] }], ev: 'dance' };
ACT.self_daydream = { n: 'Daydream', i: '💭', noAuto: 1, steps: () => [{ do: 'think', dur: 15, rate: { fun: 8 } }], end: s => addMoodlet(s, 'inspired', 1, 120, 'Daydreamer') };

// ===================== SOCIAL =====================
function socialOptions(a, b) {
  const r = rel(a.id, b.id); const out = [];
  const fam = (b.parents && b.parents.includes(a.id)) || (a.parents && a.parents.includes(b.id)) || (a.parents && b.parents && a.parents.some(p => b.parents.includes(p)));
  const romanceOK = !fam && a.age !== 'child' && b.age !== 'child' && a.age !== 'baby' && b.age !== 'baby' && ((a.age === 'teen') === (b.age === 'teen'));
  for (const x of SOCIAL) {
    if (x.c === 'romance' && !romanceOK) continue;
    if (x.id !== 'intro' && !r.met) { if (['chat', 'ask_day', 'compliment', 'joke', 'silly', 'insult', 'flirt', 'compliment_looks'].includes(x.id)) { } else continue; }
    if (x.req && !x.req(r, a, b)) continue;
    if (x.id === 'try_baby_ask' && (!isAdultish(a) || !isAdultish(b))) continue;
    if (x.c === 'family' && !(fam || a.age === 'child' || b.age === 'child')) continue;
    out.push(x);
  }
  return out;
}
function pickSocialAuto(a, b) {
  const opts = socialOptions(a, b).filter(x => !x.big && !x.special && !x.always); if (!opts.length) return null; const r = rel(a.id, b.id);
  const w = opts.map(x => { let v = 1; if (x.c === 'mean') v = (hasTrait(a, 'mean') || hasTrait(a, 'hotheaded') ? .6 : .03) + (r.f < -20 ? .5 : 0) + (a.emotion === 'angry' ? .8 : 0); if (x.c === 'romance') v = (r.r > 20 || (hasTrait(a, 'romantic') && r.f > 20) ? .8 : .05) + (a.emotion === 'flirty' ? .8 : 0); if (x.c === 'funny') v = hasTrait(a, 'goofball') ? 1.5 : .6; if (x.id === 'intro') v = 5; if (x.id === 'chat' || x.id === 'ask_day') v = 1.5; return v; });
  let t = Math.random() * w.reduce((p, c) => p + c, 0); for (let i = 0; i < opts.length; i++) { t -= w[i]; if (t <= 0) return opts[i].id; } return opts[0].id;
}
function queueSocial(a, b, sid, auto) {
  const x = SOCIAL.find(q => q.id === sid); if (!x) return;
  queueAct(a, 'social', { target: b.id, soc: sid, label: x.n, icon: x.i, auto: !!auto });
}
ACT.social = { n: 'Socialize', i: '💬', noAuto: 1, steps: (s, it) => [{ go: 'sim' }, { fn: (s, it) => engage(s, it) }, { do: (s, it) => socialAnim(it.soc, true), dur: (s, it) => it.dur || 10, face: 1, bubble: it.i, fx: (s, it, d) => { s.needs.social = clamp(s.needs.social + d * .6, 0, 100); } }, { fn: (s, it) => socialOutcome(s, simById(it.target), it.soc) }] };
function socialAnim(sid, actor) { const m = { hug: 'hug', romantic_hug: 'hug', kiss: 'kiss', makeout: 'kiss', joke: actor ? 'talk' : 'laugh', silly: actor ? 'dance2' : 'laugh', insult: 'angry', argue: 'angry', fight: 'fight', highfive: 'cheer', flirt: 'talk', impression: 'talk', tickle: actor ? 'talk' : 'laugh', play_tag: 'run', propose: actor ? 'pet' : 'cheer', mock: 'talk', console: 'hug', breakup: 'angry', divorce: 'angry' }; return m[sid] || (actor ? 'talk' : 'talk2'); }
function engage(s, it) {
  const t = simById(it.target); if (!t || t.lotId !== s.lotId || t.offlot || t.atWork) return 'fail';
  if (t.cur && t.cur.sleeping) { s.bubble = '💤'; s.bubbleUntil = G.t + 10; if (isPlayable(s) && !it.auto) notify(`${t.first} is asleep.`, '💤'); return 'fail'; }
  if (t.age === 'baby') return 'fail';
  if (t.cur && (t.cur.auto || t.cur.id === 'goto' || t.cur.id === 'social') && !(t.cur.id === 'social' && t.cur.target === s.id)) { if (t.cur.id !== 'social') cancelCur(t); }
  const dur = ['kiss', 'hug', 'highfive', 'romantic_hug'].includes(it.soc) ? 6 : ['fight'].includes(it.soc) ? 12 : rint(8, 13); it.dur = dur;
  t.socialWith = s.id; t.socialUntil = G.t + dur; t.socialAnim = socialAnim(it.soc, false);
  s.face = Math.atan2(t.x - s.x, t.y - s.y); t.face = Math.atan2(s.x - t.x, s.y - t.y);
}
function socialOutcome(a, b, sid) {
  if (!b) return; const x = SOCIAL.find(q => q.id === sid); const r = rel(a.id, b.id); r.met = true;
  let ch = .78 + r.f / 300 + skillLvl(a, 'charisma') * .02;
  if (x.c === 'romance') { ch = .45 + r.r / 150 + r.f / 400 + (a.emotion === 'flirty' ? .15 : 0) + (b.emotion === 'flirty' ? .15 : 0) + (hasTrait(a, 'romantic') ? .1 : 0) + skillLvl(a, 'charisma') * .015; const bp = partnerOf(b); if (bp && bp.id !== a.id) ch -= .4; }
  if (x.c === 'funny') ch += (hasTrait(a, 'goofball') ? .12 : 0) + skillLvl(a, 'comedy') * .02 + (b.emotion === 'playful' ? .1 : 0);
  if (x.c === 'friendly') { ch += (hasTrait(a, 'good') ? .1 : 0) - (hasTrait(b, 'mean') ? .15 : 0) + (hasTrait(a, 'magnetic') ? .15 : 0); }
  if (b.emotion === 'angry') ch -= .25; if (b.emotion === 'sad' && x.id !== 'console') ch -= .1;
  if (G.gathering && G.gathering.members.includes(a.id) && G.gathering.members.includes(b.id) && G.gathering.perks.includes('friendly')) ch += .15;
  if (x.big) ch = x.id === 'bff' ? .3 + r.f / 140 : x.id === 'ask_partner' ? .1 + r.r / 85 : x.id === 'propose' ? (r.r - 40) / 55 : x.id === 'marry' ? .95 : x.id === 'ask_home' ? .4 + Math.max(r.f, r.r) / 120 : .6;
  const ok = x.always || x.c === 'mean' || Math.random() < clamp(ch, .05, .98);
  const k = 1 + skillLvl(a, 'charisma') * .03;
  if (ok) {
    if (x.f) r.f = clamp(r.f + x.f * (x.f > 0 ? k : 1) * (hasTrait(a, 'family') && b.parents && b.parents.includes(a.id) ? 1.5 : 1), -100, 100);
    if (x.r) r.r = clamp(r.r + x.r * k, 0, 100);
    if (x.soc) { a.needs.social = clamp(a.needs.social + x.soc, 0, 100); b.needs.social = clamp(b.needs.social + x.soc * .8, 0, 100); }
    if (x.fun) { a.needs.fun = clamp(a.needs.fun + x.fun, 0, 100); b.needs.fun = clamp(b.needs.fun + x.fun, 0, 100); }
    if (x.skill) gainSkill(a, x.skill, 400, 10);
    if (x.moodT) addMoodlet(b, x.moodT[0], x.moodT[1], x.moodT[2], x.moodT[3]);
    if (x.moodA) addMoodlet(a, x.moodA[0], x.moodA[1], x.moodA[2], x.moodA[3]);
    if (x.cost) charge(a, x.cost);
    if (x.stat) bump(a, x.stat);
    if (x.c === 'romance' && x.r > 0) { addMoodlet(a, 'flirty', 1, 120, 'Feeling Flirty', 'flirt'); addMoodlet(b, 'flirty', 1, 120, 'Feeling Flirty', 'flirt'); }
    if (x.special) specialSocial(a, b, x, r);
    a.bubble = x.c === 'mean' ? '💢' : x.c === 'romance' ? '💖' : '😊'; a.bubbleUntil = G.t + 8;
    fireEvent(a, 'social'); if (sid === 'joke' || sid === 'silly') fireEvent(a, 'joke'); if (x.c === 'romance') fireEvent(a, 'flirt'); if (sid === 'hug' || sid === 'romantic_hug') fireEvent(a, 'hug');
    if (x.c === 'mean' && hasTrait(a, 'mean')) addMoodlet(a, 'happy', 1, 120, 'Mean Streak');
    if (x.c === 'mean' && hasTrait(b, 'hotheaded')) addMoodlet(b, 'angry', 2, 180, 'Furious');
  } else {
    r.f = clamp(r.f - (x.c === 'romance' ? 3 : 4), -100, 100); if (x.c === 'romance') r.r = clamp(r.r - 4, 0, 100);
    addMoodlet(a, 'embarrassed', x.big ? 3 : 1, x.big ? 480 : 90, x.big ? 'Rejected!' : 'Awkward Moment'); a.bubble = '😳'; a.bubbleUntil = G.t + 10;
    if (isPlayable(a) || isPlayable(b)) notify(`${b.first} rejected ${a.first}'s "${x.n}".`, '🙅', a.id);
  }
}
function specialSocial(a, b, x, r) {
  const who = `${a.first} & ${b.first}`;
  switch (x.special) {
    case 'bff': r.bff = true; bump(a, 'bff'); bump(b, 'bff'); notify(`${who} are now Best Friends! 💛`, '💛'); break;
    case 'partner': r.partner = true; notify(`💑 ${who} are now partners!`, '💑'); addMoodlet(a, 'happy', 3, 600, 'In Love'); addMoodlet(b, 'happy', 3, 600, 'In Love'); for (const s of [a, b]) for (const k in G.rels) { const rr = G.rels[k]; if (rr !== r && rr.partner) { const [p, q] = k.split('_').map(Number); if (p === s.id || q === s.id) { rr.partner = false; rr.r = Math.max(0, rr.r - 30); } } } break;
    case 'propose': r.engaged = true; r.partner = true; bump(a, 'engaged'); bump(b, 'engaged'); notify(`💍 ${b.first} said YES! ${who} are engaged!`, '💍'); addMoodlet(a, 'happy', 4, 900, 'Just Engaged!'); addMoodlet(b, 'happy', 4, 900, 'Just Engaged!'); sfx('level'); break;
    case 'marry': r.married = true; r.engaged = false; r.partner = true; bump(a, 'married'); bump(b, 'married'); notify(`💒 ${who} got married! Congratulations!`, '💒'); addMoodlet(a, 'happy', 4, 1440, 'Newlyweds'); addMoodlet(b, 'happy', 4, 1440, 'Newlyweds'); if (b.hh === a.hh || isPlayable(a)) { b.last = a.last; } sfx('level'); break;
    case 'breakup': r.partner = false; r.engaged = false; addMoodlet(a, 'sad', 2, 720, 'Broke Up'); addMoodlet(b, 'sad', 3, 1440, 'Heartbroken'); notify(`💔 ${who} broke up.`, '💔'); break;
    case 'divorce': r.married = false; r.partner = false; addMoodlet(a, 'sad', 2, 1440, 'Divorced'); addMoodlet(b, 'sad', 3, 1440, 'Divorced'); notify(`📜 ${who} are divorced.`, '📜'); break;
    case 'fight': a.needs.energy = clamp(a.needs.energy - 15, 0, 100); b.needs.energy = clamp(b.needs.energy - 15, 0, 100); const win = Math.random() < .5 + (skillLvl(a, 'fitness') - skillLvl(b, 'fitness')) * .06; addMoodlet(win ? a : b, 'confident', 2, 240, 'Won a Fight'); addMoodlet(win ? b : a, 'embarrassed', 2, 300, 'Lost a Fight'); notify(`🥊 ${win ? a.first : b.first} won the fight!`, '🥊'); break;
    case 'movein': if (hhMembers(a).length >= 8) { notify('Household is full (max 8).', '🏠'); break; } moveInto(b, a.hh); notify(`🏠 ${b.first} moved in with ${a.first}!`, '🏠'); break;
    case 'contact': r.contact = true; notify(`📱 ${a.first} and ${b.first} exchanged numbers.`, '📱'); break;
    case 'club': { const c = G.clubs.find(c => c.members.includes(a.id) && !c.members.includes(b.id)); if (c) { c.members.push(b.id); notify(`${b.first} joined ${c.name}!`, c.icon); } break; }
    case 'workout': queueAct(b, 'self_pushups', { front: 1 }); queueAct(a, 'self_pushups', { front: 1 }); r.f += 3; break;
    case 'leave': queueAct(b, 'leave_lot', {}); break;
    case 'babytalk': addMoodlet(a, 'flirty', 1, 240, 'Baby Fever'); addMoodlet(b, 'flirty', 1, 240, 'Baby Fever'); notify(`${who} talked about having a baby. Use a double bed → "Try for Baby"!`, '👶'); break;
    case 'homeworkhelp': if (b.school) { b.school.perf = clamp(b.school.perf + 10, -100, 100); b.school.hw = Math.min(100, (b.school.hw || 0) + 30); } break;
  }
}
function moveInto(s, hhId) {
  const old = hhById(s.hh); if (old) old.members = old.members.filter(m => m !== s.id);
  const h = hhById(hhId); s.hh = hhId; if (!h.members.includes(s.id)) h.members.push(s.id); s.visitUntil = 0;
  if (s.lotId === G.lotId) s.offlot = false; refreshWhims(s);
}
// ===================== PETS =====================
function makePet(kind, o = {}) {
  const br = choice(PET_BREEDS[kind]);
  const p = Object.assign({ id: G.nextId++, kind, name: choice(PET_NAMES), breed: br[0], c1: br[1], c2: br[2], trait: choice(PET_TRAITS), size: kind === 'dog' ? rand(.8, 1.15) : rand(.62, .75), ears: kind === 'dog' && Math.random() < .3 ? 'up' : 'down',
    needs: { hunger: 80, bladder: 80, energy: 80, fun: 70, social: 70 }, hh: null, lotId: null, x: 2, y: 2, face: 0, anim: 'idle', cur: null, path: null }, o);
  G.pets.push(p); return p;
}
function petTick(p, dtm) {
  if (p.lotId !== G.lotId || p.offlot) { for (const k in p.needs) p.needs[k] = clamp(p.needs[k] + (70 - p.needs[k]) * .1 * dtm / 60, 0, 100); return; }
  const h = dtm / 60; const rates = { hunger: 5, bladder: 7, energy: 4, fun: 6, social: 5 };
  for (const k in rates) p.needs[k] = clamp(p.needs[k] - rates[k] * h * (p.cur && p.cur.kind === 'sleep' && k !== 'hunger' ? .3 : 1), 0, 100);
  const lot = W3.lot;
  if (p.cur) {
    const c = p.cur;
    if (p.path && p.path.length) { const s = p; let sp = (c.run ? 3 : 1.6) * dtm; while (sp > 0 && s.path.length) { const [tx, ty] = s.path[0]; const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy); if (d < 1e-3) { s.path.shift(); continue; } s.face = Math.atan2(dx, dy); if (d <= sp) { s.x = tx; s.y = ty; s.path.shift(); sp -= d; } else { s.x += dx / d * sp; s.y += dy / d * sp; sp = 0; } } p.anim = c.run ? 'run' : 'walk'; return; }
    p.anim = c.anim; c.t += dtm;
    if (c.rate) for (const k in c.rate) p.needs[k] = clamp(p.needs[k] + c.rate[k] * h, 0, 100);
    if (c.t >= c.dur) { if (c.end) c.end(p); p.cur = null; }
    return;
  }
  // choose behavior
  const go = (x, y) => { const pa = findPath(lot, p.x, p.y, [[x, y]]); if (pa) p.path = pa.slice(1).map(q => [q[0] + .5, q[1] + .5]); };
  if (p.needs.bladder < 25) {
    if (p.kind === 'cat') { const lb = nearestObj(lot, p, o => objDef(o).litter); if (lb) { const c = objCenter(lb); go(Math.floor(c[0]), Math.floor(c[1]) + 1); p.cur = { anim: 'sit', dur: 6, t: 0, rate: { bladder: 900 }, end: () => { lb.state.dirty = (lb.state.dirty || 0) + 25; } }; return; } }
    else { const t = randomFreeTile(lot, null); if (!isIndoor(lot, t[0], t[1])) { go(t[0], t[1]); p.cur = { anim: 'sit', dur: 5, t: 0, rate: { bladder: 1000 } }; return; } }
    if (p.needs.bladder < 5) { spawnDyn(lot, 'puddle', Math.floor(p.x), Math.floor(p.y)); p.needs.bladder = 90; notify(`${p.name} had an accident! 💦`, '🐾'); return; }
  }
  if (p.needs.hunger < 45) { const b = nearestObj(lot, p, o => objDef(o).petBowl && o.state.food > 0); if (b) { const c = objCenter(b); go(Math.floor(c[0]), Math.floor(c[1])); p.cur = { anim: 'eat', dur: 10, t: 0, rate: { hunger: 450 }, end: () => { b.state.food = Math.max(0, b.state.food - 40); } }; return; } else if (p.needs.hunger < 20 && Math.random() < .02) { p.bubble = '🍖'; } }
  if (p.needs.energy < 30) { const bed = nearestObj(lot, p, o => objDef(o).petBed); if (bed) { const c = objCenter(bed); go(Math.floor(c[0]), Math.floor(c[1])); } p.cur = { kind: 'sleep', anim: 'sleep', dur: 120, t: 0, rate: { energy: 40 } }; return; }
  if (p.needs.fun < 50 && Math.random() < .5) { const toy = nearestObj(lot, p, o => objDef(o).petToy === p.kind || (p.kind === 'cat' && o.type === 'scratch_post')); if (toy) { const c = objCenter(toy); go(Math.floor(c[0]), Math.floor(c[1]) + 1); } else { const t = randomFreeTile(lot, [p.x, p.y], 5); go(t[0], t[1]); } p.cur = { anim: 'play', dur: 15, t: 0, run: true, rate: { fun: 120, energy: -10 } }; return; }
  if (p.needs.social < 50) { const s = G.sims.find(s => s.lotId === lot.id && !s.offlot && !s.atWork && s.age !== 'baby' && s.hh === p.hh); if (s) { go(Math.floor(s.x) + 1, Math.floor(s.y)); p.cur = { anim: 'happy', dur: 8, t: 0, rate: { social: 60 } }; return; } }
  const t = randomFreeTile(lot, [p.x, p.y], 5); go(t[0], t[1]); p.cur = { anim: Math.random() < .5 ? 'sit' : 'idle', dur: rint(10, 40), t: 0 };
}
const petAct = (id, n, i, anim, dur, fx) => { ACT[id] = { n, i, noAuto: 1, steps: (s, it) => [{ go: 'pet' }, { fn: (s, it) => { const p = petById(it.pet); if (p) { p.cur = { anim: anim === 'pet' ? 'happy' : 'play', dur, t: 0 }; p.path = null; } } }, { do: anim, dur, fx: (s, it, d) => { const p = petById(it.pet); if (p) { p.face = Math.atan2(s.x - p.x, s.y - p.y); fx(s, p, d); } } }], ev: 'pet' }; };
petAct('pet_pet', 'Pet', '🫳', 'pet', 10, (s, p, d) => { const m = hasTrait(s, p.kind === 'cat' ? 'cat_lover' : 'dog_lover') ? 2 : 1; p.needs.social = clamp(p.needs.social + d * 4, 0, 100); s.needs.social = clamp(s.needs.social + d * 1.2, 0, 100); s.needs.fun = clamp(s.needs.fun + d * 1.2, 0, 100); rel(s.id, p.id).f = clamp(rel(s.id, p.id).f + d * .5 * m, -100, 100); });
petAct('play_pet', 'Play', '🎾', 'cheer', 20, (s, p, d) => { p.needs.fun = clamp(p.needs.fun + d * 4, 0, 100); s.needs.fun = clamp(s.needs.fun + d * 1.6, 0, 100); rel(s.id, p.id).f = clamp(rel(s.id, p.id).f + d * .4, -100, 100); });
petAct('cuddle_pet', 'Cuddle', '🤗', 'hold_baby', 12, (s, p, d) => { p.needs.social = clamp(p.needs.social + d * 5, 0, 100); s.needs.social = clamp(s.needs.social + d * 1.5, 0, 100); rel(s.id, p.id).f = clamp(rel(s.id, p.id).f + d * .6, -100, 100); if (d > 0 && Math.random() < .05) addMoodlet(s, 'happy', 1, 180, 'Pet Snuggles'); });
petAct('train_pet', 'Train', '🎓', 'talk', 25, (s, p, d) => { p.trained = Math.min(100, (p.trained || 0) + d * .8); p.needs.fun = clamp(p.needs.fun + d * 1.5, 0, 100); });
petAct('groom_pet', 'Groom', '🪮', 'pet', 15, (s, p, d) => { p.needs.social = clamp(p.needs.social + d * 2, 0, 100); s.needs.hygiene = clamp(s.needs.hygiene - d * .3, 0, 100); });
petAct('scold_pet', 'Scold', '☝️', 'angry', 6, (s, p, d) => { rel(s.id, p.id).f = clamp(rel(s.id, p.id).f - d * .8, -100, 100); p.trained = Math.min(100, (p.trained || 0) + d * .5); });
ACT.walk_dog = { n: 'Walk the Dog', i: '🦮', noAuto: 1, steps: (s, it) => [{ go: 'pet' }, { go: 'entry' }, { fn: (s, it) => { const p = petById(it.pet); s.offlot = true; s.returnAt = G.t + 60; if (p) { p.offlot = true; p.returnAt = G.t + 60; p.needs.fun = 100; p.needs.bladder = 100; p.needs.energy = Math.max(30, p.needs.energy - 20); rel(s.id, p.id).f = clamp(rel(s.id, p.id).f + 8, -100, 100); } s.needs.fun = clamp(s.needs.fun + 30, 0, 100); bodyChange(s, 40, 'cardio'); notify(`${s.first} took ${p ? p.name : 'the dog'} for a walk.`, '🦮', s.id); } }], ev: 'pet' };
