// ===================== CORE: state, helpers, save =====================
'use strict';
let G = null;
const SAVE_KEY = 'lifestory3d_save_';
const rand = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rand(a, b + 1));
const choice = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmt = n => '§' + Math.round(n).toLocaleString();
const uid = () => (G.nextId++);
function simById(id) { return G.simMap[id]; }
function petById(id) { return G.pets.find(p => p.id === id); }
function hhById(id) { return G.hhs.find(h => h.id === id); }
function lotById(id) { return G.lots.find(l => l.id === id); }
function fullName(s) { return s.first + ' ' + s.last; }
// time: G.t in minutes; day 0 = Sunday
const DAY = 1440;
const dayOf = t => Math.floor(t / DAY), dow = t => dayOf(t) % 7, hourOf = t => (t % DAY) / 60;
function clockStr(t) { const h = Math.floor(hourOf(t)), m = Math.floor(t % 60); const ap = h >= 12 ? 'PM' : 'AM'; return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${ap}`; }
// relationships
function relKey(a, b) { return a < b ? a + '_' + b : b + '_' + a; }
function rel(a, b) { const k = relKey(a, b); let r = G.rels[k]; if (!r) { r = G.rels[k] = { f: 0, r: 0, met: false }; } return r; }
function hasRel(a, b) { return !!G.rels[relKey(a, b)]; }
function relLabel(r, a, b) {
  const sa = simById(a), sb = simById(b);
  if (sa && sb) { if (sb.parents && sb.parents.includes(a)) return 'Child'; if (sa.parents && sa.parents.includes(b)) return 'Parent'; if (sa.parents && sb.parents && sa.parents.some(p => sb.parents.includes(p))) return 'Sibling'; }
  if (r.married) return 'Spouse'; if (r.engaged) return 'Fiancé(e)'; if (r.partner) return 'Partner';
  if (r.bff) return 'Best Friend'; if (r.f >= 60) return 'Good Friend'; if (r.f >= 30) return 'Friend'; if (r.f <= -60) return 'Enemy'; if (r.f <= -25) return 'Disliked';
  if (r.r >= 30) return 'Crush'; return r.met ? 'Acquaintance' : 'Stranger';
}
// helpers used by aspirations
function sk(s, id) { return skillLvl(s, id); }
function st(s, k) { return (s.stats && s.stats[k]) || 0; }
function bump(s, k, n = 1) { s.stats[k] = (s.stats[k] || 0) + n; }
function hh(s) { return hhById(s.hh) || { funds: 0, members: [] }; }
function hhMembers(s) { return G.sims.filter(x => x.hh === s.hh && !x.dead); }
function partnerOf(s) { for (const k in G.rels) { const r = G.rels[k]; if (r.partner || r.engaged || r.married) { const [a, b] = k.split('_').map(Number); if (a === s.id || b === s.id) { const o = simById(a === s.id ? b : a); if (o && !o.dead) return o; } } } return null; }
function friendCount(s) { let n = 0; for (const k in G.rels) { const [a, b] = k.split('_').map(Number); if ((a === s.id || b === s.id) && G.rels[k].f >= 30) n++; } return n; }
function childCount(s) { return G.sims.filter(c => c.parents && c.parents.includes(s.id)).length; }
function lotValue(s) { const h = hh(s); const lot = lotById(h.lotId); return lot ? lotWorth(lot) : 0; }
function ownsCarWorth(s, v) { const lot = lotById(hh(s).lotId); return lot && lot.objects.some(o => OBJ[o.type] && OBJ[o.type].car && OBJ[o.type].price >= v); }
function skillLvl(s, id) { const xp = (s.skills && s.skills[id]) || 0; let l = 0; while (l < 10 && xp >= SKILL_XP[l + 1]) l++; return l; }
function lotWorth(lot) { let v = 0; for (const o of lot.objects) v += (OBJ[o.type] && OBJ[o.type].price) || 0; v += lot.wallCount * WALL_PRICE; v += lot.floorValue || 0; return v + (lot.basePrice || 0); }

// ---------- notifications / events ----------
const listeners = {};
function on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); }
function emit(ev, ...a) { (listeners[ev] || []).forEach(f => { try { f(...a); } catch (e) { console.error(e); } }); }
function notify(text, icon = '💬', simId = null) {
  const n = { text, icon, t: G ? G.t : 0, simId }; if (G) { G.log.unshift(n); if (G.log.length > 80) G.log.pop(); }
  emit('notify', n);
}

// ---------- save/load ----------
function serialize() {
  const lots = G.lots.map(l => Object.assign({}, l, { floors: Array.from(l.floors), hW: Array.from(l.hW), vW: Array.from(l.vW), occ: undefined }));
  const sims = G.sims.map(s => Object.assign({}, s, { _vis: undefined, path: undefined, cur: undefined, queue: (s.queue || []).filter(q => q.save).map(q => q.save), anim: undefined }));
  const pets = G.pets.map(p => Object.assign({}, p, { path: undefined, cur: undefined, _vis: undefined }));
  return JSON.stringify(Object.assign({}, G, { lots, sims, pets, simMap: undefined }));
}
function saveGame(slot = 0, silent) {
  try { localStorage.setItem(SAVE_KEY + slot, serialize()); localStorage.setItem(SAVE_KEY + 'meta' + slot, JSON.stringify({ name: (hhById(G.activeHH) || {}).name, t: G.t, date: Date.now() })); if (!silent) notify('Game saved.', '💾'); return true; }
  catch (e) { console.error(e); notify('Save failed: storage full?', '⚠️'); return false; }
}
function loadGame(slot = 0) {
  const raw = localStorage.getItem(SAVE_KEY + slot); if (!raw) return false;
  const d = JSON.parse(raw);
  d.lots.forEach(l => { l.floors = Uint8Array.from(l.floors); l.hW = Uint8Array.from(l.hW); l.vW = Uint8Array.from(l.vW); });
  d.sims.forEach(s => { s.queue = []; s.cur = null; s.path = null; });
  d.pets.forEach(p => { p.cur = null; p.path = null; });
  G = d; G.simMap = {}; G.sims.forEach(s => G.simMap[s.id] = s);
  G.lots.forEach(l => rebuildOcc(l));
  return true;
}
function saveMeta(slot) { try { return JSON.parse(localStorage.getItem(SAVE_KEY + 'meta' + slot)); } catch (e) { return null; } }
