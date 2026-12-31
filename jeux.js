'use strict';
/* Les jeux : ils font travailler les mots déjà rencontrés, sans jamais pénaliser la progression. */
const JEUX = {
  trav: { t: 'La traversée', s: 'Saute de glaçon en glaçon avec Рыжик, le renard. Seul le bon mot te porte.', f: jTraversee, u: v => pluriel(v, 'saut') },
  gele: { t: 'Le mot gelé', s: 'Un mot russe par jour, six essais pour le dégager.', f: jGele, u: v => pluriel(v, 'mot') + ' trouvé' + (v > 1 ? 's' : '') },
  paires: { t: 'La débâcle', s: 'Réunis les mots et leur sens avant que tout parte au courant.', f: jPaires, u: v => v + ' s', min: 1 },
  vrai: { t: 'Vrai ou faux', s: 'Quarante-cinq secondes. La voix dit-elle bien ça ?', f: jVrai, u: v => pluriel(v, 'point') },
  faute: { t: 'L\'intrus', s: 'Une faute s\'est glissée dans la phrase. Trouve-la, puis répare.', f: jFaute, u: v => v + ' sur 12' },
  langue: { t: 'Casse-langue', s: 'Des virelangues russes, contre la montre et contre le sérieux.', f: jLangue, u: v => v + ' s', min: 1 }
};
const JOUR_JEU = ['trav', 'paires', 'gele', 'faute', 'langue'];
const leJeu = (w, d) => (w === 1 && d === 4) || (w % 2 === 0 && d === 2) ? 'vrai' : JOUR_JEU[d - 1];
const jeuDuJour = () => S.d > 5 ? Object.keys(JEUX)[jour() % 6] : leJeu(S.w, S.d);
/* mots connus et jouables */
const vivier = (max = 12) => MOTS.filter(m => S.c[m.id] && nu(m.ru).length <= max && prem(m.fr).length < 24);
const MINI = 8;
const chrono = () => S.cfg.chrono;
/* un mot raté en jouant revient plus tôt dans les révisions, sans autre conséquence */
function rater(m, l) { if (!l.includes(m)) l.push(m); const c = S.c[m.id]; if (c && c[0] > jour() + 1) c[0] = jour() + 1; }
function record(k, v) { const J = JEUX[k], a = S.jeux[k]; const neuf = a === undefined || (J.min ? v < a : v > a); if (neuf) S.jeux[k] = v; garde(); return neuf && a !== undefined; }
const proches = (m, l, n) => { const vus = new Set([prem(m.fr)]), o = []; for (const x of [...melange(l.filter(x => x.p === m.p)), ...melange(l)]) { if (x.id === m.id || vus.has(prem(x.fr)) || cle(x.ru) === cle(m.ru) || synos(m, x)) continue; vus.add(prem(x.fr)); o.push(x); if (o.length === n) break; } return o; };
const sens = m => m.fr.split(/[;,]/).map(a => a.replace(/\(.*?\)/g, '').trim()).filter(Boolean);
const synos = (a, b) => { const s = sens(a); return sens(b).some(x => s.includes(x)); };
const pasDeux = (l, vus) => { const r = l.filter(m => !vus.includes(m.id)); const m = pige(r.length ? r : l, 1)[0]; vus.push(m.id); if (vus.length > Math.min(l.length - 3, 14)) vus.shift(); return m; };

async function joueA(k) { await Flux.lance(async () => { await partie(k); }); rend(); }
async function partie(k) {
  const J = JEUX[k];
  if (vivier().length < MINI) return bravo('Encore un peu de glace', 'Les jeux s\'ouvrent dès que tu as rencontré huit mots. Commence par « Nouveaux mots ».');
  for (;;) if (await J.f() !== 'encore') return;
}
/* fin de partie : le score, le record, et les mots à revoir */
async function finPartie(k, v, titre, dit1, rates = []) {
  const neuf = v !== null && record(k, v), J = JEUX[k];
  if (neuf) { fanfare(); eclats(); }
  const rec = S.jeux[k] !== undefined ? `<p class="s">${neuf ? '<b>Nouveau record !</b> ' : ''}Ton meilleur : ${J.u(S.jeux[k])}.</p>` : '';
  return bravo(titre, dit1, rec + (k === 'trav' ? `<div class="ren3">${RENARD}</div>` : '') + (rates.length ? `<div><h3>À raviver</h3><p class="s">Ils reviendront dès demain dans tes révisions.</p>${rates.slice(0, 6).map(m => `<p style="padding:6px 0"><b class="ru" style="font-size:19px">${acc(m.ru)}</b> ${btnMini(m.ru)} ${esc(prem(m.fr))}</p>`).join('')}</div>` : ''), 1);
}

