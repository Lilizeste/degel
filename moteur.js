'use strict';
/* Dégel : état, mémoire (FSRS), voix, affichage du russe, écrans de séance. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nu = s => s.replace(/\u0301/g, '');                         // sans accent tonique
const cle = s => nu(s).toLowerCase().replace(/ё/g, 'е').replace(/[^а-я ]/g, ' ').replace(/ +/g, ' ').trim();
const melange = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pige = (a, n) => melange(a).slice(0, n);
const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const pluriel = (n, s, p) => n + ' ' + (n < 2 ? s : p || s + 's');

/* ---------- état ---------- */
const CLE = 'degel-v1';
const VIERGE = () => ({ v: 1, cfg: { min: 75, th: 'auto', acc: 1, vit: 0.9, voix: '', quand: '', heure: '19:00', clav: 1, son: 1, chrono: 1 }, jeux: {}, mel: 0, c: {}, x: {}, w: 1, d: 1, fait: [], jour: 0, de: 1, log: {}, cas: {}, les: {}, bil: {}, pret: 0 });
let S = VIERGE();
function charge(o) { const b = VIERGE(); S = Object.assign(b, o, { cfg: Object.assign(b.cfg, o && o.cfg) }); }
try { const t = localStorage.getItem(CLE); if (t) charge(JSON.parse(t)); } catch (e) { console.warn(e); }
let pleinDit = false;
function garde() {
  try { localStorage.setItem(CLE, JSON.stringify(S)); }
  catch (e) { if (!pleinDit) { pleinDit = true; toast('Impossible d\'enregistrer ta progression sur ce téléphone. Libère un peu de place.'); } }
}
/* Une journée commence à 4 h du matin. Les jours sont des numéros, sans fuseau. */
function jour(t = Date.now()) { const d = new Date(t - 4 * 36e5); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
const dateJ = j => new Date(j * 864e5).toISOString().slice(0, 10);
function note(i, n) { const k = dateJ(jour()); const l = S.log[k] = S.log[k] || [0, 0, 0]; l[i] += n; }

/* ---------- données ---------- */
const MOTS = D.words.map((w, id) => ({ id: String(id), k: w[0], ru: w[1], fr: w[2], w: w[3], p: w[4], i: w[5], par: w[6], xr: w[7], xf: w[8], f: w[9] }));
const parSem = {}; MOTS.forEach(m => (parSem[m.w] = parSem[m.w] || []).push(m));
const SEM = D.weeks, NSEM = SEM.length;
function mot(id) { if (id[0] === 'x') { const x = S.x[id]; return x && { id, k: nu(x[0]), ru: x[0], fr: x[1], w: 0, p: '', i: '', par: '', xr: x[2] || '', xf: '', f: [] }; } return MOTS[id]; }
const GENRE = { m: 'masculin', f: 'féminin', n: 'neutre', pl: 'pluriel' }, ASPECT = { i: 'imperfectif, le film', p: 'perfectif, la photo', b: 'les deux aspects' };
const infoMot = m => m.p === 'n' ? GENRE[m.i] || '' : m.p === 'v' ? ASPECT[m.i] || '' : '';

/* ---------- mémoire : FSRS ---------- */
const srs = FSRS.fsrs({ request_retention: 0.9, enable_fuzz: true, enable_short_term: false, maximum_interval: 365 });
const dj = j => new Date(j * 864e5);
function carte(c) { return { due: dj(c[0]), stability: c[1], difficulty: c[2], elapsed_days: 0, scheduled_days: Math.max(0, c[0] - c[6]), learning_steps: 0, reps: c[3], lapses: c[4], state: c[5], last_review: dj(c[6]) }; }
function revoir(id, g, demain) {
  const j = jour(), k = S.c[id] ? carte(S.c[id]) : FSRS.createEmptyCard(dj(j));
  const n = srs.next(k, dj(j), g).card;
  let due = Math.round(+n.due / 864e5); if (demain || due <= j) due = j + 1;
  S.c[id] = [due, +n.stability.toFixed(3), +n.difficulty.toFixed(3), n.reps, n.lapses, n.state, j];
}
const force = id => { const c = S.c[id]; return c ? borne(srs.get_retrievability(carte(c), dj(jour()), false), 0, 1) : 0; };
const dus = () => { const j = jour(); return Object.keys(S.c).filter(id => S.c[id][0] <= j && mot(id)).sort((a, b) => force(a) - force(b)); };
const solides = () => Object.values(S.c).filter(c => c[1] >= 21).length;

/* ---------- voix ---------- */
const synth = window.speechSynthesis;
const voixRu = () => synth ? synth.getVoices().filter(v => /^ru/i.test(v.lang)) : [];
let dernierDit = '';
function dit(t, o = {}) {
  if (!synth) return Promise.resolve(false);
  synth.cancel(); dernierDit = t;
  return new Promise(ok => {
    const u = new SpeechSynthesisUtterance(nu(t).replace(/\([^)]*[a-zé][^)]*\)/g, '').replace(/[«»]/g, '').replace(/—/g, ' ')); u.lang = 'ru-RU';
    const vs = voixRu(), v = vs.find(x => x.voiceURI === S.cfg.voix) || (S.cfg.voix === '' && vs.length ? vs[Math.random() * vs.length | 0] : vs[0]);
    if (v) u.voice = v;
    u.rate = o.vit || S.cfg.vit;
    let fini = false; const fin = r => { if (!fini) { fini = true; clearTimeout(garde1); ok(r); } };
    const garde1 = setTimeout(() => fin(false), 2500 + t.length * 190 / u.rate);
    u.onend = () => fin(true); u.onerror = () => fin(false);
    dit.u = u; synth.speak(u);
  });
}
const pause = ms => new Promise(r => setTimeout(r, ms));
const tais = () => { if (synth) synth.cancel(); };
const Reco = window.SpeechRecognition || window.webkitSpeechRecognition;
let recoEnCours = null;
function entends() {
  return new Promise(ok => {
    let r; try { r = new Reco(); } catch (e) { return ok({ e: 'absent' }); }
    recoEnCours = r; r.lang = 'ru-RU'; r.interimResults = false; r.maxAlternatives = 3;
    let res = null, err = '';
    r.onresult = e => { res = [...e.results[0]].map(a => a.transcript); };
    r.onerror = e => { err = e.error; }; r.onend = () => { recoEnCours = null; ok(res ? { t: res } : { e: err || 'silence' }); };
    const t = setTimeout(() => { try { r.stop(); } catch (e) { } }, 12000); r.addEventListener('end', () => clearTimeout(t));
    try { r.start(); } catch (e) { ok({ e: 'absent' }); }
  });
}
let magneto = null;
async function enregistre() {
  const flux = await navigator.mediaDevices.getUserMedia({ audio: true });
  const m = new MediaRecorder(flux), bouts = []; m.ondataavailable = e => bouts.push(e.data);
  const fin = new Promise(ok => m.onstop = () => { flux.getTracks().forEach(t => t.stop()); magneto = null; ok(new Blob(bouts, { type: m.mimeType })); });
  m.start(); magneto = { stop: () => { if (m.state !== 'inactive') m.stop(); return fin; }, fin };
  return magneto;
}
let lecteur = null;
function joue(blob) { if (lecteur) lecteur.pause(); const u = URL.createObjectURL(blob); lecteur = new Audio(u); lecteur.onended = () => URL.revokeObjectURL(u); lecteur.play().catch(() => toast('Ce téléphone refuse de lire cet enregistrement.')); }
/* capsules de voix : IndexedDB, elles restent sur l'appareil */
function base() { return new Promise((ok, ko) => { const r = indexedDB.open('degel', 1); r.onupgradeneeded = () => r.result.createObjectStore('voix', { keyPath: 'k' }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }); }
async function magasin(mode, f) { const b = await base(); return new Promise((ok, ko) => { const t = b.transaction('voix', mode), r = f(t.objectStore('voix')); t.oncomplete = () => { b.close(); ok(r.result); }; t.onerror = () => ko(t.error); }); }

/* ---------- petits sons ---------- */
let ac;
function bip(bon) {
  if (!S.cfg.son) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const t = ac.currentTime;
    if (!bon) return ton(185, t, .3, .06, 'sine');
    /* chaque bonne réponse joue la note suivante d'un air russe traditionnel */
    let p = S.mel | 0, k = 0; while (p >= AIRS[k].n.length) { p -= AIRS[k].n.length; k = (k + 1) % AIRS.length; if (!k) S.mel = p; }
    note1(AIRS[k].n[p], t); S.mel = (S.mel | 0) + 1; if (p === AIRS[k].n.length - 1) airFini = AIRS[k].t;
  } catch (e) { }
}
/* deux airs du domaine public, en numéros de notes MIDI */
const AIRS = [
  { t: 'Коробе́йники', n: [76, 71, 72, 74, 72, 71, 69, 69, 72, 76, 74, 72, 71, 72, 74, 76, 72, 69, 69, 74, 77, 81, 79, 77, 76, 72, 76, 74, 72, 71, 71, 72, 74, 76, 72, 69, 69] },
  { t: 'Во по́ле берёза стоя́ла', n: [69, 69, 69, 69, 67, 65, 65, 64, 62, 69, 69, 72, 69, 67, 67, 65, 65, 64, 62, 64, 65, 67, 65, 65, 64, 62, 64, 65, 67, 65, 65, 64, 62] }];
