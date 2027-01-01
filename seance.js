'use strict';
/* Les étapes d'une journée. Chacune est une suite d'écrans dans Flux. */
const ETAPES = {
  lettres: { t: 'Les lettres', s: () => ALPHA[S.d - 1].t, m: () => 12 },
  degel: { t: 'Dégeler', s: () => { const n = dus().length; return n ? pluriel(Math.min(n, plafond()), 'mot') + ' à raviver' : 'L\'oreille et les mots fragiles'; }, m: () => borne(Math.round(Math.min(dus().length, plafond()) / 6) + 3, 3, 16) },
  mots: { t: 'Nouveaux mots', s: () => { const n = aApprendre().length; return n ? pluriel(n, 'mot') + ' à rencontrer' : 'Tous rencontrés'; }, m: () => 12 },
  jeu: { t: 'Récréation', s: () => JEUX[jeuDuJour()].t, m: () => 4, libre: 1 },
  histoire: { t: 'L\'histoire', s: () => ['Écouter, puis lire', 'Reconstruire à l\'oreille', 'Dans l\'ombre de la voix', 'Retrouver les mots', 'Raconter à ton tour'][S.d - 1], m: () => 13 },
  regle: { t: 'Le mécanisme', s: () => S.d === 1 ? SEM[S.w - 1].gt : S.w > 2 || S.d > 1 ? 'Exercices et Forge' : 'Exercices', m: () => 10 },
  voix: { t: 'À voix haute', s: () => ['Un premier essai', 'Trois fois, de plus en plus vite', 'Une conversation', 'Refaire en mieux', 'La capsule de la semaine'][S.d - 1], m: () => 8 },
  monde: { t: 'Dans le vrai monde', s: () => 'Du russe pour de vrai, avec un minuteur', m: () => minMonde(), libre: 1 },
  nuit: { t: 'Avant de dormir', s: () => 'Trois minutes, sans effort', m: () => 3, libre: 1 },
  bilan: { t: 'Bilan', s: () => 'Le point après ' + S.w + ' semaines', m: () => 20 }
};
const minMonde = () => ({ 60: 8, 75: 15, 90: 28 }[S.cfg.min] || 15);
const plafond = () => ({ 60: 60, 75: 80, 90: 100 }[S.cfg.min] || 80);
const bilanDu = w => w % 12 === 0;
function etapes() { if (S.d === 6) return ['bilan']; if (S.d > 6) return ['degel', 'jeu', 'monde', 'nuit']; return [...(S.w === 1 ? ['lettres'] : []), 'degel', 'mots', 'jeu', 'histoire', 'regle', 'voix', 'monde', 'nuit']; }
const obligees = () => etapes().filter(e => !ETAPES[e].libre);
const finie = () => obligees().every(e => S.fait.includes(e));
const prochaine = () => etapes().find(e => !S.fait.includes(e));
function avance() { S.fait = []; S.jour = 0; if (S.d < 5 || (S.d === 5 && bilanDu(S.w))) S.d++; else if (S.w < NSEM) { S.w++; S.d = 1; } else S.d = 7; garde(); }
/* nouveau jour : on avance seulement si la journée précédente est finie */
function reveil() { if (finie() && S.jour && S.jour < jour()) avance(); }

function aApprendre() {
  const l = []; const parJour = Math.ceil((parSem[S.w] || []).length / 5);
  for (let w = S.de; w <= S.w; w++) (parSem[w] || []).forEach((m, i) => { if (!S.c[m.id] && (w < S.w || i < parJour * Math.min(S.d, 5))) l.push(m); });
  return l.slice(0, 12);
}
async function fais(id) {
  if (id === 'monde') return monde();
  const F = { lettres, degel, mots, jeu, histoire, regle, voix, nuit, bilan };
  const ok = await Flux.lance(async () => {
    /* les étapes s'enchaînent sans repasser par l'accueil, tant qu'on le souhaite */
    for (let e = id; e;) {
      Flux.etape = e; Flux.choix = null; await essaie(F[e]); fini(e);
      if (fete() && Flux.choix !== 'pause') { Flux.etape = null; await finJour(); return; }
      e = Flux.choix === 'suite' ? enchaine() : null;
    }
  });
  if (ok && Flux.choix === 'suite' && prochaine() === 'monde' && !finie()) location.hash = '#monde';
  rend(); return ok;
}
/* si une étape tombe en panne, on n'y reste jamais coincé : la recommencer, ou la compter comme faite */
async function essaie(f) {
  for (;;) {
    try { return await f(); } catch (x) {
      if (x === QUITTE) throw x;
      console.error(x); arrete(); Flux.actif = false;
      Flux.montre(`<div class="mil"><h1>Cette étape s'est interrompue</h1><p>C'est une erreur de Dégel, pas la tienne. Si tu étais arrivée au bout, compte-la comme faite.</p><p class="s">Détail à transmettre : ${esc(VERSION + ', ' + S.w + '.' + S.d + ' ' + Flux.etape + ', ' + (x && x.message || x))}</p></div>`, bouton('Compter comme faite', 'faite') + bouton('Recommencer l\'étape', 'encore', 'b2'));
      if (await Flux.clic() === 'faite') { Flux.choix = 'suite'; return; }
    }
  }
}
function fini(e) { if (!S.fait.includes(e)) S.fait.push(e); if (finie()) S.jour = S.jour || jour(); garde(); }
const fete = () => finie() && S.fete !== S.w * 10 + S.d;
const enchaine = () => { const n = etapes().find(e => !S.fait.includes(e) && e !== 'monde'); return n === 'nuit' ? null : n; };