/* ---------- la traversée ---------- */
const RENARD = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M45 50c12 3 17-7 14-17-2 6-6 8-11 8z" fill="#e8742c"/><path d="M59 33c1 4 1 7-1 10l-5-3c3-1 5-3 6-7z" fill="#fff"/><path d="M20 56c-3-10 1-22 12-22s17 11 14 22z" fill="#e8742c"/><path d="M26 56c-1-8 1-14 6-14s8 6 7 14z" fill="#fff"/><path d="M13 7l10 7h16l10-7-1 17c0 9-9 17-17 17S14 33 14 24z" fill="#e8742c"/><path d="M14 25c4 0 9 3 11 7 2 3 10 3 12 0 2-4 7-7 11-7 0 8-8 16-17 16S14 33 14 25z" fill="#fff"/><path d="M16 11l5 5-4 5zM46 11l-5 5 4 5z" fill="#5b2410"/><circle cx="24" cy="23" r="2.300" fill="#1c1210"/><circle cx="38" cy="23" r="2.300" fill="#1c1210"/><path d="M28.500 32h5L31 35.500z" fill="#1c1210"/><path d="M22 56h7v3h-7zM35 56h7v3h-7z" fill="#5b2410"/></svg>`;
const FORMES = ['6% 18%,38% 2%,80% 8%,98% 42%,88% 84%,50% 98%,14% 88%,0% 52%', '10% 8%,52% 0%,92% 14%,100% 58%,78% 94%,36% 98%,4% 80%,2% 40%', '4% 30%,26% 4%,68% 2%,96% 24%,96% 70%,70% 98%,24% 94%,2% 68%'];
const LIEUX = [[3, 15], [51, 4], [25, 37]];
async function jTraversee() {
  const l = vivier(), BUT = 15, vus = [], rates = []; let vies = 3, sauts = 0, suite = 0;
  const voixOk = voixRu().length > 0, doux = matchMedia('(prefers-reduced-motion: reduce)').matches;
  Flux.montre(`<div class="trav"><div class="tq"><div id="tq" aria-live="polite"></div><div class="tv"><span id="tv"></span><span id="ts"></span></div></div><div class="scene"><div id="gl"></div><div class="base" id="base"><i style="clip-path:polygon(${FORMES[0]})"></i></div><div class="ren" id="ren">${RENARD}</div></div></div>`);
  const maj = () => { $('#tv').innerHTML = `<span aria-label="${pluriel(vies, 'chute')} avant la fin">${'<i></i>'.repeat(vies)}${'<i class="v"></i>'.repeat(3 - vies)}</span>`; $('#ts').textContent = `${sauts} sur ${BUT}`; Flux.prog(sauts / BUT); };
  const va = (el, dx, dy, ms, h) => doux || !el.animate ? pause(60) : el.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${dx / 2}px,${dy / 2 - h}px) scale(1.12,.94)`, offset: .5 }, { transform: `translate(${dx}px,${dy}px)` }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(() => { });
  while (vies && sauts < BUT) {
    const m = pasDeux(l, vus), oreil = voixOk && sauts % 3 === 2, o = melange([m, ...proches(m, l, 2)]);
    maj(); $('#ren').getAnimations?.().forEach(a => a.cancel()); $('#base').className = 'base';
    $('#tq').innerHTML = oreil ? `<p class="s">Écoute, et saute sur le sens</p><button class="son p" style="margin:4px auto 0" data-dit="${esc(m.ru)}" aria-label="Réécouter">${ic('son')}</button>` : `<p class="s">Saute sur le mot russe</p><h1>${esc(prem(m.fr))}</h1>`;
    $('#gl').innerHTML = o.map((x, i) => `<button class="gla ${oreil ? '' : 'ru'}" data-v="${i}" style="left:${LIEUX[i][0]}%;top:${LIEUX[i][1]}%;animation-delay:${i * 70}ms"><i style="clip-path:polygon(${FORMES[i]})"></i><b>${oreil ? esc(prem(x.fr)) : acc(x.ru)}</b></button>`).join('');
    if (oreil) dit(m.ru);
    const T = chrono() ? Math.max(4.2, 9.5 - sauts * .35) + (oreil ? 1.5 : 0) : 0, b = $('#base');
    if (T) { b.style.setProperty('--t', T + 's'); void b.offsetWidth; b.classList.add('fond'); }
    const v = await Flux.clicAvant(T * 1000), ok = v !== null && o[+v] === m, bonne = $$('#gl .gla')[o.indexOf(m)];
    b.classList.remove('fond'); $$('#gl .gla').forEach(x => x.disabled = true);
    const ren = $('#ren'), A = ren.getBoundingClientRect(), cible = v === null ? null : $$('#gl .gla')[+v].getBoundingClientRect();
    if (cible) { await va(ren, cible.left + cible.width / 2 - A.left - A.width / 2, cible.top + cible.height / 2 - A.top - A.height * .8, 340, 60); if (!Flux.ouvert) return; }
    if (ok) { sauts++; suite++; note(1, 1); bip(true); vibre(10); if (suite % 5 === 0) eclats(ren); bonne.classList.add('oui'); if (!oreil) dit(m.ru); await pause(doux ? 250 : 420); }
    else {
      vies--; suite = 0; rater(m, rates); maj(); plouf(); vibre([20, 50, 20]); if (v !== null) $$('#gl .gla')[+v].classList.add('coule'); else b.classList.add('coule'); ren.classList.add('trempe');
      bonne.classList.add('oui'); $('#tq').innerHTML = `<p class="s">${v === null ? 'Trop tard, le glaçon a fondu !' : 'Plouf !'} C'était :</p><h1><span class="ru">${acc(m.ru)}</span>, ${esc(prem(m.fr))}</h1>`; dit(m.ru);
      await Flux.clicAvant(2600); ren.classList.remove('trempe');
    }
    garde();
  }
  tais(); maj();
  const gagne = sauts >= BUT;
  return finPartie('trav', sauts, gagne ? 'De l\'autre côté !' : 'Рыжик est trempé', gagne ? (vies === 3 ? 'Sans une seule chute. Рыжик est sec comme un biscuit.' : 'La rivière est traversée.') : `${pluriel(sauts, 'saut')} avant le bain. Il se secoue, et il est prêt à repartir.`, rates);
}