let airFini = '';
function ton(f, t, d, v, type) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02); }
function note1(n, t, v = .1) { const f = 440 * Math.pow(2, (n - 69) / 12); ton(f, t, .55, v, 'sine'); ton(f * 4, t, .12, v * .25, 'sine'); }
const audio = () => { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); return ac.currentTime; };
function fanfare() { if (!S.cfg.son) return; try { const t = audio(); [69, 72, 76, 81].forEach((n, i) => note1(n, t + i * .11, .09)); } catch (e) { } }
/* bruit filtré : la glace qui craque, ou un plongeon */
function bruit(d, f0, f1, v, q) { const t = audio(), n = ac.sampleRate * d | 0, b = ac.createBuffer(1, n, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2); const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.value = v; s.connect(f).connect(g).connect(ac.destination); s.start(t); }
function craque() { if (!S.cfg.son) return; try { bruit(.09, 2600, 900, .5, 1.5); setTimeout(() => bruit(.3, 900, 180, .5, 1), 70); } catch (e) { } }
function plouf() { if (!S.cfg.son) return; try { bruit(.45, 700, 160, .6, .8); } catch (e) { } }
const vibre = x => { if (navigator.vibrate) navigator.vibrate(x); };
/* éclats de glace, pour fêter une série */
function eclats(el) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight * .4, width: 0, height: 0 };
  for (let i = 0; i < 16; i++) { const e = document.createElement('i'), a = i / 16 * 6.283, d = 70 + Math.random() * 90; e.className = 'ecl'; e.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px`; document.body.append(e); if (!e.animate) { e.remove(); continue; } e.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d + 40}px) rotate(${i * 50}deg) scale(.3)`, opacity: 0 }], { duration: 750 + Math.random() * 300, easing: 'cubic-bezier(.1,.7,.4,1)' }).onfinish = () => e.remove(); }
}

