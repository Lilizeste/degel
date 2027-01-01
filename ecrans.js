'use strict';
/* Les pages : Aujourd'hui, Fleuve, Lire, Moi, et l'accueil. */
const VERSION = '1.1.1';
const app = $('#app');
const theme = () => { const n = S.cfg.th === 'n' || (S.cfg.th === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.dataset.t = n ? 'n' : 'j'; $('meta[name=theme-color]').content = n ? '#0b1a21' : '#f3f6f7'; };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { theme(); rend(); });
const ONGLETS = [['auj', 'Aujourd\'hui'], ['fleuve', 'Fleuve'], ['jouer', 'Jouer'], ['lire', 'Lire'], ['moi', 'Moi']];
let page = '';
function rend() {
  if (Flux.ouvert) return;
  fermePop(); theme(); if (S.pret) reveil();
  const [p, a] = (location.hash.slice(1) || 'auj').split('/'); const neuf = page !== location.hash; page = location.hash;
  Riviere.stop();
  $('#nav').innerHTML = S.pret ? '<div>' + ONGLETS.map(([k, t]) => `<a href="#${k}" class="${p === k || (k === 'fleuve' && p === 'sem') || (k === 'auj' && p === 'monde') ? 'on' : ''}" ${p === k ? 'aria-current="page"' : ''}>${ic(k)}${t}</a>`).join('') + '</div>' : ''; $('#nav').hidden = !S.pret;
  if (!S.pret) return accueil();
  ({ auj, fleuve, jouer, lire, moi, monde: pageMonde, sem: () => semaine(+a) }[p] || auj)();
  if (neuf) scrollTo(0, 0);
}
addEventListener('hashchange', rend);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !Flux.ouvert && S.pret && page.slice(1, 5) !== 'lire') { reveil(); if (page === '' || page === '#auj') rend(); } });