/* ---------- questions sur un mot ---------- */
const prem = fr => fr.split(/[;,(]/)[0].trim();
const leurres = (m, n) => { const v = new Set([prem(m.fr)]), o = []; for (const x of melange(MOTS.filter(x => x.p === m.p && x.id !== m.id && Math.abs(x.w - (m.w || S.w)) < 9))) { if (!v.has(prem(x.fr)) && cle(x.k) !== cle(m.k)) { v.add(prem(x.fr)); o.push(x); } if (o.length === n) return o; } return o.concat(pige(MOTS.filter(x => !v.has(prem(x.fr))), n - o.length)); };
const fiche = m => `<p><b class="ru" style="font-size:20px">${acc(m.ru)}</b> ${btnMini(m.ru)}<br>${esc(m.fr)}${infoMot(m) ? ` <span class="s">(${infoMot(m)})</span>` : ''}</p>${m.xr ? `<p class="ru">${acc(m.xr)}</p><p class="s">${esc(m.xf)}</p>` : ''}`;
const btnMini = t => `<button data-dit="${esc(t)}" aria-label="Écouter" style="display:inline-grid;vertical-align:middle;padding:8px;color:var(--eau)">${ic('son')}</button>`;
const synonyme = m => t => MOTS.some(x => x.id !== m.id && cle(x.k) === t.replace(/ё/g, 'е') && x.fr.split(/[;,]/).some(a => m.fr.split(/[;,]/).map(b => b.replace(/\(.*?\)/g, '').trim()).includes(a.replace(/\(.*?\)/g, '').trim())));
const consigneFr = m => `<h1 style="text-align:center">${esc(m.fr)}</h1>${infoMot(m) ? `<p class="s" style="text-align:center">${infoMot(m)}</p>` : ''}`;

const qEcoute = m => choix({ cons: 'Que veut dire ce mot ?', h: `${btnSon(m.ru, '')}<p class="gros ru" style="text-align:center">${acc(m.ru)}</p>`, o: [{ h: esc(prem(m.fr)), ok: 1 }, ...leurres(m, 3).map(x => ({ h: esc(prem(x.fr)) }))], dire: m.ru, ret: fiche(m) }).then(b => b ? 3 : 1);
const qLettres = async m => { const p = tuiles({ cons: 'Écris le mot en russe.', h: consigneFr(m), but: [...nu(m.ru)], ret: fiche(m) }); const b = await p; return b ? 3 : 1; };
const qMots = m => tuiles({ cons: 'Remets l\'expression dans l\'ordre.', h: consigneFr(m), but: m.ru.split(' '), mots: 1, plus: pige(MOTS.filter(x => x.p === 'o'), 2).map(x => x.ru), ret: fiche(m) }).then(b => b ? 3 : 1);
const qEcris = m => ecris({ cons: 'Écris le mot en russe.', h: consigneFr(m), but: m.ru, ret: fiche(m), autre: synonyme(m) });
async function qRappel(m) {
  Flux.montre(`<p class="cons">Dis-le en russe à voix haute, puis vérifie.</p><div class="mil">${consigneFr(m)}${m.xf ? `<p class="s" style="text-align:center">${esc(m.xf)}</p>` : ''}</div>`, bouton('Voir la réponse'));
  await Flux.clic(); dit(m.xr || m.ru);
  Flux.montre(`<p class="cons">Tu l'avais ?</p><div class="mil"><h1 style="text-align:center">${esc(prem(m.fr))}</h1><p class="gros ru" style="text-align:center">${acc(m.ru)}</p>${m.xr ? `<p class="ru phrase" style="text-align:center">${acc(m.xr)}</p>` : ''}<div style="display:grid;justify-content:center">${btnSon(m.xr || m.ru)}</div></div>`,
    `<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">${bouton('Oublié', 1, 'b2')}${bouton('Difficile', 2, 'b2')}${bouton('Oui', 3)}</div>`);
  return +await Flux.clic();
}
function question(m, st) {
  const esp = m.ru.includes(' '), court = nu(m.ru).length <= 13;
  if (st >= 25) return Math.random() < .3 && court && !esp ? qEcris(m) : qRappel(m);
  if (esp) return st < 4 && Math.random() < .5 ? qEcoute(m) : qMots(m);
  if (nu(m.ru).length < 3) return qEcoute(m);
  if (st < 4) return Math.random() < .45 ? qEcoute(m) : qLettres(m);
  return S.cfg.clav && court ? qEcris(m) : qLettres(m);
}
/* révisions : un raté revient dans la séance jusqu'à ce qu'il soit su */
async function revisions(ids) {
  let file = ids.map(id => ({ id, n: 0 })), total = file.length, faits = 0, bons = 0;
  while (file.length) {
    const q = file.shift(), m = mot(q.id), g = await question(m, q.n ? 0 : S.c[q.id][1]);
    if (!q.n) { revoir(q.id, g); note(1, 1); if (g > 1) bons++; garde(); }
    if (g === 1 && q.n < 2) { file.splice(Math.min(4, file.length), 0, { id: q.id, n: q.n + 1 }); } else faits++;
    Flux.prog(faits / total);
  }
  return [bons, total];
}

/* ---------- étape : dégeler ---------- */
async function degel() {
  const tous = dus(), l = tous.slice(0, plafond());
  if (l.length) {
    if (tous.length > plafond() * 1.5) { Flux.montre(`<div class="mil"><h1>La rivière a un peu regelé</h1><p>${pluriel(tous.length, 'mot')} attendent. On en ravive ${l.length} aujourd'hui, les plus fragiles d'abord, et le reste les jours suivants.</p></div>`, bouton('Dégeler')); await Flux.clic(); }
    const [b, t] = await revisions(l);
    await oreille(); await bravo(`${b} sur ${t} du premier coup`, b / t > .8 ? 'Ta mémoire tient bien.' : 'Les ratés reviendront demain, c\'est ainsi qu\'ils s\'ancrent.');
  } else { await oreille(); await bravo('Oreille réveillée', 'Aucun mot à revoir pour l\'instant. Les premiers reviendront demain.'); }
}
/* fin d'une étape : elle est acquise dès cet écran, et la suivante est à un geste */
async function bravo(t, s, h = '', encore = 0) {
  const e = Flux.etape; Flux.prog(1); if (e) fini(e);
  const n = e && enchaine(), l = etapes().filter(x => x !== 'monde' && x !== 'nuit');
  const pas = e && l.length > 1 ? `<div class="pas" role="img" aria-label="${l.filter(x => S.fait.includes(x)).length} étapes sur ${l.length}">${l.map(x => `<i class="${S.fait.includes(x) ? 'ok' : x === n ? 'now' : ''}">${ic(S.fait.includes(x) ? 'ok' : x)}</i>`).join('')}</div>` : '';
  Flux.montre(`<div class="mil"><h1>${t}</h1><p>${s}</p>${h}${pas}</div>`,
    (e && fete() ? bouton('Finir la journée', 'suite') : n ? bouton(`Suite : ${ETAPES[n].t.toLowerCase()}, ${ETAPES[n].m()} min`, 'suite') : bouton('Terminer', 'stop')) + (encore || n ? `<div class="duo2">${encore ? bouton('Rejouer', 'encore', 'b2') : ''}${n ? bouton('Faire une pause', 'pause', 'b2') : ''}</div>` : ''));
  /* à la fin d'un jeu rapide, un toucher de trop ne doit pas relancer la partie */
  if (encore) { const z = $('#flow .ff'); z.style.pointerEvents = 'none'; setTimeout(() => z.style.pointerEvents = '', 500); }
  return Flux.choix = await Flux.clic();
}

function syllabes(ru) { const o = []; let c = ''; for (let i = 0; i < ru.length; i++) { c += ru[i]; if (/[аеёиоуыэюя]/i.test(ru[i])) { if (ru[i + 1] === '\u0301') { c += '\u0301'; i++; } o.push(c); c = ''; } } if (c && o.length) o[o.length - 1] += c; return o; }
async function oreille() {
  const vus = MOTS.filter(m => S.c[m.id] && !/[ ё\-]/.test(m.ru) && m.ru.includes('\u0301') && syllabes(m.ru).length > 1);
  if (vus.length >= 5) for (const m of pige(vus, 4)) {
    const sy = syllabes(m.ru); 
    Flux.montre(`<p class="cons">Où tombe l'accent ? Écoute, puis touche la syllabe forte.</p><div class="mil">${btnSon(m.ru, '')}<div class="tls">${sy.map((s, i) => `<button class="tl ru" style="font-size:30px" data-v="${i}">${nu(s)}</button>`).join('')}</div></div>`); dit(m.ru, { vit: .75 });
    const v = +await Flux.clic(), j = sy.findIndex(s => s.includes('\u0301')); $$('#flow .tl').forEach((b, i) => { b.disabled = true; if (i === j) b.style.cssText += ';background:var(--eau);color:var(--sureau)'; });
    await retour(v === j, fiche(m));
  }
  if (S.w > 1 || S.d > 2) for (const p of pige(PAIRES, 3)) {
    const k = Math.random() < .5 ? 0 : 2;
    await choix({ cons: 'Lequel entends-tu ?', h: btnSon(p[k], ''), ru: 1, o: [0, 2].map(i => ({ h: `${acc(p[i])} <span class="s" style="font-family:Ui">${p[i + 1]}</span>`, ok: i === k })), dire: p[k], ret: `<p>Compare : <b class="ru">${acc(p[0])}</b> ${btnMini(p[0])} et <b class="ru">${acc(p[2])}</b> ${btnMini(p[2])}</p>` });
  }
}

/* ---------- étape : lettres (semaine 1) ---------- */
async function lettres() {
  const g = ALPHA[S.d - 1], n = g.l.length;
  Flux.montre(`<div class="mil"><h1>${g.t}</h1><p>${g.s}</p><div class="tls">${g.l.map(l => `<span class="tl ru">${l[0].toUpperCase()} ${l[0]}</span>`).join('')}</div></div>`); await suivant('Les rencontrer');
  for (let i = 0; i < n; i++) {
    const [l, s, t, x] = g.l[i], m = MOTS.find(m => m.ru === x); Flux.prog(i / n / 2);
    Flux.montre(`<div class="mil"><div class="lettre"><span class="imp ru">${/[ьъы]/.test(l) ? '' : l.toUpperCase()}${l}</span><span class="cur" lang="ru">${l}</span></div><p class="s" style="text-align:center">Imprimée, puis écrite à la main</p><h2 style="text-align:center">Se prononce : ${s}</h2><p>${t}</p><div style="display:flex;gap:14px;align-items:center">${btnSon(x)}<span class="ru" style="font-size:26px">${acc(x)}</span><span class="s">${m ? esc(prem(m.fr)) : 'objet'}, ${pron(x)}</span></div></div>`); dit(x, { vit: .75 }); await suivant();
  }
  const dej = ALPHA.slice(0, S.d).flatMap(a => a.l), q = melange([...g.l, ...pige(ALPHA.slice(0, S.d - 1).flatMap(a => a.l), 4)]);
  for (let i = 0; i < q.length; i++) { const l = q[i]; Flux.prog(.5 + i / q.length / 2); const autres = pige((dej.length > 6 ? dej : ALPHA.flatMap(a => a.l)).filter(a => a[1] !== l[1]), 3); await choix({ cons: 'Quel son fait cette lettre ?', col: 1, h: `<div class="lettre"><span class="imp ru">${l[0]}</span>${i % 2 ? `<span class="cur">${l[0]}</span>` : ''}</div>`, o: [{ h: l[1], ok: 1 }, ...autres.map(a => ({ h: a[1] }))], ret: `<p>${l[2]}</p>` }); }
  if (S.d > 2) for (const p of pige(LISIBLES, 4)) await choix({ cons: 'Lis à voix haute. Que veut dire ce mot ?', h: `<p class="gros ru" style="text-align:center">${acc(p[0])}</p>`, o: [{ h: p[1], ok: 1 }, ...pige(LISIBLES.filter(a => a !== p), 3).map(a => ({ h: a[1] }))], ret: `<p><b class="ru">${acc(p[0])}</b> ${btnMini(p[0])}</p>` });
  await bravo(`${pluriel(dej.length, 'lettre')} sur 33`, S.d === 5 ? 'Tu lis le russe. Lentement, mais tu le lis.' : 'Les suivantes viennent demain.');
}

/* ---------- étape : nouveaux mots ---------- */
async function mots() {
  const l = aApprendre();
  if (!l.length) return bravo('Rien de nouveau', 'Tu as déjà rencontré tous les mots prévus jusqu\'ici.');
  const lots = []; for (let i = 0; i < l.length; i += 4) lots.push(l.slice(i, i + 4));
  let fait = 0; const pas = 1 / (l.length * 3);
  for (const lot of lots) {
    for (const m of lot) {
      Flux.prog(fait += pas); const pa = m.par && !cle(m.par).includes(cle(m.k) + ' ') ? `<p class="s">Son partenaire ${m.i === 'i' ? 'perfectif' : 'imperfectif'} : <b class="ru">${acc(m.par)}</b></p>` : '';
      Flux.montre(`<p class="cons">Écoute, répète à voix haute, imagine la chose.</p><div class="mil"><p class="gros ru" style="text-align:center">${acc(m.ru)}</p>${S.w < 3 ? `<p class="s" style="text-align:center">environ « ${pron(m.ru)} »</p>` : ''}${btnSon(m.ru, '')}<h2 style="text-align:center">${esc(m.fr)}</h2><div style="text-align:center">${infoMot(m) ? `<p class="s">${infoMot(m)}</p>` : ''}${pa}</div>${m.xr ? `<div class="ret"><div style="display:flex;gap:10px;align-items:center;justify-content:space-between"><p class="ru" style="font-size:20px">${acc(m.xr)}</p>${btnMini(m.xr)}</div><p class="s">${esc(m.xf)}</p></div>` : ''}</div>`); dit(m.ru); await suivant('Retenu');
    }
    const g = {};
    for (const m of melange(lot)) { g[m.id] = await qEcoute(m); Flux.prog(fait += pas); }
    for (const m of melange(lot)) {
      let r = m.ru.includes(' ') ? await qMots(m) : nu(m.ru).length < 3 ? await choix({ cons: 'Comment le dit-on ?', col: 1, ru: 1, h: consigneFr(m), o: [{ h: acc(m.ru), ok: 1 }, ...pige(MOTS.filter(x => nu(x.ru).length < 4 && x.id !== m.id && x.w <= Math.max(3, S.w)), 3).map(x => ({ h: acc(x.ru) }))], ret: fiche(m) }).then(b => b ? 3 : 1) : await qLettres(m);
      Flux.prog(fait += pas); revoir(m.id, Math.min(r, g[m.id]) > 1 ? 3 : 1, true); note(2, 1); garde();
    }
  }
  await bravo(pluriel(l.length, 'mot') + ' sur l\'eau', 'Ils reviennent ce soir, puis demain. C\'est le moment où ils se fixent.');
}

/* ---------- étape : histoire ---------- */
const ligne = (r, f, i, fr = 1) => `<div class="ligne" data-l="${i}">${btnSon(r)}<div><p class="ru t">${taps(r)}</p>${fr ? `<p class="fr" ${fr === 2 ? 'hidden' : ''}>${esc(f)}</p>` : ''}</div></div>`;
async function ecouteTout(e, vit, chaque) { const jeton = ecouteTout.j = {}; for (let i = 0; i < e.length; i++) { if (ecouteTout.j !== jeton || !Flux.ouvert) return; chaque && chaque(i); const t = Date.now(); await dit(e[i][0], { vit }); if (Date.now() - t < 200) await pause(900); await pause(350); } if (ecouteTout.j === jeton) chaque && chaque(-1); }
const arrete = () => { ecouteTout.j = null; tais(); };
async function questionHistoire(q, ret) { return choix({ cons: 'Qu\'as-tu compris ?', h: `<h2>${esc(q[0])}</h2>`, o: [{ h: esc(q[1]), ok: 1 }, { h: esc(q[2]) }, { h: esc(q[3]) }], ret }); }
async function histoire(sem = S.w, d = S.d) {
  const W = SEM[sem - 1], e = W.e;
  const titre = `<p class="s">Épisode ${W.n}</p><h1 class="ru">${acc(W.et[0])}</h1><p class="cons">${esc(W.et[1])}</p>`;
  if (d === 1) {
    if (W.n > 1) { const a = SEM[W.n - 2]; Flux.montre(`<div class="mil"><p class="s">Dans l'épisode précédent</p>${a.e.slice(-2).map(([r, f], i) => ligne(r, f, i)).join('')}<p style="font-size:19px">${esc(TEASE[W.n - 1])}</p></div>`); await suivant('Et maintenant ?'); }
    /* parier avant d'écouter : se tromper d'abord aide à retenir la réponse */
    const [q, ...r] = W.q[0], ord = melange([0, 1, 2]);
    Flux.montre(`<p class="cons">Fais un pari, avant d'écouter.</p><div class="mil"><h2>${esc(q)}</h2><div class="ops">${ord.map(i => `<button class="op" data-v="${i}">${esc(r[i])}</button>`).join('')}</div><p class="s">Tu ne peux pas savoir, et c'est voulu : ton oreille va chercher la réponse.</p></div>`);
    const pari = +await Flux.clic();
    let v; do {
      Flux.montre(`<div class="mil">${titre}<p>${W.n === 1 ? 'Anna reçoit une lettre et une clé qui appartenaient à sa grand-mère. ' : ''}Écoute sans le texte. Attrape ce que tu peux, même trois mots.</p><button class="son" data-v="jeu" aria-label="Écouter l'épisode">${ic('son')}</button><p class="s" id="ou" style="text-align:center"></p></div>`, bouton('J\'ai écouté', 'ok', 'b2'));
      v = await Flux.clic(); if (v === 'jeu') { $('#flow .son').classList.add('lit'); Flux.actif = true; ecouteTout(e, 0, i => { const o = $('#ou'); if (o) o.textContent = i < 0 ? 'Fini. Tu peux réécouter.' : `Phrase ${i + 1} sur ${e.length}`; if (i < 0) $('#flow .son')?.classList.remove('lit'); }); v = await Flux.clic(); arrete(); }
    } while (v === 'jeu');
    Flux.actif = false; Flux.prog(.3); await questionHistoire(W.q[0], pari ? `<p class="s">Avant d'écouter, tu avais parié : ${esc(r[pari])}.</p>` : '<p class="s">Et tu l\'avais deviné avant même d\'écouter.</p>'); Flux.prog(.4); await lisEpisode(W); Flux.prog(.9); await questionHistoire(W.q[1]);
    return bravo('Épisode lu', 'Demain, tu le reconstruiras à l\'oreille.');
  }
  if (d === 2) {
    const c = pige(e.map((x, i) => i).filter(i => { const n = e[i][0].split(' ').filter(t => /[а-яё]/i.test(t)).length; return n >= 3 && n <= 9; }), 6).sort((a, b) => a - b); let k = 0;
    for (const i of c) { const b = e[i][0].split(' ').filter(t => /[а-яё]/i.test(t)).map(t => t.replace(/[^А-Яа-яЁё\u0301\-]/g, '')); await tuiles({ cons: 'Écoute et reconstruis la phrase.', h: btnSon(e[i][0], ''), but: b, mots: 1, dire: e[i][0], ret: `<p class="s">${esc(e[i][1])}</p>` }); Flux.prog(++k / (c.length + 1)); }
    await lisEpisode(W, 2); return bravo('Phrases reconstruites', 'Ton oreille découpe mieux le flot des mots.');
  }
  if (d === 3) return ombre(W);
  if (d === 4) {
    let k = 0; for (const [li, ti, faux] of W.c) { const s = e[li][0]; const m = [...s.matchAll(JETON)][ti]; if (!m) continue; const juste = m[0]; await choix({ cons: 'Quel mot manque ?', ru: 1, h: `<p class="phrase ru">${acc(s.slice(0, m.index))}<span class="trou">?</span>${acc(s.slice(m.index + juste.length))}</p><p class="s">${esc(e[li][1])}</p>`, o: [{ h: acc(juste), ok: 1 }, ...faux.map(x => ({ h: acc(x) }))], ret: `<p class="ru">${acc(s)} ${btnMini(s)}</p>` }); Flux.prog(++k / (W.c.length + 1)); }
    await lisEpisode(W, 2); return bravo('Mots retrouvés', 'Demain, c\'est toi qui racontes.');
  }
  const c = e.length > 7 ? e.filter((x, i) => i % 2 === 0 || i === e.length - 1).slice(0, 7) : e;
  Flux.montre(`<h2>Raconte l'épisode en russe</h2><p>Avance phrase par phrase, à voix haute, avec tes mots. Touche une ligne seulement si tu es bloquée.</p><div>${c.map((x, i) => `<div class="ligne"><button class="son p" style="background:var(--glace);color:var(--encre)" data-r="${i}" aria-label="Voir le russe">${ic('suite')}</button><div><p>${esc(x[1])}</p><p class="ru" style="font-size:19px;color:var(--eau)" hidden>${acc(x[0])}</p></div></div>`).join('')}</div>`, bouton('J\'ai raconté'));
  $$('#flow [data-r]').forEach(b => b.onclick = () => { b.nextElementSibling.lastElementChild.hidden = false; dit(c[b.dataset.r][0]); });
  await Flux.clic(); return bravo('Histoire racontée', S.w < NSEM ? 'La suite la semaine prochaine.' : 'Anna est arrivée à la mer. Toi aussi.');
}
async function lisEpisode(W, cache = 1) {
  Flux.montre(`<div><h1 class="ru">${acc(W.et[0])}</h1><p class="s">Touche un mot pour le comprendre.</p></div><div>${W.e.map(([r, f], i) => ligne(r, f, i, cache)).join('')}</div>`,
    `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${bouton(cache === 2 ? 'Voir le français' : 'Cacher le français', 'fr', 'b2')}${bouton('J\'ai lu')}</div>`);
  while (await Flux.clic('#flow .ff') === 'fr') { const p = $$('#flow .fr'), h = !p[0].hidden; p.forEach(x => x.hidden = h); $('#flow [data-v=fr]').textContent = h ? 'Voir le français' : 'Cacher le français'; }
}

/* répéter dans l'ombre de la voix : reconnaissance vocale, ou enregistrement et comparaison */
async function ombre(W) {
  const l = pige(W.e.map((x, i) => i).filter(i => nu(W.e[i][0]).length < 75), 6).sort((a, b) => a - b); let mode = Reco ? 'reco' : 'mag', k = 0;
  for (const i of l) {
    const [r, f] = W.e[i]; let blob = null, info = '', res = '';
    dit(r);
    for (;;) {
      Flux.montre(`<p class="cons">Écoute, puis répète en collant à la voix.</p><div class="mil"><p class="phrase ru">${res || taps(r)}</p><p class="s">${esc(f)}</p><div style="display:flex;gap:12px;justify-content:center"><button class="son p" data-dit="${esc(r)}" aria-label="Écouter">${ic('son')}</button><button class="lien" data-dit="${esc(r)}" data-lent="1">Lentement</button>${blob ? '<button class="lien" data-v="moi">M\'écouter</button>' : ''}</div><p role="status">${info}</p></div>`,
        `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${bouton(ic('voix') + 'Je parle', 'parle')}${bouton('Suivante', 'ok', 'b2')}</div>${mode === 'reco' ? '<button class="lien s" style="justify-content:center" data-v="mag">M\'enregistrer sans reconnaissance</button>' : ''}`);
      const v = await Flux.clic(); if (v === 'ok') break; if (v === 'moi') { joue(blob); continue; } if (v === 'mag') { mode = 'mag'; continue; }
      tais(); const b = $('#flow [data-v=parle]');
      if (mode === 'reco') {
        b.innerHTML = 'Je t\'écoute…'; b.disabled = true; Flux.actif = true; const x = await Flux.attend(ok => entends().then(ok)); Flux.actif = false;
        if (x.t) { const c = compare(r, x.t); res = c.h; info = c.n === c.t ? 'Tous les mots sont reconnus.' : `${c.n} mots reconnus sur ${c.t}. Les autres sont soulignés.`; }
        else if (/silence|no-speech|aborted/.test(x.e)) info = 'Je n\'ai rien entendu. Rapproche le téléphone et réessaie.'; else { mode = 'mag'; info = 'La reconnaissance vocale n\'est pas disponible ici. Je t\'enregistre à la place, et tu compares.'; }
      } else {
        try { const m = await Flux.attend(ok => enregistre().then(ok, () => ok(null))); if (!m) throw 0; b.innerHTML = ic('stop') + 'Arrêter'; b.dataset.v = 'stop'; Flux.actif = true; await Flux.clic(); Flux.actif = false; blob = await m.stop(); joue(blob); info = 'Compare avec le modèle : l\'accent tombe-t-il au même endroit ?'; }
        catch (e) { if (e === QUITTE) throw e; info = 'Le micro est refusé. Répète à voix haute, puis passe à la suivante. Tu peux l\'autoriser dans les réglages du navigateur.'; }
      }
    }
    Flux.prog(++k / l.length);
  }
  return bravo('Voix échauffée', 'La reconnaissance vérifie les mots, pas ton accent. Pour l\'accent, fie-toi à ton oreille.');
}
function compare(ru, dits) {
  const t = [...ru.matchAll(JETON)].filter(m => /[а-яё]/i.test(m[0])); let best = new Set();
  for (const d of dits) { const a = t.map(m => cle(m[0])), b = cle(d).split(' '), L = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0)); for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? 1 + L[i + 1][j + 1] : Math.max(L[i + 1][j], L[i][j + 1]); const s = new Set(); let i = 0, j = 0; while (i < a.length && j < b.length) if (a[i] === b[j]) { s.add(i); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; if (s.size > best.size) best = s; }
  let h = '', p = 0; t.forEach((m, i) => { h += esc(ru.slice(p, m.index)) + `<i class="${best.has(i) ? 'o' : 'n'}">${acc(m[0])}</i>`; p = m.index + m[0].length; });
  return { h: `<span class="mots">${h}${esc(ru.slice(p))}</span>`, n: best.size, t: t.length };
}