/* ---------- icônes ---------- */
const TR = {
  son: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  jouer: '<path d="M12 3.500l7.500 4.300v8.400L12 20.500l-7.500-4.300V7.800z"/><path d="M10 9l5 3-5 3z"/>', jeu: '<path d="M12 3.500l7.500 4.300v8.400L12 20.500l-7.500-4.300V7.800z"/><path d="M10 9l5 3-5 3z"/>', auj: '<path d="M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 20c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M7 10.5a5 5 0 0 1 10 0M12 2.500v1.500M4.8 5.200l1.1 1.100M19.2 5.200l-1.1 1.1"/>',
  fleuve: '<path d="M8 3c-4 4 8 5 6 9s-9 4-6 9M14 3c-4 4 8 5 6 9s-9 4-6 9"/>', lire: '<path d="M12 6.500C10 5 7 4.5 3.5 4.700v13.800c3.5-.2 6.5.3 8.5 1.8 2-1.5 5-2 8.5-1.800V4.700C17 4.5 14 5 12 6.500zM12 6.500v13.8"/>',
  moi: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.500c1-4 4-6 7.5-6s6.5 2 7.5 6"/>', degel: '<path d="M12 3v18M4.2 7.500l15.6 9M19.8 7.500l-15.6 9"/>', mots: '<path d="M12 4v16M4 12h16"/>',
  histoire: '<path d="M4 6h16v12H4z"/><path d="M4 7l8 6 8-6"/>', regle: '<circle cx="8" cy="8" r="4.5"/><path d="M11.5 11.500L20 20M16.5 16.500l2-2"/>', voix: '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.500V21"/>',
  monde: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>', nuit: '<path d="M20 14.500A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.500z"/>', lettres: '<path d="M4 19L10 5h1.500L17.5 19M6.5 14.500h8.5"/>', feu: '<path d="M13 3L6 13.500h5L10.5 21 18 10h-5z"/>', bilan: '<path d="M5 20V11M12 20V4M19 20v-6"/>', oreille: '<path d="M7 9.500a5.5 5.5 0 0 1 11 0c0 4-3.5 4.5-3.5 7.500a3.5 3.5 0 0 1-6.5 1.500M10 10a2.5 2.5 0 0 1 5 0c0 1.5-1.5 2-1.5 3.5"/>', del: '<path d="M9 6h11v12H9l-6-6zM12.5 9.500l5 5M17.5 9.500l-5 5"/>', stop: '<path d="M7 7h10v10H7z"/>', suite: '<path d="M9 5l7 7-7 7"/>'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${TR[n] || ''}</svg>`;

/* ---------- affichage du russe ---------- */
const ACC = /([аеиоуыэюяАЕИОУЫЭЮЯ])\u0301/g;
const acc = s => S.cfg.acc ? esc(s).replace(ACC, '<span class="st">$1\u0301</span>') : esc(nu(s));
const JETON = /[А-Яа-яЁё\u0301\-]+/g;
const taps = s => { let o = '', i = 0; for (const m of s.matchAll(JETON)) { o += esc(s.slice(i, m.index)) + `<span class="w" data-w="${esc(m[0])}">${acc(m[0])}</span>`; i = m.index + m[0].length; } return o + esc(s.slice(i)); };
/* le russe au milieu d'une explication française : visible et écoutable */
const mixte = s => esc(s).replace(/(-?)([А-Яа-яЁё\u0301][А-Яа-яЁё\u0301\-]*(?:[ ,]+(?=[А-Яа-яЁё])[А-Яа-яЁё\u0301\-]+)*)/g, (t, a, r) => a || nu(r).length < 2 ? `<b class="r">${a}${acc(r)}</b>` : `<b class="r w" data-dit="${r}">${acc(r)}</b>`);
const SONS = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'ié', ё: 'io', ж: 'j', з: 'z', и: 'i', й: 'ï', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'ou', ф: 'f', х: 'kh', ц: 'ts', ч: 'tch', ш: 'ch', щ: 'chtch', ъ: '', ы: 'y', ь: 'ʼ', э: 'è', ю: 'iou', я: 'ia' };
/* béquille de lecture des deux premières semaines */
function pron(s) {
  return s.toLowerCase().split(' ').map(m => { const mono = (nu(m).match(/[аеёиоуыэюя]/g) || []).length < 2; let o = ''; for (let i = 0; i < m.length; i++) { const c = m[i]; if (c === '\u0301') continue; const t = m[i + 1] === '\u0301'; o += c === 'о' && !t && !mono ? 'a' : (c === 'в' && i === m.length - 1) ? 'f' : (SONS[c] ?? c); if (t) o += '\u0301'; } return o.replace(/é\u0301/g, 'é'); }).join(' ');
}
const btnSon = (t, c = 'p') => `<button class="son ${c}" data-dit="${esc(t)}" aria-label="Écouter">${ic('son')}</button>`;