/* ---------- la débâcle : réunir les paires ---------- */
async function jPaires() {
  const l = vivier(), rates = []; let t0 = Date.now(), pen = 0; const tours = Math.min(3, Math.floor(l.length / 4)), tout = pige(l, l.length);
  let vus = 0; const h = setInterval(() => { const e = $('#pt'); if (e) e.textContent = Math.round((Date.now() - t0) / 1000) + pen + ' s'; }, 500);
  try {
    for (let k = 0; k < tours; k++) {
      const p = []; while (p.length < 5 && tout.length) { const m = tout.pop(); if (!p.some(x => synos(x, m) || prem(x.fr) === prem(m.fr))) p.push(m); }
      const G = melange(p), Dr = melange(p); let sel = null, reste = p.length;
      Flux.montre(`<div class="rg2"><p class="cons">Touche un mot, puis son sens.</p><b id="pt" class="tn">0 s</b></div><div class="mil"><div class="duo"><div>${G.map(m => `<button class="op ru" data-v="g${m.id}">${acc(m.ru)}</button>`).join('')}</div><div>${Dr.map(m => `<button class="op" data-v="d${m.id}">${esc(prem(m.fr))}</button>`).join('')}</div></div></div>`);
      while (reste) {
        const v = await Flux.clic(), b = $(`#flow [data-v="${v}"]`); if (v[0] === 'g') dit(mot(v.slice(1)).ru);
        if (!sel || sel[0] === v[0]) { $$('#flow .op').forEach(x => x.classList.remove('sel')); sel = v; b.classList.add('sel'); continue; }
        const a = $(`#flow [data-v="${sel}"]`), bon = sel.slice(1) === v.slice(1); a.classList.remove('sel');
        if (bon) { bip(true); vibre(8); [a, b].forEach(x => { x.disabled = true; x.classList.add('parti'); }); reste--; note(1, 1); Flux.prog((k + 1 - reste / p.length) / tours); }
        else { bip(false); vibre([15, 40, 15]); pen += 2; rater(mot(v[0] === 'g' ? v.slice(1) : sel.slice(1)), rates); [a, b].forEach(x => { x.classList.add('sec2'); setTimeout(() => x.classList.remove('sec2'), 450); }); }
        sel = null;
      }
      vus += p.length; await pause(300);
    }
  } finally { clearInterval(h); }
  const s = Math.round((Date.now() - t0) / 1000) + pen;
  return finPartie('paires', tours === 3 ? s : null, `${s} secondes`, `${pluriel(vus, 'paire')} au fil de l'eau${pen ? `, dont ${pen} secondes de pénalité` : ', sans une erreur'}.`, rates);
}