/* ---------- étape : mécanisme ---------- */
const lecon = W => `<div class="lec"><h1 style="margin-bottom:16px">${mixte(W.gt)}</h1>${W.g.map(p => `<p>${mixte(p)}</p>`).join('')}</div>`;
async function exo(w, i) {
  const W = SEM[w - 1], [a, r, b, o, f, y] = W.s[i];
  const bon = await choix({ cons: 'Complète la phrase.', ru: 1, col: o.concat(r).every(x => nu(x).length < 11), h: `<p class="phrase ru">${acc(a)}<span class="trou">?</span>${acc(b)}</p><p class="s">${esc(f)}</p>`, o: [{ h: acc(r), ok: 1 }, ...o.map(x => ({ h: acc(x) }))], ret: `<p class="ru">${acc(a + r + b)} ${btnMini(a + r + b)}</p><p>${mixte(y)}</p>` });
  const k = S.les[w] = S.les[w] || [0, 0]; k[1]++; if (bon) k[0]++; return bon;
}
async function regle() {
  const W = SEM[S.w - 1], n = W.s.length; let file = [], forge = 0;
  if (S.d === 1) { Flux.montre(lecon(W)); await suivant('Essayer'); file = W.s.map((x, i) => [S.w, i]).slice(0, 4); }
  else {
    if (S.d === 2) file = W.s.map((x, i) => [S.w, i]).slice(3); else file = pige(W.s.map((x, i) => [S.w, i]), S.d === 5 ? 2 : 3);
    /* mélange avec d'anciennes leçons, les moins réussies d'abord */
    const av = []; for (let w = 1; w < S.w; w++) { const k = S.les[w] || [0, 0]; av.push([w, (k[0] + 1) / (k[1] + 2) + Math.random() * .5 + (S.w - w > 8 ? .15 : 0)]); }
    av.sort((a, b) => a[1] - b[1]); for (const [w] of av.slice(0, S.d === 5 ? 5 : 3)) file.push([w, Math.random() * SEM[w - 1].s.length | 0]);
    forge = S.d === 5 ? 8 : 6; file = S.d === 2 ? file : melange(file);
  }
  const tot = file.length + forge; let k = 0, bons = 0, vus = 0; const rate = [];
  for (const q of file) { vus++; if (await exo(...q)) bons++; else rate.push(q); Flux.prog(++k / tot); }
  for (const q of rate) await exo(...q);
  if (forge) { const l = forgeListe(forge); for (const q of l) { vus++; if (await forgeQ(q)) bons++; Flux.prog(++k / tot); } }
  await bravo(`${bons} sur ${vus}`, 'Les règles les moins sûres reviendront plus souvent.');
}