function toast(t) { $('#toast')?.remove(); const e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); e.textContent = t; document.body.append(e); setTimeout(() => e.remove(), 4200); }
function fermePop() { $('#pop')?.remove(); $$('.w.on').forEach(e => e.classList.remove('on')); }
function pop(h) { fermePop(); const e = document.createElement('div'); e.id = 'pop'; e.setAttribute('role', 'dialog'); e.innerHTML = h; document.body.append(e); }
function popMot(form) {
  const f = nu(form).toLowerCase().replace(/^-|-$/g, ''), v = D.look[f];
  pop(`<div class="rg"><h2 class="ru">${acc(form)}</h2><button class="x" data-ferme aria-label="Fermer">${ic('x')}</button></div>` + (v ? `<p>${v[0] && nu(v[0]).toLowerCase() !== f ? `<b class="ru">${esc(v[0])}</b> : ` : ''}${esc(v[1])}</p>${v[2] ? `<p class="s">${esc(v[2])}</p>` : ''}` : '<p class="s">Pas de définition ici. Essaie dans l\'onglet Lire.</p>'));
}
document.addEventListener('click', e => {
  const s = e.target.closest('[data-dit]'); if (s) { dit(s.dataset.dit, s.dataset.lent ? { vit: .6 } : {}); return; }
  const w = e.target.closest('.w[data-w]'); if (w) { dit(w.dataset.w); popMot(w.dataset.w); w.classList.add('on'); return; }
  if (e.target.closest('[data-ferme]') || ($('#pop') && !e.target.closest('#pop'))) fermePop();
});