/* ---------- vrai ou faux ---------- */
async function jVrai() {
  const l = vivier(), vus = [], rates = []; let pts = 0, n = 0, suite = 0; const D0 = 45, fin = Date.now() + D0 * 1000;
  const h = setInterval(() => { const e = $('#pt'); if (e) e.textContent = Math.max(0, Math.ceil((fin - Date.now()) / 1000)) + ' s'; Flux.prog((fin - Date.now()) / D0 / 1000); }, 250);
  try {
    while (chrono() ? Date.now() < fin : n < 20) {
      const m = pasDeux(l, vus), vrai = Math.random() < .5, x = vrai ? m : proches(m, l, 1)[0];
      Flux.montre(`<div class="rg2"><p class="cons">Est-ce le bon sens ?</p>${chrono() ? '<b id="pt" class="tn"></b>' : ''}</div><div class="mil" style="text-align:center">${btnSon(m.ru, '')}<p class="gros ru">${n % 3 === 2 && voixRu().length ? '<span class="s">à l\'oreille</span>' : acc(m.ru)}</p><h1>${esc(prem(x.fr))}</h1><p class="s" id="vf" style="min-height:22px">${suite > 1 ? suite + ' d\'affilée' : ''}</p></div>`, `<div class="duo2">${bouton('Faux', 'f', 'b2')}${bouton('Vrai', 'v', 'eau')}</div>`);
      dit(m.ru); const v = chrono() ? await Flux.clicAvant(Math.max(50, fin - Date.now())) : await Flux.clic(); if (v === null) break;
      n++; const ok = (v === 'v') === vrai; note(1, 1);
      if (ok) { suite++; pts += suite >= 5 ? 2 : 1; bip(true); vibre(8); if (suite % 5 === 0) eclats(); await pause(120); }
      else { suite = 0; bip(false); vibre([15, 40, 15]); rater(m, rates); $('#vf').innerHTML = `<b class="ru">${acc(m.ru)}</b> : ${esc(prem(m.fr))}`; await Flux.clicAvant(1500); }
    }
  } finally { clearInterval(h); }
  return finPartie('vrai', chrono() ? pts : null, pluriel(pts, 'point'), `${n - rates.length < 0 ? 0 : pluriel(n, 'réponse')}. À partir de cinq d'affilée, chaque bonne réponse compte double.`, rates);
}