/* La Forge : produire la bonne forme d'un mot connu */
const CAS = { gen: ['Génitif', 1, 10], dat: ['Datif', 2, 16], acc: ['Accusatif', 3, 7], inst: ['Instrumental', 4, 17], prep: ['Prépositionnel', 5, 6] };
const CADRE = { gen: ['Здесь нет ', 'Ici, il n\'y a pas de…', 'Нет appelle le génitif.'], dat: ['Я ра́да ', 'Je suis contente de… (« réjouie à »)', 'Рада appelle le datif.'], acc: ['Я ви́жу ', 'Je vois…', 'Видеть appelle l\'accusatif.'], inst: ['Я интересу́юсь ', 'Je m\'intéresse à…', 'Интересоваться appelle l\'instrumental.'], prep: ['Я ду́маю о', 'Je pense à…', 'Думать о appelle le prépositionnel.'] };
const PERS = ['я', 'ты', 'она́', 'мы', 'вы', 'они́'];
/* verbes sans vraie première personne, ou trop figés pour un cadre isolé */
const FIGES = new Set('случиться случаться произойти происходить казаться показаться значить звучать течь хотеться спаться прийтись приходиться следовать стоить состояться кончиться начаться начинаться закончиться открыться удаться удаваться получиться получаться нравиться понравиться болеть существовать сниться светать темнеть касаться относиться называться находиться храниться продолжаться плавиться'.split(' '));
function forgeListe(n) {
  const noms = MOTS.filter(m => m.p === 'n' && m.f.length && S.c[m.id]), verbes = MOTS.filter(m => m.p === 'v' && m.f.length && S.c[m.id] && !FIGES.has(m.k)), o = [];
  const cas = Object.keys(CAS).filter(c => S.w >= CAS[c][2]); let essai = 0;
  while (o.length < n && essai++ < 200) {
    if (verbes.length && S.w >= 3 && (!cas.length || Math.random() < .4)) {
      const m = verbes[Math.random() * verbes.length | 0]; const passe = S.w >= 9 && Math.random() < .4; if (!passe && m.i === 'p' && S.w < 15) continue; 
      const i = passe ? 6 + (Math.random() * 3 | 0) : Math.random() * 6 | 0; if (m.f[i]) o.push({ m, i, v: 1 });
    } else if (cas.length && noms.length) {
      const m = noms[Math.random() * noms.length | 0]; const p = cas.map(c => { const k = S.cas[c] || [0, 0]; return 1.3 - (k[0] + 1) / (k[1] + 2); }); let r = Math.random() * p.reduce((a, b) => a + b, 0), c = cas[0]; for (let i = 0; i < cas.length; i++) { r -= p[i]; if (r <= 0) { c = cas[i]; break; } }
      const pl = m.f[6] && Math.random() < .35 && S.w >= { gen: 19, acc: 8, dat: 28, inst: 28, prep: 28 }[c]; const i = CAS[c][1] + (pl ? 6 : 0);
      if (!m.f[i] || (c === 'acc' && S.w < 13 && (pl ? m.f[9] !== m.f[6] : m.i === 'm' && m.f[3] !== m.f[0])) || (pl && c === 'acc' && S.w < 19 && m.f[9] !== m.f[6])) continue; o.push({ m, i, c, pl });
    } else break;
  }
  return o;
}
async function forgeQ({ m, i, c, pl, v }) {
  const but = m.f[i], bare = nu(but); let phrase, fr, y, tag;
  if (v) { const passe = i > 5; phrase = passe ? ['он ', 'она́ ', 'они́ '][i - 6] : PERS[i] + ' '; tag = passe ? 'au passé' : m.i === 'p' ? 'au futur perfectif' : 'au présent'; fr = `${esc(m.fr)}, ${tag}`; y = passe ? 'Le passé s\'accorde en genre et en nombre, pas en personne.' : m.i === 'p' ? 'Un perfectif conjugué parle du futur.' : 'La fin du verbe suit la personne.'; }
  else { phrase = CADRE[c][0]; if (c === 'prep') phrase += /^[аэиоу]/i.test(bare) ? 'б ' : ' '; fr = CADRE[c][1] + ` (${esc(prem(m.fr))}${pl ? ', au pluriel' : ''})`; y = CADRE[c][2]; }
  const h = `<p class="s" style="text-align:center">Forge : ${v ? 'verbe' : CAS[c][0].toLowerCase()}</p><p class="phrase ru" style="text-align:center">${acc(phrase)}<span class="trou">${acc(m.ru)}</span></p><p class="s" style="text-align:center">${fr}</p>`, ret = `<p class="ru">${acc(phrase + but)} ${btnMini(phrase + but)}</p><p>${y}</p>`;
  let bon; const autres = [...new Set(m.f.filter(x => x && nu(x) !== bare))].filter((x, j, a) => a.findIndex(z => nu(z) === nu(x)) === j);
  const k = c ? S.cas[c] = S.cas[c] || [0, 0] : S.cas.verbe = S.cas.verbe || [0, 0];
  if (S.cfg.clav && k[1] >= 12 && k[0] / k[1] > .7 && bare.length < 14 && Math.random() < .5) bon = await ecris({ cons: 'Mets le mot à la bonne forme.', h, but, ret }) > 1;
  else if (autres.length) bon = await choix({ cons: 'Quelle forme convient ?', ru: 1, col: 1, h, o: [{ h: acc(but), ok: 1 }, ...pige(autres, 3).map(x => ({ h: acc(x) }))], ret }); else return true;
  k[1]++; if (bon) k[0]++; return bon;
}