/* ---------- écran de séance ---------- */
const QUITTE = Symbol('quitte');
const Flux = {
  ouvert: false, rejette: null, vif: 0,
  async lance(f) {
    if (this.ouvert) return false;
    this.ouvert = true; this.coupe = false; this.etape = this.choix = null; serie = 0; fermePop();
    const e = document.createElement('div'); e.id = 'flow'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true');
    e.innerHTML = `<div class="fh"><button data-quitte aria-label="Quitter">${ic('x')}</button><div class="pr"><i style="width:0"></i></div><span></span></div><div class="fb"><div></div></div><div class="ff"></div>`;
    document.body.append(e); $('#app').inert = $('#nav').inert = true; history.pushState({ flux: 1 }, '');
    $('[data-quitte]', e).onclick = () => this.quitte();
    this.vif = Date.now(); const touche = () => this.vif = Date.now(); e.addEventListener('pointerdown', touche); 
    const h = setInterval(() => { if (!document.hidden && (Date.now() - this.vif < 9e4 || this.actif)) { note(0, 5); garde(); } }, 5000);
    let ok = true;
    try { await f(); } catch (x) { ok = false; if (x !== QUITTE) { console.error(x); toast('Un problème est survenu. Tes mots et tes étapes finies sont gardés.'); } }
    clearInterval(h); tais(); if (magneto) magneto.stop(); if (recoEnCours) recoEnCours.abort(); if (lecteur) lecteur.pause(); this.actif = false;
    fermePop(); e.remove(); $('#app').inert = $('#nav').inert = false; this.ouvert = false; this.rejette = null; garde();
    if (history.state && history.state.flux) { this.retourne = Date.now(); history.back(); }
    return ok;
  },
  quitte() { this.coupe = true; const r = this.rejette; this.rejette = null; if (r) { this.coupe = false; r(QUITTE); } },
  prog(x) { const i = $('#flow .pr i'); if (i) i.style.width = borne(x * 100, 0, 100) + '%'; },
  montre(h, pied = '') { fermePop(); $('#flow .fb>div').innerHTML = h; $('#flow .ff').innerHTML = pied; $('#flow .fb').scrollTop = 0; },
  /* attend une valeur ; quitter la séance rejette l'attente */
  attend(f) { return new Promise((ok, ko) => { if (this.coupe) { this.coupe = false; return ko(QUITTE); } this.rejette = ko; f(v => { if (this.rejette === ko) this.rejette = null; ok(v); }); }); },
  /* un toucher ne sert qu'une fois (e.pris) : sans cela, celui qui ferme un écran répondrait aussi au suivant en remontant dans la page */
  clic(zone = '#flow') { return this.attend(ok => { const z = $(zone); const h = e => { const b = e.target.closest('[data-v]'); if (b && !b.disabled && !e.pris) { e.pris = true; z.removeEventListener('click', h); ok(b.dataset.v); } }; z.addEventListener('click', h); }); },
  /* comme clic, mais rend null au bout de ms millisecondes (0 : pas de limite) */
  clicAvant(ms, zone = '#flow') { return this.attend(ok => { const z = $(zone); let t = 0; const fin = v => { clearTimeout(t); z.removeEventListener('click', h); ok(v); }, h = e => { const b = e.target.closest('[data-v]'); if (b && !b.disabled && !e.pris) { e.pris = true; fin(b.dataset.v); } }; z.addEventListener('click', h); if (ms) t = setTimeout(() => fin(null), ms); }); }
};
window.addEventListener('popstate', () => { if (Flux.retourne && Date.now() - Flux.retourne < 700) { Flux.retourne = 0; return; } if (Flux.ouvert) Flux.quitte(); });
const bouton = (t, v = 'ok', c = '') => `<button class="btn ${c}" data-v="${v}">${t}</button>`;
const suivant = async (t = 'Continuer') => { $('#flow .ff').innerHTML = bouton(t); await Flux.clic(); };