/* ---------- le mot gelé : un mot par jour ---------- */
const simple = s => nu(s).toLowerCase().replace(/ё/g, 'е');
function juge(essai, but) { const r = Array(but.length).fill(0), reste = {}; [...but].forEach((c, i) => { if (essai[i] === c) r[i] = 2; else reste[c] = (reste[c] || 0) + 1; }); [...essai].forEach((c, i) => { if (!r[i] && reste[c]) { r[i] = 1; reste[c]--; } }); return r; }
async function jGele() {
  const l = vivier(7).filter(m => /^[а-я]{4,7}$/.test(simple(m.ru))); if (l.length < 4) return bravo('Pas encore assez de mots', 'Il me faut quelques mots de quatre à sept lettres. Reviens après la prochaine série de nouveaux mots.');
  let G = S.jeux.jour, duJour = true;
  if (!G || G.j !== jour()) { G = S.jeux.jour = { j: jour(), id: pige(l.filter(m => !G || m.id !== G.id), 1)[0].id, e: [] }; garde(); }
  else if (G.fini) { duJour = false; G = { id: pige(l.filter(m => m.id !== G.id), 1)[0].id, e: [] }; }
  const m = mot(G.id), but = simple(m.ru); let t = '', indice = G.e.length >= 3, info = G.e.length ? '' : `${but.length} lettres. Propose un mot, ou une suite de lettres.`;
  const LEG = '<p class="s leg"><span class="lt2 c2">а</span> bien placée <span class="lt2 c1">а</span> ailleurs dans le mot <span class="lt2 c0">а</span> absente</p>';
  const phys = e => { const c = e.key.toLowerCase(); if (/^[а-яё]$/.test(c)) { e.preventDefault(); $(`#flow [data-v="k${c}"]`)?.click(); } else if (c === 'backspace') $('#flow [data-v=del]')?.click(); else if (c === 'enter') { e.preventDefault(); $('#flow [data-v=ok]')?.click(); } };
  document.addEventListener('keydown', phys);
  try {
    for (;;) {
      const gagne = G.e.includes(but), fini = gagne || G.e.length >= 6; if (fini) break;
      const et = {}; G.e.forEach(e => juge(e, but).forEach((v, i) => et[e[i]] = Math.max(et[e[i]] ?? 0, v)));
      const rangs = Array.from({ length: 6 }, (_, r) => { const e = G.e[r], j = e && juge(e, but); return `<div class="mg" style="--n:${but.length}">${[...but].map((_, i) => e ? `<span class="lt2 c${j[i]} ${r === G.e.length - 1 ? 'neuf' : ''}" style="animation-delay:${i * 90}ms">${e[i]}</span>` : `<span class="lt2 ${r === G.e.length ? 'ici' : ''}">${r === G.e.length ? t[i] || '' : ''}</span>`).join('')}</div>`; }).join('');
      const neuf = t === '' ? '' : 'calme';
      Flux.montre(`<div class="rg2"><p class="cons">${duJour ? 'Le mot gelé du jour' : 'Encore un mot gelé'}</p><span class="s">${G.e.length} sur 6</span></div><div class="mil ${neuf}" style="gap:9px"><div class="ru" aria-live="polite">${rangs}</div>${indice ? `<p style="text-align:center">Indice : <b>${esc(prem(m.fr))}</b></p>` : `<p class="s" style="text-align:center">${info || 'Un indice arrive après trois essais.'}</p>`}${G.e.length === 1 ? LEG : ''}</div>`,
        `<div class="kb">${TOUCHES.map((l, i) => `<div>${[...l.replace('ё', '')].map(c => `<button class="${et[c] === undefined ? '' : 'k' + et[c]}" data-v="k${c}">${c}</button>`).join('')}${i === 2 ? `<button class="l" data-v="del" aria-label="Effacer">${ic('del')}</button>` : ''}</div>`).join('')}</div><div class="duo2">${indice ? bouton('Je donne ma langue au chat', 'fin', 'b2') : bouton('Un indice', 'ind', 'b2')}<button class="btn" data-v="ok" ${t.length < but.length ? 'disabled' : ''}>Essayer</button></div>`);
      const v = await Flux.clic();
      if (v === 'del') t = t.slice(0, -1) || ''; else if (v === 'ind') indice = true; else if (v === 'fin') { G.e.length = Math.min(6, G.e.length); while (G.e.length < 6) G.e.push('·'.repeat(but.length)); }
      else if (v === 'ok') { G.e.push(t); t = ''; info = ''; if (G.e.length >= 3) indice = true; if (duJour) garde(); if (G.e[G.e.length - 1] !== but) craque(); }
      else if (t.length < but.length) t += simple(v.slice(1));
    }
  } finally { document.removeEventListener('keydown', phys); }
  const ok = G.e.includes(but), n = G.e.indexOf(but) + 1; if (duJour) G.fini = 1; if (!ok) rater(m, []);
  if (ok) { S.jeux.gele = (S.jeux.gele || 0) + 1; fanfare(); eclats(); } note(1, 1); garde(); dit(m.ru);
  const T = ['', 'Du premier coup ?!', 'Deux essais, chapeau.', 'Trois essais, superbe.', 'Quatre essais, bien joué.', 'Cinq essais, tenace.', 'Au sixième essai, sauvé !'];
  return bravo(ok ? T[n] : 'Il tenait bien, celui-là', ok ? `Le mot est dégagé. ${pluriel(S.jeux.gele, 'mot')} depuis le début.` : 'Il reviendra demain dans tes révisions.', `<div class="ret">${fiche(m)}</div>`, 1);
}