/* ---------- étape : à voix haute ---------- */
const palier = () => S.w <= 4 ? [30, 20, 15] : S.w <= 16 ? [60, 45, 30] : [120, 90, 60];
function demandeClaude(w = S.w) {
  const vu = SEM.slice(Math.max(0, w - 6), w).map(x => '- ' + nu(x.gt)).join('\n'), voc = pige(MOTS.filter(m => m.w <= w && S.c[m.id]), 30).map(m => m.k).join(', ');
  return `Sois mon partenaire de conversation en russe. Je suis francophone, une femme, en semaine ${w} sur 48 de mon apprentissage.\nThème : ${nu(SEM[w - 1].p)}\nRègles :\n1. Écris en russe, avec des phrases courtes et des mots simples, une seule question à la fois.\n2. Quand je fais une erreur importante, ne donne pas la réponse : signale l'endroit et pousse-moi à me reprendre. Si je bloque, corrige avec une explication d'une ligne en français.\n3. Après dix échanges, donne-moi mes trois erreurs les plus utiles à travailler.\nGrammaire vue récemment :\n${vu}${voc ? `\nMots que je connais, entre autres : ${voc}` : ''}`;
}
async function copie(t) { try { await navigator.clipboard.writeText(t); toast('Copié. Colle-le dans une nouvelle conversation.'); } catch (e) { pop(`<div class="rg"><h3>Copie ce texte</h3><button class="x" data-ferme aria-label="Fermer">${ic('x')}</button></div><textarea readonly style="color:var(--encre)">${esc(t)}</textarea>`); $('#pop textarea').select(); } }
async function voix() {
  const w = S.d === 4 && S.w > 1 ? S.w - 1 : S.w, W = SEM[w - 1], aides = pige((parSem[w] || []).filter(m => S.c[m.id] && m.p !== 'o'), 6), T = palier();
  const sujet = `<h2>${mixte(W.p)}</h2>`, aide = aides.length ? `<div><p class="s">Mots à placer si tu peux</p><p class="ru" style="font-size:19px">${aides.map(m => `<span class="w" data-dit="${esc(m.ru)}">${acc(m.ru)}</span>`).join(', ')}</p></div>` : '';
  Flux.montre(`<p class="cons">${['Parle sans préparer longtemps. Les trous de mémoire sont utiles.', 'Le même récit trois fois, avec moins de temps à chaque fois. La répétition libère ton attention.', 'Discute avec Claude, ou avec quelqu\'un qui parle russe.', S.w > 1 ? 'Reprends le thème de la semaine dernière. Tu devrais aller plus loin.' : 'Reprends le thème en ajoutant deux phrases.', 'Enregistre la version de la semaine. Tu la réécouteras dans quelques mois.'][S.d - 1]}</p><div class="mil">${sujet}${aide}</div>`,
    S.d === 3 ? bouton('Copier la consigne pour Claude', 'copie') + bouton('J\'ai discuté', 'ok', 'b2') : bouton(ic('voix') + 'Je commence', 'go') + '<button class="lien" style="justify-content:center" data-v="muet">Je ne peux pas parler maintenant</button>');
  let v = await Flux.clic();
  if (S.d === 3) { while (v === 'copie') { await copie(demandeClaude()); v = await Flux.clic(); } return bravo('Conversation faite', 'Note la correction qui t\'a surprise : c\'est elle qu\'il faut redire demain.'); }
  if (v === 'muet') { Flux.montre(`<p class="cons">Alors parle dans ta tête : formule cinq phrases en russe sur ce thème.</p><div class="mil">${sujet}${aide}</div>`); await suivant('C\'est fait'); return bravo('Dit en silence', 'Garde un moment demain pour le dire à voix haute.'); }
  let blob = null; const tours = S.d === 2 ? T : [T[0]];
  for (let i = 0; i < tours.length; i++) {
    const m = await Flux.attend(ok => enregistre().then(ok, () => ok(null))); let reste = tours[i];
    Flux.montre(`<p class="cons">${tours.length > 1 ? `Tour ${i + 1} sur ${tours.length}` : 'À toi'}${m ? '' : ', sans enregistrement'}</p><div class="mil"><div class="minu" role="timer">${reste}</div>${sujet}${aide}</div>`, bouton('J\'ai fini'));
    Flux.actif = true; const h = setInterval(() => { reste--; const e = $('#flow .minu'); if (e) e.textContent = Math.max(0, reste); if (reste <= 0) { clearInterval(h); bip(1); $('#flow [data-v=ok]')?.click(); } }, 1000);
    try { await Flux.clic(); } finally { clearInterval(h); Flux.actif = false; if (m) blob = await m.stop(); }
    Flux.prog((i + 1) / (tours.length + 1));
  }
  for (;;) {
    Flux.montre(`<div class="mil"><h2>Réécoute-toi une fois</h2><p>Cherche une seule chose à améliorer : une fin de mot, un accent, une hésitation. Puis redis cette phrase-là.</p>${blob ? `<button class="btn b2" data-v="moi">${ic('son')}M'écouter</button>` : '<p class="s">Aucun enregistrement : le micro n\'était pas disponible.</p>'}</div>`, bouton(blob && S.d === 5 ? 'Garder cette capsule' : 'Terminer'));
    if (await Flux.clic() === 'moi') joue(blob); else break;
  }
  if (blob && S.d === 5) { try { await magasin('readwrite', s => s.put({ k: Date.now(), w: S.w, b: blob })); } catch (e) { toast('La capsule n\'a pas pu être enregistrée.'); } }
  await bravo('Tu as parlé russe', 'Peu importe les fautes : c\'est en cherchant tes mots que tu les rends disponibles.');
}

/* ---------- étape : monde ---------- */
const choixMonde = () => (MONDE.find(m => S.w >= m[0] && S.w <= m[1]) || MONDE[3])[2];
function monde() { location.hash = '#monde'; }
/* ---------- étape : avant de dormir ---------- */
async function nuit() {
  const j = jour(); let l = Object.keys(S.c).filter(id => S.c[id][6] === j && S.c[id][3] === 1 && mot(id)); if (l.length < 6) l = l.concat(pige(Object.keys(S.c).filter(id => !l.includes(id) && mot(id)).sort((a, b) => force(a) - force(b)).slice(0, 20), 10 - l.length));
  if (!l.length) return bravo('Bonne nuit', 'Rencontre d\'abord quelques mots, et reviens ici ce soir.');
  l = l.slice(0, 14).map(mot); let k = 0;
  for (const m of l) { Flux.montre(`<p class="cons">Retrouve-le dans ta tête, puis touche.</p><div class="mil">${consigneFr(m)}<p class="gros ru" id="rep" style="text-align:center;visibility:hidden">${acc(m.ru)}</p></div>`, bouton('Voir')); await Flux.clic(); $('#rep').style.visibility = ''; dit(m.ru, { vit: .8 }); await suivant('Suivant'); Flux.prog(++k / l.length); }
  await bravo('<span class="ru">Споко́йной но́чи</span>', 'Bonne nuit. Le reste se fait en dormant.');
}
/* ---------- étincelle : cinq minutes ---------- */
async function etincelle() {
  await Flux.lance(async () => {
    const d = dus(); const l = (d.length ? d : pige(Object.keys(S.c).filter(mot), 10)).slice(0, 12);
    if (l.length && d.length) await revisions(l); else if (l.length) { for (const id of l) await question(mot(id), 0); }
    const W = SEM[Math.max(0, S.w - 1)], x = W.e[Math.random() * W.e.length | 0];
    Flux.montre(`<p class="cons">Une phrase à dire trois fois, à voix haute.</p><div class="mil"><p class="phrase ru">${taps(x[0])}</p><p class="s">${esc(x[1])}</p>${btnSon(x[0], '')}</div>`); dit(x[0]); await suivant('Dit');
    await bravo('Étincelle allumée', 'Cinq minutes gardent la rivière ouverte. C\'est une vraie séance.');
  }); rend();
}
/* ---------- bilan toutes les douze semaines ---------- */
async function bilan() {
  const w0 = S.w - 11, sem = Array.from({ length: 12 }, (_, i) => w0 + i); const r = {};
  Flux.montre(`<div class="mil"><h1>Bilan des semaines ${w0} à ${S.w}</h1><p>Quatre épreuves notées, inspirées des rubriques du ТРКИ, puis une prise de parole. L'examen exige 66 % à chaque épreuve : c'est notre repère.</p><p class="s">Ce bilan est un repère personnel sur le contenu de Dégel. Il ne prédit pas ta note à l'examen officiel.</p></div>`); await suivant('Commencer');
  let k = 0; const fin = 34, plus = b => { Flux.prog(++k / fin); return b ? 1 : 0; };
  let n = 0; for (const w of pige([...sem], 12)) n += plus(await exo(w, Math.random() * SEM[w - 1].s.length | 0)); r['Grammaire'] = n / 12;
  const ph = pige(sem.flatMap(w => SEM[w - 1].e).filter(x => nu(x[0]).length > 18 && nu(x[0]).length < 80), 30);
  n = 0; for (let i = 0; i < 8; i++) n += plus(await choix({ cons: 'Écoute. Que dit la voix ?', h: btnSon(ph[i][0], ''), dire: ph[i][0], o: [{ h: esc(ph[i][1]), ok: 1 }, { h: esc(ph[(i + 9)][1]) }, { h: esc(ph[(i + 18)][1]) }], ret: `<p class="ru">${acc(ph[i][0])}</p>` })); r['Écoute'] = n / 8;
  const tr = pige(sem.flatMap(w => SEM[w - 1].c.map(c => [SEM[w - 1], c])), 8);
  n = 0; for (const [W, [li, ti, faux]] of tr) { const s = W.e[li][0], m = [...s.matchAll(JETON)][ti]; n += plus(await choix({ cons: 'Lis et complète.', ru: 1, h: `<p class="phrase ru">${acc(s.slice(0, m.index))}<span class="trou">?</span>${acc(s.slice(m.index + m[0].length))}</p>`, o: [{ h: acc(m[0]), ok: 1 }, ...faux.map(x => ({ h: acc(x) }))], ret: `<p class="s">${esc(W.e[li][1])}</p>` })); } r['Lecture'] = n / tr.length;
  const ec = pige(MOTS.filter(m => m.w >= w0 && m.w <= S.w && !/[ \-]/.test(m.ru) && nu(m.ru).length > 3 && nu(m.ru).length < 12), 6);
  n = 0; for (const m of ec) n += plus(await qEcris(m) > 1); r['Écriture'] = n / 6;
  Flux.montre(`<p class="cons">Deux minutes de parole, sans notes.</p><div class="mil"><h2>${mixte(SEM[S.w - 1].p)}</h2><p>Puis note-toi honnêtement. As-tu tenu deux minutes, avec des phrases reliées, en te faisant comprendre ?</p></div>`, `<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">${bouton('Non', 0, 'b2')}${bouton('En partie', 1, 'b2')}${bouton('Oui', 2)}</div>`);
  r['Parole (ton avis)'] = +await Flux.clic() / 2; S.bil[S.w] = r; garde();
  Flux.montre(`<h1>Ton bilan</h1><div>${barres(r)}</div><p>${Object.values(r).every(x => x >= .66) ? 'Toutes les rubriques passent le repère de 66 %.' : 'Sous 66 %, la rubrique mérite deux ou trois jours de plus. Dans Fleuve, reprends les leçons concernées avant d\'avancer.'}</p>`); await suivant('Terminer');
}
const barres = r => Object.entries(r).map(([k, v]) => `<div class="barre"><span>${k}</span><div><i style="width:${v * 100}%"></i></div><span>${Math.round(v * 100)} %</span></div>`).join('');
