// ===================== UI =====================
'use strict';
const UI = { mode: 'live', spTab: 'needs', toasts: [] };
const $ = id => document.getElementById(id);
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const k in attrs) { if (k === 'on') for (const ev in attrs.on) e.addEventListener(ev, attrs.on[ev]); else if (k === 'style') e.style.cssText = attrs[k]; else if (k === 'html') e.innerHTML = attrs[k]; else if (k === 'cls') e.className = attrs[k]; else e.setAttribute(k, attrs[k]); } for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(k)); return e; };
const btn = (label, fn, cls) => h('button', { cls: cls || '', on: { click: e => { e.stopPropagation(); sfx('click'); fn(e); } } }, label);
// ---------- audio ----------
let AC = null;
function sfx(kind) {
  if (!G || !G.settings || !G.settings.sound) return;
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), g = AC.createGain(); o.connect(g); g.connect(AC.destination); const t = AC.currentTime;
    const P = { click: [660, .04, .05, 'sine'], level: [523, .5, .12, 'triangle'], whim: [784, .35, .1, 'sine'], notify: [880, .12, .05, 'sine'], buy: [440, .2, .08, 'square'], err: [180, .2, .08, 'sawtooth'] }[kind] || [600, .05, .04, 'sine'];
    o.type = P[3]; o.frequency.setValueAtTime(P[0], t); if (kind === 'level') { o.frequency.setValueAtTime(523, t); o.frequency.setValueAtTime(659, t + .12); o.frequency.setValueAtTime(784, t + .24); }
    g.gain.setValueAtTime(P[2], t); g.gain.exponentialRampToValueAtTime(.0001, t + P[1]); o.start(t); o.stop(t + P[1] + .02); } catch (e) { }
}
// ---------- offscreen portrait / thumbnail renderer ----------
const TR = {};
TR.init = function () {
  const c = document.createElement('canvas'); c.width = 160; c.height = 160;
  TR.r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }); TR.r.setSize(160, 160, false); TR.r.outputColorSpace = THREE.SRGBColorSpace; TR.r.toneMapping = THREE.ACESFilmicToneMapping;
  TR.s = new THREE.Scene(); const pm = new THREE.PMREMGenerator(TR.r); TR.s.environment = pm.fromScene(new THREE.RoomEnvironment(), .04).texture; TR.s.environmentIntensity = .7;
  const l = new THREE.DirectionalLight('#fff', 2.2); l.position.set(1, 2, 3); TR.s.add(l); TR.s.add(new THREE.HemisphereLight('#fff', '#888', .7));
  TR.cam = new THREE.PerspectiveCamera(22, 1, .05, 50); TR.cache = {}; TR.q = []; TR.busy = false;
};
TR.shot = function (obj, camPos, look) { TR.s.add(obj); TR.cam.position.set(...camPos); TR.cam.lookAt(...look); TR.r.render(TR.s, TR.cam); const url = TR.r.domElement.toDataURL('image/png'); TR.s.remove(obj); return url; };
TR.portrait = function (s) {
  const key = 'p' + W3.simKey(s); if (TR.cache[key]) return TR.cache[key];
  const look = Object.assign({}, s.look, { fat: s.fat, muscle: s.muscle });
  const a = AV.build(look, s.age === 'baby' ? 'child' : s.age, s.age === 'baby' ? null : outfitFor(s)); AV.animate(a, 'idle', .5, { snap: true });
  a.updateMatrixWorld(true); const hp = new THREE.Vector3(); a.userData.J.head.getWorldPosition(hp);
  const url = TR.shot(a, [hp.x + .12, hp.y + .02, hp.z + 1.15], [hp.x, hp.y - .03, hp.z]); TR.cache[key] = url; return url;
};
TR.thumb = function (key, build, cam, cb) { if (TR.cache[key]) return cb(TR.cache[key]); TR.q.push([key, build, cam, cb]); TR.pump(); };
TR.pump = async function () {
  if (TR.busy) return; TR.busy = true;
  while (TR.q.length) { const [key, build, cam, cb] = TR.q.shift(); if (TR.cache[key]) { cb(TR.cache[key]); continue; } try { const o = await build(); const box = new THREE.Box3().setFromObject(o); const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()); const d = Math.max(sz.x, sz.y, sz.z) * 3.2 + .1; const cv = cam ? cam(c, d) : null; const url = cv && cv.p ? TR.shot(o, cv.p, cv.l) : TR.shot(o, cv || [c.x + d * .7, c.y + d * .55, c.z + d * .8], [c.x, c.y, c.z]); TR.cache[key] = url; cb(url); } catch (e) { console.warn(e); } await new Promise(r => setTimeout(r, 0)); }
  TR.busy = false;
};
TR.objThumb = function (type, v, cb) {
  const def = OBJ[type]; TR.thumb(`o_${type}_${v}`, async () => { const o = { id: 0, type, x: 0, y: 0, rot: 0, v, state: { on: true }, users: [] }; const m = W3.objMesh(o, null); const vn = def.variants ? def.variants[v % def.variants.length] : null; if (vn && vn !== 'proc') { await W3.model(vn); await new Promise(r => setTimeout(r, 30)); } m.position.set(0, 0, 0); m.rotation.y = 0; return m; }, null, cb);
};
// ---------- toasts ----------
on('notify', n => {
  const t = h('div', { cls: 'toast panel' }, `${n.icon} ${n.text}`); const box = $('toasts'); if (!box) return; box.prepend(t); sfx('notify');
  while (box.children.length > 4) box.lastChild.remove(); setTimeout(() => { t.style.transition = 'opacity .5s'; t.style.opacity = 0; setTimeout(() => t.remove(), 500); }, 5200);
  t.onclick = () => { if (n.simId && simById(n.simId) && simById(n.simId).hh === G.activeHH) selectSim(simById(n.simId)); t.remove(); };
});
// ---------- HUD ----------
function selectSim(s) { if (!s || s.hh !== G.activeHH || s.dead) return; G.selId = s.id; if (s.lotId === G.lotId && !s.offlot && !s.atWork) { W3.cam.tx = s.x; W3.cam.tz = s.y; } UI.refreshAll(); }
UI.refreshAll = function () { UI.renderHH(); UI.renderPanel(); };
UI.renderHH = function () {
  const bar = $('hhbar'); bar.innerHTML = ''; const hhh = hhById(G.activeHH); if (!hhh) return;
  for (const id of hhh.members) { const s = simById(id); if (!s || s.dead) continue;
    const em = EMO[s.emotion] || EMO.fine;
    const d = h('div', { cls: 'pt' + (s.id === G.selId ? ' sel' : '') }, h('img', { src: TR.portrait(s) }), h('div', { cls: 'md', style: `background:${em.c}` }), s.atWork ? h('div', { cls: 'wk' }, s.school ? '🎒' : '💼') : s.offlot || s.lotId !== G.lotId ? h('div', { cls: 'wk' }, '🏠') : null);
    d.onclick = () => { sfx('click'); if (s.id === G.selId && s.lotId === G.lotId && !s.offlot) { W3.cam.tx = s.x; W3.cam.tz = s.y; } selectSim(s); }; bar.append(d);
  }
  for (const p of G.pets.filter(p => p.hh === G.activeHH)) { const d = h('div', { cls: 'pt', style: 'display:flex;align-items:center;justify-content:center;font-size:24px' }, p.kind === 'dog' ? '🐶' : '🐱'); d.onclick = () => { if (p.lotId === G.lotId && !p.offlot) { W3.cam.tx = p.x; W3.cam.tz = p.y; } UI.petInfo(p); }; bar.append(d); }
};
UI.tick = function () {
  if (!G) return; const hhh = hhById(G.activeHH);
  $('funds').textContent = fmt(hhh ? hhh.funds : 0);
  $('clock').innerHTML = `${clockStr(G.t)}<small>${DAYN[dow(G.t)]} · Day ${dayOf(G.t)}</small>`;
  document.querySelectorAll('.spd').forEach(b => b.classList.toggle('sel', +b.dataset.s === G.speed));
  // queue
  const s = simById(G.selId); const q = $('queue'); const items = s ? [s.cur, ...s.queue].filter(Boolean) : [];
  const sig = items.map(i => i.uid).join(',') + (s ? s.id : '');
  if (q.dataset.sig !== sig) { q.dataset.sig = sig; q.innerHTML = ''; items.forEach((it, i) => { const d = h('div', { cls: 'qi' + (i === 0 && s.cur ? ' cur' : '') }, it.i || '❔', h('div', { cls: 'x' }, '✕')); d.title = it.n; d.onclick = () => { sfx('click'); if (i === 0 && s.cur) cancelCur(s); else s.queue = s.queue.filter(x => x !== it); }; q.append(d); }); }
  // panel refresh every ~0.5s
  if (!UI._pt || performance.now() - UI._pt > 500) { UI._pt = performance.now(); UI.renderPanel(); if (!UI._ht || performance.now() - UI._ht > 3000) { UI._ht = performance.now(); UI.renderHH(); } }
};
const needCol = v => v > 66 ? '#5ee08a' : v > 33 ? '#e8d050' : '#ff6a6a';
UI.renderPanel = function () {
  const s = simById(G.selId); const sp = $('simpanel'); if (!s) { sp.classList.add('hidden'); return; } sp.classList.remove('hidden');
  if (UI.mode !== 'live') { sp.classList.add('hidden'); return; }
  const img = $('selimg'); const pu = TR.portrait(s); if (img.src !== pu) img.src = pu;
  const em = EMO[s.emotion] || EMO.fine; $('selemo').textContent = `${em.i} ${em.n}`; $('selemo').style.background = em.c + 'cc';
  const tabs = [['needs', '❤️'], ['mood', '😊'], ['skills', '⭐'], ['rel', '👥'], ['career', '💼'], ['asp', '🏆'], ['info', '🧬']];
  const tb = $('sptabs'); if (tb.dataset.sid != s.id || tb.dataset.tab !== UI.spTab) { tb.dataset.sid = s.id; tb.dataset.tab = UI.spTab; tb.innerHTML = ''; tb.append(h('b', { style: 'margin-right:4px;font-size:13px' }, s.first)); tabs.forEach(([k, ic]) => tb.append(btn(ic, () => { UI.spTab = k; UI.renderPanel(); }, UI.spTab === k ? 'sel' : ''))); }
  const b = $('spbody'); let html = '';
  if (UI.spTab === 'needs') { html = `<div class="ngrid">` + NEEDS.map(([k, ic, n]) => `<div class="need"><span>${ic}</span><div><div class="small">${n}</div><div class="bar"><i style="width:${s.needs[k]}%;background:${needCol(s.needs[k])}"></i></div></div></div>`).join('') + `</div>`; }
  else if (UI.spTab === 'mood') { const ms = [...s.moodlets, ...(s.autoMoodlets || [])]; html = `<b>${em.i} ${em.n}</b><br>` + (ms.length ? ms.map(m => `<span class="chip" style="border-color:${(EMO[m.emo] || EMO.fine).c}">${(EMO[m.emo] || EMO.fine).i} ${m.n}${m.w > 1 ? ' +' + m.w : ''}${m.until ? ' · ' + Math.max(1, Math.round((m.until - G.t) / 60)) + 'h' : ''}</span>`).join('') : '<span class="small">No moodlets.</span>'); }
  else if (UI.spTab === 'skills') { const ks = Object.keys(s.skills).filter(k => SKILLS[k]); html = ks.length ? `<div class="ngrid">` + ks.map(k => { const l = skillLvl(s, k), xp = s.skills[k], a = SKILL_XP[l] || 0, bb = SKILL_XP[l + 1] || a + 1; return `<div class="need"><span>${SKILLS[k].i}</span><div><div class="small">${SKILLS[k].n} · Lv ${l}</div><div class="bar"><i style="width:${l >= 10 ? 100 : (xp - a) / (bb - a) * 100}%;background:#b46cff"></i></div></div></div>`; }).join('') + `</div>` : '<span class="small">No skills yet — try reading, working out, cooking or painting!</span>'; }
  else if (UI.spTab === 'rel') { const rs = Object.keys(G.rels).map(k => { const [a, c] = k.split('_').map(Number); if (a !== s.id && c !== s.id) return null; const o = simById(a === s.id ? c : a) || petById(a === s.id ? c : a); if (!o || o.dead) return null; return [o, G.rels[k]]; }).filter(x => x && x[1].met !== false).sort((x, y) => (y[1].f + y[1].r) - (x[1].f + x[1].r)).slice(0, 30);
    b.innerHTML = ''; rs.forEach(([o, r]) => { const isPet = !o.look; const row = h('div', { cls: 'relrow' }, isPet ? h('div', { style: 'font-size:24px' }, o.kind === 'dog' ? '🐶' : '🐱') : h('img', { src: TR.portrait(o) }), h('div', {}, h('div', { cls: 'flex', style: 'justify-content:space-between' }, h('b', {}, isPet ? o.name : fullName(o)), h('span', { cls: 'small' }, isPet ? 'Pet' : relLabel(r, s.id, o.id))), h('div', { cls: 'bar', style: 'margin-top:2px' }, h('i', { style: `width:${Math.abs(r.f)}%;background:${r.f >= 0 ? '#5ee08a' : '#ff6a6a'}` })), r.r > 0 ? h('div', { cls: 'bar', style: 'margin-top:2px' }, h('i', { style: `width:${r.r}%;background:#ff6fa8` })) : null)); if (!isPet) row.onclick = () => UI.simInfo(o); b.append(row); }); if (!rs.length) b.innerHTML = '<span class="small">No relationships yet. Go meet people!</span>'; return; }
  else if (UI.spTab === 'career') {
    if (s.school) html = `<b>🎒 School</b> · Grade <b>${gradeOf(s)}</b><div class="bar"><i style="width:${(s.school.perf + 100) / 2}%;background:#7fe0d0"></i></div><span class="small">Weekdays 8 AM–3 PM. Homework today: ${Math.round(s.school.hw || 0)}%</span>`;
    else if (s.job) { const c = CAREERS[s.job.id]; html = `<b>${c.i} ${c.titles[s.job.lvl]}</b> <span class="small">(${c.n} Lv ${s.job.lvl + 1})</span><br><span class="small">${c.days.map(d => DAYN[d]).join(' ')} · ${c.start}:00–${c.start + c.len}:00 · ${fmt(c.pay[s.job.lvl])}/hr</span><div class="small">Performance</div><div class="bar"><i style="width:${(s.job.perf + 100) / 2}%;background:#ffd36a"></i></div><span class="small">Promotion skills: ${c.skills.map(k => SKILLS[k].n).join(', ')}</span><div class="flex" id="tonebtns"></div>`; }
    else html = `<span class="small">No job. Use the phone 📱 or a computer to find one.</span> <button id="fj">💼 Find a Job</button>`;
  }
  else if (UI.spTab === 'asp') { const a = ASP[s.asp]; html = a ? `<b>${a.i} ${a.n}</b> <span class="small">· Milestone ${Math.min(s.aspMs + 1, 4)}/4 · ✨ ${s.sat} pts</span><br>` + (s.aspMs < 4 ? a.ms[s.aspMs].map(g => `<div>${(() => { try { return g[1](s); } catch (e) { return false; } })() ? '✅' : '⬜'} ${g[0]}</div>`).join('') : '<b>Complete! 🌟</b>') + `<div class="lbl">Wants</div>` + s.whims.map(w => `<span class="chip">${w.i} ${w.n} +${w.pts}</span>`).join('') : ''; }
  else if (UI.spTab === 'info') { html = `<b>${fullName(s)}</b> <span class="small">${AGE_N[s.age]} · ${s.gender === 'f' ? 'Female' : 'Male'}${s.pregnant ? ' · 🤰 Pregnant' : ''}</span><br>` + s.traits.map(t => TRAITS[t] ? `<span class="chip">${TRAITS[t].i} ${TRAITS[t].n}</span>` : '').join('') + (s.rewards || []).map(t => { const r = REWARDS.find(x => x.id === t); return r ? `<span class="chip">${r.i} ${r.n}</span>` : ''; }).join('') + `<div class="ngrid" style="margin-top:4px"><div><div class="small">Body Fat ${Math.round(s.fat)}</div><div class="bar"><i style="width:${s.fat}%;background:#f0a060"></i></div></div><div><div class="small">Muscle ${Math.round(s.muscle)}</div><div class="bar"><i style="width:${s.muscle}%;background:#60a0f0"></i></div></div></div>`; }
  b.innerHTML = html;
  if ($('fj')) $('fj').onclick = () => UI.openJobs(s);
  if ($('tonebtns')) { const tb2 = $('tonebtns'); [['slack', '😴 Slack Off'], ['normal', '🙂 Normal'], ['hard', '🔥 Work Hard']].forEach(([k, l]) => tb2.append(btn(l, () => { s.job.tone = k; UI.renderPanel(); }, (s.job.tone || 'normal') === k ? 'sel' : ''))); }
};
// ---------- modals ----------
UI.modal = function (title, body, opts = {}) {
  UI.closeModal(); const ov = h('div', { cls: 'ov', on: { click: e => { if (e.target === ov && !opts.sticky) UI.closeModal(); } } });
  const m = h('div', { cls: 'modal panel', style: opts.w ? `width:${opts.w}` : '' }, h('h2', {}, h('span', {}, title), opts.sticky ? null : btn('✕', UI.closeModal)), h('div', { cls: 'mb' }, body));
  ov.append(m); document.body.append(ov); UI.ov = ov; return m;
};
UI.closeModal = function () { if (UI.ov) { UI.ov.remove(); UI.ov = null; } };
UI.confirm = function (title, text, yes, no) { const b = h('div', {}, h('p', {}, text), h('div', { cls: 'flex' }, btn('Yes', () => { UI.closeModal(); yes(); }, 'pri'), btn('No', () => { UI.closeModal(); no && no(); }))); UI.modal(title, b); };
UI.prompt = function (title, val, cb) { const inp = h('input', { type: 'text', value: val || '' }); UI.modal(title, h('div', {}, inp, h('div', { cls: 'flex', style: 'margin-top:8px' }, btn('OK', () => { UI.closeModal(); cb(inp.value.trim()); }, 'pri')))); setTimeout(() => inp.focus(), 50); };
// ---------- pie menu ----------
UI.pie = function (x, y, title, items, onBack) {
  UI.closePie(); const p = h('div', { id: 'pie', on: { pointerdown: e => { if (e.target.id === 'pie') UI.closePie(); } } });
  const W = innerWidth, H = innerHeight; const n = items.length; const R = Math.min(130, 60 + n * 9);
  const cx = clamp(x, R * 1.15 + 115, W - R * 1.15 - 170), cy = clamp(y, R * .82 + 30, H - R * .82 - 30);
  p.append(h('div', { cls: 'pietitle', style: `left:${cx}px;top:${cy}px` }, title));
  items.forEach((it, i) => { const a = -Math.PI / 2 + i / n * Math.PI * 2; const b2 = h('div', { cls: 'pieb' + (it.cat ? ' cat' : ''), style: `left:${cx + Math.cos(a) * R * 1.15}px;top:${cy + Math.sin(a) * R * .82}px` }, `${it.i || ''} ${it.n}`); b2.onpointerdown = e => { e.stopPropagation(); }; b2.onclick = e => { e.stopPropagation(); sfx('click'); if (!it.keep) UI.closePie(); it.fn(); }; p.append(b2); });
  document.body.append(p); UI.pieEl = p;
};
UI.closePie = function () { if (UI.pieEl) { UI.pieEl.remove(); UI.pieEl = null; } W3.highlight(null); };
// ---------- tapping in live mode ----------
UI.tapLive = function (sx, sy) {
  const s = simById(G.selId); const hit = W3.pick(sx, sy); if (!hit) return;
  if (hit.kind === 'sim') {
    const t = hit.s;
    if (t.hh === G.activeHH && t.id !== G.selId) { if (!s || s.lotId !== G.lotId) { selectSim(t); return; } return UI.simTapMenu(sx, sy, s, t); }
    if (t.id === G.selId) return UI.selfMenu(sx, sy, t);
    if (!s) return; return UI.simTapMenu(sx, sy, s, t);
  }
  if (!s || s.lotId !== G.lotId || s.offlot || s.atWork) { if (s && s.atWork) notify(`${s.first} is at ${s.school ? 'school' : 'work'}.`, '💼'); return; }
  if (hit.kind === 'pet') return UI.petMenu(sx, sy, s, hit.p);
  if (hit.kind === 'obj') return UI.objMenu(sx, sy, s, hit.o);
  if (hit.kind === 'ground') { const x = Math.floor(hit.x), y = Math.floor(hit.y); if (!inLot(W3.lot, x, y)) return; UI.pie(sx, sy, 'Here', [{ n: 'Go Here', i: '👣', fn: () => { queueAct(s, 'goto', { x, y }); W3.markTile(x + .5, y + .5); } }, { n: 'Run Here', i: '🏃', fn: () => { queueAct(s, 'goto', { x, y, label: 'Run Here' }); s.running = true; setTimeout(() => s.running = false, 4000); W3.markTile(x + .5, y + .5); } }]); }
};
UI.objMenu = function (sx, sy, s, o) {
  const d = objDef(o); W3.highlight(o); const items = [];
  for (const aid of d.acts || []) {
    const a = ACT[aid]; if (!a) continue; if (a.ages && !a.ages.includes(s.age)) continue;
    const label = typeof a.n === 'function' ? a.n() : a.n;
    if (a.menu) { items.push({ n: label, i: a.i, cat: 1, keep: 1, fn: () => UI.subMenu(sx, sy, s, o, aid) }); continue; }
    if (a.targetSim) { items.push({ n: label + '…', i: a.i, cat: 1, keep: 1, fn: () => UI.pickPartner(sx, sy, s, o, aid) }); continue; }
    items.push({ n: label, i: a.i, fn: () => queueAct(s, aid, { objId: o.id }) });
  }
  if (d.crib) { const b = babyInCrib(o); if (b) items.push({ n: `Feed/Care ${b.first}`, i: '🍼', fn: () => queueAct(s, 'check_baby', { objId: o.id }) }); }
  if (o.type === 'pet_bowl' || d.petBowl) items.push({ n: `Food: ${Math.round(o.state.food || 0)}%`, i: '🥣', fn: () => { } });
  if (o.type === 'garden' && o.state.crop !== undefined && o.state.crop !== null) items.push({ n: `${CROPS[o.state.crop].n}: ${Math.round(o.state.grow)}%`, i: CROPS[o.state.crop].i, fn: () => { } });
  if (o.state.broken && !(d.acts || []).includes('repair')) items.push({ n: 'Repair', i: '🔧', fn: () => queueAct(s, 'repair', { objId: o.id }) });
  if (!items.length) items.push({ n: 'Nothing to do', i: '🤷', fn: () => { } });
  UI.pie(sx, sy, d.name + (o.state.broken ? ' (Broken)' : ''), items);
};
UI.subMenu = function (sx, sy, s, o, aid) {
  const a = ACT[aid]; let items = [];
  if (a.menu === 'meals' || a.menu === 'grill') {
    const list = a.menu === 'grill' ? GRILL_MEALS : MEALS; const lvl = skillLvl(s, 'cooking');
    for (const m of list.filter(m => m.lvl <= lvl)) { items.push({ n: `${m.n} (§${m.cost})`, i: m.i, fn: () => queueAct(s, aid, { objId: o.id, meal: m.id, servings: 1, label: 'Cook ' + m.n, icon: m.i }) }); items.push({ n: `${m.n} ×4 (§${Math.round(m.cost * 2.2)})`, i: '👪', fn: () => queueAct(s, aid, { objId: o.id, meal: m.id, servings: 4, label: 'Cook Group ' + m.n, icon: m.i }) }); }
    items = items.slice(0, 14);
  } else if (a.menu === 'tv') items = TV_CH.map((c, i) => ({ n: c[0], i: c[1], fn: () => queueAct(s, aid, { objId: o.id, ch: i, label: 'Watch ' + c[0], icon: c[1] }) }));
  else if (a.menu === 'books') items = BOOKS.map((bk, i) => ({ n: bk[0], i: bk[1], fn: () => queueAct(s, aid, { objId: o.id, book: i, label: 'Read ' + bk[0], icon: bk[1] }) }));
  else if (a.menu === 'outfits') items = OUTFIT_CATS.map(([k, ic, n]) => ({ n, i: ic, fn: () => queueAct(s, 'change_outfit', { objId: o.id, cat: k, label: 'Change into ' + n, icon: ic }) }));
  UI.pie(sx, sy, a.n.replace('…', ''), items);
};
UI.pickPartner = function (sx, sy, s, o, aid) {
  const cands = G.sims.filter(t => t !== s && t.lotId === G.lotId && !t.offlot && !t.atWork && isAdultish(t) && rel(s.id, t.id).r >= 20);
  if (!cands.length) { UI.closePie(); notify('No one here is close enough romantically.', '💔'); return; }
  UI.pie(sx, sy, 'With…', cands.map(t => ({ n: t.first, i: '💞', fn: () => queueAct(s, aid, { objId: o.id, target: t.id }) })));
};
UI.simTapMenu = function (sx, sy, s, t) {
  if (t.age === 'baby') { UI.pie(sx, sy, t.first, [{ n: 'Visit crib', i: '👶', fn: () => { } }]); return; }
  const opts = socialOptions(s, t); const cats = {};
  for (const x of opts) (cats[x.c] = cats[x.c] || []).push(x);
  const items = SOCIAL_CATS.filter(c => cats[c[0]]).map(c => ({ n: c[2], i: c[1], cat: 1, keep: 1, fn: () => UI.pie(sx, sy, c[2], cats[c[0]].map(x => ({ n: x.n, i: x.i, fn: () => queueSocial(s, t, x.id) }))) }));
  items.push({ n: 'Info', i: 'ℹ️', keep: 1, fn: () => { UI.closePie(); UI.simInfo(t); } });
  if (t.hh === G.activeHH) items.push({ n: 'Select', i: '👆', fn: () => selectSim(t) });
  const r = rel(s.id, t.id);
  UI.pie(sx, sy, `${t.first} · ${relLabel(r, s.id, t.id)}`, items);
};
UI.selfMenu = function (sx, sy, s) {
  const items = SELF.filter(x => x[3](s)).map(x => ({ n: x[1], i: x[2], fn: () => queueAct(s, x[0]) }));
  items.push({ n: 'Change Outfit', i: '👗', cat: 1, keep: 1, fn: () => UI.pie(sx, sy, 'Outfit', OUTFIT_CATS.map(([k, ic, n]) => ({ n, i: ic, fn: () => { s.outfitCat = k; fireEvent(s, 'outfit'); } }))) });
  items.push({ n: 'Phone', i: '📱', fn: () => UI.openPhone() });
  UI.pie(sx, sy, s.first, items);
};
UI.petMenu = function (sx, sy, s, p) {
  const items = [['pet_pet', 'Pet', '🫳'], ['play_pet', 'Play', '🎾'], ['cuddle_pet', 'Cuddle', '🤗'], ['groom_pet', 'Groom', '🪮'], ['train_pet', 'Train', '🎓'], ['scold_pet', 'Scold', '☝️']].map(([a, n, i]) => ({ n, i, fn: () => queueAct(s, a, { pet: p.id }) }));
  if (p.kind === 'dog' && p.hh === s.hh) items.push({ n: 'Walk', i: '🦮', fn: () => queueAct(s, 'walk_dog', { pet: p.id }) });
  items.push({ n: 'Info', i: 'ℹ️', fn: () => UI.petInfo(p) });
  UI.pie(sx, sy, `${p.name} the ${p.breed}`, items);
};
UI.petInfo = function (p) { UI.modal(`${p.kind === 'dog' ? '🐶' : '🐱'} ${p.name}`, h('div', { html: `<p>${p.breed} · ${p.trait}${p.trained ? ' · Training ' + Math.round(p.trained) + '%' : ''}</p>` + Object.keys(p.needs).map(k => `<div class="small">${k}</div><div class="bar"><i style="width:${p.needs[k]}%;background:${needCol(p.needs[k])}"></i></div>`).join('') })); };
UI.simInfo = function (t) {
  const s = simById(G.selId); const r = s ? rel(s.id, t.id) : null; const hhh = hhById(t.hh);
  const body = h('div', { cls: 'flex', style: 'align-items:flex-start' }, h('img', { src: TR.portrait(t), style: 'width:110px;border-radius:12px' }), h('div', { style: 'flex:1', html: `<b>${fullName(t)}</b><div class="small">${AGE_N[t.age]} · ${hhh && hhh.lotId ? 'Lives at ' + lotById(hhh.lotId).name : 'Townie'}</div>` + t.traits.map(x => TRAITS[x] ? `<span class="chip">${TRAITS[x].i} ${TRAITS[x].n}</span>` : '').join('') + `<div class="small">${t.job ? CAREERS[t.job.id].i + ' ' + CAREERS[t.job.id].titles[t.job.lvl] : t.school ? '🎒 Student' : 'Unemployed'}</div>` + (r ? `<div class="small" style="margin-top:4px">${relLabel(r, s.id, t.id)} · Friendship ${Math.round(r.f)} · Romance ${Math.round(r.r)}</div>` : '') + `<div class="small">Mood: ${(EMO[t.emotion] || EMO.fine).i} ${(EMO[t.emotion] || EMO.fine).n}</div>` + (() => { const p = partnerOf(t); return p ? `<div class="small">💞 ${relLabel(rel(t.id, p.id), t.id, p.id)}: ${fullName(p)}</div>` : ''; })() }));
  UI.modal('Sim Info', body);
};
// ---------- modes ----------
UI.setMode = function (m) {
  if (UI.mode === 'build' || UI.mode === 'buy') { W3.clearGhost(); W3.preview(null); UI.placing = null; UI.buildTool = null; }
  UI.mode = m; ['buybar', 'placebar', 'buildbar', 'modehint'].forEach(id => { const e = $(id); if (e) e.remove(); });
  document.querySelectorAll('#tools button').forEach(b => b.classList.remove('sel'));
  ({ live: 'mLive', buy: 'mBuy', build: 'mBuild' })[m] && $(({ live: 'mLive', buy: 'mBuy', build: 'mBuild' })[m]).classList.add('sel');
  if (m === 'buy' || m === 'build') { if (W3.lot.ownerHH !== G.activeHH) { notify('You can only build on your own lot.', '🚫'); UI.mode = 'live'; $('mLive').classList.add('sel'); return; } UI.prevSpeed = G.speed; G.speed = 0; }
  else if (UI.prevSpeed !== undefined) { G.speed = UI.prevSpeed || 1; UI.prevSpeed = undefined; }
  if (m === 'buy') UI.openBuy(); if (m === 'build') UI.openBuild();
  $('simpanel').classList.toggle('hidden', m !== 'live'); $('queue').classList.toggle('hidden', m !== 'live');
};
// ---------- BUY ----------
UI.buyCat = 'seating';
UI.openBuy = function () {
  const bar = h('div', { id: 'buybar', cls: 'panel' }); const tabs = h('div', { cls: 'tabs' }); const grid = h('div', { cls: 'grid' });
  const cats = CATS.filter(c => c[0] !== 'venue').concat([['venue', '🏪', 'Shop & Venue']]);
  cats.forEach(([k, ic, n]) => tabs.append(btn(ic, () => { UI.buyCat = k; fill(); [...tabs.children].forEach((b, i) => b.classList.toggle('sel', cats[i][0] === k)); }, k === UI.buyCat ? 'sel' : '')));
  tabs.append(h('span', { cls: 'small', id: 'buycatn', style: 'margin-left:6px' }));
  const fill = () => { grid.innerHTML = ''; $('buycatn') && ($('buycatn').textContent = (cats.find(c => c[0] === UI.buyCat) || [])[2]);
    for (const k in OBJ) { const d = OBJ[k]; if (d.cat !== UI.buyCat) continue; const img = h('img', {}); const c = h('div', { cls: 'card' }, img, h('div', {}, d.name), h('div', { cls: 'pr' }, fmt(d.price))); c.onclick = () => { sfx('click'); UI.startPlace(k); }; grid.append(c); TR.objThumb(k, 0, u => img.src = u); } };
  bar.append(tabs, grid); document.body.append(bar); fill();
  UI.modeHint('Buy Mode — tap an item, then tap the floor to place. Tap placed objects to move/sell.');
};
UI.modeHint = function (t) { const e = $('modehint'); if (e) e.remove(); document.body.append(h('div', { id: 'modehint', cls: 'panel' }, t)); };
UI.startPlace = function (type, existing) {
  const d = OBJ[type]; UI.placing = existing ? { o: Object.assign({}, existing), existing } : { o: { id: -1, type, x: Math.floor(W3.cam.tx), y: Math.floor(W3.cam.tz), rot: 0, v: 0, state: {}, users: [] } };
  if (d.wall) { const o = UI.placing.o; for (let r = 0; r < 4; r++) { o.rot = r; if (!canPlace(W3.lot, o, existing && existing.id)) break; } }
  UI.updateGhost(); UI.placeBar();
};
UI.updateGhost = function () { const p = UI.placing; if (!p) return; const err = canPlace(W3.lot, p.o, p.existing && p.existing.id); p.err = err; W3.setGhost(p.o, !err); const pb = $('pberr'); if (pb) pb.textContent = err || (p.existing ? '' : fmt(OBJ[p.o.type].price)); };
UI.placeBar = function () {
  const e = $('placebar'); if (e) e.remove(); const p = UI.placing; const d = OBJ[p.o.type];
  const nv = d.variants ? d.variants.length : (d.colors || []).length;
  const bar = h('div', { id: 'placebar', cls: 'panel' }, h('b', { style: 'align-self:center;font-size:12px;max-width:140px' }, d.name), h('span', { id: 'pberr', cls: 'small', style: 'align-self:center;min-width:60px' }),
    btn('⟳', () => { p.o.rot = (p.o.rot + 1) % 4; UI.updateGhost(); }),
    nv > 1 ? btn('🎨', () => { p.o.v = ((p.o.v || 0) + 1) % nv; W3.clearGhost(); UI.updateGhost(); }) : null,
    btn('✔', () => UI.commitPlace(), 'pri'), p.existing ? btn('💰 Sell', () => { const lot = W3.lot; removeObj(lot, p.existing); W3.removeObj(p.existing); hhById(G.activeHH).funds += Math.round(d.price * .8); W3.clearGhost(); UI.placing = null; bar.remove(); notify(`Sold for ${fmt(d.price * .8)}`, '💰'); sfx('buy'); }) : null,
    btn('✕', () => { if (p.existing) W3.objMeshes.get(p.existing.id) && (W3.objMeshes.get(p.existing.id).visible = true); W3.clearGhost(); UI.placing = null; bar.remove(); }));
  document.body.append(bar); UI.updateGhost();
};
UI.commitPlace = function () {
  const p = UI.placing; if (!p) return; if (p.err) { sfx('err'); notify(p.err, '🚫'); return; }
  const lot = W3.lot, d = OBJ[p.o.type], hhh = hhById(G.activeHH);
  if (p.existing) { Object.assign(p.existing, { x: p.o.x, y: p.o.y, rot: p.o.rot, v: p.o.v }); rebuildOcc(lot); W3.refreshObj(p.existing); W3.clearGhost(); UI.placing = null; $('placebar').remove(); sfx('buy'); return; }
  if (p.hung) { const o = addObj(lot, p.o.type, p.o.x, p.o.y, p.o.rot, p.o.v, { state: { art: p.hung.art } }); W3.addObj(o); W3.clearGhost(); UI.placing = null; $('placebar').remove(); sfx('buy'); notify(`Hung "${p.hung.name}".`, '🖼️'); return; }
  if (hhh.funds < d.price) { sfx('err'); notify('Not enough Simoleons!', '💸'); return; }
  hhh.funds -= d.price; const o = addObj(lot, p.o.type, p.o.x, p.o.y, p.o.rot, p.o.v); W3.addObj(o); sfx('buy');
  for (const s of hhMembers({ hh: G.activeHH })) { bump(s, 'bought'); if (hasTrait(s, 'materialistic')) addMoodlet(s, 'happy', 1, 240, 'New Stuff!'); }
  UI.updateGhost();
};
UI.tapBuy = function (sx, sy) {
  const gp = W3.groundPoint(sx, sy); const p = UI.placing;
  if (p) { if (!gp) return; const [w, d] = objDims(p.o); p.o.x = Math.floor(gp.x - w / 2 + .5); p.o.y = Math.floor(gp.z - d / 2 + .5); UI.updateGhost(); return; }
  const hit = W3.pick(sx, sy); if (hit && hit.kind === 'obj' && !OBJ[hit.o.type].food && hit.o.type !== 'dirty' && hit.o.type !== 'puddle') { const o = hit.o; if (OBJ[o.type].cat === 'hidden' && o.type !== 'urn') return; W3.objMeshes.get(o.id).visible = false; UI.startPlace(o.type, o); }
};
// ---------- BUILD ----------
UI.buildTool = null; UI.wallStyle = 1; UI.floorStyle = 1;
UI.openBuild = function () {
  const bar = h('div', { id: 'buildbar', cls: 'panel' });
  const tools = [['room', '⬛', 'Room'], ['wall', '🧱', 'Wall'], ['floor', '🟫', 'Floor'], ['wallpaper', '🖌️', 'Wallpaper'], ['door', '🚪', 'Door'], ['window', '🪟', 'Window'], ['delwall', '❌', 'Delete Wall'], ['delfloor', '🧹', 'Delete Floor'], ['hammer', '🔨', 'Sledgehammer']];
  const tb = h('div', { cls: 'tabs' }); const sub = h('div', {});
  const pick = k => { UI.buildTool = k; [...tb.children].forEach((b, i) => b.classList.toggle('sel', tools[i][0] === k)); sub.innerHTML = '';
    if (['room', 'wall', 'wallpaper'].includes(k)) { sub.append(h('div', { cls: 'lbl' }, 'Wall Style')); const row = h('div', { cls: 'flex' }); WALLS.forEach((w, i) => { if (!w) return; const b2 = h('div', { cls: 'chip' + (UI.wallStyle === i ? ' sel' : ''), style: `background:${w.c};color:#222;cursor:pointer` }, w.name); b2.onclick = () => { UI.wallStyle = i; pick(k); }; row.append(b2); }); sub.append(row); }
    if (['room', 'floor'].includes(k)) { sub.append(h('div', { cls: 'lbl' }, 'Floor Style')); const row = h('div', { cls: 'flex' }); FLOORS.forEach((f, i) => { if (!i) return; const b2 = h('div', { cls: 'chip' + (UI.floorStyle === i ? ' sel' : ''), style: `cursor:pointer;background:${f.c};color:${i === 6 || i === 2 || i === 16 || i === 12 ? '#fff' : '#222'}` }, `${f.name} §${f.price}`); b2.onclick = () => { UI.floorStyle = i; pick(k); }; row.append(b2); }); sub.append(row); }
    UI.modeHint({ room: 'Drag a rectangle to build a room', wall: 'Drag along grid lines to build walls', floor: 'Drag to paint floor', wallpaper: 'Tap a wall to repaint it', door: 'Tap a wall to add a door', window: 'Tap a wall to add a window', delwall: 'Drag along walls to delete', delfloor: 'Drag to remove floor', hammer: 'Tap an object to delete it (refund 80%)' }[k] + ' · two fingers to move camera');
  };
  tools.forEach(([k, ic, n]) => tb.append(btn(`${ic} ${n}`, () => pick(k))));
  bar.append(tb, sub); document.body.append(bar); pick('room');
};
UI.edgeAt = function (gp) { const fx = gp.x, fz = gp.z; const rx = Math.round(fx), rz = Math.round(fz); if (Math.abs(fx - rx) < Math.abs(fz - rz)) return { h: false, x: rx, y: Math.floor(fz) }; return { h: true, x: Math.floor(fx), y: rz }; };
UI.buildDrag = function (a, b, done) {
  const lot = W3.lot, t = UI.buildTool, hhh = hhById(G.activeHH); if (!a || !b) return;
  const segs = [];
  if (t === 'room' || t === 'floor' || t === 'delfloor') {
    const x0 = Math.floor(Math.min(a.x, b.x)), x1 = Math.floor(Math.max(a.x, b.x)), y0 = Math.floor(Math.min(a.z, b.z)), y1 = Math.floor(Math.max(a.z, b.z));
    if (t === 'room') { const X0 = clamp(x0, 0, lot.w - 1), X1 = clamp(x1 + 1, 1, lot.w), Y0 = clamp(y0, 0, lot.h - 1), Y1 = clamp(y1 + 1, 1, lot.h); segs.push({ x: (X0 + X1) / 2, z: Y0, w: X1 - X0, d: .14 }, { x: (X0 + X1) / 2, z: Y1, w: X1 - X0, d: .14 }, { x: X0, z: (Y0 + Y1) / 2, w: .14, d: Y1 - Y0 }, { x: X1, z: (Y0 + Y1) / 2, w: .14, d: Y1 - Y0 });
      if (done) { const n = 2 * (X1 - X0 + Y1 - Y0); const cost = n * WALL_PRICE + (X1 - X0) * (Y1 - Y0) * FLOORS[UI.floorStyle].price; if (hhh.funds < cost) { notify(`Need ${fmt(cost)}.`, '💸'); return W3.preview(null); } hhh.funds -= cost; room(lot, X0, Y0, X1, Y1, UI.wallStyle, UI.floorStyle); } }
    else { segs.push({ x: (x0 + x1 + 1) / 2, z: (y0 + y1 + 1) / 2, w: x1 - x0 + 1, d: y1 - y0 + 1, hgt: .05 }); if (done) { if (t === 'floor') { const cost = (x1 - x0 + 1) * (y1 - y0 + 1) * FLOORS[UI.floorStyle].price; if (hhh.funds < cost) { notify(`Need ${fmt(cost)}.`, '💸'); return W3.preview(null); } hhh.funds -= cost; paintFloor(lot, x0, y0, x1, y1, UI.floorStyle); } else paintFloor(lot, x0, y0, x1, y1, NONE); } }
  } else if (t === 'wall' || t === 'delwall') {
    const ax = Math.round(a.x), az = Math.round(a.z), bx = Math.round(b.x), bz = Math.round(b.z);
    const horiz = Math.abs(bx - ax) >= Math.abs(bz - az);
    if (horiz) { const x0 = clamp(Math.min(ax, bx), 0, lot.w), x1 = clamp(Math.max(ax, bx), 0, lot.w); const y = clamp(az, 0, lot.h); segs.push({ x: (x0 + x1) / 2, z: y, w: Math.max(.2, x1 - x0), d: .14 }); if (done) { if (t === 'wall') { const cost = (x1 - x0) * WALL_PRICE; if (hhh.funds < cost) return notify('Not enough money.', '💸'); hhh.funds -= cost; wallLine(lot, x0, y, x1, y, UI.wallStyle); } else wallLine(lot, x0, y, x1, y, 0); } }
    else { const y0 = clamp(Math.min(az, bz), 0, lot.h), y1 = clamp(Math.max(az, bz), 0, lot.h); const x = clamp(ax, 0, lot.w); segs.push({ x, z: (y0 + y1) / 2, w: .14, d: Math.max(.2, y1 - y0) }); if (done) { if (t === 'wall') { const cost = (y1 - y0) * WALL_PRICE; if (hhh.funds < cost) return notify('Not enough money.', '💸'); hhh.funds -= cost; wallLine(lot, x, y0, x, y1, UI.wallStyle); } else wallLine(lot, x, y0, x, y1, 0); } }
  }
  if (done) { W3.preview(null); rebuildOcc(lot); W3.buildFloors(lot); W3.buildWalls(lot); sfx('buy'); }
  else W3.preview(segs, t.startsWith('del') ? '#ff6060' : '#60c0ff');
};
UI.tapBuild = function (sx, sy) {
  const lot = W3.lot, t = UI.buildTool, gp = W3.groundPoint(sx, sy), hhh = hhById(G.activeHH); if (!gp) return;
  if (t === 'hammer') { const hit = W3.pick(sx, sy); if (hit && hit.kind === 'obj') { const o = hit.o; removeObj(lot, o); W3.removeObj(o); hhh.funds += Math.round((OBJ[o.type].price || 0) * .8); sfx('buy'); } return; }
  if (['door', 'window', 'wallpaper'].includes(t)) {
    const e = UI.edgeAt(gp); const v = e.h ? lot.hW[e.y * lot.w + e.x] : lot.vW[e.y * (lot.w + 1) + e.x]; if (!wStyle(v)) { notify('Tap on a wall.', '🧱'); return; }
    if (t === 'wallpaper') { if (e.h) setH(lot, e.x, e.y, UI.wallStyle, wOpen(v)); else setV(lot, e.x, e.y, UI.wallStyle, wOpen(v)); }
    else { const cost = t === 'door' ? DOOR_PRICE : WINDOW_PRICE; const want = t === 'door' ? 1 : 2; if (wOpen(v) === want) { if (e.h) setH(lot, e.x, e.y, wStyle(v), 0); else setV(lot, e.x, e.y, wStyle(v), 0); } else { if (hhh.funds < cost) return notify('Not enough money.', '💸'); hhh.funds -= cost; if (e.h) setH(lot, e.x, e.y, wStyle(v), want); else setV(lot, e.x, e.y, wStyle(v), want); } }
    rebuildOcc(lot); W3.buildWalls(lot); sfx('buy');
  }
};
// ---------- CAS (Create-a-Sim) ----------
const CAS = { tab: 'basics', outCat: 'everyday', slot: 'top', sims: [], idx: 0 };
UI.openCAS = function (opts = {}) {
  CAS.mode = opts.mode || 'new'; CAS.done = opts.done;
  if (CAS.mode === 'new') { if (!CAS.sims.length) CAS.sims = [makeDraft('f')]; CAS.idx = 0; }
  else { const s = simById(opts.simId || G.selId); CAS.sims = hhMembers(s).filter(x => x.age !== 'baby'); CAS.idx = Math.max(0, CAS.sims.indexOf(s)); CAS.tab = CAS.mode === 'wardrobe' ? 'outfits' : 'basics'; }
  CAS.on = true; G && (CAS.prevSpeed = G.speed, G.speed = 0);
  $('hud').classList.add('hidden'); $('cas').classList.remove('hidden'); CAS.yaw = 0; CAS.zoom = 'body';
  if (!CAS.scene) buildCasScene(); CAS.rebuild(); UI.renderCAS();
};
function makeDraft(g, age) { const s = makeSim({ gender: g, age: age || 'ya', offlot: true }); s.draft = true; s.traits = s.traits.slice(0, 3); return s; }
function buildCasScene() {
  const S = CAS.scene = new THREE.Scene(); S.background = new THREE.Color('#2a1f3a'); S.environment = W3.env; S.environmentIntensity = .75;
  const k = new THREE.DirectionalLight('#fff4ec', 2.4); k.position.set(2, 4, 4); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); S.add(k);
  const r = new THREE.DirectionalLight('#c8b8ff', 1.2); r.position.set(-3, 2, -2); S.add(r); S.add(new THREE.HemisphereLight('#ffe8f4', '#3a2a4a', .7));
  const fl = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), new THREE.MeshStandardMaterial({ color: '#efe6f6', roughness: .5 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; S.add(fl);
  const back = new THREE.Mesh(new THREE.SphereGeometry(12, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4a3366', side: THREE.BackSide })); S.add(back);
  CAS.cam = new THREE.PerspectiveCamera(28, 1, .05, 60);
}
CAS.rebuild = function () {
  const s = CAS.sims[CAS.idx]; if (CAS.av) CAS.scene.remove(CAS.av);
  const look = Object.assign({}, s.look, { fat: s.fat, muscle: s.muscle });
  CAS.av = AV.build(look, s.age, s.outfits[CAS.outCat] || s.outfits.everyday); CAS.av.traverse(m => { if (m.isMesh) m.castShadow = true; }); CAS.scene.add(CAS.av);
  s.outfitCat = CAS.outCat;
};
CAS.render = function (dt) {
  const R = W3.renderer, c = R.domElement; const w = c.clientWidth, hh_ = c.clientHeight; CAS.cam.aspect = w / hh_; CAS.cam.updateProjectionMatrix();
  const s = CAS.sims[CAS.idx]; const ht = ({ child: .62, teen: .93, baby: .3 }[s.age] || 1) * (s.look.height || 1);
  const face = CAS.zoom === 'face' || CAS.tab === 'face' || CAS.tab === 'makeup' || CAS.tab === 'hair';
  const ty = face ? 1.62 * ht : .92 * ht, dist = face ? 1.15 : 4.2;
  CAS.camY = CAS.camY === undefined ? ty : CAS.camY + (ty - CAS.camY) * .15; CAS.camD = CAS.camD === undefined ? dist : CAS.camD + (dist - CAS.camD) * .15;
  // offset target so the sim appears left of the panel
  const off = CAS.camD * .28;
  CAS.cam.position.set(Math.sin(CAS.yaw) * CAS.camD + Math.cos(CAS.yaw) * off, CAS.camY + .05, Math.cos(CAS.yaw) * CAS.camD - Math.sin(CAS.yaw) * off);
  CAS.cam.lookAt(Math.cos(CAS.yaw) * off, CAS.camY, -Math.sin(CAS.yaw) * off);
  AV.animate(CAS.av, CAS.anim || 'idle', dt, { mood: 'happy' });
  R.render(CAS.scene, CAS.cam);
};
UI.renderCAS = function () {
  const root = $('cas'); root.innerHTML = ''; const s = CAS.sims[CAS.idx];
  // household strip
  const top = h('div', { id: 'castop' });
  CAS.sims.forEach((x, i) => top.append(btn(`${x.gender === 'f' ? '👩' : '👨'} ${x.first}`, () => { CAS.idx = i; CAS.rebuild(); UI.renderCAS(); }, i === CAS.idx ? 'sel' : '')));
  if (CAS.mode === 'new' && CAS.sims.length < 8) top.append(btn('➕ Add Sim', () => { UI.pie(innerWidth / 3, innerHeight / 2, 'Add', [['f', 'ya', '👩 Young Adult Woman'], ['m', 'ya', '👨 Young Adult Man'], ['f', 'adult', '👩 Adult Woman'], ['m', 'adult', '👨 Adult Man'], ['f', 'teen', '👧 Teen Girl'], ['m', 'teen', '👦 Teen Boy'], ['f', 'child', '👧 Girl (Child)'], ['m', 'child', '👦 Boy (Child)'], ['f', 'elder', '👵 Elder Woman'], ['m', 'elder', '👴 Elder Man']].map(([g, a, n]) => ({ n, fn: () => { const d = makeDraft(g, a); d.last = CAS.sims[0].last; CAS.sims.push(d); CAS.idx = CAS.sims.length - 1; CAS.rebuild(); UI.renderCAS(); } }))); }));
  if (CAS.mode === 'new' && CAS.sims.length > 1) top.append(btn('🗑️', () => { const d = CAS.sims.splice(CAS.idx, 1)[0]; G.sims = G.sims.filter(x => x !== d); delete G.simMap[d.id]; CAS.idx = 0; CAS.rebuild(); UI.renderCAS(); }));
  const bot = h('div', { id: 'casbot' }, btn('⟲', () => CAS.yaw -= .6), btn('⟳', () => CAS.yaw += .6), btn(CAS.zoom === 'face' ? '🧍 Body' : '🙂 Face', () => { CAS.zoom = CAS.zoom === 'face' ? 'body' : 'face'; UI.renderCAS(); }), btn('💃', () => { CAS.anim = CAS.anim === 'dance' ? 'idle' : choice(['dance', 'dance2', 'dance3']); }), btn('🎲 Randomize', () => { const g = s.gender; s.look = Object.assign(AV.randomLook(g, s.age), { gender: g }); s.fat = s.look.fat; s.muscle = s.look.muscle; s.outfits = AV.randomOutfits(g, s.age); CAS.rebuild(); UI.renderCAS(); }), btn(CAS.mode === 'new' ? '✔ Done' : '✔ Save', () => UI.casDone(), 'pri'));
  const panel = h('div', { id: 'caspanel', cls: 'panel' });
  const tabs = [['basics', '🪪 Basics'], ['face', '🙂 Face'], ['makeup', '💄 Makeup'], ['hair', '💇‍♀️ Hair'], ['body', '🧍 Body'], ['outfits', '👗 Outfits'], ['traits', '✨ Personality']];
  const tb = h('div', { cls: 'tabs' }); (CAS.mode === 'wardrobe' ? tabs.filter(t => ['outfits', 'hair', 'makeup'].includes(t[0])) : tabs).forEach(([k, n]) => tb.append(btn(n, () => { CAS.tab = k; UI.renderCAS(); }, CAS.tab === k ? 'sel' : '')));
  const body = h('div', { id: 'casbody' });
  panel.append(tb, body); root.append(top, bot, panel);
  const L = s.look; const re = () => { CAS.rebuild(); };
  const slider = (label, get, set, min, max, step = .01) => { const val = h('span', { cls: 'small' }, (+get()).toFixed(step < 1 ? 2 : 0)); const inp = h('input', { type: 'range', min, max, step, value: get() }); inp.oninput = () => { set(+inp.value); val.textContent = (+inp.value).toFixed(step < 1 ? 2 : 0); clearTimeout(CAS._t); CAS._t = setTimeout(re, 60); }; return h('div', { cls: 'sl' }, h('span', {}, label), inp, val); };
  const swatches = (cols, get, set, extra) => { const row = h('div', {}); cols.forEach(c => { const d = h('span', { cls: 'sw' + (get() === c ? ' sel' : ''), style: `background:${c}` }); d.onclick = () => { set(c); re(); UI.renderCAS(); }; row.append(d); }); if (extra) row.append(extra); return row; };
  const customColor = (get, set) => { const inp = h('input', { type: 'color', value: get() || '#ffffff', style: 'width:30px;height:28px;border:none;background:none;vertical-align:middle' }); inp.oninput = () => { set(inp.value); clearTimeout(CAS._t); CAS._t = setTimeout(re, 80); }; return inp; };
  const lbl = t => h('div', { cls: 'lbl' }, t);
  if (CAS.tab === 'basics') {
    const fn = h('input', { type: 'text', value: s.first }); fn.onchange = () => { s.first = fn.value || s.first; UI.renderCAS(); };
    const ln = h('input', { type: 'text', value: s.last }); ln.onchange = () => { const old = s.last; s.last = ln.value || s.last; if (CAS.mode === 'new') CAS.sims.forEach(x => { if (x.last === old) x.last = s.last; }); };
    body.append(lbl('First Name'), fn, lbl('Last Name'), ln, lbl('Gender'), h('div', { cls: 'flex' }, ...['f', 'm'].map(g => btn(g === 'f' ? '♀ Female' : '♂ Male', () => { if (s.gender !== g) { s.gender = g; L.gender = g; s.outfits = AV.randomOutfits(g, s.age); if (g === 'm') { L.bust = 1; L.lip = null; L.shadow = null; L.blushAmt = 0; } } re(); UI.renderCAS(); }, s.gender === g ? 'sel' : ''))));
    if (CAS.mode === 'new') body.append(lbl('Life Stage'), h('div', { cls: 'flex' }, ...['child', 'teen', 'ya', 'adult', 'elder'].map(a => btn(AGE_N[a], () => { s.age = a; s.outfits = AV.randomOutfits(s.gender, a); re(); UI.renderCAS(); }, s.age === a ? 'sel' : ''))));
    body.append(lbl('Skin Tone'), swatches(SKINS, () => L.skin, v => L.skin = v, customColor(() => L.skin, v => L.skin = v)));
    body.append(lbl('Eye Color'), swatches(EYECOLS, () => L.eye, v => L.eye = v, customColor(() => L.eye, v => L.eye = v)));
  } else if (CAS.tab === 'face') {
    body.append(lbl('Eyes'), slider('Eye Size', () => L.eyeSize ?? 1, v => L.eyeSize = v, .8, 1.25), slider('Lashes', () => L.lashes ?? 1, v => L.lashes = v, 0, 2),
      lbl('Brows'), slider('Thickness', () => L.browThick ?? 1, v => L.browThick = v, .4, 2), slider('Height', () => L.browH ?? 0, v => L.browH = v, -.01, .012, .001),
      lbl('Nose & Mouth'), slider('Nose Size', () => L.nose ?? 1, v => L.nose = v, .6, 1.5), slider('Lip Fullness', () => L.lips ?? 1, v => L.lips = v, .6, 1.6), slider('Mouth Width', () => L.mouthW ?? 1, v => L.mouthW = v, .8, 1.25),
      lbl('Details'), h('div', { cls: 'flex' }, btn(L.freckles ? '✔ Freckles' : 'Freckles', () => { L.freckles = !L.freckles; re(); UI.renderCAS(); }, L.freckles ? 'sel' : '')));
    if (s.gender === 'm' || true) body.append(lbl('Facial Hair'), h('div', { cls: 'flex' }, ...FACIAL.map(f => btn(f.n, () => { L.facial = f.id; re(); UI.renderCAS(); }, (L.facial || 'none') === f.id ? 'sel' : ''))));
  } else if (CAS.tab === 'makeup') {
    body.append(lbl('Lipstick'), swatches(LIPCOLS, () => L.lip, v => L.lip = v, h('span', {}, customColor(() => L.lip, v => L.lip = v), btn('None', () => { L.lip = null; re(); UI.renderCAS(); }))), slider('Intensity', () => L.lipAmt ?? .7, v => L.lipAmt = v, 0, 1), h('div', { cls: 'flex' }, btn(L.gloss ? '✔ Glossy' : 'Glossy', () => { L.gloss = !L.gloss; re(); UI.renderCAS(); }, L.gloss ? 'sel' : '')));
    body.append(lbl('Eyeshadow'), swatches(SHADOWCOLS, () => L.shadow, v => L.shadow = v, h('span', {}, customColor(() => L.shadow, v => L.shadow = v), btn('None', () => { L.shadow = null; re(); UI.renderCAS(); }))), slider('Intensity', () => L.shadowAmt ?? .6, v => L.shadowAmt = v, 0, 1));
    body.append(lbl('Blush'), swatches(['#f08a9a', '#e8a088', '#d87090', '#f0a8b8', '#c87a6a', '#e88aa8'], () => L.blush, v => L.blush = v), slider('Intensity', () => L.blushAmt ?? 0, v => L.blushAmt = v, 0, 1));
  } else if (CAS.tab === 'hair') {
    const hair = L.hair = L.hair || { style: 'long', c1: '#3a2618' };
    body.append(lbl('Hair Color'), swatches(HAIRCOLS, () => hair.c1, v => hair.c1 = v, customColor(() => hair.c1, v => hair.c1 = v)));
    body.append(h('div', { cls: 'flex' }, btn(hair.ombre ? '✔ Ombré' : 'Ombré', () => { hair.ombre = !hair.ombre; hair.c2 = hair.c2 || '#f0c0d0'; re(); UI.renderCAS(); }, hair.ombre ? 'sel' : ''), btn(hair.hl ? '✔ Highlights' : 'Highlights', () => { hair.hl = !hair.hl; re(); UI.renderCAS(); }, hair.hl ? 'sel' : '')));
    if (hair.ombre) body.append(lbl('Ombré Tips'), swatches(HAIRCOLS, () => hair.c2, v => hair.c2 = v, customColor(() => hair.c2, v => hair.c2 = v)));
    body.append(lbl(`Hairstyles (${HAIRSTYLES.length})`)); const grid = h('div', { cls: 'grid', style: 'grid-template-columns:repeat(auto-fill,minmax(74px,1fr))' });
    const order = HAIRSTYLES.slice().sort((a, b) => (a[2] === s.gender || a[2] === 'u' ? 0 : 1) - (b[2] === s.gender || b[2] === 'u' ? 0 : 1));
    for (const hs of order) { const img = h('img', {}); const c = h('div', { cls: 'card' + (hair.style === hs[0] ? ' sel' : '') }, img, h('div', {}, hs[1])); c.onclick = () => { hair.style = hs[0]; re(); UI.renderCAS(); }; grid.append(c);
      TR.thumb(`hair_${hs[0]}_${hair.c1}_${s.look.skin}`, async () => { const g = new THREE.Group(); const hd = new THREE.Mesh(headGeo(), skinMat(s.look.skin)); g.add(hd); const hm = buildHair(hs[0], hair.c1, hair.ombre ? hair.c2 : null, hair.hl); if (hm) g.add(hm); return g; }, (c3, d) => [c3.x + .1, c3.y + .05, c3.z + .62], u => img.src = u); }
    body.append(grid);
    body.append(lbl('Hair Accessory'), itemRow(s, 'hairacc'));
  } else if (CAS.tab === 'body') {
    body.append(lbl('Shape'), slider('Height', () => L.height ?? 1, v => L.height = v, .9, 1.1), slider('Weight', () => s.fat, v => { s.fat = v; L.fat = v; }, 0, 100, 1), slider('Muscle', () => s.muscle, v => { s.muscle = v; L.muscle = v; }, 0, 100, 1));
    if (s.gender === 'f') body.append(slider('Bust', () => L.bust ?? 1, v => L.bust = v, .5, 1.7));
    body.append(slider('Waist', () => L.waist ?? 1, v => L.waist = v, .8, 1.25), slider('Hips', () => L.hips ?? 1, v => L.hips = v, .8, 1.35), slider('Shoulders', () => L.shoulders ?? 1, v => L.shoulders = v, .85, 1.2));
    body.append(h('p', { cls: 'small' }, 'Weight and muscle keep changing in-game: eating more than you burn adds weight, workouts burn fat and build muscle.'));
  } else if (CAS.tab === 'outfits') {
    body.append(h('div', { cls: 'tabs' }, ...OUTFIT_CATS.map(([k, ic, n]) => btn(`${ic} ${n}`, () => { CAS.outCat = k; s.outfits[k] = s.outfits[k] || {}; CAS.rebuild(); UI.renderCAS(); }, CAS.outCat === k ? 'sel' : ''))));
    body.append(h('div', { cls: 'tabs' }, ...SLOT_INFO.map(([k, ic, n]) => btn(`${ic} ${n}`, () => { CAS.slot = k; UI.renderCAS(); }, CAS.slot === k ? 'sel' : ''))));
    const O = s.outfits[CAS.outCat] = s.outfits[CAS.outCat] || {}; const cur = O[CAS.slot];
    if (cur && CAS.slot !== 'shoes' || (cur && cur.id !== 'barefoot')) {
      body.append(lbl('Main Color'), swatches(PALETTE, () => cur.c1, v => cur.c1 = v, customColor(() => cur.c1, v => cur.c1 = v)), lbl('Accent / Pattern Color'), swatches(PALETTE, () => cur.c2, v => cur.c2 = v, customColor(() => cur.c2, v => cur.c2 = v)));
      body.append(lbl('Pattern / Fabric'), h('div', {}, ...PATTERNS.map(([p, n]) => { const c = h('span', { cls: 'chip' + ((cur.pat || 'solid') === p ? ' sel' : ''), style: 'cursor:pointer' }, n); c.onclick = () => { cur.pat = p; re(); UI.renderCAS(); }; return c; })));
    }
    body.append(lbl('Items'), itemRow(s, CAS.slot));
  } else if (CAS.tab === 'traits') {
    const max = s.age === 'child' ? 1 : s.age === 'teen' ? 2 : 3;
    body.append(lbl(`Traits (${s.traits.length}/${max})`), h('div', {}, ...Object.entries(TRAITS).map(([k, t]) => { const c = h('span', { cls: 'chip' + (s.traits.includes(k) ? ' sel' : ''), style: 'cursor:pointer' }, `${t.i} ${t.n}`); c.title = t.d; c.onclick = () => { if (s.traits.includes(k)) s.traits = s.traits.filter(x => x !== k); else if (s.traits.length < max) s.traits.push(k); else { s.traits.shift(); s.traits.push(k); } UI.renderCAS(); }; return c; })));
    if (s.traits.length) body.append(h('p', { cls: 'small' }, s.traits.map(t => `${TRAITS[t].i} ${TRAITS[t].d}`).join(' ')));
    body.append(lbl('Aspiration'), h('div', {}, ...Object.entries(ASP).map(([k, a]) => { const c = h('span', { cls: 'chip' + (s.asp === k ? ' sel' : ''), style: 'cursor:pointer' }, `${a.i} ${a.n}`); c.onclick = () => { s.asp = k; s.aspMs = 0; UI.renderCAS(); }; return c; })));
    if (CAS.mode === 'new' && CAS.sims.length > 1 && CAS.idx > 0) { const first = CAS.sims[0]; body.append(lbl(`Relationship to ${first.first}`), h('div', { cls: 'flex' }, ...[['none', 'Roommate'], ['spouse', 'Spouse'], ['partner', 'Partner'], ['sibling', 'Sibling'], ['child', 'Child'], ['parent', 'Parent']].map(([k, n]) => btn(n, () => { s.relTo = k; UI.renderCAS(); }, (s.relTo || 'none') === k ? 'sel' : '')))); }
  }
};
const SLOT_FRAME = { top: [1.28, 1.05], bottom: [.62, 1.55], full: [1.0, 2.5], outer: [1.15, 1.7], shoes: [.1, .95, .09], socks: [.45, 1.25], hat: [1.78, .75], hairacc: [1.76, .7], glasses: [1.72, .48], neck: [1.52, .62], ears: [1.68, .55], bag: [1.0, 1.4], wrist: [.92, .7], belt: [1.1, .7] };
const CLOTH_THUMB_COL = { top: '#e8689a', bottom: '#2a50a8', full: '#c8203c', outer: '#c8a888', shoes: '#16161a', hat: '#e8d8c0', hairacc: '#e8689a', glasses: '#1a1a1a', neck: '#d4af37', ears: '#d4af37', bag: '#8a5a3a', wrist: '#d4af37', belt: '#2a1a10', socks: '#16161a' };
function itemRow(s, slot) {
  const O = s.outfits[CAS.outCat] = s.outfits[CAS.outCat] || {};
  const grid = h('div', { cls: 'grid', style: 'grid-template-columns:repeat(auto-fill,minmax(80px,1fr))' });
  const hhh = hhById(G.activeHH); const unlocked = (hhh && hhh.unlocked) || [];
  const items = CLOTHES.filter(c => c.slot === slot && (c.g === 'u' || c.g === s.gender || s.gender === 'f'));
  const ICON = { top: '👚', bottom: '👖', full: '👗', outer: '🧥', shoes: '👠', hat: '👒', hairacc: '🎀', glasses: '🕶️', neck: '📿', ears: '💎', bag: '👜', wrist: '⌚', belt: '🪢', socks: '🧦' };
  if (OPTIONAL_SLOTS.includes(slot)) { const c = h('div', { cls: 'card' + (!O[slot] ? ' sel' : '') }, h('div', { cls: 'ic' }, '🚫'), h('div', {}, 'None')); c.onclick = () => { delete O[slot]; CAS.rebuild(); UI.renderCAS(); }; grid.append(c); }
  for (const it of items) {
    const sel = O[slot] && O[slot].id === it.id; const locked = it.prem && CAS.mode !== 'new' && !unlocked.includes(it.id);
    const img = h('img', { style: 'background:linear-gradient(#5a4a78,#3a2e52)' });
    const c = h('div', { cls: 'card' + (sel ? ' sel' : '') }, img, h('div', {}, it.n), it.prem ? h('div', { cls: 'lock' }, locked ? '🔒' : '💎') : null);
    const colSel = sel ? O[slot] : { id: it.id, c1: it.c1 || CLOTH_THUMB_COL[slot] || '#e8689a', c2: '#ffffff', pat: it.pat || 'solid' };
    const fr = SLOT_FRAME[slot] || [1, 2];
    TR.thumb(`cl_${s.gender}_${it.id}_${colSel.c1}_${colSel.c2}_${colSel.pat}`, async () => { const out = { shoes: { id: 'flats', c1: '#d8c8b8' } }; if (slot === 'top') out.bottom = { id: s.gender === 'f' ? 'leggings' : 'slacks', c1: '#3a3448' }; if (slot === 'bottom') out.top = { id: 'tank', c1: '#f4f0ea' }; if (!['top', 'bottom', 'full'].includes(slot)) out.full = { id: s.gender === 'f' ? 'bodycon' : 'tracksuit', c1: '#4a4060' }; out[slot] = colSel; const a = AV.build({ gender: s.gender, skin: '#e8c4a8', eye: '#5a3a1a', hair: { style: s.gender === 'f' ? 'top_bun' : 'crop', c1: '#3a2618' }, fat: 35, muscle: 30, lashes: 1 }, 'ya', out); AV.animate(a, 'idle', .5, { snap: true }); a.rotation.y = slot === 'ears' ? 1.25 : slot === 'bag' ? .6 : slot === 'hairacc' ? 2.4 : .25; return a; }, () => ({ p: [Math.sin(.25) * fr[1] + (fr[2] || 0) + (slot === 'shoes' ? .35 : 0), fr[0] + fr[1] * .12, Math.cos(.25) * fr[1]], l: [fr[2] || 0, fr[0], 0] }), u => img.src = u);
    c.onclick = () => {
      if (locked) { notify(`${it.n} is a designer item — buy it at the Chic Boutique or Shop Online (${fmt(it.prem)}).`, '💎'); return; }
      const prev = O[slot]; O[slot] = { id: it.id, c1: (prev && prev.c1) || it.c1 || choice(PALETTE), c2: (prev && prev.c2) || '#ffffff', pat: it.pat || (prev && PHOTO_FAB[prev.pat] ? 'solid' : (prev && prev.pat)) || 'solid' };
      if (slot === 'full') { delete O.top; delete O.bottom; } if (slot === 'top' || slot === 'bottom') { delete O.full; if (!O.top) O.top = { id: 'tee', c1: '#f8f6f0', c2: '#fff', pat: 'solid' }; if (!O.bottom) O.bottom = { id: 'jeans', c1: '#2a50a8', c2: '#fff', pat: 'denim' }; }
      CAS.rebuild(); UI.renderCAS();
    };
    grid.append(c);
  }
  return grid;
}
UI.casDone = function () {
  for (const s of CAS.sims) { s.look.fat = s.fat; s.look.muscle = s.muscle; s.outfitCat = 'everyday'; }
  CAS.on = false; $('cas').classList.add('hidden');
  if (CAS.mode === 'new') {
    UI.prompt('Household Name', CAS.sims[0].last, name => {
      const first = CAS.sims[0];
      for (const s of CAS.sims.slice(1)) { const r = rel(first.id, s.id); r.met = true; const k = s.relTo || 'none';
        if (k === 'spouse') Object.assign(r, { f: 70, r: 80, married: true, partner: true }); else if (k === 'partner') Object.assign(r, { f: 60, r: 65, partner: true }); else if (k === 'sibling') { Object.assign(r, { f: 50 }); s.parents = first.parents = first.parents.length ? first.parents : [-1 - first.id]; s.parents = first.parents.slice(); } else if (k === 'child') { s.parents = [first.id]; Object.assign(r, { f: 60 }); const sp = CAS.sims.find(x => x.relTo === 'spouse' || x.relTo === 'partner'); if (sp) { s.parents.push(sp.id); Object.assign(rel(sp.id, s.id), { met: true, f: 60 }); } } else if (k === 'parent') { first.parents = [s.id]; Object.assign(r, { f: 60 }); } else Object.assign(r, { f: 30 }); }
      for (const a of CAS.sims) for (const b of CAS.sims) if (a.id < b.id) { const r = rel(a.id, b.id); r.met = true; if (!r.f) r.f = 25; }
      CAS.sims.forEach(s => { s.draft = false; s.offlot = false; });
      createPlayerHousehold(CAS.sims, name || first.last); CAS.sims = []; UI.chooseLot();
    });
  } else { $('hud').classList.remove('hidden'); if (G) G.speed = CAS.prevSpeed || 1; for (const s of CAS.sims) s.outfitCat = 'everyday'; UI.refreshAll(); }
};
UI.chooseLot = function (moving) {
  const hhh = hhById(G.activeHH); const lots = G.lots.filter(l => l.type === 'home' && (l.forSale || l.ownerHH === hhh.id));
  const body = h('div', {}, h('p', { cls: 'small' }, `Household funds: ${fmt(hhh.funds)}. ${moving ? 'Selling your current home returns 90% of its value.' : 'Pick a home to move into.'}`));
  const grid = h('div', { cls: 'grid', style: 'grid-template-columns:repeat(auto-fill,minmax(200px,1fr))' });
  for (const l of lots) { const cost = lotWorth(l); const furnished = l.objects.length > 5; const c = h('div', { cls: 'card', style: 'text-align:left;padding:10px' }, h('div', { style: 'font-size:28px' }, furnished ? '🏡' : '🌱'), h('b', {}, l.name), h('div', { cls: 'small' }, furnished ? `Furnished starter home · ${l.objects.length} objects` : 'Empty lot — build your dream home!'), h('div', { cls: 'pr', style: 'font-size:14px' }, l.ownerHH === hhh.id ? 'Your home' : fmt(cost)));
    c.onclick = () => { if (l.ownerHH === hhh.id) return; if (hhh.funds + (moving && hhh.lotId ? lotWorth(lotById(hhh.lotId)) * .9 : 0) < cost) { notify('Not enough money for this lot.', '💸'); return; } moveHouseholdTo(hhh, l); UI.closeModal(); UI.startLive(l); }; grid.append(c); }
  body.append(grid); UI.modal(moving ? 'Move Household' : 'Choose Your Home', body, { sticky: !moving });
};
UI.startLive = function (lot) {
  $('title').classList.add('hidden'); $('hud').classList.remove('hidden');
  const hhh = hhById(G.activeHH); const trav = hhh.members.filter(id => !simById(id).atWork && simById(id).age !== 'baby');
  enterLot(lot, trav); G.selId = trav[0]; G.speed = 1; W3.cam.tx = lot.w / 2; W3.cam.tz = lot.h / 2 + 1;
  UI.setMode('live'); UI.refreshAll(); saveGame(G.slot || 0, true);
};
UI.nameBaby = function (b) { UI.prompt(`Name your new baby ${b.gender === 'f' ? 'girl' : 'boy'}`, b.first, n => { if (n) b.first = n; UI.refreshAll(); }); };
UI.gameOver = function () { UI.modal('The End', h('div', {}, h('p', {}, 'Your household has no living members. Start a new story?'), btn('✨ New Game', () => location.reload(), 'pri')), { sticky: true }); };
// ---------- MAP ----------
const MAPPOS = { home: [[14, 22], [30, 18], [46, 24], [16, 50], [32, 54], [48, 50]], gym: [70, 20], club: [84, 44], park: [64, 50], cafe: [78, 62], shop: [92, 12], library: [70, 80], lounge: [88, 82] };
UI.openMap = function () {
  const hhh = hhById(G.activeHH); const map = h('div', { cls: 'map' });
  map.append(h('div', { cls: 'road', style: 'left:0;right:0;top:37%;height:14px' }), h('div', { cls: 'road', style: 'left:57%;width:14px;top:0;bottom:0' }), h('div', { cls: 'road', style: 'left:0;right:0;top:70%;height:14px' }));
  let hi = 0;
  for (const l of G.lots) {
    const pos = l.type === 'home' ? MAPPOS.home[hi++ % 6] : MAPPOS[l.type]; const own = l.ownerHH && hhById(l.ownerHH);
    const pin = h('div', { cls: 'lotpin' + (l.ownerHH === G.activeHH ? ' home' : '') + (l.id === G.lotId ? ' here' : ''), style: `left:${pos[0]}%;top:${pos[1]}%` }, h('div', { cls: 'ic' }, l.type === 'home' ? (l.ownerHH === G.activeHH ? '🏡' : own ? '🏠' : '🪧') : LOT_TYPES[l.type].i), h('span', {}, l.type === 'home' ? (own ? own.name + (l.ownerHH === G.activeHH ? ' (You)' : '') : 'For Sale') : l.name));
    pin.onclick = () => UI.lotInfo(l); map.append(pin);
  }
  UI.modal('🗺️ Neighborhood — Magnolia Springs', h('div', {}, map, h('p', { cls: 'small' }, `Travel takes ${travelTime(hhh)} minutes${travelTime(hhh) === 30 ? ' by taxi (§15) — buy a car for faster trips!' : ' by car.'}`)), { w: 'min(900px,96vw)' });
};
UI.lotInfo = function (l) {
  const hhh = hhById(G.activeHH); const own = l.ownerHH && hhById(l.ownerHH);
  const avail = hhh.members.map(simById).filter(s => s && !s.dead && !s.atWork && s.age !== 'baby');
  const chosen = new Set(avail.filter(s => s.lotId === G.lotId && !s.offlot).map(s => s.id)); if (!chosen.size && avail[0]) chosen.add(avail[0].id);
  const who = h('div', { cls: 'flex' }); const rw = () => { who.innerHTML = ''; avail.forEach(s => who.append(btn(`${chosen.has(s.id) ? '✔ ' : ''}${s.first}`, () => { chosen.has(s.id) ? chosen.delete(s.id) : chosen.add(s.id); rw(); }, chosen.has(s.id) ? 'sel' : ''))); }; rw();
  const body = h('div', {}, h('p', {}, l.type === 'home' ? (own ? `Home of the ${own.name} household.` : `For sale: ${fmt(lotWorth(l))}`) : `${LOT_TYPES[l.type].n} · ${{ gym: 'Work out, juice bar, showers.', club: 'Dance floors, DJ, bars — nightlife!', park: 'Grill, swings, chess, fire pit, telescope.', cafe: 'Coffee, food, open mic, piano.', shop: 'Buy designer clothes!', library: 'Books, computers, chess, quiet study.', lounge: 'Drinks, pool, darts, piano, fireplace.' }[l.type]}`), h('div', { cls: 'lbl' }, 'Who goes?'), who);
  const go = () => { const tr = [...chosen]; if (!tr.length) return notify('Choose at least one Sim.', '🚶'); UI.closeModal(); if (l.id === G.lotId) return; goTo(l, tr); };
  const acts = h('div', { cls: 'flex', style: 'margin-top:8px' });
  if (l.id !== G.lotId) acts.append(btn(l.ownerHH === G.activeHH ? '🏡 Go Home' : l.type === 'home' ? '🚪 Visit' : '🚗 Travel Here', go, 'pri'));
  if (l.type === 'home' && l.forSale) acts.append(btn('🏷️ Move Here', () => { UI.closeModal(); UI.confirm('Move?', `Buy ${l.name} for ${fmt(lotWorth(l))}? Your current home sells for ${fmt(hhh.lotId ? lotWorth(lotById(hhh.lotId)) * .9 : 0)}.`, () => { if (!moveHouseholdTo(hhh, l)) return notify('Not enough money!', '💸'); UI.startLive(l); }); }));
  body.append(acts); UI.modal(`${l.type === 'home' ? '🏠' : LOT_TYPES[l.type].i} ${l.name}`, body);
};
// ---------- PHONE ----------
UI.openPhone = function (tab = 'contacts') {
  const s = simById(G.selId); if (!s) return; const hhh = hhById(G.activeHH);
  const tabs = [['contacts', '👥 Contacts'], ['career', '💼 Career'], ['house', '🏠 Household'], ['shop', '🛍️ Shop'], ['clubs', '🎪 Clubs'], ['rewards', '🏆 Rewards'], ['services', '🍕 Services']];
  const tb = h('div', { cls: 'tabs' }, ...tabs.map(([k, n]) => btn(n, () => UI.openPhone(k), tab === k ? 'sel' : ''))); const body = h('div', {});
  if (tab === 'contacts') {
    const known = G.sims.filter(t => t !== s && !t.dead && t.age !== 'baby' && hasRel(s.id, t.id) && rel(s.id, t.id).met).sort((a, b) => rel(s.id, b.id).f - rel(s.id, a.id).f);
    if (!known.length) body.append(h('p', { cls: 'small' }, 'No contacts yet — meet people around town!'));
    for (const t of known) { const r = rel(s.id, t.id); const here = t.lotId === G.lotId && !t.offlot;
      body.append(h('div', { cls: 'row' }, h('img', { src: TR.portrait(t), style: 'width:38px;height:38px;border-radius:50%' }), h('div', { style: 'flex:1' }, h('b', {}, fullName(t)), h('div', { cls: 'small' }, `${relLabel(r, s.id, t.id)} · ❤ ${Math.round(r.f)}${r.r ? ' · 💕 ' + Math.round(r.r) : ''}${t.atWork ? ' · at work' : ''}`)),
        btn('📞 Chat', () => { if (t.atWork) return notify(`${t.first} is busy.`, '📵'); r.f = clamp(r.f + 4, -100, 100); s.needs.social = clamp(s.needs.social + 25, 0, 100); s.needs.fun = clamp(s.needs.fun + 5, 0, 100); queueAct(s, 'self_phone', { label: 'Call ' + t.first, icon: '📞' }); notify(`${s.first} had a nice phone chat with ${t.first}.`, '📞'); UI.closeModal(); }),
        here ? null : btn('🏠 Invite Over', () => { if (W3.lot.ownerHH !== G.activeHH) return notify('You need to be at home.', '🏠'); if (t.atWork || r.f < -10) return notify(`${t.first} declined.`, '🙅'); UI.closeModal(); notify(`${t.first} will be over soon!`, '🚗'); setTimeout(() => { t.lotId = G.lotId; t.offlot = false; const e = entryPoint(W3.lot); t.x = e[0] + .5; t.y = e[1] + .5; t.visitUntil = G.t + 300; cancelAll(t); notify(`${t.first} has arrived!`, '👋'); }, 2500); }),
        isAdultish(t) && isAdultish(s) && r.r >= 15 && !here ? btn('💕 Date', () => UI.pickVenue(l => { if (Math.random() < .25 + r.r / 100) { bump(s, 'date'); goTo(l, [s.id], { date: t.id }); addMoodlet(s, 'flirty', 2, 300, 'On a Date'); notify(`${s.first} is on a date with ${t.first}! 💕`, '💕'); } else notify(`${t.first} turned down the date.`, '💔'); })) : null,
        !here ? btn('🎉 Hang Out', () => UI.pickVenue(l => { if (t.atWork) return notify(`${t.first} is busy.`, '📵'); goTo(l, [s.id], { date: t.id }); notify(`${s.first} is hanging out with ${t.first}.`, '🎉'); })) : null));
    }
  } else if (tab === 'career') {
    if (s.job) { const c = CAREERS[s.job.id]; body.append(h('p', {}, `${c.i} ${c.titles[s.job.lvl]} (${c.n}) — ${fmt(c.pay[s.job.lvl])}/hr`), btn('Quit Job', () => { UI.confirm('Quit?', `Quit your job as ${c.titles[s.job.lvl]}?`, () => { s.job = null; notify(`${s.first} quit.`, '👋'); }); })); }
    else body.append(btn('💼 Find a Job', () => UI.openJobs(s), 'pri'));
    if (s.school) body.append(h('p', {}, `🎒 School grade: ${gradeOf(s)}`));
  } else if (tab === 'house') {
    const due = hhh.bills.reduce((a, b) => a + b.amount, 0);
    body.append(h('p', {}, `💰 Funds: ${fmt(hhh.funds)} · 🧾 Bills due: ${fmt(due)}${hhh.powerOff ? ' · ⚡ POWER OFF' : ''}`), h('div', { cls: 'flex' }, btn('Pay Bills', () => { payBills(s); UI.openPhone('house'); }), btn('🏷️ Move Household', () => { UI.closeModal(); UI.chooseLot(true); }), btn('👗 Edit Household (CAS)', () => { UI.closeModal(); UI.openCAS({ mode: 'edit', simId: s.id }); })));
    body.append(h('div', { cls: 'lbl' }, `Inventory (${hhh.inv.length})`));
    hhh.inv.forEach((it, i) => body.append(h('div', { cls: 'row' }, h('span', {}, `${it.icon || { painting: '🖼️', book: '📚', produce: '🥕', gadget: '⚙️' }[it.kind] || '📦'} ${it.name}`), h('span', { cls: 'pr' }, fmt(it.value)), h('span', { cls: 'flex' }, it.kind === 'painting' && W3.lot.ownerHH === G.activeHH ? btn('🖼️ Hang', () => { UI.closeModal(); hhh.inv.splice(i, 1); UI.setMode('buy'); UI.startPlace('painting'); UI.placing.o.v = OBJ.painting.variants.indexOf('proc'); UI.placing.o.state = { art: it.art }; UI.placing.hung = it; }) : null, btn('Sell', () => { hhh.funds += it.value; hhh.inv.splice(i, 1); if (it.kind === 'painting') { const m = hhMembers(s).find(x => x.first === it.by) || s; bump(m, 'soldArt'); bump(m, 'artIncome', it.value); } notify(`Sold ${it.name} for ${fmt(it.value)}`, '💰'); UI.openPhone('house'); })))));
    body.append(h('div', { cls: 'lbl' }, 'Settings'));
    body.append(h('div', { cls: 'flex' }, btn(`Free Will: ${G.settings.freeWill ? 'ON' : 'OFF'}`, () => { G.settings.freeWill = !G.settings.freeWill; UI.openPhone('house'); }), btn(`Aging: ${G.settings.aging}`, () => { const o = ['short', 'normal', 'long', 'off']; G.settings.aging = o[(o.indexOf(G.settings.aging) + 1) % 4]; UI.openPhone('house'); })));
  } else if (tab === 'shop') {
    body.append(h('div', { cls: 'lbl' }, 'Adopt a Pet'));
    const pets = UI._adopt || (UI._adopt = [makePetDraft('dog'), makePetDraft('cat'), makePetDraft(Math.random() < .5 ? 'dog' : 'cat')]);
    body.append(h('div', { cls: 'flex' }, ...pets.map((p, i) => btn(`${p.kind === 'dog' ? '🐶' : '🐱'} ${p.name} (${p.breed}, ${p.trait}) §${p.kind === 'dog' ? 350 : 250}`, () => { const cost = p.kind === 'dog' ? 350 : 250; if (hhh.funds < cost) return notify('Not enough money.', '💸'); if (!hhh.lotId) return; hhh.funds -= cost; const np = makePet(p.kind, Object.assign({}, p, { id: G.nextId++, hh: hhh.id, lotId: hhh.lotId, offlot: G.lotId !== hhh.lotId })); if (!np.offlot) { const t = randomFreeTile(W3.lot, entryPoint(W3.lot), 2); np.x = t[0] + .5; np.y = t[1] + .5; } for (const m of hhMembers(s)) Object.assign(rel(m.id, np.id), { met: true, f: 20 }); notify(`Welcome home, ${np.name}! 🐾 Buy a food bowl & bed in Buy Mode → Pets.`, '🐾'); UI._adopt = null; UI.closeModal(); UI.refreshAll(); }))));
    body.append(h('div', { cls: 'lbl' }, 'Cars'), h('p', { cls: 'small' }, 'Cars are in Buy Mode → Vehicles. Place one on your driveway to travel faster and go on joyrides.'), btn('🚗 Open Vehicles', () => { UI.closeModal(); UI.buyCat = 'vehicles'; UI.setMode('buy'); }));
    body.append(h('div', { cls: 'lbl' }, 'Designer Clothes'), btn('👗 Shop Online', () => { UI.closeModal(); UI.openBoutique(s); }));
  } else if (tab === 'clubs') {
    for (const c of G.clubs) { const mem = c.members.includes(s.id); body.append(h('div', { cls: 'row' }, h('div', { style: 'flex:1' }, h('b', {}, `${c.icon} ${c.name}`), h('div', { cls: 'small' }, `${c.members.length} members · meets at ${LOT_TYPES[c.venue].n} · ${c.acts.map(a => (CLUB_ACTS.find(x => x.id === a) || {}).i).join('')} · ⭐ ${c.points} pts`)),
      mem ? btn('🎪 Gather', () => { UI.closeModal(); startGathering(c); }) : btn('Join', () => { const lead = simById(c.leader); const f = lead ? rel(s.id, lead.id).f : 50; if (f >= 10 || Math.random() < .4) { c.members.push(s.id); bump(s, 'clubJoin'); notify(`${s.first} joined ${c.name}!`, c.icon); } else notify(`${c.name} said no — get to know ${lead.first} better first.`, '🙅'); UI.openPhone('clubs'); }),
      mem ? btn('Perks', () => UI.clubPerks(c)) : null, mem ? btn('Leave', () => { c.members = c.members.filter(m => m !== s.id); UI.openPhone('clubs'); }) : null)); }
    body.append(btn('➕ Create a Club', () => UI.createClub(s), 'pri'));
  } else if (tab === 'rewards') {
    body.append(h('p', {}, `${s.first} has ✨ ${s.sat} satisfaction points.`));
    for (const r of REWARDS) { const owned = (s.rewards || []).includes(r.id); body.append(h('div', { cls: 'row' }, h('div', { style: 'flex:1' }, h('b', {}, `${r.i} ${r.n}`), h('div', { cls: 'small' }, r.d)), owned ? h('span', {}, '✔') : btn(`✨ ${r.cost}`, () => { if (s.sat < r.cost) return notify('Not enough satisfaction points.', '✨'); s.sat -= r.cost; applyReward(s, r); UI.openPhone('rewards'); }))); }
  } else if (tab === 'services') {
    body.append(h('div', { cls: 'flex' }, btn('🍕 Order Pizza (§40)', () => { if (!charge(s, 40)) return; UI.closeModal(); notify('Pizza is on the way! 🍕', '🛵'); setTimeout(() => { const lot = W3.lot; const sp = freeSurfaceNear(lot, lot.w / 2, lot.h / 2) || randomFreeTile(lot, entryPoint(lot), 2); spawnDyn(lot, 'pizza', sp[0], sp[1], { meal: 'pizza', name: 'Pizza', icon: '🍕', servings: 6, q: 5, cal: 700 }); notify('Pizza has arrived! 🍕', '🍕'); }, 3000); }),
      btn('🧹 Maid Service (§60)', () => { if (!charge(s, 60)) return; const lot = W3.lot; lot.objects.filter(o => ['dirty', 'puddle'].includes(o.type)).forEach(o => despawnObj(lot, o)); lot.objects.filter(o => o.type === 'trash' || OBJ[o.type].litter).forEach(o => { o.state.full = false; o.state.dirty = 0; }); notify('The maid cleaned up the house. ✨', '🧹'); UI.closeModal(); }),
      btn('🔧 Repairman (§120)', () => { if (!charge(s, 120)) return; W3.lot.objects.forEach(o => { if (o.state.broken) o.state.broken = false; }); notify('Everything is fixed!', '🔧'); UI.closeModal(); }),
      btn('🎂 Buy Birthday Cake (§60)', () => { if (W3.lot.ownerHH !== G.activeHH) return notify('Need to be home.', '🏠'); if (!charge(s, 60)) return; const lot = W3.lot; const sp = freeSurfaceNear(lot, s.x, s.y) || randomFreeTile(lot, [s.x, s.y], 2); const o = addObj(lot, 'cake_stand', sp[0], sp[1], 0, 0); W3.addObj(o); notify('A birthday cake is ready! Tap it to celebrate a birthday.', '🎂'); UI.closeModal(); }),
      btn('👶 Adopt a Child (§1000)', () => { if (!isAdultish(s)) return; if (hhMembers(s).length >= 8) return notify('Household full.', '🏠'); if (!charge(s, 1000)) return; const k = makeSim({ age: 'child', last: s.last, hh: s.hh, parents: [s.id, partnerOf(s) && partnerOf(s).hh === s.hh ? partnerOf(s).id : null].filter(Boolean), lotId: G.lotId }); k.school = { perf: 20, hw: 0 }; hhh.members.push(k.id); const t = randomFreeTile(W3.lot, entryPoint(W3.lot), 2); k.x = t[0] + .5; k.y = t[1] + .5; for (const p of k.parents) Object.assign(rel(p, k.id), { met: true, f: 50 }); refreshWhims(k); notify(`${k.first} has been adopted into your family! 💛`, '👶'); UI.closeModal(); UI.refreshAll(); })));
  }
  UI.modal(`📱 ${s.first}'s Phone`, h('div', {}, tb, body), { w: 'min(820px,96vw)' });
};
function makePetDraft(kind) { const br = choice(PET_BREEDS[kind]); return { kind, name: choice(PET_NAMES), breed: br[0], c1: br[1], c2: br[2], trait: choice(PET_TRAITS), size: kind === 'dog' ? rand(.8, 1.15) : rand(.62, .75), ears: kind === 'dog' && Math.random() < .3 ? 'up' : 'down', needs: { hunger: 80, bladder: 80, energy: 80, fun: 70, social: 70 }, x: 2, y: 2, face: 0, anim: 'idle' }; }
function applyReward(s, r) {
  if (r.trait) { s.rewards = s.rewards || []; s.rewards.push(r.id); }
  if (r.id === 'potion_mood') addMoodlet(s, 'happy', 4, 480, 'Mood Booster');
  if (r.id === 'potion_youth') s.ageDays = 0;
  if (r.id === 'potion_need') for (const k in s.needs) s.needs[k] = 100;
  if (r.id === 'potion_fit') s.fat = clamp(s.fat - 20, 0, 100);
  notify(`${s.first} got: ${r.n}!`, r.i, s.id);
}
UI.pickVenue = function (cb) { const v = G.lots.filter(l => l.type !== 'home'); UI.modal('Where to?', h('div', { cls: 'grid' }, ...v.map(l => { const c = h('div', { cls: 'card' }, h('div', { cls: 'ic' }, LOT_TYPES[l.type].i), h('div', {}, l.name)); c.onclick = () => { UI.closeModal(); cb(l); }; return c; }))); };
UI.openJobs = function (s) {
  const list = Object.entries(CAREERS).filter(([k, c]) => s.age === 'teen' ? c.teen : (!c.teen && isAdultish(s)));
  if (!list.length) return notify(`${s.first} is too young for a job.`, '🧸');
  UI.modal('💼 Careers', h('div', {}, ...list.map(([k, c]) => h('div', { cls: 'row' }, h('div', { style: 'flex:1' }, h('b', {}, `${c.i} ${c.n}`), h('div', { cls: 'small' }, `Start: ${c.titles[0]} · ${fmt(c.pay[0])}/hr · ${c.days.map(d => DAYN[d]).join(' ')} ${c.start}:00–${c.start + c.len}:00 · Skills: ${c.skills.map(x => SKILLS[x].n).join(', ')}`)), btn(s.job && s.job.id === k ? 'Current' : 'Join', () => { s.job = { id: k, lvl: 0, perf: 0, tone: 'normal' }; notify(`${s.first} joined the ${c.n} career as ${c.titles[0]}!`, c.i, s.id); UI.closeModal(); UI.renderPanel(); }, 'pri')))));
};
UI.openBoutique = function (s) {
  const hhh = hhById(s.hh); hhh.unlocked = hhh.unlocked || [];
  const prem = CLOTHES.filter(c => c.prem);
  UI.modal('👗 Chic Boutique — Designer Collection', h('div', {}, h('p', { cls: 'small' }, `Funds: ${fmt(hhh.funds)}. Purchased items unlock for your whole household in Create-a-Sim and the wardrobe.`), h('div', { cls: 'grid' }, ...prem.map(c => { const owned = hhh.unlocked.includes(c.id); const card = h('div', { cls: 'card' + (owned ? ' sel' : '') }, h('div', { cls: 'ic' }, { top: '👚', bottom: '👖', full: '👗', outer: '🧥', shoes: '👠', hat: '👒', glasses: '🕶️', neck: '📿', bag: '👜' }[c.slot] || '💎'), h('div', {}, c.n), h('div', { cls: 'pr' }, owned ? 'Owned' : fmt(c.prem))); card.onclick = () => { if (owned) return; if (hhh.funds < c.prem) return notify('Not enough money.', '💸'); hhh.funds -= c.prem; hhh.unlocked.push(c.id); addMoodlet(s, 'happy', 1, 240, 'Retail Therapy'); fireEvent(s, 'outfit'); notify(`Bought ${c.n}! Use a dresser or mirror → Plan Outfit to wear it.`, '🛍️'); UI.openBoutique(s); }; return card; }))), { w: 'min(860px,96vw)' });
};
UI.openShopOnline = s => UI.openBoutique(s);
UI.createClub = function (s) {
  const draft = { name: `${s.first}'s Club`, icon: '🌸', venue: 'park', acts: ['social'] };
  const render = () => { const b = h('div', {});
    const nm = h('input', { type: 'text', value: draft.name }); nm.onchange = () => draft.name = nm.value;
    b.append(h('div', { cls: 'lbl' }, 'Name'), nm, h('div', { cls: 'lbl' }, 'Icon'), h('div', {}, ...['🌸', '💃', '🏋️', '📚', '🎨', '🍷', '🎮', '🌙', '⭐', '🦋', '👑', '🎸'].map(i => { const c = h('span', { cls: 'chip' + (draft.icon === i ? ' sel' : ''), style: 'font-size:18px;cursor:pointer' }, i); c.onclick = () => { draft.icon = i; render(); }; return c; })));
    b.append(h('div', { cls: 'lbl' }, 'Meeting Place'), h('div', {}, ...Object.keys(LOT_TYPES).filter(k => k !== 'home').map(k => { const c = h('span', { cls: 'chip' + (draft.venue === k ? ' sel' : ''), style: 'cursor:pointer' }, `${LOT_TYPES[k].i} ${LOT_TYPES[k].n}`); c.onclick = () => { draft.venue = k; render(); }; return c; })));
    b.append(h('div', { cls: 'lbl' }, 'Activities (up to 3)'), h('div', {}, ...CLUB_ACTS.map(a => { const c = h('span', { cls: 'chip' + (draft.acts.includes(a.id) ? ' sel' : ''), style: 'cursor:pointer' }, `${a.i} ${a.n}`); c.onclick = () => { if (draft.acts.includes(a.id)) draft.acts = draft.acts.filter(x => x !== a.id); else if (draft.acts.length < 3) draft.acts.push(a.id); render(); }; return c; })));
    b.append(h('div', { cls: 'flex', style: 'margin-top:8px' }, btn('Create Club', () => { const c = { id: G.nextId++, name: draft.name, icon: draft.icon, color: '#ff6fa8', venue: draft.venue, acts: draft.acts, members: [s.id], leader: s.id, points: 0, perks: [] }; G.clubs.push(c); bump(s, 'clubJoin'); notify(`${c.icon} ${c.name} was founded! Invite friends with the "Invite to Club" social.`, c.icon); UI.openPhone('clubs'); }, 'pri')));
    UI.modal('🎪 New Club', b); };
  render();
};
UI.clubPerks = function (c) { UI.modal(`${c.icon} ${c.name} Perks (⭐ ${c.points})`, h('div', {}, ...CLUB_PERKS.map(p => h('div', { cls: 'row' }, h('div', { style: 'flex:1' }, h('b', {}, `${p.i} ${p.n}`), h('div', { cls: 'small' }, p.d)), c.perks.includes(p.id) ? h('span', {}, '✔') : btn(`⭐ ${p.cost}`, () => { if (c.points < p.cost) return notify('Not enough club points.', '⭐'); c.points -= p.cost; c.perks.push(p.id); UI.clubPerks(c); }))))); };
// ---------- MENU ----------
UI.openMenu = function () {
  const b = h('div', {});
  b.append(h('div', { cls: 'flex' }, btn('💾 Save', () => { UI.saveSlots(true); }, 'pri'), btn('📂 Load', () => UI.saveSlots(false)), btn('📜 Notifications', () => UI.modal('Recent', h('div', {}, ...G.log.slice(0, 50).map(n => h('div', { cls: 'row' }, `${n.icon} ${n.text}`, h('span', { cls: 'small' }, clockStr(n.t))))))), btn('❓ How to Play', () => UI.help())));
  b.append(h('div', { cls: 'lbl' }, 'Settings'), h('div', { cls: 'flex' },
    btn(`🔊 Sound: ${G.settings.sound ? 'ON' : 'OFF'}`, () => { G.settings.sound = !G.settings.sound; UI.openMenu(); }),
    btn(`🧠 Free Will: ${G.settings.freeWill ? 'ON' : 'OFF'}`, () => { G.settings.freeWill = !G.settings.freeWill; UI.openMenu(); }),
    btn(`⏳ Aging: ${G.settings.aging}`, () => { const o = ['short', 'normal', 'long', 'off']; G.settings.aging = o[(o.indexOf(G.settings.aging) + 1) % 4]; UI.openMenu(); }),
    btn(`🎨 Graphics: ${['Low', 'Medium', 'High'][G.settings.quality]}`, () => { G.settings.quality = (G.settings.quality + 1) % 3; W3.setQuality(G.settings.quality); UI.openMenu(); }),
    btn(`💾 Autosave: ${G.settings.autosave ? 'ON' : 'OFF'}`, () => { G.settings.autosave = !G.settings.autosave; UI.openMenu(); })));
  b.append(h('div', { cls: 'lbl' }, 'Cheats'), h('div', { cls: 'flex' }, btn('💰 +§50,000 (motherlode)', () => { hhById(G.activeHH).funds += 50000; }), btn('😊 Max Needs', () => { for (const s of hhMembers({ hh: G.activeHH })) for (const k in s.needs) s.needs[k] = 100; }), btn('🏠 Quit to Title', () => { saveGame(G.slot || 0, true); location.reload(); })));
  UI.modal('☰ Menu', b);
};
UI.saveSlots = function (saving) { const b = h('div', {}); for (let i = 0; i < 3; i++) { const m = saveMeta(i); b.append(h('div', { cls: 'row' }, h('div', {}, h('b', {}, `Slot ${i + 1}`), h('div', { cls: 'small' }, m ? `${m.name} household · Day ${dayOf(m.t)} · saved ${new Date(m.date).toLocaleString()}` : 'Empty')), btn(saving ? 'Save Here' : 'Load', () => { if (saving) { G.slot = i; saveGame(i); UI.closeModal(); } else if (m) { UI.closeModal(); bootLoad(i); } }, 'pri'))); } UI.modal(saving ? 'Save Game' : 'Load Game', b); };
UI.help = function () { UI.modal('How to Play', h('div', { html: `<p><b>Live:</b> tap your Sim's portrait to select them. Tap objects to use them, other Sims to socialize, the floor to walk, your own Sim for self-actions. Actions queue up top-left — tap one to cancel.</p><p><b>Camera:</b> drag to pan, pinch to zoom, twist two fingers to rotate (or use ⟲ ⟳). 🧱 toggles walls up/cutaway/down.</p><p><b>Needs</b> drop over time. Keep Sims fed, rested, clean and happy. Emotions boost related skills and work performance.</p><p><b>Buy 🛋️ / Build 🔨</b> pause the game. Place furniture, build rooms, paint walls and floors.</p><p><b>👗 Create-a-Sim</b> edits hair, makeup, body and every outfit. Designer pieces unlock at the Chic Boutique.</p><p><b>🗺️ Map</b> travel to the gym, club, park, café, boutique, library and lounge. Buy a car for faster trips.</p><p><b>📱 Phone</b> careers, contacts, dates, pets, clubs, rewards, services and inventory.</p><p><b>Body:</b> eating more than your Sim burns adds weight, workouts burn fat and build muscle — you'll see it change over days.</p>` })); };