/* ---------- l'intrus ---------- */
async function jFaute() {
  const c = []; for (let w = 1; w <= S.w; w++) SEM[w - 1].s.forEach((x, i) => { if (!/[ ]/.test(x[1]) && x[1].length > 1 && /[а-яё]/i.test(x[0] + x[2])) c.push([w, i]); });
  const l = pige([...c.filter(x => x[0] > S.w - 4), ...pige(c, 8)].filter((x, i, a) => a.findIndex(y => y[0] === x[0] && y[1] === x[1]) === i), 6); let pts = 0, k = 0;
  for (const [w, i] of l) {
    const [a, r, b, o, f, y] = SEM[w - 1].s[i], faux = pige(o.filter(x => cle(x) !== cle(r)), 1)[0]; if (!faux) continue;
    const mots = [...[...a.matchAll(JETON)].map(m => [m[0]]), [faux, 1], ...[...b.matchAll(JETON)].map(m => [m[0]])].filter(x => /[а-яё]/i.test(x[0]));
    Flux.montre(`<p class="cons">Un mot est faux. Lequel ?</p><div class="mil"><div class="tls">${mots.map((m, j) => `<button class="tl ru" data-v="${j}">${acc(m[0])}</button>`).join('')}</div><p class="s" style="text-align:center">On voulait dire : ${esc(f)}</p></div>`);
    const v = +await Flux.clic(), ok = !!mots[v][1]; $$('#flow .tl').forEach((e, j) => { e.disabled = true; if (mots[j][1]) e.classList.add('vu'); else if (j === v) e.classList.add('non'); });
    if (ok) { pts++; bip(true); vibre(10); } else { bip(false); vibre([20, 50, 20]); } await Flux.clicAvant(650);
    if (await choix({ cons: ok ? 'Bien vu ! Que fallait-il écrire ?' : `L'intrus était « ${nu(faux)} ». Que fallait-il écrire ?`, ru: 1, col: o.concat(r).every(x => nu(x).length < 11), h: `<p class="phrase ru">${acc(a)}<span class="trou">?</span>${acc(b)}</p><p class="s">${esc(f)}</p>`, o: [{ h: acc(r), ok: 1 }, ...o.map(x => ({ h: acc(x) }))], ret: `<p class="ru">${acc(a + r + b)} ${btnMini(a + r + b)}</p><p>${mixte(y)}</p>` })) pts++;
    const n = S.les[w] = S.les[w] || [0, 0]; n[1]++; if (ok) n[0]++; garde(); Flux.prog(++k / l.length);
  }
  return finPartie('faute', pts, `${pts} sur ${k * 2}`, pts > k * 1.6 ? 'Rien ne t\'échappe.' : 'Chaque intrus démasqué renforce la règle.');
}

/* ---------- casse-langue ---------- */
async function jLangue() {
  const i = (S.jeux.vl = ((S.jeux.vl ?? -1) + 1) % VIRE.length), [r, f] = VIRE[i]; garde();
  Flux.montre(`<p class="cons">Une скороговорка, un « dit-vite ». Écoute-la, puis dis-la lentement, syllabe par syllabe.</p><div class="mil"><p class="phrase ru">${acc(r)}</p><p class="s">${esc(f)}</p><div style="display:flex;gap:14px;justify-content:center">${btnSon(r)}<button class="lien" data-dit="${esc(r)}" data-lent="1">Lentement</button></div></div>`); dit(r, { vit: .7 }); await suivant('Je suis prête'); tais();
  const T = []; for (let k = 0; k < 3; k++) {
    Flux.montre(`<p class="cons">${['Premier essai : juste, pas vite.', 'Deuxième essai : un peu plus vite.', 'Dernier essai : à fond !'][k]}</p><div class="mil"><p class="phrase ru">${acc(r)}</p><div class="minu" id="pt">0,0</div></div>`, bouton('Top')); await Flux.clic();
    const t0 = Date.now(), h = setInterval(() => { const e = $('#pt'); if (e) e.textContent = ((Date.now() - t0) / 1000).toFixed(1).replace('.', ','); }, 100); $('#flow .ff').innerHTML = bouton('Fini !', 'ok', 'eau'); Flux.actif = true;
    try { await Flux.clic(); } finally { clearInterval(h); Flux.actif = false; } T.push((Date.now() - t0) / 1000); bip(true); Flux.prog((k + 1) / 3);
  }
  const s = Math.min(...T), a = (S.jeux.vt = S.jeux.vt || {})[i], neuf = a !== undefined && s < a; if (a === undefined || s < a) S.jeux.vt[i] = +s.toFixed(1); garde(); if (neuf) { fanfare(); eclats(); }
  const vf = x => x.toFixed(1).replace('.', ',') + ' s';
  return bravo(vf(s), `Tes trois essais : ${T.map(vf).join(', ')}. ${neuf ? 'Ton record sur celle-ci est battu !' : a !== undefined ? `Ton record sur celle-ci : ${vf(a)}.` : 'Les Russes s\'y emmêlent aussi.'}`, `<div class="ret"><p class="ru">${acc(r)}</p><p class="s">${esc(f)}</p></div>`, 1);
}