/* retour après une réponse : ce qui est juste, et pourquoi */
let serie = 0;
const BRAVOS = [['Да!', 'Oui !'], ['Ве́рно!', 'Juste !'], ['То́чно!', 'Exactement !'], ['Отли́чно!', 'Excellent !'], ['Молоде́ц!', 'Bravo !'], ['Пра́вильно!', 'Correct !'], ['Здо́рово!', 'Génial !'], ['Так держа́ть!', 'Continue comme ça !']];
const ENCORE = [['Почти́!', 'Presque !'], ['Не совсе́м.', 'Pas tout à fait.'], ['Ничего́!', 'Pas grave !']];
async function retour(bon, h) {
  bip(bon); vibre(bon ? 12 : [20, 50, 20]); serie = bon ? serie + 1 : 0; if (bon && serie % 5 === 0) eclats();
  const x = pige(bon ? BRAVOS : ENCORE, 1)[0], air = airFini; airFini = ''; if (air) h = (h || '') + `<p class="s">Tes bonnes réponses viennent de jouer « <b class="ru">${acc(air)}</b> », un air russe traditionnel.</p>`;
  $('#flow .ff').innerHTML = `<div class="ret ${bon ? '' : 'ko'}" role="status"><h3><span class="ru">${acc(x[0])}</span> <span class="s">${x[1]}${bon && serie > 2 ? ' ' + serie + ' d\'affilée' : ''}</span></h3>${h ? `<div>${h}</div>` : ''}</div>${bouton('Continuer')}`;
  await Flux.clic();
}

/* choix parmi plusieurs réponses ; o : [{h, ok}] */
async function choix({ cons, h = '', o, ru, ret, dire, col }) {
  o = melange(o);
  Flux.montre(`<p class="cons">${cons}</p><div class="mil">${h}<div class="ops ${col ? 'c2' : ''}">${o.map((x, i) => `<button class="op ${ru ? 'ru' : ''}" data-v="${i}">${x.h}</button>`).join('')}</div></div>`);
  if (dire) dit(dire);
  const v = +await Flux.clic(), bon = !!o[v].ok;
  $$('#flow .op').forEach((b, i) => { b.disabled = true; if (o[i].ok) b.classList.add('bon'); else if (i === v) b.classList.add('non'); });
  await retour(bon, typeof ret === 'function' ? ret(o[v]) : ret);
  return bon;
}