/* ---------- la rivière ---------- */
const Riviere = {
  id: 0, floes: [], vu: {},
  stop() { cancelAnimationFrame(this.id); this.id = 0; this.cv = null; },
  mots() { const s = (parSem[S.w] || []), a = s.filter(m => S.c[m.id]).sort((x, y) => S.c[y.id][6] - S.c[x.id][6]); const r = Object.keys(S.c).filter(id => mot(id) && mot(id).w !== S.w).sort((x, y) => force(x) - force(y)).slice(0, 24); const l = [...a.slice(-24), ...r.map(mot)].slice(0, Math.max(a.length ? 12 : 0, Math.min(20, a.length + 6))); return l.filter(m => nu(m.ru).length < 13); },
  lance(cv) {
    this.stop(); this.cv = cv; const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); this.W = r.width; this.H = r.height; cv.width = this.W * dpr; cv.height = this.H * dpr; this.g = cv.getContext('2d'); this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.h0 = Math.max(144, Math.round(this.H * .36));
    /* glaçons : cellules de Voronoï régularisées, toujours les mêmes pour une semaine donnée */
    let g = S.w * 7919; const al = () => (g = (g * 16807 + 11) % 2147483647) / 2147483647, cols = this.W > 700 ? 7 : 4, rangs = 6, N = cols * rangs;
    let pts = Array.from({ length: N }, (_, i) => [((i % cols) + .5 + (al() - .5) * .75 + (Math.floor(i / cols) % 2 ? .22 : -.22)) / cols, (Math.floor(i / cols) + .5 + (al() - .5) * .6) / rangs]);
    const v = d3.Delaunay.from(pts).voronoi([-.12, 0, 1.12, 1]); const l = this.mots(), places = [...Array(N).keys()].sort((a, b) => ((a * 13 + S.w * 5) % N) - ((b * 13 + S.w * 5) % N)).filter(i => { const c = i % cols, r = Math.floor(i / cols); return r > 0 && r < rangs - 1 && (cols < 5 || c < cols); });
    const qui = {}; l.forEach((m, k) => { if (k < places.length) qui[places[k]] = m; });
    this.floes = pts.map((p, i) => { const m = qui[i], f = m ? force(m.id) : 0, but = m ? .25 + .75 * f : 0; return { p, poly: v.cellPolygon(i), m, but, t: m ? (this.vu[m.id] ?? 0) : 0, ph: al() * 6.3 }; });
    this.floes.forEach(f => { if (f.m) this.vu[f.m.id] = f.but; });
    this.calme = matchMedia('(prefers-reduced-motion: reduce)').matches; if (this.calme) this.floes.forEach(f => f.t = f.but);
    this.nuit = document.documentElement.dataset.t === 'n'; this.mois = (S.w - 1) / 47; let av = 0;
    const tour = t => { if (this.cv !== cv) return; if (!document.hidden && t - av > 32) { av = t; this.dessine(t / 1000); } if (!this.calme) this.id = requestAnimationFrame(tour); };
    this.dessine(0); if (!this.calme) this.id = requestAnimationFrame(tour);
    document.fonts && document.fonts.load('500 14px Texte', 'лёд').then(() => { if (this.cv === cv) this.dessine(performance.now() / 1000); });
    cv.onclick = e => { const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; const f = this.floes.filter(f => f.m).map(f => { const [a, c] = this.proj(f.p); return [Math.hypot(a - x, (c - y) * 1.4), f]; }).sort((a, b) => a[0] - b[0])[0]; if (!f || f[0] >= 60) { const g = this.floes.filter(f => !f.m).map(f => { const [a, c] = this.proj(f.p); return [Math.hypot(a - x, (c - y) * 1.4), f]; }).sort((a, b) => a[0] - b[0])[0]; if (g && y > this.h0) { g[1].coup = performance.now(); craque(); vibre(8); if (this.calme) this.dessine(0); } } if (f && f[0] < 60) { e.stopPropagation(); dit(f[1].m.ru); const c = S.c[f[1].m.id]; pop(`<div class="rg"><h2 class="ru">${acc(f[1].m.ru)}</h2><button class="x" data-ferme aria-label="Fermer">${ic('x')}</button></div><p>${esc(f[1].m.fr)}</p><p class="s">${c[1] >= 21 ? 'Bien libre : tu devrais t\'en souvenir longtemps.' : 'Encore fragile.'} Retour ${c[0] <= jour() ? 'aujourd\'hui' : 'dans ' + pluriel(c[0] - jour(), 'jour')}.</p>`); } };
  },
  proj([x, y]) { const q = Math.pow(borne(y, 0, 1), 1.25); return [this.W / 2 + (x - .5) * this.W * (.78 + .5 * q), this.h0 + q * (this.H - this.h0)]; },
  mel(a, b, t) { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t))})`; },
  saison(c) { const t = this.mois * (c.length - 1), i = Math.min(c.length - 2, Math.floor(t)); return this.mel(c[i], c[i + 1], t - i); },
  dessine(t) {
    const { g, W, H, h0, nuit } = this;
    const haut = nuit ? this.saison(['#0c1f2e', '#12303a', '#1a2f42']) : this.saison(['#b9d3e2', '#bfe0e4', '#a9d8e6']), bas = nuit ? this.saison(['#2b4a63', '#3c6a70', '#8a5a45']) : this.saison(['#f6dfd3', '#f3efd2', '#ffdf9e']);
    let d = g.createLinearGradient(0, 0, 0, h0); d.addColorStop(0, haut); d.addColorStop(1, bas); g.fillStyle = d; g.fillRect(0, 0, W, h0 + 2);
    /* soleil bas, puis deux lignes de rive */
    g.fillStyle = nuit ? '#f3e7c4' : '#fff6d8'; g.beginPath(); g.arc(W * .78, h0 - 34 - 26 * this.mois, nuit ? 11 : 17, 0, 7); g.fill();
    const col1 = nuit ? '#1f4350' : this.saison(['#a9c0cc', '#9fc0a8', '#c9b979']), col2 = nuit ? '#12303a' : this.saison(['#6f8e9c', '#5d8f74', '#8e9150']);
    const rive = (c, b, a, k) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h0 + 2); for (let x = 0; x <= W; x += 8) g.lineTo(x, h0 - b - a * Math.sin(x / k + S.w) - a * .5 * Math.sin(x / k * 2.7)); g.lineTo(W, h0 + 2); g.fill(); };
    rive(col1, 16, 7, 70); rive(col2, 6, 3, 44);
    /* un village : clocher à bulbe et bouleaux */
    const X = W * .2; g.fillStyle = nuit ? '#0c232b' : this.saison(['#4c6b7a', '#3f6d5c', '#6b6a38']); g.fillRect(X - 9, h0 - 28, 18, 24); g.fillRect(X - 3.5, h0 - 38, 7, 12); g.beginPath(); g.moveTo(X, h0 - 58); g.bezierCurveTo(X + 1, h0 - 50, X + 9, h0 - 49, X + 6, h0 - 42); g.quadraticCurveTo(X + 4, h0 - 38, X, h0 - 38); g.quadraticCurveTo(X - 4, h0 - 38, X - 6, h0 - 42); g.bezierCurveTo(X - 9, h0 - 49, X - 1, h0 - 50, X, h0 - 58); g.fill(); g.fillRect(X - .6, h0 - 66, 1.2, 9); g.fillRect(X - 3, h0 - 63, 6, 1.2); g.fillRect(X + 14, h0 - 15, 16, 10); g.beginPath(); g.moveTo(X + 12, h0 - 14); g.lineTo(X + 22, h0 - 23); g.lineTo(X + 32, h0 - 14); g.fill();
    if (nuit) { g.fillStyle = '#f6bd16'; g.fillRect(X + 20, h0 - 12, 3, 3); }
    for (let i = 0; i < 7; i++) { const x = W * (.44 + i * .032 + (i % 3) * .008), h = 20 + (i * 7) % 12; g.fillStyle = nuit ? '#5d7a83' : '#eef2f0'; g.fillRect(x, h0 - 6 - h, 1.6, h); g.fillStyle = nuit ? '#1f4a4c' : this.saison(['#b7c6cb', '#86b46a', '#dcae35']); g.beginPath(); g.ellipse(x + 1, h0 - 8 - h * .8, 4.5, h * .46, 0, 0, 7); g.fill(); }
    /* l'eau */
    d = g.createLinearGradient(0, h0, 0, H); d.addColorStop(0, nuit ? '#1d5160' : '#3d8391'); d.addColorStop(.35, nuit ? '#0d3a47' : '#17606f'); d.addColorStop(1, nuit ? '#072833' : '#0a4453'); g.fillStyle = d; g.fillRect(0, h0, W, H - h0);
    g.strokeStyle = '#ffffff24'; g.lineWidth = 1.2; for (let i = 0; i < 20; i++) { const q = i / 20, y = h0 + 6 + q * q * (H - h0), x = ((i * 137 + t * (6 + 16 * q)) % (W + 80)) - 40, l = 12 + 34 * q; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 2.5, x + l, y); g.stroke(); }
    /* la glace */
    for (const f of this.floes) {
      if (f.t < f.but) f.t = Math.min(f.but, f.t + .012);
      const k = f.m ? 1 - f.t : 1, ch = f.coup ? (performance.now() - f.coup) / 1000 : 9, r = .955 * k * (ch < 2 ? 1 - .22 * Math.exp(-ch * 3) * Math.cos(ch * 14) : 1), bx = Math.sin(t * .5 + f.ph) * .0035, by = Math.cos(t * .4 + f.ph) * .003;
      if (r > .06) {
        const P = f.poly.slice(0, -1).map(([x, y]) => this.proj([f.p[0] + bx + (x - f.p[0]) * r, f.p[1] + by + (y - f.p[1]) * r])), ep = 3 + 5 * f.p[1];
        const chemin = dy => { g.beginPath(); P.forEach((p, i) => { const n = P[(i + 1) % P.length], a = [(p[0] * 3 + n[0]) / 4, (p[1] * 3 + n[1]) / 4 + dy], b = [(p[0] + n[0] * 3) / 4, (p[1] + n[1] * 3) / 4 + dy]; if (!i) g.moveTo(...a); g.lineTo(...b); const n2 = P[(i + 2) % P.length]; g.quadraticCurveTo(n[0], n[1] + dy, (n[0] * 3 + n2[0]) / 4, (n[1] * 3 + n2[1]) / 4 + dy); }); g.closePath(); };
        chemin(ep); g.fillStyle = nuit ? '#4f8593' : '#8fc0cc'; g.fill(); chemin(0); const cl = (Math.sin(f.ph * 3) + 1) / 2; g.fillStyle = nuit ? this.mel('#a9c8d2', '#c3dbe2', cl) : this.mel('#e3eff3', '#fbfdfd', cl); g.fill();
      }
    }
    /* les mots qui flottent, écartés quand ils se touchent */
    const pris = [];
    for (const f of this.floes) {
      if (!f.m || f.t <= .12) continue;
      const larg = this.W / (this.W > 700 ? 7 : 4) * 1.1, q = nu(f.m.ru); if (f.cache) continue; let [x, y] = this.proj([f.p[0] + Math.sin(t * .5 + f.ph) * .0035, f.p[1] + Math.cos(t * .4 + f.ph) * .003]), px = 13 + 6 * f.p[1];
      g.font = `600 ${px}px Texte,serif`; let w = g.measureText(q).width; if (w > larg) { px = Math.max(12, px * larg / w); g.font = `600 ${px}px Texte,serif`; w = g.measureText(q).width; }
      x = borne(x, w / 2 + 8, W - w / 2 - 8);
      if (f.dy === undefined) { f.cache = true; for (const s of [0, 1, -1, 2, -2]) { const Y = y + s * (px + 3); if (Y > h0 + 12 && Y < H - 78 && !pris.some(p => Math.abs(p[0] - x) < (p[2] + w) / 2 + 7 && Math.abs(p[1] - Y) < px + 4)) { f.dy = s * (px + 3); f.cache = false; break; } } }
      if (f.cache) continue;
      y += f.dy; pris.push([x, y, w]);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha = borne((f.t - .12) * 2.5, 0, 1); g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = nuit ? '#072833' : '#0a4453'; g.strokeText(q, x, y); g.fillStyle = '#fff'; g.fillText(q, x, y); g.globalAlpha = 1;
    }
  }
};

/* ---------- aujourd'hui ---------- */
function auj() {
  const W = SEM[S.w - 1], M = MOIS[Math.floor((S.w - 1) / 4)], l = etapes(), p = prochaine(), f = finie(), reste = l.filter(e => !S.fait.includes(e)).reduce((a, e) => a + ETAPES[e].m(), 0), nb = Object.keys(S.c).length;
  app.innerHTML = `<section class="hero"><canvas role="img" aria-label="La rivière : ${pluriel(nb, 'mot')} dégelé${nb > 1 ? 's' : ''}"></canvas><div class="tt"><h1 class="ru">${acc(M[0])}</h1><p class="s">Semaine ${S.w} sur ${NSEM}, ${S.d > 6 ? 'le fleuve continue' : S.d === 6 ? 'bilan' : 'jour ' + S.d + ' sur 5'}</p></div><div class="deg"><span>${nb ? `${pluriel(nb, 'mot')} dégelé${nb > 1 ? 's' : ''}` : 'Tout est encore pris dans la glace'}</span></div></section>
  <div class="pg"><section class="suite">${p && !(f && ETAPES[p].libre) ? `<h2>${ETAPES[p].t}</h2><p class="s" style="margin:4px 0 14px">${mixte(ETAPES[p].s())}. Encore ${reste} minutes environ aujourd'hui.</p>${S.d === 1 && !S.fait.length ? `<p class="acr">${esc(TEASE[S.w - 1])}</p>` : ''}<button class="btn" data-e="${p}">${S.fait.length ? 'Continuer' : 'Commencer la journée'}</button>` : `<h2>${S.w === NSEM && S.d >= 6 ? 'Tu es à la mer.' : 'Journée faite.'}</h2><p class="s" style="margin:4px 0 14px">${p ? 'Il reste, si tu veux : ' + ETAPES[p].t.toLowerCase() + '.' : 'La suite t\'attend demain. Dors bien : c\'est là que ça se fixe.'}</p>${p ? `<button class="btn" data-e="${p}">${ETAPES[p].t}</button>` : ''}${S.d > 6 ? '' : `<button class="lien" data-plus>Prendre de l'avance</button>`}`}</section>
  <div class="etapes">${l.map(e => `<button data-e="${e}" class="${S.fait.includes(e) ? 'ok' : e === p ? 'now' : ''}"><span class="mk">${ic(S.fait.includes(e) ? 'ok' : e)}</span><span><h3>${ETAPES[e].t}</h3><span class="s">${mixte(ETAPES[e].s())}</span></span><span class="s">${S.fait.includes(e) ? 'fait' : ETAPES[e].m() + ' min'}</span></button>`).join('')}</div>
  <h2 class="sec">Peu de temps ?</h2><div class="gr2"><button class="tu" data-et>${ic('feu')}<h3>Étincelle</h3><span class="s">Cinq minutes, et la journée compte.</span></button><button class="tu" data-or>${ic('oreille')}<h3>Oreille</h3><span class="s">Accent tonique et sons jumeaux.</span></button></div>
  ${sauveDit()}</div>`;
  $$('[data-e]', app).forEach(b => b.onclick = () => fais(b.dataset.e));
  const pl = $('[data-plus]', app); if (pl) pl.onclick = () => { avance(); rend(); scrollTo(0, 0); };
  $('[data-et]').onclick = etincelle; $('[data-or]').onclick = async () => { await Flux.lance(async () => { await oreille(); await oreille(); await bravo('Oreille aiguisée', 'Un peu chaque jour vaut mieux qu\'une longue séance.'); }); rend(); };
  Riviere.lance($('.hero canvas'));
}
const sauveDit = () => { const j = S.sauve || 0; return Object.keys(S.c).length > 60 && jour() - j > 21 ? `<p class="s" style="margin-top:24px">Ta progression n'existe que sur ce téléphone. <a href="#moi" onclick="setTimeout(()=>document.getElementById('sauv').scrollIntoView(),80)">Fais une sauvegarde</a>.</p>` : ''; };

/* ---------- fleuve ---------- */
const partSem = w => { const l = parSem[w] || []; return l.length ? l.filter(m => S.c[m.id]).length / l.length : 0; };
function fleuve() {
  app.innerHTML = `<div class="pg"><div class="top"><h1>De la source à la Caspienne</h1><p class="s" style="margin-top:8px">Quarante-huit épisodes, ${MOTS.length.toLocaleString('fr')} mots. Anna descend la Volga avec les douze lettres de sa grand-mère. Tu avances à ton rythme.</p></div><div class="fl">${MOIS.map((m, i) => `<div class="mois"><h2 class="ru">${acc(m[0])}</h2><span class="s">${m[1]}</span></div><p class="s">${m[2]}</p>${SEM.slice(i * 4, i * 4 + 4).map(w => `<button class="sm ${w.n === S.w ? 'ici' : ''}" data-s="${w.n}"><span class="g"><i style="height:${partSem(w.n) * 100}%"></i><b>${w.n}</b></span><span><h3>${esc(w.fr)}</h3><span class="s">${mixte(w.gt)}</span></span>${ic('suite')}</button>`).join('')}`).join('')}</div></div>`;
  $$('[data-s]').forEach(b => b.onclick = () => location.hash = '#sem/' + b.dataset.s);
}
function semaine(n) {
  const W = SEM[n - 1]; if (!W) return fleuve();
  const l = parSem[n] || [], loin = n > S.w;
  app.innerHTML = `<div class="pg"><div class="top"><a class="lien" href="#fleuve">Retour au fleuve</a><h1 class="ru">${acc(W.ru)}</h1><p class="s">Semaine ${n}, ${esc(W.fr)}</p></div>
  <div class="gr2"><button class="tu" data-a="lec">${ic('regle')}<h3>La leçon</h3><span class="s">${mixte(W.gt)}</span></button><button class="tu" data-a="epi">${ic('histoire')}<h3>L'épisode</h3><span class="s">${esc(W.et[1])}${loin ? ' (en avance sur l\'histoire)' : ''}</span></button><button class="tu" data-a="exo">${ic('regle')}<h3>Les exercices</h3><span class="s">${W.s.length} phrases à compléter</span></button><button class="tu" data-a="omb">${ic('voix')}<h3>Répéter</h3><span class="s">Dans l'ombre de la voix</span></button></div>
  <h2 class="sec">Les ${l.length} mots</h2><div>${l.map(m => `<div class="ligne">${btnSon(m.ru)}<div><p class="ru t">${acc(m.ru)}</p><p class="fr" style="margin:0">${esc(m.fr)}${infoMot(m) ? `, <span class="s">${infoMot(m)}</span>` : ''}</p></div></div>`).join('')}</div>
  <p style="margin:24px 0">${n === S.w ? 'Tu es ici.' : ''}</p>${n !== S.w ? `<button class="btn b2" data-a="aller">Reprendre le parcours à cette semaine</button><p class="s" style="margin-top:10px">Tes mots appris restent en mémoire.${n > S.w ? ' Les mots des semaines sautées ne te seront pas demandés.' : ''}</p>` : ''}</div>`;
  const F = { lec: async () => { Flux.montre(lecon(W)); await suivant('Terminer'); }, epi: () => lisEpisode(W), exo: async () => { let k = 0; for (let i = 0; i < W.s.length; i++) { await exo(n, i); Flux.prog(++k / W.s.length); } }, omb: () => ombre(W) };
  $$('[data-a]', app).forEach(b => b.onclick = async () => { const a = b.dataset.a; if (a === 'aller') { if (n > S.w) S.de = n; else S.de = Math.min(S.de, n); S.w = n; S.d = 1; S.fait = []; S.jour = 0; garde(); location.hash = '#auj'; return; } await Flux.lance(F[a]); rend(); });
}

/* ---------- lire : dictionnaire et texte collé ---------- */
const Dico = {
  p: null,
  charge() { return this.p = this.p || fetch('dico.txt').then(r => { if (!r.ok) throw 0; return r.text(); }).then(t => { const i = t.indexOf('\n\n'); this.par = t.slice(0, i).split('\n').map(x => x === '_' ? [''] : x.split(',')); const m = new Map(), n = s => s.toLowerCase().replace(/ё/g, 'е'); this.l = t.slice(i + 2).split('\n').map((x, k) => { const a = x.split('\t'), st = a[3] === '-' ? '' : n(a[3] || nu(a[0])); const v = m.get(st); if (v) v.push(k); else m.set(st, [k]); return a; }); this.m = m; }).catch(e => { this.p = null; throw e; }); },
  cherche(f) { f = nu(f).toLowerCase().replace(/ё/g, 'е'); const o = []; for (let i = f.length; i >= 0; i--) { const v = this.m.get(f.slice(0, i)); if (v) { const e = f.slice(i); for (const k of v) if (this.par[+this.l[k][2]].some(z => z.replace(/ё/g, 'е') === e)) o.push(this.l[k]); } } const h = { '=': 0, '~': 1, '*': 2 }; return o.sort((a, b) => h[a[4][0]] - h[b[4][0]]); }
};
let texteLu = '';
const cleMot = {}; MOTS.forEach(m => { const k = cle(m.k); (cleMot[k] = cleMot[k] || []).push(m.id); });
const connu = l => (cleMot[cle(l)] || []).some(id => S.c[id]) || Object.keys(S.x).some(id => S.c[id] && cle(S.x[id][0]) === cle(l));
function lire() {
  app.innerHTML = `<div class="pg"><div class="top"><h1>Lire pour de vrai</h1><p class="s" style="margin-top:8px">Colle un article, une chanson, un message en russe. Touche un mot pour le comprendre et l'ajouter à ta rivière.</p></div><textarea lang="ru" placeholder="Текст…" aria-label="Texte russe">${esc(texteLu)}</textarea><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0"><button class="btn b2" data-x>Essayer un poème</button><button class="btn" data-l>Lire</button></div><div id="sortie" aria-live="polite"></div></div>`;
  const ta = $('textarea'); $('[data-x]').onclick = () => { ta.value = EXTRAIT; go(); }; $('[data-l]').onclick = () => go();
  const go = async () => {
    texteLu = ta.value.trim().slice(0, 20000); const o = $('#sortie'); if (!/[а-яё]/i.test(texteLu)) { o.innerHTML = '<p>Colle d\'abord un texte en russe.</p>'; return; }
    o.innerHTML = '<p class="s">J\'ouvre le dictionnaire…</p>';
    try { await Dico.charge(); } catch (e) { o.innerHTML = '<p>Le dictionnaire n\'a pas pu se charger. Vérifie ta connexion, puis réessaie.</p>'; return; }
    const tk = [...texteLu.matchAll(JETON)].map(m => m[0]).filter(x => /[а-яё]/i.test(x)); let ok = 0; const etat = {}; for (const x of tk) { const k = cle(x); if (!(k in etat)) etat[k] = Dico.cherche(x).some(l => connu(l[0])); if (etat[k]) ok++; }
    const pc = Math.round(ok / tk.length * 100);
    o.innerHTML = `<p style="margin:6px 0 16px"><b>${pc} %</b> des mots sont déjà dans ta rivière (${ok} sur ${tk.length}). <span class="s">${pc >= 95 ? 'Lecture confortable.' : pc >= 80 ? 'Lisible avec un peu d\'aide.' : 'Encore difficile : vise quelques phrases, pas tout le texte.'}</span></p><p class="ru texte">${texteLu.replace(/[А-Яа-яЁё\u0301\-]+|[^А-Яа-яЁё\u0301\-]+/g, m => /[а-яё]/i.test(m) ? `<span class="w ${etat[cle(m)] ? '' : 'in'}" data-lx="${esc(m)}">${esc(m)}</span>` : esc(m))}</p><button class="lien" data-dit="${esc(texteLu.slice(0, 900))}" style="margin-top:14px">${ic('son')}Écouter le début</button>`;
  };
  if (texteLu) go();
}
document.addEventListener('click', e => { const w = e.target.closest('[data-lx]'); if (w) { e.stopPropagation(); popDico(w.dataset.lx, w); } }, true);
const NAT = { n: 'nom', v: 'verbe', a: 'adjectif', o: 'mot invariable ou autre' };
function popDico(f, el) {
  const r = Dico.cherche(f).slice(0, 4); dit(f); 
  pop(`<div class="rg"><h2 class="ru">${esc(f)}</h2><button class="x" data-ferme aria-label="Fermer">${ic('x')}</button></div>` + (r.length ? r.map((a, i) => { const g = a[4], c = connu(a[0]); return `<div class="rg"><div><p><b class="ru">${esc(a[0])}</b> : ${esc(g.slice(1))}</p><p class="s">${NAT[a[1][0]] || ''}${g[0] === '~' ? ', traduction automatique à vérifier' : g[0] === '*' ? ', définition en anglais' : ''}</p></div>${c ? '<span class="s">connu</span>' : `<button data-aj="${i}">Ajouter</button>`}</div>`; }).join('') : '<p class="s">Absent du dictionnaire : peut-être un nom propre ou un mot rare.</p>')); el.classList.add('on');
  $$('#pop [data-aj]').forEach(b => b.onclick = () => { const a = r[b.dataset.aj], deja = (cleMot[cle(a[0])] || [])[0]; if (deja) revoir(deja, 3, true); else { const id = 'x' + Date.now().toString(36); const ph = (texteLu.split(/(?<=[.!?…])\s+|\n/).find(p => p.includes(f)) || '').slice(0, 160); S.x[id] = [a[0], a[4].slice(1), ph]; revoir(id, 3, true); } note(2, 1); garde(); b.outerHTML = '<span class="s">ajouté</span>'; $$('[data-lx]').filter(x => cle(x.dataset.lx) === cle(f)).forEach(x => x.classList.remove('in')); });
}

/* ---------- dans le monde : minuteur ---------- */
let hMonde = 0;
function pageMonde() {
  clearInterval(hMonde); const m = S.monde, dur = minMonde();
  app.innerHTML = `<div class="pg"><div class="top"><h1>Dans le vrai monde</h1><p class="s" style="margin-top:8px">Lance le minuteur, ouvre ce qui te tente, et reviens. Comprendre un tiers suffit : ton oreille travaille quand même.</p></div>${m ? `<div class="minu" role="timer"></div><button class="btn" data-fin style="margin:14px 0">J'ai fini</button>` : `<button class="btn" data-go>${dur} minutes, c'est parti</button>`}<h2 class="sec">Pour ton niveau</h2>${choixMonde().map(([t, u, d]) => `<div style="padding:12px 0;border-bottom:1px solid var(--bord)"><a class="lien" href="${u}" ${u[0] === '#' ? '' : 'target="_blank" rel="noopener"'}>${t}</a><p class="s">${d}</p></div>`).join('')}<p class="s" style="margin:18px 0">Ces liens ouvrent d'autres sites, hors de Dégel, et demandent une connexion. Les recherches YouTube peuvent changer : choisis la chaîne officielle quand elle existe.</p></div>`;
  const go = $('[data-go]'); if (go) go.onclick = () => { S.monde = { d: Date.now(), m: dur }; garde(); pageMonde(); };
  if (m) { const v = () => { const e = $('.minu'); if (!e) return clearInterval(hMonde); const r = m.m * 60 - (Date.now() - m.d) / 1000; e.textContent = r > 0 ? `${Math.floor(r / 60)}:${String(Math.floor(r % 60)).padStart(2, '0')}` : 'Fini !'; }; v(); hMonde = setInterval(v, 1000); $('[data-fin]').onclick = () => { clearInterval(hMonde); const s = Math.min(m.m * 60, (Date.now() - m.d) / 1000); note(0, Math.round(s)); delete S.monde; if (s > 120 && !S.fait.includes('monde')) S.fait.push('monde'); garde(); location.hash = '#auj'; }; }
}

/* ---------- moi ---------- */
const duree = s => s < 3600 ? Math.round(s / 60) + ' min' : Math.floor(s / 3600) + ' h ' + String(Math.round(s % 3600 / 60)).padStart(2, '0');
async function moi() {
  const tot = Object.values(S.log).reduce((a, l) => a + l[0], 0), sol = solides(), nb = Object.keys(S.c).length, C = S.cfg;
  const j = jour(), dim = (new Date(j * 864e5).getUTCDay() + 6) % 7, cal = []; for (let i = j - dim - 77; i < j - dim + 7; i++) { const l = S.log[dateJ(i)]; cal.push(`<i class="${i > j ? 'v' : !l || l[0] < 120 ? '' : l[0] < 2400 ? 'a' : 'b'}"></i>`); }
  const cas = {}; for (const [c, k] of Object.entries(S.cas)) if (k[1] >= 5) cas[c === 'verbe' ? 'Verbes' : CAS[c][0]] = k[0] / k[1];
  const vs = voixRu(), sw = (k, t, s) => `<label class="lg"><span><h3>${t}</h3><span class="s">${s}</span></span><input type="checkbox" class="sw" data-c="${k}" ${C[k] ? 'checked' : ''}></label>`, sel = (k, t, o) => `<label class="lg"><h3>${t}</h3><select data-c="${k}">${o.map(([v, x]) => `<option value="${esc(v)}" ${String(C[k]) === String(v) ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
  app.innerHTML = `<div class="pg"><div class="top"><h1>Où tu en es</h1></div><div class="chif"><div><b>${nb}</b><span class="s">mots rencontrés</span></div><div><b>${sol}</b><span class="s">mots solides</span></div><div><b>${duree(tot)}</b><span class="s">de russe</span></div></div>
  <p style="margin:16px 0" >${niveau(nb, sol)}</p><h3 style="margin:20px 0 10px">Tes douze dernières semaines</h3><div class="cal" role="img" aria-label="Jours travaillés">${cal.join('')}</div><p class="s" style="margin-top:8px">Clair : moins de quarante minutes. Foncé : davantage. Un vide n'est pas une faute.</p>
  ${Object.keys(cas).length ? `<h2 class="sec">La Forge, cas par cas</h2>${barres(cas)}` : ''}${Object.keys(S.bil).length ? `<h2 class="sec">Tes bilans</h2>${Object.entries(S.bil).map(([w, r]) => `<h3 style="margin-top:12px">Semaine ${w}</h3>${barres(r)}`).join('')}` : ''}
  ${S.w > 4 ? `<h2 class="sec">Ce que tu sais faire</h2><ul class="sais">${SAIT.slice(0, Math.floor((S.w - 1) / 4)).map((x, i) => `<li>${ic('ok')}<span>${x}<br><span class="s">${MOIS[i][1]}</span></span></li>`).reverse().join('')}</ul>` : ''}
  <h2 class="sec">Tes capsules de voix</h2><div id="caps"><p class="s">Aucune pour l'instant. Tu en enregistres une à la fin de chaque semaine.</p></div>
  <h2 class="sec">Réglages</h2>${sel('min', 'Temps par jour', [[60, '1 h'], [75, '1 h 15'], [90, '1 h 30']])}${sel('voix', 'Voix russe', [['', vs.length > 1 ? 'Varier les voix' : 'Automatique'], ...vs.map(v => [v.voiceURI, v.name])])}${sel('vit', 'Vitesse de la voix', [[.7, 'Lente'], [.9, 'Posée'], [1, 'Naturelle'], [1.15, 'Rapide']])}${sel('th', 'Apparence', [['auto', 'Comme le téléphone'], ['j', 'Jour'], ['n', 'Nuit']])}${sw('acc', 'Accents toniques', 'À masquer vers la fin du parcours : les textes russes ne les écrivent pas.')}${sw('clav', 'Écrire au clavier', 'Sinon, les lettres sont données dans le désordre.')}${sw('son', 'Petits sons', 'Chaque bonne réponse joue la note suivante d\'un air russe.')}${sw('chrono', 'Jeux chronométrés', 'Sinon, tu joues sans limite de temps.')}
  <div style="display:flex;gap:18px;flex-wrap:wrap"><button class="lien" data-dit="Здра́вствуйте! Как дела́?">${ic('son')}Tester la voix</button><button class="lien" data-ics>Rappel dans mon agenda</button></div>${vs.length ? '' : AIDEVOIX}
  <h2 class="sec" id="sauv">Sauvegarde</h2><p class="s" style="margin-bottom:12px">Ta progression vit seulement sur cet appareil. Garde un fichier de temps en temps, par exemple dans ton Drive. Les capsules de voix n'y sont pas incluses.</p><div class="gr2"><button class="btn b2" data-exp>Sauvegarder</button><label class="btn b2" style="cursor:pointer">Restaurer<input type="file" accept=".json,application/json" hidden data-imp></label></div>
  <h2 class="sec">La méthode</h2><p>${HONNETE}</p>${METHODE.map(([t, x]) => `<details><summary>${t}</summary><div><p>${x}</p></div></details>`).join('')}<details><summary>Sources, de la plus à la moins fiable</summary><div><p class="s">Le pourcentage est mon estimation de confiance dans chaque affirmation, pas une mesure.</p><ul class="src">${SOURCES.map(([p, f, s, u]) => `<li><span class="pc">${p} %</span> ${f}<br><a class="s" href="${u}" target="_blank" rel="noopener">${s}</a></li>`).join('')}</ul></div></details>
  <details><summary>Vie privée et crédits</summary><div class="s"><p>Aucun compte, aucun suivi, aucun serveur à nous. La voix de synthèse et la reconnaissance vocale viennent du téléphone et du navigateur : la reconnaissance envoie en général ta voix aux serveurs de Google. L'enregistrement simple, lui, reste sur l'appareil.</p><p>Vocabulaire et formes : <a href="https://en.openrussian.org/">OpenRussian.org</a>, CC BY-SA 4.0. Traductions complémentaires : <a href="https://freedict.org/">FreeDict</a> et WikDict, CC BY-SA 3.0. Le fichier data.js et le dictionnaire, adaptés de ces sources, suivent la licence CC BY-SA 4.0. Mémoire : ts-fsrs, MIT. Géométrie : d3-delaunay, ISC. Polices : Geologica, Literata et Marck Script, SIL OFL.</p><p>Histoire, leçons et exercices écrits par Claude, accents vérifiés par dictionnaire. Aucun locuteur natif ne les a encore relus. Expressions et virelangues : tradition populaire russe.</p><p>Dégel ${VERSION}</p></div></details><button class="lien" data-raz style="color:var(--faux);margin:20px 0">Tout effacer et recommencer</button></div>`;
  $$('[data-c]').forEach(e => e.onchange = () => { const k = e.dataset.c; C[k] = e.type === 'checkbox' ? +e.checked : ['min', 'vit'].includes(k) ? +e.value : e.value; garde(); theme(); if (k === 'voix' || k === 'vit') dit('Приве́т! Это мой го́лос.'); });
  $('[data-ics]').onclick = agenda; $('[data-exp]').onclick = exporte; $('[data-imp]').onchange = e => importe(e.target.files[0]);
  $('[data-raz]').onclick = () => { pop('<h3>Effacer toute ta progression ?</h3><p class="s">C\'est définitif. Fais d\'abord une sauvegarde si tu hésites.</p><div class="rg"><button data-ferme>Annuler</button><button id="oui">Tout effacer</button></div>'); $('#oui').onclick = () => { localStorage.removeItem(CLE); indexedDB.deleteDatabase('degel'); location.hash = ''; location.reload(); }; };
  try { const l = await magasin('readonly', s => s.getAll()); const c = $('#caps'); if (l.length && c) { c.innerHTML = l.reverse().map((x, i) => `<div class="lg"><span><h3>Semaine ${x.w}</h3><span class="s">${new Date(x.k).toLocaleDateString('fr', { day: 'numeric', month: 'long', year: 'numeric' })}</span></span><button class="son p" data-cap="${i}" aria-label="Écouter la capsule de la semaine ${x.w}">${ic('son')}</button></div>`).join(''); $$('[data-cap]').forEach(b => b.onclick = () => joue(l[b.dataset.cap].b)); } } catch (e) { }
}
const HONNETE = 'Autant le savoir : à une heure quinze par jour, une année fait environ 450 heures. C\'est de quoi viser un B1 solide, pas un C1, que les chiffres disponibles placent au-delà de 1 100 heures de cours. Dégel t\'emmène le plus loin possible en un an et prépare la suite.';
const niveau = (n, s) => !n ? 'Ton premier mot t\'attend dans Aujourd\'hui.' : `Le ТРКИ-1, l'examen du niveau B1, attend environ 2 300 mots. Tu en tiens ${s} solidement, soit ${Math.min(100, Math.round(s / 23))} % du chemin, pour le vocabulaire seulement.`;
const AIDEVOIX = `<div class="ret ko" style="margin-top:14px"><h3>Je ne trouve pas de voix russe</h3><p>Sur Android : installe ou mets à jour « Reconnaissance et synthèse vocales de Google » dans le Play Store, puis cherche « synthèse vocale » dans les réglages du téléphone, choisis ce moteur, et télécharge les données vocales du russe. Relance ensuite Dégel. Les intitulés varient selon les marques.</p></div>`;
function telecharge(nom, t, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type })); a.download = nom; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
function exporte() { S.sauve = jour(); garde(); telecharge(`degel-${dateJ(jour())}.json`, JSON.stringify(S), 'application/json'); toast('Fichier créé, en général dans Téléchargements.'); }
async function importe(f) {
  if (!f) return; let o; try { o = JSON.parse(await f.text()); if (o.v !== 1 || typeof o.c !== 'object' || !(o.w >= 1 && o.w <= NSEM) || !o.cfg) throw 0; } catch (e) { return toast('Ce fichier n\'est pas une sauvegarde de Dégel.'); }
  pop(`<h3>Remplacer ta progression actuelle ?</h3><p class="s">La sauvegarde contient ${pluriel(Object.keys(o.c).length, 'mot')} et reprend à la semaine ${o.w}.</p><div class="rg"><button data-ferme>Annuler</button><button id="oui">Remplacer</button></div>`); $('#oui').onclick = () => { charge(o); garde(); location.hash = '#auj'; rend(); toast('Progression restaurée.'); };
}
function agenda() {
  const [h, m] = (S.cfg.heure || '19:00').split(':'), d = new Date(), p = n => String(n).padStart(2, '0'), deb = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(h)}${p(m)}00`;
  telecharge('degel-rappel.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Degel//FR', 'BEGIN:VEVENT', 'UID:degel-' + Date.now() + '@local', 'DTSTAMP:' + d.toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART:' + deb, 'DURATION:PT' + S.cfg.min + 'M', 'RRULE:FREQ=DAILY', 'SUMMARY:Dégel\\, le russe', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Dégel', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'), 'text/calendar'); toast('Ouvre le fichier téléchargé pour l\'ajouter à ton agenda.');
}

/* ---------- premier lancement ---------- */
function accueil(n = 0) {
  $('#nav').innerHTML = ''; const pied = t => `<button class="btn" data-n style="margin-top:22px">${t}</button>`;
  const E = [
    `<section class="hero"><canvas role="img" aria-label="Un fleuve gelé"></canvas><div class="tt"><h1 class="ru">О́ттепель</h1><p class="s">Dégel, le russe au fil de la Volga</p></div></section><div class="pg"><section class="suite"><h2>Le russe est là, sous la glace.</h2><p style="margin-top:8px">Chaque mot appris libère un morceau de fleuve. Chaque mot oublié regèle doucement, et Dégel te le ramène à temps. Tu suis Anna, douze lettres et une clé, de la source à la mer.</p>${pied('Commencer')}</section></div>`,
    `<div class="pg"><div class="top"><h1>Où tu peux arriver</h1></div><p>${HONNETE}</p><p style="margin-top:14px">Chaque journée mêle révisions, mots nouveaux, histoire, grammaire et parole. Cinq jours de parcours par semaine : les deux autres servent à souffler ou à rattraper.</p><h3 style="margin:26px 0 10px">Combien de temps par jour ?</h3><div class="ops">${[[60, '1 heure'], [75, '1 heure 15'], [90, '1 heure 30']].map(([v, t]) => `<button class="op ${S.cfg.min === v ? 'bon' : ''}" data-m="${v}">${t}</button>`).join('')}</div>${pied('Continuer')}</div>`,
    `<div class="pg"><div class="top"><h1>La voix russe</h1></div><p>Dégel utilise la voix de ton téléphone. Monte le son et touche le bouton : tu dois entendre « zdravstvouïtié », bonjour.</p><div style="margin:30px 0">${btnSon('Здра́вствуйте!', '')}</div><details><summary>Je n'entends rien, ou ce n'est pas du russe</summary><div>${AIDEVOIX.replace('Je ne trouve pas de voix russe', 'Installer la voix russe')}</div></details>${pied('J\'entends du russe')}<p style="text-align:center"><button class="lien" data-n>Continuer sans voix pour l'instant</button></p></div>`,
    `<div class="pg"><div class="top"><h1>Accroche-la à ta journée</h1></div><p>Décider à l'avance du moment et du lieu aide vraiment à s'y tenir. Complète la phrase.</p><label style="display:block;margin:22px 0 14px"><h3 style="margin-bottom:8px">Quand…</h3><input type="text" id="qd" maxlength="80" placeholder="j'ai posé mon café du matin" value="${esc(S.cfg.quand)}"></label><h3>… alors j'ouvre Dégel.</h3><label style="display:block;margin:22px 0 0"><h3 style="margin-bottom:8px">Vers quelle heure ?</h3><input type="time" id="hr" value="${S.cfg.heure}"></label><p class="s" style="margin-top:14px">Tu pourras créer un rappel d'agenda dans Moi.</p>${pied('Casser la première glace')}</div>`];
  app.innerHTML = E[n]; scrollTo(0, 0); if (!n) Riviere.lance($('.hero canvas')); else Riviere.stop();
  $$('[data-m]').forEach(b => b.onclick = () => { S.cfg.min = +b.dataset.m; garde(); $$('[data-m]').forEach(x => x.classList.toggle('bon', x === b)); });
  $$('[data-n]').forEach(b => b.onclick = () => { if (n === 3) { S.cfg.quand = $('#qd').value.trim(); S.cfg.heure = $('#hr').value || '19:00'; S.pret = 1; garde(); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { }); location.hash = '#auj'; rend(); } else accueil(n + 1); });
}

if (synth) { synth.getVoices(); synth.onvoiceschanged = () => { }; }
let rl; addEventListener('resize', () => { clearTimeout(rl); rl = setTimeout(() => { const c = $('.hero canvas'); if (c && Math.abs(c.getBoundingClientRect().width - Riviere.W) > 2) Riviere.lance(c); }, 200); });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
/* une version plus récente vient de s'installer : on propose de recharger, sans interrompre une séance */
if ('serviceWorker' in navigator) { const avant = navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!avant) return; const v = () => { if (Flux.ouvert) return setTimeout(v, 4000); pop('<div class="rg"><span>Dégel a été mis à jour.</span><button id="maj">Recharger</button></div>'); $('#maj').onclick = () => location.reload(); }; v(); }); }
rend();