/* ---------- la page Jouer ---------- */
/* le mot écrit à la main sur chaque timbre */
const CLES = 'лёд беда тише лапша рак пух слон медведь рыбка дождик баклуши устав друг рука утро душа тарелка семь рыба кот зайцы яблоко мать воробей снег рубль блин волк аппетит грибы время сердце золото язык добро друзья перо строка руки мир доверяй места гости бабушка радио истина гора корабль'.split(' ');
const obtenus = () => { const o = []; for (let w = 1; w <= NSEM; w++) if ((w < S.w && w >= S.de) || (w === S.w && (S.d > 5 || (S.d === 5 && finie())))) o.push(w); return o; };
function timbre(w, ok) {
  const k = (w - 1) / 47, x = EXPR[w - 1];
  return `<button class="tb ${ok ? '' : 'non'}" ${ok ? `data-tb="${w}"` : 'disabled'} style="--h:${Math.round(205 - k * 165)};--r:${w % 2 ? 2 : -2}deg" aria-label="${ok ? 'Timbre ' + w + ' : ' + esc(nu(x[0])) : 'Timbre ' + w + ', pas encore obtenu'}"><span class="in"><svg viewBox="0 0 80 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${20 + w % 7}Q20 ${8 + w % 11} 40 ${20 + w % 5}T80 ${16 + w % 9}V40H0z"/><path d="M0 ${29 + w % 4}Q20 ${20 + w % 6} 40 ${30 - w % 5}T80 ${27 + w % 3}V40H0z"/></svg><b>${ok ? CLES[w - 1] : '?'}</b><i>${w} к.</i></span>${ok ? `<svg class="ob" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="27"/><circle cx="30" cy="30" r="20"/><path d="M4 27q8-5 16 0t16 0 16 0M4 34q8-5 16 0t16 0 16 0"/></svg>` : ''}</button>`;
}
function popTimbre(w) { const x = EXPR[w - 1]; dit(x[0]); pop(`<div class="rg"><h2 class="ru">${acc(x[0])}</h2><button class="x" data-ferme aria-label="Fermer">${ic('x')}</button></div><p>Mot à mot : ${esc(x[1])}</p><p class="s">${esc(x[2])}</p><div class="rg"><button data-dit="${esc(x[0])}">Réécouter</button><span class="s">Semaine ${w}, ${MOIS[Math.floor((w - 1) / 4)][1]}</span></div>`); }
function jouer() {
  const ob = obtenus(), J = jeuDuJour(), G = S.jeux.jour, pret = vivier().length >= MINI;
  app.innerHTML = `<div class="pg"><div class="top"><h1>Jouer</h1><p class="s" style="margin-top:8px">${pret ? 'Tous les jeux utilisent les mots que tu as déjà rencontrés. Un raté revient plus tôt dans tes révisions, et c\'est tout.' : 'Les jeux s\'ouvrent dès tes huit premiers mots.'}</p></div>
  <button class="une" data-j="trav" ${pret ? '' : 'disabled'}><span class="ren2">${RENARD}</span><span><h2>${JEUX.trav.t}</h2><span class="s">${JEUX.trav.s}</span><span class="s rec">${S.jeux.trav !== undefined ? 'Record : ' + JEUX.trav.u(S.jeux.trav) : 'Quinze sauts jusqu\'à l\'autre rive'}</span></span></button>
  <div class="gr2" style="margin-top:10px">${Object.keys(JEUX).filter(k => k !== 'trav').map(k => `<button class="tu" data-j="${k}" ${pret ? '' : 'disabled'}><h3>${JEUX[k].t}</h3><span class="s">${JEUX[k].s}</span>${k === 'gele' && G && G.j === jour() && G.fini ? '<span class="s rec">Fait aujourd\'hui. Tu peux en rejouer un autre.</span>' : k !== 'langue' && S.jeux[k] !== undefined ? `<span class="s rec">${k === 'gele' ? '' : 'Record : '}${JEUX[k].u(S.jeux[k])}</span>` : ''}</button>`).join('')}</div>
  <h2 class="sec">Le carnet de timbres</h2><p class="s" style="margin-bottom:14px">À la fin de chaque semaine, une expression russe que les manuels oublient, traduite mot à mot. ${ob.length ? `Tu en as ${ob.length} sur ${NSEM}.` : 'Le premier timbre t\'attend au bout de la semaine 1.'}</p>
  <div class="alb">${Array.from({ length: NSEM }, (_, i) => timbre(i + 1, ob.includes(i + 1))).slice(0, Math.min(NSEM, Math.ceil((Math.max(0, ...ob) + 5) / 4) * 4)).join('')}</div></div>`;
  $$('[data-j]', app).forEach(b => b.onclick = () => joueA(b.dataset.j)); $$('[data-tb]', app).forEach(b => b.onclick = e => { e.stopPropagation(); popTimbre(+b.dataset.tb); });
}

