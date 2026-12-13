// ===================== LIFE: world, time, careers, NPCs, travel, clubs =====================
'use strict';
const STREETS = ['Willow Creek Ln', 'Magnolia Promenade', 'Sunset Blvd', 'Cherry Blossom Ct', 'Rosewood Dr', 'Maple Hollow', 'Bluebell Way', 'Ivy Terrace'];
function newWorld() {
  G = { version: 3, nextId: 1, t: 1 * DAY + 8 * 60, speed: 1, sims: [], simMap: {}, pets: [], hhs: [], lots: [], rels: {}, clubs: [], log: [], activeHH: null, lotId: null, selId: null,
    settings: { freeWill: true, aging: 'normal', sound: true, quality: 1, autosave: true }, gathering: null, lastHour: -1, lastDay: -1 };
  // residential lots
  const homes = [];
  for (let i = 0; i < 6; i++) { const l = newLot({ name: `${rint(10, 990)} ${STREETS[i]}`, type: 'home', w: 20, h: 16 }); if (i < 4 || i === 5) tplStarter(l, i); l.forSale = true; G.lots.push(l); homes.push(l); }
  homes[4].basePrice = 5000; homes[4].name += ' (Empty Lot)';
  // venues
  const V = [['gym', 'Iron Grace Fitness'], ['club', 'Velvet Neon Club'], ['park', 'Magnolia Park'], ['cafe', 'The Daily Bloom Café'], ['shop', 'Chic Boutique'], ['library', 'Rosewood Library'], ['lounge', 'The Gilded Lounge']];
  for (const [type, name] of V) { const l = newLot({ name, type, w: 24, h: 18 }); tplVenue(l, type); G.lots.push(l); }
  // NPC households
  const fam = (lot, spec) => { const h = { id: G.nextId++, name: '', funds: rint(8000, 40000), members: [], lotId: lot ? lot.id : null, inv: [], bills: [] }; G.hhs.push(h); if (lot) { lot.ownerHH = h.id; lot.forSale = false; }
    let last = choice(SURNAMES); h.name = last; const ms = [];
    for (const sp of spec) { const s = makeSim({ gender: sp[0], age: sp[1], last, hh: h.id }); h.members.push(s.id); ms.push(s); s.homeLot = lot ? lot.id : null; s.offlot = true; s.job = isAdultish(s) && Math.random() < .8 ? { id: choice(Object.keys(CAREERS).filter(c => !CAREERS[c].teen)), lvl: rint(0, 5), perf: 0 } : null; if (s.age === 'child' || s.age === 'teen') s.school = { perf: rint(0, 40), hw: 0 }; }
    const adults = ms.filter(isAdultish), kids = ms.filter(s => !isAdultish(s));
    if (adults.length >= 2) { const r = rel(adults[0].id, adults[1].id); Object.assign(r, { met: true, f: rint(50, 90), r: rint(50, 95), married: true, partner: true }); }
    for (const k of kids) { k.parents = adults.slice(0, 2).map(a => a.id); for (const a of adults) Object.assign(rel(a.id, k.id), { met: true, f: rint(50, 90) }); }
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) Object.assign(rel(kids[i].id, kids[j].id), { met: true, f: rint(20, 80) });
    if (adults.length === 2 && Math.random() < .3) { const r = rel(adults[0].id, adults[1].id); r.married = false; r.partner = true; }
    return h; };
  fam(homes[1], [['f', 'adult'], ['m', 'adult'], ['f', 'child'], ['m', 'teen']]);
  fam(homes[2], [['f', 'ya'], ['f', 'ya']]);
  fam(homes[3], [['m', 'elder'], ['f', 'elder']]);
  fam(homes[5], [['f', 'ya'], ['m', 'ya'], ['f', 'child']]);
  for (let i = 0; i < 12; i++) fam(null, [[Math.random() < .6 ? 'f' : 'm', choice(['ya', 'ya', 'adult', 'teen', 'elder'])]]);
  // random friendships among townies
  const npcs = G.sims.slice();
  for (let i = 0; i < 40; i++) { const a = choice(npcs), b = choice(npcs); if (a === b || a.hh === b.hh) continue; const r = rel(a.id, b.id); r.met = true; r.f = clamp(r.f + rint(-20, 50), -100, 100); }
  // pets for some NPCs
  makePet('dog', { hh: G.hhs[0].id, lotId: homes[1].id, offlot: true }); makePet('cat', { hh: G.hhs[1].id, lotId: homes[2].id, offlot: true });
  // clubs
  const club = (name, icon, color, venue, acts, n) => { const members = shuffle(npcs.filter(s => s.age !== 'child')).slice(0, n).map(s => s.id); G.clubs.push({ id: G.nextId++, name, icon, color, venue, acts, members, leader: members[0], points: rint(0, 100), perks: [] }); };
  club('Iron Sisters', '🏋️', '#e04070', 'gym', ['workout', 'social'], 4); club('Bookworm Society', '📚', '#6a5ab0', 'library', ['read', 'chess'], 4);
  club('Night Owls', '🦉', '#3a3a8a', 'club', ['dance', 'drink', 'social'], 5); club('Art Collective', '🎨', '#e08a30', 'park', ['paint', 'music'], 3); club('Gourmet Guild', '🍝', '#3a8a5a', 'cafe', ['cook', 'social'], 3);
  return homes;
}
// ---------- household creation from CAS ----------
function createPlayerHousehold(sims, name) {
  const h = { id: G.nextId++, name, funds: 25000, members: [], lotId: null, inv: [], bills: [], player: true };
  G.hhs.push(h); G.activeHH = h.id;
  for (const s of sims) { s.hh = h.id; h.members.push(s.id); if (!G.simMap[s.id]) { G.sims.push(s); G.simMap[s.id] = s; } refreshWhims(s); if (s.age === 'child' || s.age === 'teen') s.school = { perf: 0, hw: 0 }; }
  return h;
}
function moveHouseholdTo(h, lot) {
  const cost = lotWorth(lot); if (h.funds < cost && lot.ownerHH !== h.id) return false;
  if (h.lotId) { const old = lotById(h.lotId); if (old) { h.funds += Math.round(lotWorth(old) * .9); old.ownerHH = null; old.forSale = true; } }
  if (lot.ownerHH !== h.id) h.funds -= cost;
  lot.ownerHH = h.id; lot.forSale = false; h.lotId = lot.id;
  for (const id of h.members) { const s = simById(id); s.homeLot = lot.id; }
  for (const p of G.pets) if (p.hh === h.id) p.lotId = lot.id;
  return true;
}
// ---------- travel ----------
function enterLot(lot, travelers, opts = {}) {
  const prev = G.lotId; const h = hhById(G.activeHH);
  // anyone not traveling stays behind off-screen
  for (const s of G.sims) {
    if (s.hh === h.id && s.age === 'baby') { s.lotId = s.homeLot || h.lotId; s.offlot = lot.id !== s.lotId; continue; }
    if (s.hh === h.id) {
      cancelAll(s); s.socialUntil = 0;
      if (travelers.includes(s.id)) { s.lotId = lot.id; s.offlot = false; const e = randomFreeTile(lot, entryPoint(lot), 2); s.x = e[0] + .5; s.y = e[1] + .5; s.atLot = lot.id; }
      else { s.lotId = s.homeLot; s.offlot = true; }
    } else if (s.lotId === prev && prev !== lot.id) { s.lotId = null; s.offlot = true; s.visitUntil = 0; cancelAll(s); }
  }
  for (const p of G.pets) { if (p.hh === h.id) { p.offlot = lot.id !== h.lotId; if (!p.offlot) { const t = randomFreeTile(lot, null); p.x = t[0] + .5; p.y = t[1] + .5; p.lotId = lot.id; } } else if (p.lotId === lot.id) { p.offlot = false; const t = randomFreeTile(lot, null); p.x = t[0] + .5; p.y = t[1] + .5; } else p.offlot = true; }
  G.lotId = lot.id; W3.buildLot(lot);
  // outfits for the venue
  const oc = { gym: 'athletic', club: 'party', lounge: 'party' }[lot.type] || 'everyday';
  for (const id of travelers) { const s = simById(id); if (s.age !== 'baby') s.outfitCat = oc; if (lot.type === 'club') bump(s, 'visit_club'); if (lot.type !== 'home') fireEvent(s, 'travel'); }
  // residents of other households at home
  if (lot.type === 'home' && lot.ownerHH && lot.ownerHH !== G.activeHH) { const oh = hhById(lot.ownerHH); for (const id of oh.members) { const s = simById(id); if (s.atWork || s.dead) continue; s.lotId = lot.id; s.offlot = false; const t = randomFreeTile(lot, [10, 6], 5); s.x = t[0] + .5; s.y = t[1] + .5; } }
  if (lot.type !== 'home') populateVenue(lot, true);
  if (opts.date) { const d = simById(opts.date); if (d) { d.lotId = lot.id; d.offlot = false; d.x = travelers.length ? simById(travelers[0]).x + 1 : 2; d.y = simById(travelers[0]).y; d.visitUntil = G.t + 300; d.dateWith = travelers[0]; } }
  if (G.gathering && G.gathering.lotId === lot.id) { for (const id of G.gathering.members) { const s = simById(id); if (s.hh === G.activeHH || s.dead || s.atWork) continue; s.lotId = lot.id; s.offlot = false; const t = randomFreeTile(lot, null); s.x = t[0] + .5; s.y = t[1] + .5; s.visitUntil = G.gathering.end; } }
  if (!travelers.includes(G.selId)) G.selId = travelers[0];
  UI.refreshAll && UI.refreshAll();
}
function travelTime(h) { const home = lotById(h.lotId); const car = home && home.objects.some(o => OBJ[o.type] && OBJ[o.type].car); return car ? 15 : 30; }
function goTo(lot, travelers, opts) {
  const h = hhById(G.activeHH); const tt = travelTime(h);
  if (!(lotById(h.lotId) && lotById(h.lotId).objects.some(o => OBJ[o.type] && OBJ[o.type].car))) { h.funds -= 15; }
  advanceTime(tt);
  enterLot(lot, travelers, opts);
  notify(`Arrived at ${lot.name}.`, LOT_TYPES[lot.type].i);
}
function populateVenue(lot, initial) {
  const present = G.sims.filter(s => s.lotId === lot.id && !s.offlot && s.hh !== G.activeHH);
  const want = { gym: 6, club: 9, park: 7, cafe: 6, shop: 4, library: 5, lounge: 7 }[lot.type] || 5;
  const h = hourOf(G.t); const busy = lot.type === 'club' ? (h > 19 || h < 3 ? 1 : .3) : (h > 7 && h < 22 ? 1 : .3);
  const n = Math.round(want * busy) - present.length; if (n <= 0) return;
  const pool = shuffle(G.sims.filter(s => s.hh !== G.activeHH && !s.dead && s.age !== 'baby' && !s.atWork && (s.lotId === null || s.offlot) && (lot.type === 'club' ? s.age !== 'child' && s.age !== 'teen' : true)));
  for (const s of pool.slice(0, n)) {
    s.lotId = lot.id; s.offlot = false; const t = initial ? randomFreeTile(lot, null) : entryPoint(lot); s.x = t[0] + .5; s.y = t[1] + .5; s.visitUntil = G.t + rint(120, 360); cancelAll(s);
    s.outfitCat = { gym: 'athletic', club: 'party', lounge: 'party' }[lot.type] || 'everyday';
    for (const k in s.needs) s.needs[k] = rand(45, 90);
  }
}
// ---------- time ----------
function advanceTime(mins) { // skip time (used for travel) — apply simple needs drift
  for (const s of G.sims) { if (s.dead) continue; for (const k in s.needs) s.needs[k] = clamp(s.needs[k] - DECAY[k] * mins / 60 * .6, 0, 100); }
  G.t += mins;
}
function simulate(dtm) {
  const steps = Math.ceil(dtm / 1); const d = dtm / steps;
  for (let i = 0; i < steps; i++) {
    G.t += d;
    for (const s of G.sims) { try { simTick(s, d); } catch (e) { console.error('simTick', s.first, e); try { cancelAll(s); } catch (e2) { } } }
    for (const p of G.pets) { try { petTick(p, d); } catch (e) { console.error('petTick', e); p.cur = null; p.path = null; } }
    minuteChecks();
  }
}
function minuteChecks() {
  const hr = Math.floor(G.t / 60), day = dayOf(G.t);
  if (hr !== G.lastHour) { G.lastHour = hr; hourly(); }
  if (day !== G.lastDay) { if (G.lastDay >= 0) daily(); G.lastDay = day; }
  // returns from jogs/joyrides/walks
  for (const s of G.sims) {
    if (s.returnAt && G.t >= s.returnAt) { s.returnAt = 0; s.offlot = false; s.jogging = false; const lot = curLot(); if (lot && s.lotId === lot.id) { const e = entryPoint(lot); s.x = e[0] + .5; s.y = e[1] + .5; if (s.outfitCat === 'athletic' && lot.type !== 'gym') s.outfitCat = 'everyday'; } }
    if (s.atWork && G.t >= s.workEnd) returnFromWork(s);
  }
  for (const p of G.pets) if (p.returnAt && G.t >= p.returnAt) { p.returnAt = 0; p.offlot = false; const lot = curLot(); const e = entryPoint(lot); p.x = e[0] + .5; p.y = e[1] + .5; }
  for (const s of G.sims) computeEmotionThrottled(s);
}
function computeEmotionThrottled(s) { if (!s._emoT || G.t - s._emoT > 1) { s._emoT = G.t; computeEmotion(s); } }
function hourly() {
  const h = Math.floor(hourOf(G.t)), d = dow(G.t), lot = curLot();
  for (const s of G.sims) {
    if (s.dead) continue;
    // work & school
    if (s.job && !s.atWork) { const c = CAREERS[s.job.id]; if (c.days.includes(d)) { if (h === c.start - 1 && isPlayable(s)) notify(`${s.first} has work in 1 hour (${c.n}).`, c.i, s.id); if (h === c.start) sendToWork(s, c.len * 60, false); } }
    if (s.school && !s.atWork && d >= 1 && d <= 5) { if (h === 7 && isPlayable(s)) notify(`${s.first}'s school bus comes at 8 AM.`, '🚌', s.id); if (h === 8) sendToWork(s, 7 * 60, true); }
    if (isPlayable(s)) checkAspiration(s);
  }
  // gardens grow
  for (const l of G.lots) for (const o of l.objects) if (o.type === 'garden' && o.state.crop !== null && o.state.crop !== undefined) { o.state.water = Math.max(0, (o.state.water || 0) - 4); o.state.grow = Math.min(100, (o.state.grow || 0) + (o.state.water > 20 ? 3 : .5)); }
  // trash fills
  if (lot) for (const o of lot.objects) if (o.type === 'trash' && Math.random() < .03) o.state.full = true;
  // venue churn
  if (lot && lot.type !== 'home') populateVenue(lot, false);
  // visitors at home
  if (lot && lot.type === 'home' && lot.ownerHH === G.activeHH && h > 9 && h < 21 && Math.random() < .06) { const known = G.sims.filter(s => s.hh !== G.activeHH && !s.dead && s.offlot && !s.atWork && s.age !== 'baby' && G.sims.some(m => m.hh === G.activeHH && hasRel(m.id, s.id) && rel(m.id, s.id).met)); const pool = known.length ? known : G.sims.filter(s => s.hh !== G.activeHH && s.offlot && !s.dead && s.age !== 'baby' && !s.atWork); if (pool.length && G.sims.filter(s => s.lotId === lot.id && s.visitUntil).length < 3) { const v = choice(pool); v.lotId = lot.id; v.offlot = false; const e = entryPoint(lot); v.x = e[0] + .5; v.y = e[1] + .5; v.visitUntil = G.t + rint(90, 240); notify(`${fullName(v)} stopped by to say hi!`, '👋'); } }
  // babies: pregnancy
  for (const s of G.sims) if (s.pregnant && G.t - s.pregnant.t0 >= 3 * DAY) giveBirth(s);
  // bills
  const hh = hhById(G.activeHH);
  if (hh && h === 9 && (d === 1 || d === 4) && hh.lotId) { const amt = Math.round(lotWorth(lotById(hh.lotId)) * .007 + 40); hh.bills.push({ amount: amt, due: G.t + 3 * DAY }); notify(`New bills arrived: ${fmt(amt)}. Pay at the mailbox or via the phone.`, '🧾'); }
  if (hh) { const overdue = hh.bills.some(b => G.t > b.due); if (overdue && !hh.powerOff) { hh.powerOff = true; notify('⚡ Your power has been shut off for unpaid bills!', '⚡'); } }
  // club gathering end
  if (G.gathering && G.t >= G.gathering.end) { const c = G.clubs.find(c => c.id === G.gathering.club); notify(`The ${c ? c.name : 'club'} gathering has ended. Club points: ${c ? c.points : 0}`, '🎪'); G.gathering = null; }
  if (G.gathering) for (const id of G.gathering.members) { const s = simById(id); if (s && s.lotId === G.lotId && !s.offlot) addMoodlet(s, 'happy', 1, 90, 'Club Belonging', 'club'); }
  // autosave each 6 hours
  if (G.settings.autosave && h % 6 === 0) saveGame(G.slot || 0, true);
}
function daily() {
  const sp = { short: .5, normal: 1, long: 2.5, off: 0 }[G.settings.aging] ?? 1;
  for (const s of [...G.sims]) {
    if (s.dead) continue;
    dailyBody(s);
    if (sp > 0) { s.ageDays++; if (s.ageDays >= SPAN[s.age] * sp) ageUp(s); }
    if (s.job) s.job.workedToday = false;
    if (isPlayable(s) && Math.random() < .3) refreshWhims(s);
  }
  // royalties
  for (const h of G.hhs) if (h.royalties) { let tot = 0; for (const r of h.royalties) { tot += r.v; r.days--; } h.royalties = h.royalties.filter(r => r.days > 0); if (tot) { h.funds += tot; if (h.id === G.activeHH) notify(`Book royalties: +${fmt(tot)}`, '📚'); } }
  npcDaily();
  emit('daily');
}
function sendToWork(s, mins, school) {
  if (s.age === 'baby' || s.dead) return;
  const end = G.t + mins;
  if (s.lotId === G.lotId && !s.offlot) {
    if (s.cur && s.cur.sleeping && !isPlayable(s)) { }
    cancelAll(s); s.socialUntil = 0; queueAct(s, 'go_work', { end, school, front: 1 });
  } else { s.atWork = true; s.workEnd = end; }
  if (!school) s.job.workedToday = true;
}
function returnFromWork(s) {
  s.atWork = false; const lot = curLot();
  if (s.school) {
    const hw = s.school.hw || 0; s.school.perf = clamp(s.school.perf + (hw > 60 ? 6 : -4) + (s.moodVal > 0 ? 3 : -2), -100, 100); s.school.hw = 0;
    if (isPlayable(s)) notify(`${s.first} is home from school. Grade: ${gradeOf(s)}. Don't forget homework!`, '🎒', s.id);
  } else if (s.job) {
    const c = CAREERS[s.job.id]; const pay = c.pay[s.job.lvl] * c.len; const h = hhById(s.hh); h.funds += pay; bump(s, 'earned', pay);
    let perf = 12 + s.moodVal * 4 + (s.emotion === 'focused' || s.emotion === 'confident' || s.emotion === 'energized' ? 8 : 0) - (['sad', 'angry', 'tense', 'uncomfortable'].includes(s.emotion) ? 8 : 0);
    if (s.job.tone === 'hard') { perf *= 1.6; s.needs.energy = clamp(s.needs.energy - 15, 0, 100); addMoodlet(s, 'tense', 1, 240, 'Long Day'); } if (s.job.tone === 'slack') { perf *= .3; s.needs.fun = clamp(s.needs.fun + 15, 0, 100); }
    if (hasTrait(s, 'ambitious')) perf *= 1.3;
    s.job.perf = clamp((s.job.perf || 0) + perf, -100, 100);
    if (isPlayable(s)) notify(`${s.first} came home from work and earned ${fmt(pay)}. Performance: ${Math.round(s.job.perf)}%`, '💵', s.id);
    if (s.job.perf >= 100 && s.job.lvl < c.titles.length - 1) {
      const need = 1 + Math.floor(s.job.lvl * .8); const reqs = c.skills.filter((k, i) => i === 0 ? skillLvl(s, k) >= need : skillLvl(s, k) >= Math.floor(need / 2));
      if (reqs.length === c.skills.length) { s.job.lvl++; s.job.perf = 10; const bonus = c.pay[s.job.lvl] * 10; h.funds += bonus; bump(s, 'promoted'); addMoodlet(s, 'confident', 3, 720, 'Got Promoted!'); if (isPlayable(s)) { notify(`🎉 ${s.first} was promoted to ${c.titles[s.job.lvl]}! Bonus ${fmt(bonus)}`, '📈', s.id); sfx('level'); } }
      else if (isPlayable(s)) notify(`${s.first} is ready for promotion but needs ${c.skills.map(k => SKILLS[k].n).join(' & ')} skill ${need}+.`, '📋', s.id);
    }
    if (s.job.perf <= -90) { if (s.job.lvl > 0) { s.job.lvl--; s.job.perf = 0; if (isPlayable(s)) notify(`${s.first} was demoted. 😞`, '📉', s.id); } else { if (isPlayable(s)) notify(`${s.first} was fired!`, '🔥', s.id); s.job = null; } }
  }
  if (lot && s.lotId === lot.id) { const e = entryPoint(lot); s.x = e[0] + .5; s.y = e[1] + .5; s.offlot = false; if (lot.type === 'home') s.outfitCat = 'everyday'; }
}
function gradeOf(s) { const p = s.school ? s.school.perf : 0; return p >= 70 ? 'A' : p >= 35 ? 'B' : p >= 0 ? 'C' : p >= -40 ? 'D' : 'F'; }
function payBills(s) { const h = hhById(s.hh); const tot = h.bills.reduce((a, b) => a + b.amount, 0); if (!tot) return; if (h.funds < tot) { notify('Not enough money to pay all bills!', '💸'); return; } h.funds -= tot; h.bills = []; if (h.powerOff) { h.powerOff = false; notify('Power restored! ⚡', '💡'); } notify(`Paid ${fmt(tot)} in bills.`, '🧾'); }
function ageUp(s, cake) {
  const nx = NEXT_AGE[s.age];
  if (!nx) { if (!cake) die(s, 'old age'); return; }
  const prev = s.age; s.age = nx; s.ageDays = 0;
  if (nx === 'child') { s.cribId = null; s.outfits = AV.randomOutfits(s.gender, 'child'); s.school = { perf: 20, hw: 0 }; s.traits = [choice(Object.keys(TRAITS))]; s.look = Object.assign(AV.randomLook(s.gender, 'child'), { skin: s.look.skin, eye: s.look.eye }); s.fat = s.look.fat; s.muscle = s.look.muscle; const lot = curLot(); if (lot && s.lotId === lot.id) { const t = randomFreeTile(lot, [s.x, s.y], 3); s.x = t[0] + .5; s.y = t[1] + .5; } }
  if (nx === 'teen') { if (s.traits.length < 2) s.traits.push(choice(Object.keys(TRAITS).filter(t => !s.traits.includes(t)))); }
  if (nx === 'ya') { s.school = null; if (s.traits.length < 3) s.traits.push(choice(Object.keys(TRAITS).filter(t => !s.traits.includes(t)))); if (s.job && CAREERS[s.job.id].teen) s.job = null; }
  if (nx === 'elder') { if (Math.random() < .6) s.look.hair.c1 = choice(['#e8e4e0', '#c8c8c8', '#9a9a9e']); }
  addMoodlet(s, 'happy', 2, 600, 'Birthday!'); notify(`🎂 ${s.first} grew up into ${/^[aeiou]/i.test(AGE_N[nx]) ? 'an' : 'a'} ${AGE_N[nx]}!`, '🎂', s.id); sfx('level');
}
function die(s, why) {
  s.dead = true; notify(`🕊️ ${fullName(s)} has passed away (${why}).`, '🕊️', s.id);
  const h = hhById(s.hh); if (h) h.members = h.members.filter(m => m !== s.id);
  for (const k in G.rels) { const [a, b] = k.split('_').map(Number); if (a === s.id || b === s.id) { const o = simById(a === s.id ? b : a); if (o && G.rels[k].f > 30 && !o.dead) addMoodlet(o, 'sad', G.rels[k].f > 70 ? 3 : 2, 2880, 'Grieving ' + s.first); } }
  const lot = curLot(); if (lot && s.lotId === lot.id && h && h.lotId === lot.id) { const t = randomFreeTile(lot, [s.x, s.y], 2); spawnDyn(lot, 'urn', t[0], t[1]); }
  if (G.selId === s.id) { const n = h && h.members.map(simById).find(m => m && !m.dead); G.selId = n ? n.id : null; }
  if (h && h.id === G.activeHH && !h.members.length) setTimeout(() => UI.gameOver && UI.gameOver(), 1000);
}
function giveBirth(mom) {
  const dad = simById(mom.pregnant.partner); mom.pregnant = null; const h = hhById(mom.hh);
  const g = Math.random() < .5 ? 'f' : 'm';
  const baby = makeSim({ gender: g, age: 'baby', last: mom.last, hh: h.id, parents: [mom.id, dad ? dad.id : null].filter(Boolean), lotId: mom.lotId, offlot: mom.offlot });
  baby.look.skin = Math.random() < .5 ? mom.look.skin : (dad ? dad.look.skin : mom.look.skin); baby.look.eye = Math.random() < .5 ? mom.look.eye : (dad ? dad.look.eye : mom.look.eye); baby.look.hair.c1 = Math.random() < .5 ? mom.look.hair.c1 : (dad ? dad.look.hair.c1 : mom.look.hair.c1);
  h.members.push(baby.id); baby.homeLot = h.lotId;
  for (const p of [mom, dad]) if (p) { Object.assign(rel(p.id, baby.id), { met: true, f: 60 }); addMoodlet(p, 'happy', 3, 1440, 'New Baby!'); }
  const lot = lotById(h.lotId);
  if (lot) { let crib = lot.objects.find(o => objDef(o).crib && !babyInCrib(o)); if (!crib) { const t = randomFreeTile(lot, [10, 6], 6); crib = addObj(lot, 'crib', t[0], t[1], 0, 0); if (W3.lot === lot) W3.addObj(crib); } baby.cribId = crib.id; const c = objCenter(crib); baby.x = c[0]; baby.y = c[1]; }
  notify(`👶 ${mom.first} had a baby ${g === 'f' ? 'girl' : 'boy'} named ${baby.first}! Care for them at the crib.`, '👶', mom.id); sfx('level');
  if (h.id === G.activeHH && UI.nameBaby) UI.nameBaby(baby);
}
function npcDaily() {
  const npcs = G.sims.filter(s => s.hh !== G.activeHH && !s.dead && s.age !== 'baby');
  for (let i = 0; i < 10; i++) {
    const a = choice(npcs), b = choice(npcs); if (!a || !b || a === b) continue; const r = rel(a.id, b.id); r.met = true; r.f = clamp(r.f + rint(-6, 12), -100, 100);
    const single = s => !partnerOf(s) && isAdultish(s); const fam = (a.parents.includes(b.id) || b.parents.includes(a.id) || a.hh === b.hh);
    if (!fam && single(a) && single(b) && r.f > 30 && Math.random() < .35) { r.r = clamp(r.r + rint(5, 20), 0, 100); if (r.r > 60) { r.partner = true; if (G.sims.some(m => m.hh === G.activeHH && (hasRel(m.id, a.id) || hasRel(m.id, b.id)))) notify(`💕 Gossip: ${fullName(a)} and ${fullName(b)} are dating!`, '💕'); } }
  }
  for (const k in G.rels) { const r = G.rels[k]; if (r.partner && !r.married && Math.random() < .08) { const [p, q] = k.split('_').map(Number); const a = simById(p), b = simById(q); if (a && b && a.hh !== G.activeHH && b.hh !== G.activeHH && isAdultish(a) && isAdultish(b) && !a.dead && !b.dead) { r.married = true; r.engaged = false; if (b.hh !== a.hh) { const hb = hhById(b.hh); if (hb && hb.members.length === 1 && !hb.lotId) moveInto(b, a.hh); } notify(`💒 Town news: ${fullName(a)} married ${fullName(b)}!`, '💒'); } } }
  for (const s of npcs) { if (s.job && Math.random() < .12 && s.job.lvl < 9) s.job.lvl++; if (isAdultish(s) && !s.job && Math.random() < .1) s.job = { id: choice(Object.keys(CAREERS).filter(c => !CAREERS[c].teen)), lvl: 0, perf: 0 }; }
  // NPC families occasionally have babies
  for (const k in G.rels) { const r = G.rels[k]; if (!r.married || Math.random() > .03) continue; const [p, q] = k.split('_').map(Number); const a = simById(p), b = simById(q); if (!a || !b || a.hh === G.activeHH || a.dead || b.dead) continue; const mom = a.gender === 'f' ? a : b.gender === 'f' ? b : null; if (!mom || mom.age === 'elder' || a.gender === b.gender) continue; const kid = makeSim({ age: 'child', last: mom.last, hh: mom.hh, parents: [a.id, b.id], offlot: true }); kid.ageDays = 0; kid.school = { perf: 20, hw: 0 }; const h = hhById(mom.hh); if (h) h.members.push(kid.id); for (const pp of [a, b]) Object.assign(rel(pp.id, kid.id), { met: true, f: 60 }); }
}
// ---------- clubs ----------
function startGathering(club) {
  const lot = G.lots.find(l => l.type === club.venue) || G.lots.find(l => l.type === 'park');
  const tags = []; for (const a of club.acts) { const d = CLUB_ACTS.find(x => x.id === a); if (d) tags.push(d.tag); }
  G.gathering = { club: club.id, lotId: lot.id, end: G.t + 240, members: club.members.slice(), tags: tags.concat(club.acts), perks: club.perks.slice() };
  const h = hhById(G.activeHH); const trav = club.members.filter(id => { const s = simById(id); return s && s.hh === h.id && !s.atWork && !s.dead && s.age !== 'baby'; });
  if (!trav.length) { notify('No household members in this club are available.', '🎪'); G.gathering = null; return; }
  goTo(lot, trav); notify(`${club.icon} ${club.name} gathering started at ${lot.name}! Do club activities to earn points.`, club.icon);
}