/* lettres ou mots à remettre en ordre */
async function tuiles({ cons, h = '', but, mots, plus = [], ret, dire }) {
  const pieces = melange([...but, ...plus].map((t, i) => ({ t, i }))), mis = []; const sep = mots ? ' ' : '';
  const voir = () => { $('#flow .case').innerHTML = mis.map(i => acc(pieces[i].t)).join(sep) || '&nbsp;'; $$('#flow .tl').forEach((b, i) => { b.classList.toggle('u', mis.includes(i)); b.tabIndex = mis.includes(i) ? -1 : 0; }); $('#flow [data-v=ok]').disabled = mots ? !mis.length : mis.length < but.length; $('#flow [data-v=del]').disabled = !mis.length; };
  Flux.montre(`<p class="cons">${cons}</p><div class="mil">${h}<div class="case ru" aria-live="polite" ${mots ? 'style="font-size:22px"' : ''}></div><div class="tls">${pieces.map((p, i) => `<button class="tl ru" data-v="t${i}">${p.t === ' ' ? '␣' : acc(p.t)}</button>`).join('')}</div></div>`,
    `<div style="display:grid;grid-template-columns:64px 1fr;gap:10px"><button class="btn b2" data-v="del" aria-label="Effacer">${ic('del')}</button>${bouton('Vérifier')}</div>`);
  voir(); if (dire) dit(dire);
  for (;;) {
    const v = await Flux.clic();
    if (v === 'del') mis.pop(); else if (v === 'ok') break; else { const i = +v.slice(1); if (!mis.includes(i)) mis.push(i); if (!mots && mis.length === but.length && !plus.length) { voir(); if (cle(mis.map(i => pieces[i].t).join('')) === cle(but.join(''))) break; } }
    voir();
  }
  const rep = mis.map(i => pieces[i].t).join(sep), bon = cle(rep) === cle(but.join(sep));
  $$('#flow .tl').forEach(b => b.disabled = true); if (!bon) $('#flow .case').classList.add('ko');
  await retour(bon, (bon ? '' : `<p class="ru" style="font-size:20px">${acc(but.join(sep))}</p>`) + (ret || ''));
  return bon;
}

/* écriture au clavier russe intégré, ou au clavier du téléphone s'il est physique */
const TOUCHES = ['йцукенгшщзхъ', 'фывапролджэ', 'ячсмитьбюё'];
async function ecris({ cons, h = '', but, ret, autre }) {
  let t = '', aide = 0; const vrai = nu(but), esp = /[ -]/.test(vrai);
  Flux.montre(`<p class="cons">${cons}</p><div class="mil">${h}<div class="case ru" aria-live="polite"></div><p class="s" id="ind" style="text-align:center;min-height:21px"></p></div>`,
    `<div class="kb">${TOUCHES.map((l, i) => `<div>${[...l].map(c => `<button data-v="k${c}">${c}</button>`).join('')}${i === 2 ? `<button class="l" data-v="del" aria-label="Effacer">${ic('del')}</button>` : ''}</div>`).join('')}${esp ? '<div><button class="l" style="max-width:none" data-v="k ">espace</button></div>' : ''}</div><div style="display:grid;grid-template-columns:1fr 1.6fr;gap:10px">${bouton('Une lettre', 'aide', 'b2')}${bouton('Vérifier')}</div>`);
  const phys = e => { const c = e.key.toLowerCase(); if (/^[а-яё \-]$/.test(c)) { e.preventDefault(); $(`#flow [data-v="k${c}"]`)?.click(); } else if (c === 'backspace') $('#flow [data-v=del]')?.click(); else if (c === 'enter') { e.preventDefault(); $('#flow [data-v=ok]')?.click(); } };
  document.addEventListener('keydown', phys);
  const net = s => s.toLowerCase().replace(/ё/g, 'е').replace(/-/g, ' ').trim();
  try {
    for (;;) {
      $('#flow .case').textContent = t || '\u00a0';
      const v = await Flux.clic();
      if (v === 'del') t = t.slice(0, -1);
      else if (v[0] === 'k') { if (t.length < vrai.length + 6) t += v.slice(1); }
      else if (v === 'aide') { let n = 0; while (n < t.length && net(t[n] + '|') === net(vrai[n] + '|')) n++; t = vrai.slice(0, n + 1).toLowerCase(); aide++; }
      else if (t.trim()) { if (net(t) !== net(vrai) && autre && autre(net(t))) { $('#ind').textContent = 'C\'est un synonyme possible. Ici, je cherche : ' + vrai[0].toLowerCase() + '…'; t = ''; continue; } break; }
    }
  } finally { document.removeEventListener('keydown', phys); }
  const bon = net(t) === net(vrai) && aide <= Math.floor(vrai.length / 3);
  if (net(t) !== net(vrai)) $('#flow .case').classList.add('ko');
  await retour(bon, (net(t) === net(vrai) ? (aide ? `<p>Avec ${pluriel(aide, 'lettre')} d'aide.</p>` : '') : `<p class="ru" style="font-size:22px">${acc(but)}</p>`) + (ret || ''));
  return bon ? (aide ? 2 : 3) : 1;
}