/* ---------- la récréation de la journée ---------- */
async function jeu() {
  const k = jeuDuJour(), J = JEUX[k];
  Flux.montre(`<div class="mil" style="text-align:center"><div class="ren3">${RENARD}</div><h1>${J.t}</h1><p>${J.s}</p></div>`, bouton('Jouer') + '<button class="lien" style="justify-content:center" data-v="non">Passer aujourd\'hui</button>');
  if (await Flux.clic() === 'non') { Flux.choix = 'suite'; return; }
  await partie(k);
}

/* ---------- fin de journée ---------- */
async function finJour() {
  S.fete = S.w * 10 + S.d; garde(); const W = SEM[S.w - 1], l = S.log[dateJ(jour())] || [0, 0, 0], ph = W.e.filter(x => nu(x[0]).length < 60 && !/[:,]$/.test(x[0])), x = ph[(S.d * 3 + S.w) % ph.length] || W.e[0], sem = S.d === 5, der = S.w === NSEM && S.d >= 5;
  craque(); setTimeout(fanfare, 380);
  Flux.montre(`<div class="deb" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="clip-path:polygon(${FORMES[i % 3]});left:${(i % 5) * 21 - 4}%;top:${Math.floor(i / 5) * 32}%;--x:${((i * 37) % 60) - 30}vw;--y:${30 + (i * 23) % 40}vh;--r:${(i * 47) % 90 - 45}deg;animation-delay:${i * 45}ms"></i>`).join('')}</div>
    <div class="mil"><h1 style="text-align:center">${sem ? 'Semaine ' + S.w + ' faite !' : 'Journée faite !'}</h1><div class="chif"><div><b>${duree(l[0])}</b><span class="s">de russe</span></div><div><b>${l[2]}</b><span class="s">mots nouveaux</span></div><div><b>${l[1]}</b><span class="s">mots ravivés</span></div></div>
    <div><p class="s">Aujourd'hui, tu comprends</p><div class="ligne">${btnSon(x[0])}<div><p class="ru t">${acc(x[0])}</p><p class="fr">${esc(x[1])}</p></div></div></div>${S.w % 4 === 0 && sem ? `<div class="ret"><h3>Une étape de plus : tu sais</h3><p>${SAIT[S.w / 4 - 1]}.</p></div>` : ''}</div>`);
  await suivant(sem ? 'Mon timbre de la semaine' : 'Et demain ?');
  if (sem) { const e = EXPR[S.w - 1]; Flux.montre(`<div class="mil" style="text-align:center"><div class="grand">${timbre(S.w, 1)}</div><p class="phrase ru">${acc(e[0])}</p>${btnSon(e[0], 'p mi')}<div><p>Mot à mot : ${esc(e[1])}</p><p class="s">${esc(e[2])}</p></div><p class="s">Il rejoint ton carnet, dans l'onglet Jouer.</p></div>`); dit(e[0]); bip(true); await suivant(der ? 'Terminer' : 'La suite de l\'histoire'); }
  if (der) return;
  Flux.montre(`<div class="mil"><p class="s">${sem ? 'La semaine prochaine' : S.d > 5 ? 'La prochaine fois' : 'Demain'}</p>${sem || S.d === 6 ? `<h1 class="ru">${acc(SEM[S.w].et[0])}</h1><p style="font-size:19px">${esc(TEASE[S.w])}</p>` : `<h1>${['', 'Reconstruire l\'épisode à l\'oreille', 'Parler dans l\'ombre de la voix', 'Retrouver les mots disparus', 'Raconter l\'histoire toi-même'][S.d] || 'Le fleuve continue'}</h1><p>${S.d < 5 ? `Et une récréation : ${JEUX[leJeu(S.w, S.d + 1)].t.toLowerCase()}.` : ''}</p>`}<p class="s">D'ici là, laisse la nuit travailler un peu à ta place.</p></div>`);
  await suivant('À demain');
}
