/* Écrans de l'administration (HTML). Tout le texte est en français, court et accompagné d'icônes. */
import { icon } from './icons.js';
import { SITE_BASE } from './config.js';
import { catsOf } from './util.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const STEPS = [
  { key: 'photo', icon: 'camera',     title: 'La photo du tableau', hint: 'Prenez une photo ou choisissez-en une dans la galerie.' },
  { key: 'title', icon: 'pen-line',   title: 'Le nom du tableau',   hint: 'Écrivez le titre en français.' },
  { key: 'desc',  icon: 'align-left', title: 'La description',      hint: 'Quelques phrases sur le tableau (facultatif).' },
  { key: 'size',  icon: 'ruler',      title: 'Taille et prix',      hint: 'Largeur et hauteur en centimètres, puis le prix.' },
  { key: 'cat',   icon: 'tag',        title: 'Le type de tableau',  hint: 'Touchez un ou plusieurs thèmes.' }
];

const tabbar = (active) => `
  <nav class="tabbar" aria-label="Menu">
    <button class="tab ${active === 'list' ? 'on' : ''}" data-act="go-list">${icon('image', 28)}<span>Mes tableaux</span></button>
    <button class="tab add" data-act="new">${icon('circle-plus', 28)}<span>Ajouter</span></button>
    <button class="tab ${active === 'stats' ? 'on' : ''}" data-act="go-stats">${icon('chart-column', 28)}<span>Visites</span></button>
  </nav>`;

export function setup(){
  return `
  <main class="screen center">
    <div class="brand">L</div>
    <h1 class="display">Galerie Lina</h1>
    <p class="muted">Entrez le code d’accès pour connecter l’administration.</p>
    <label class="field">${icon('lock', 22)}
      <input id="tokenInput" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Code d’accès" data-field="token">
    </label>
    <button class="btn primary" data-act="connect">Se connecter</button>
  </main>`;
}

const thumbSrc = (state, a) => state.thumbs[a.id] || (SITE_BASE + a.thumb);
const emojisOf = (state, a) => catsOf(a).map(id => (state.categories.find(c => c.id === id) || {}).emoji || '').filter(Boolean).join(' ');
const thumbHtml = (state, a) => `<span class="thumb">${icon('image', 26)}<img src="${esc(thumbSrc(state, a))}" alt="" loading="lazy" onerror="this.remove()"></span>`;

function item(state, a){
  const chips = (a.sold ? `<span class="chip sold">Vendu</span>` : '')
    + (state.dups.has(a.id) ? `<span class="chip warn">${icon('triangle-alert', 13)} Nom en double</span>` : '')
    + (a.needsTranslation ? `<span class="chip wait">Traduction en attente</span>` : '');
  const sub = [esc(a.dims || ''), emojisOf(state, a)].filter(Boolean).join(' · ');
  if(state.order){
    return `<li class="card order" data-id="${esc(a.id)}">${thumbHtml(state, a)}
      <span class="meta"><strong>${esc(a.titleFr || a.titleEn || a.id)}</strong><small>${sub}</small>${chips}</span>
      <span class="grip" aria-hidden="true">${icon('grip-vertical', 26)}</span></li>`;
  }
  return `<li class="card" data-act="edit" data-id="${esc(a.id)}" role="button" tabindex="0">${thumbHtml(state, a)}
    <span class="meta"><strong>${esc(a.titleFr || a.titleEn || a.id)}</strong><small>${sub}</small>
      <button class="pricebtn" data-act="price" data-id="${esc(a.id)}" aria-label="Modifier le prix">${icon('banknote', 18)}<b>${esc(a.price || '')}</b>${icon('pencil', 16)}</button>
      ${chips}</span>
    <button class="round pen" data-act="edit" data-id="${esc(a.id)}" aria-label="Modifier ce tableau">${icon('pencil', 24)}</button></li>`;
}

function triptychCard(state){
  const tp = state.list.filter(a => a.category === 'triptyques'); if(!tp.length) return '';
  return `<li class="card tri" data-act="go-tri" role="button" tabindex="0">
    <span class="tri-thumbs">${tp.slice(0, 3).map(a => `<img src="${esc(thumbSrc(state, a))}" alt="" onerror="this.remove()">`).join('')}</span>
    <span class="meta"><strong>Triptyque</strong><small>3 panneaux · ${esc(state.triPrice)}</small></span>
    <span class="round pen">${icon('pencil', 24)}</span></li>`;
}

function chipsRow(state){
  const base = state.list.filter(a => a.category !== 'triptyques');
  const count = (id) => id === 'all' ? base.length : base.filter(a => catsOf(a).includes(id)).length;
  const one = (id, label) => `<button class="fchip ${state.filterCat === id ? 'on' : ''}" data-act="filter" data-id="${esc(id)}">${label} <b>${count(id)}</b></button>`;
  return `<div class="fchips">${one('all', 'Tous')}${state.categories.map(c => one(c.id, `${esc(c.emoji || '')} ${esc(c.fr)}`)).join('')}</div>`;
}

export function list(state){
  const base = state.list.filter(a => a.category !== 'triptyques');
  const arts = state.order
    ? state.order.map(id => state.list.find(a => a.id === id)).filter(Boolean)
    : base.filter(a => state.filterCat === 'all' || catsOf(a).includes(state.filterCat));
  return `
  <header class="top"><div class="top-in">
    <h1 class="display">Mes tableaux <span class="count">${arts.length}</span></h1>
    ${state.order
      ? `<button class="round light" aria-label="Annuler" data-act="order-cancel">${icon('x', 22)}</button>`
      : `<button class="round light" aria-label="Changer l’ordre" data-act="order-start">${icon('arrow-up-down', 22)}</button>
         <button class="round light" aria-label="Réglages" data-act="go-settings">${icon('settings', 22)}</button>`}
  </div></header>
  <main class="screen with-tabs">
    ${state.order ? `<p class="notice">${icon('grip-vertical', 22)} Maintenez le doigt sur un tableau, puis glissez-le à la place voulue.</p>` : chipsRow(state)}
    <ul class="cards ${state.order ? 'ordering' : ''}">${state.order || state.filterCat !== 'all' ? '' : triptychCard(state)}${arts.map(a => item(state, a)).join('')}</ul>
  </main>
  ${state.order
    ? `<div class="savebar ${state.orderDirty ? 'on' : ''} ${state.barAnim ? 'pop' : ''}"><button class="btn ok" data-act="order-save">${icon('check', 24)} Enregistrer l’ordre</button></div>`
    : tabbar('list')}`;
}

const catTiles = (state, d) => `<div class="tiles ${state.categories.length > 6 ? 'compact' : ''}">${state.categories.map(c =>
  `<button class="tile ${d.categories.includes(c.id) ? 'on' : ''}" data-act="cat" data-id="${esc(c.id)}"><b>${esc(c.emoji || '🖼')}</b><span>${esc(c.fr)}</span></button>`).join('')}</div>`;

const dupBox = `<p class="err" id="dupMsg" hidden></p>`;

function stepBody(state){
  const d = state.draft, k = STEPS[state.step].key;
  if(k === 'photo'){
    const src = d.photo ? d.photo.previewUrl : (d.existing ? (state.thumbs[d.id] || SITE_BASE + d.existing.thumb) : '');
    return `
      <input id="photoInput" class="vh" type="file" accept="image/*" data-field="photo">
      <label for="photoInput" class="photo-drop ${src ? 'has' : ''}">
        ${src ? `<img src="${esc(src)}" alt="Photo du tableau">` : `${icon('camera', 56)}<span>Toucher pour ajouter la photo</span>`}
      </label>
      ${src ? `<label for="photoInput" class="btn ghost">${icon('camera', 22)} Changer la photo</label>` : ''}`;
  }
  if(k === 'title') return `<input class="big-input" data-field="titleFr" value="${esc(d.titleFr)}" placeholder="Ex. : La ruelle bleue" maxlength="80" autocomplete="off" enterkeyhint="done">${dupBox}`;
  if(k === 'desc')  return `<textarea class="big-input area" data-field="descFr" rows="8" placeholder="Décrivez le tableau : sujet, couleurs, inspiration…" maxlength="900">${esc(d.descFr)}</textarea>`;
  if(k === 'size'){
    return `
      <div class="pair">
        <label class="mini"><span>Largeur</span><div class="unit"><input data-field="width" inputmode="decimal" value="${esc(d.width)}" placeholder="80"><em>cm</em></div></label>
        <span class="times">×</span>
        <label class="mini"><span>Hauteur</span><div class="unit"><input data-field="height" inputmode="decimal" value="${esc(d.height)}" placeholder="60"><em>cm</em></div></label>
      </div>
      <label class="mini wide"><span>Prix</span><div class="unit"><input data-field="price" inputmode="numeric" value="${esc(d.price)}" placeholder="1500"><em>DT</em></div></label>`;
  }
  return `
    ${catTiles(state, d)}
    <button class="switch-row ${d.sold ? 'on' : ''}" data-act="sold" role="switch" aria-checked="${d.sold ? 'true' : 'false'}">
      <span>Ce tableau est vendu</span><i class="switch"><i></i></i>
    </button>`;
}

export function wizard(state){
  const s = STEPS[state.step], last = state.step === STEPS.length - 1;
  return `
  <header class="top"><div class="top-in">
    <button class="round light" aria-label="Retour" data-act="back">${icon('chevron-left', 24)}</button>
    <div class="dots" aria-label="Étape ${state.step + 1} sur ${STEPS.length}">${STEPS.map((_, i) => `<i class="${i === state.step ? 'now' : i < state.step ? 'past' : ''}"></i>`).join('')}</div>
    <span class="spacer"></span>
  </div></header>
  <main class="screen wiz">
    <div class="step-ic">${icon(s.icon, 34)}</div>
    <h2 class="display">${s.title}</h2>
    <p class="muted">${s.hint}</p>
    <div class="step-body">${stepBody(state)}</div>
  </main>
  <footer class="cta">
    <button id="nextBtn" class="btn ${last ? 'ok' : 'primary'}" data-act="next">
      ${last ? `${icon('check', 24)} Publier` : `Continuer ${icon('chevron-right', 24)}`}
    </button>
  </footer>`;
}

export function done(state){
  return `
  <main class="screen center done">
    <div class="big-ok">${icon('circle-check', 88)}</div>
    <h2 class="display">${esc(state.done.message)}</h2>
    <p class="muted">${esc(state.done.sub)}</p>
    <button class="btn primary" data-act="go-list">Voir mes tableaux</button>
    ${state.done.again ? `<button class="btn ghost" data-act="new">${icon('circle-plus', 22)} Ajouter un autre tableau</button>` : ''}
  </main>`;
}

export const busy = (text, cancelable) => `<div class="overlay"><div class="box"><i class="spin"></i><p>${esc(text)}</p>${cancelable ? `<button class="btn ghost" data-act="cancel-busy">Annuler</button>` : ''}</div></div>`;

export const confirmBox = (c) => `
  <div class="overlay"><div class="box ask">
    <p>${esc(c.text)}</p>
    <button class="btn ${c.danger ? 'danger' : 'primary'}" data-act="confirm-yes">${esc(c.yes)}</button>
    <button class="btn ghost" data-act="confirm-no">${esc(c.no)}</button>
  </div></div>`;

export const toast = (t) => `<div class="toast ${t.kind || ''}" role="status">${icon(t.kind === 'ok' ? 'circle-check' : 'circle-alert', 22)}<span>${esc(t.text)}</span></div>`;

/* ---- Écran de modification : tout au même endroit, chaque champ avec son crayon ---- */
const sec = (ic, label, body) => `
  <section class="sec">
    <div class="sec-h"><span class="sec-ic">${icon(ic, 22)}</span><label>${label}</label><span class="pen-badge">${icon('pencil', 18)}</span></div>
    ${body}
  </section>`;

export function editForm(state){
  const d = state.draft, tri = !!d.tri;
  const src = d.photo ? d.photo.previewUrl : (d.existing ? (state.thumbs[d.id] || SITE_BASE + d.existing.thumb) : '');
  return `
  <header class="top"><div class="top-in">
    <button class="round light" aria-label="Retour" data-act="back">${icon('chevron-left', 24)}</button>
    <h1 class="display">Modifier</h1>
    ${tri ? '<span class="spacer"></span>' : `<button class="round light" aria-label="Partager" data-act="share" data-id="${esc(d.id)}">${icon('share-2', 22)}</button>`}
  </div></header>
  <main class="screen wiz form">
    <section class="sec photo-sec">
      <input id="photoInput" class="vh" type="file" accept="image/*" data-field="photo">
      <label for="photoInput" class="photo-edit"><img src="${esc(src)}" alt="Photo du tableau"><span class="photo-pen">${icon('pencil', 20)} Changer la photo</span></label>
    </section>
    ${sec('pen-line', 'Nom du tableau', `<input class="big-input" data-field="titleFr" value="${esc(d.titleFr)}" maxlength="80" autocomplete="off">${dupBox}`)}
    ${tri ? '' : sec('banknote', 'Prix', `<div class="unit big"><input data-field="price" inputmode="numeric" value="${esc(d.price)}" placeholder="1500"><em>DT</em></div>`)}
    ${sec('align-left', 'Description', `<textarea class="big-input area" data-field="descFr" rows="6" maxlength="900">${esc(d.descFr)}</textarea>`)}
    ${tri ? '' : sec('ruler', 'Taille (cm)', `<div class="pair">
        <label class="mini"><span>Largeur</span><div class="unit"><input data-field="width" inputmode="decimal" value="${esc(d.width)}"><em>cm</em></div></label>
        <span class="times">×</span>
        <label class="mini"><span>Hauteur</span><div class="unit"><input data-field="height" inputmode="decimal" value="${esc(d.height)}"><em>cm</em></div></label></div>`)}
    ${tri ? '' : sec('tag', 'Types de tableau', catTiles(state, d))}
    ${tri ? '' : `<button class="switch-row ${d.sold ? 'on' : ''}" data-act="sold" role="switch" aria-checked="${d.sold ? 'true' : 'false'}">
      <span>Ce tableau est vendu</span><i class="switch"><i></i></i>
    </button>
    <button class="btn danger-ghost" data-act="delete">${icon('trash-2', 22)} Supprimer ce tableau</button>`}
  </main>
  <footer class="cta">
    <button id="nextBtn" class="btn ok" data-act="next">${icon('check', 24)} Enregistrer</button>
  </footer>`;
}

export const priceModal = (p) => `
  <div class="overlay"><div class="box ask">
    <h3 class="display">Modifier le prix</h3>
    <p class="sub">${esc(p.title)}</p>
    <div class="unit big"><input id="quickPrice" data-field="quickPrice" inputmode="numeric" value="${esc(p.value)}" placeholder="1500"><em>DT</em></div>
    <button class="btn ok" data-act="price-save">${icon('check', 24)} Enregistrer</button>
    <button class="btn ghost" data-act="price-cancel">Annuler</button>
  </div></div>`;

/* ---- Réglages ---- */
const back = (title, act = 'go-list') => `
  <header class="top"><div class="top-in">
    <button class="round light" aria-label="Retour" data-act="${act}">${icon('chevron-left', 24)}</button>
    <h1 class="display">${title}</h1><span class="spacer"></span>
  </div></header>`;

export function settings(state){
  const s = state.settings, pending = state.list.filter(a => a.needsTranslation).length;
  return `${back('Réglages')}
  <main class="screen form">
    <button class="btn ghost big" data-act="go-about">${icon('user-round', 22)} Fiche de l’artiste</button>
    <button class="btn ghost big" data-act="go-cats">${icon('tags', 22)} Catégories <span class="count">${state.categories.length}</span></button>

    <section class="sec">
      <div class="sec-h"><span class="sec-ic">${icon('languages', 22)}</span><label>Traduction automatique</label>${s.hasGemini ? `<span class="ok-pill">${icon('check', 16)} Active</span>` : ''}</div>
      <p class="help">Clé gratuite Google Gemini. Elle reste sur cet appareil.</p>
      <label class="field wide">${icon('key-round', 22)}<input type="password" data-field="gemini" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${s.hasGemini ? '•••••••• (déjà enregistrée)' : 'Clé Gemini'}" value="${esc(s.gemini)}"></label>
      <button class="btn primary" data-act="save-gemini">${icon('sparkles', 22)} Enregistrer et tester</button>
    </section>
    <button class="btn ghost big" data-act="go-trlist">${icon('languages', 22)} Vérifier les traductions${pending ? ` <span class="count">${pending}</span>` : ''}</button>

    <section class="sec">
      <div class="sec-h"><span class="sec-ic">${icon('share-2', 22)}</span><label>Aperçu de partage</label></div>
      <p class="help">Crée, pour chaque tableau, une page avec sa photo et son nom : quand le lien est envoyé par WhatsApp, l’aperçu s’affiche. À faire une fois pour les anciens tableaux ; les nouveaux se font tout seuls.</p>
      <button class="btn primary" data-act="gen-share">${icon('sparkles', 22)} Créer les pages de partage</button>
    </section>

    <section class="sec">
      <div class="sec-h"><span class="sec-ic">${icon('chart-column', 22)}</span><label>Statistiques des visites</label>${s.hasGc ? `<span class="ok-pill">${icon('check', 16)} Actif</span>` : ''}</div>
      <p class="help">Compte gratuit sur goatcounter.com. Le code est le début de l’adresse : <b>lina</b>.goatcounter.com.</p>
      <label class="mini"><span>Code GoatCounter</span><div class="unit"><input data-field="gcCode" value="${esc(s.gcCode)}" placeholder="lina" autocapitalize="off" spellcheck="false"></div></label>
      <label class="mini wide"><span>Clé API (lecture)</span><div class="unit"><input type="password" data-field="gcKey" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(s.gcKey)}" placeholder="${s.hasGc ? '•••••••• (déjà enregistrée)' : 'Clé API'}"></div></label>
      <button class="btn primary" data-act="save-gc">${icon('check', 22)} Enregistrer</button>
    </section>

    <button class="btn danger-ghost" data-act="logout">${icon('log-out', 22)} Se déconnecter</button>
  </main>`;
}

/* ---- Catégories ---- */
export function cats(state){
  const base = state.list.filter(a => a.category !== 'triptyques');
  return `${back('Catégories', 'go-settings')}
  <main class="screen">
    <ul class="cards">${state.categories.map(c => `
      <li class="card" data-act="cat-edit" data-id="${esc(c.id)}" role="button" tabindex="0">
        <span class="catemo">${esc(c.emoji || '🖼')}</span>
        <span class="meta"><strong>${esc(c.fr)}</strong><small>${base.filter(a => catsOf(a).includes(c.id)).length} tableau(x)</small></span>
        <span class="round pen">${icon('pencil', 22)}</span></li>`).join('')}</ul>
    <button class="btn primary" style="margin-top:16px" data-act="cat-new">${icon('circle-plus', 22)} Nouvelle catégorie</button>
    ${state.categories.some(c => /sidibou/.test(String(c.fr || '').toLowerCase().normalize('NFD').replace(/[^a-z]/g, ''))) ? '' : `<button class="btn ghost" data-act="cat-sidi">${icon('sparkles', 22)} Créer « Sidi Bou Saïd » automatiquement</button>`}
  </main>`;
}

const EMOJIS = ['🕌', '🐪', '🐎', '🌊', '👩', '🏺', '🌿', '🎨', '🌅', '🏛️', '⛵', '🕊️', '🌸', '☀️'];

export function catedit(state){
  const c = state.catDraft, base = state.list.filter(a => a.category !== 'triptyques');
  return `${back(c.isNew ? 'Nouvelle catégorie' : 'Catégorie', 'go-cats')}
  <main class="screen form">
    <section class="sec">
      <div class="sec-h"><span class="sec-ic">${icon('pen-line', 22)}</span><label>Nom (français)</label><span class="pen-badge">${icon('pencil', 18)}</span></div>
      <input class="big-input" data-field="catFr" value="${esc(c.fr)}" maxlength="40" placeholder="Ex. : Sidi Bou Saïd" autocomplete="off">
      <p class="err" id="catDup" hidden></p>
      <p class="help" style="margin-top:10px">Les versions anglaise et arabe sont traduites automatiquement.</p>
    </section>
    <section class="sec">
      <div class="sec-h"><span class="sec-ic">${icon('sparkles', 22)}</span><label>Symbole</label></div>
      <div class="emoji-row">${EMOJIS.map(e => `<button class="emo ${c.emoji === e ? 'on' : ''}" data-act="cat-emoji" data-id="${e}">${e}</button>`).join('')}</div>
    </section>
    <section class="sec">
      <div class="sec-h"><span class="sec-ic">${icon('image', 22)}</span><label>Tableaux de cette catégorie <span class="count">${c.members.size}</span></label></div>
      <p class="help">Astuce : écrivez un mot (ex. <b>sidi</b>) puis « Cocher » : tous les tableaux dont le nom contient ce mot sont cochés.</p>
      <div class="kwrow"><input class="big-input" data-field="catKw" value="${esc(c.kw || '')}" placeholder="Mot à chercher" autocapitalize="off" autocomplete="off"><button class="btn primary" data-act="cat-kw">Cocher</button></div>
      <ul class="checks">${base.map(a => `
        <li><button class="chk ${c.members.has(a.id) ? 'on' : ''}" data-act="cat-member" data-id="${esc(a.id)}">
          ${thumbHtml(state, a)}<span class="meta"><strong>${esc(a.titleFr || a.id)}</strong><small>${esc(emojisOf(state, a))}</small></span>
          <i class="box">${icon('check', 20)}</i></button></li>`).join('')}</ul>
    </section>
    ${c.isNew ? '' : `<button class="btn danger-ghost" data-act="cat-delete">${icon('trash-2', 22)} Supprimer cette catégorie</button>`}
  </main>
  <footer class="cta"><button id="catSave" class="btn ok" data-act="cat-save">${icon('check', 24)} Enregistrer</button></footer>`;
}

/* ---- Triptyque ---- */
export function tri(state){
  const tp = state.list.filter(a => a.category === 'triptyques');
  return `${back('Triptyque')}
  <main class="screen form">
    <section class="sec">
      <div class="sec-h"><span class="sec-ic">${icon('banknote', 22)}</span><label>Prix du triptyque (3 pièces)</label><span class="pen-badge">${icon('pencil', 18)}</span></div>
      <div class="unit big"><input data-field="triPrice" inputmode="numeric" value="${esc(state.triPriceDraft)}" placeholder="999"><em>DT</em></div>
      <button class="btn ok" style="margin-top:12px" data-act="tri-save">${icon('check', 22)} Enregistrer le prix</button>
    </section>
    <h3 class="subhead">Les 3 panneaux</h3>
    <ul class="cards">${tp.map(a => `
      <li class="card" data-act="edit" data-id="${esc(a.id)}" role="button" tabindex="0">${thumbHtml(state, a)}
        <span class="meta"><strong>${esc(a.titleFr || a.id)}</strong><small>${esc(a.dims || '')}</small></span>
        <span class="round pen">${icon('pencil', 22)}</span></li>`).join('')}</ul>
  </main>`;
}

/* ---- Vérifier / corriger les traductions ---- */
export function trlist(state){
  const arts = state.list.filter(a => a.category !== 'triptyques');
  const ok = (x) => x ? `<span class="chip good">✓</span>` : `<span class="chip wait">—</span>`;
  return `${back('Traductions', 'go-settings')}
  <main class="screen">
    <ul class="cards">${arts.map(a => `
      <li class="card" data-act="tr-edit" data-id="${esc(a.id)}" role="button" tabindex="0">
        <span class="meta"><strong>${esc(a.titleFr || a.id)}</strong>
          <span class="langs"><small>EN</small>${ok(a.titleEn)}<small>AR</small>${ok(a.titleAr)}</span></span>
        <span class="round pen">${icon('pencil', 22)}</span></li>`).join('')}</ul>
  </main>`;
}

export function tredit(state){
  const t = state.trDraft;
  return `${back('Traduction', 'go-trlist')}
  <main class="screen form">
    <section class="sec fr"><div class="sec-h"><label>Français</label></div><strong class="frt">${esc(t.titleFr)}</strong><p class="frd">${esc(t.descFr)}</p></section>
    <button class="btn primary" data-act="tr-auto">${icon('sparkles', 22)} Retraduire automatiquement</button>
    <section class="sec">
      <div class="sec-h"><span class="sec-ic">${icon('languages', 22)}</span><label>English</label><span class="pen-badge">${icon('pencil', 18)}</span></div>
      <input class="big-input" data-field="titleEn" value="${esc(t.titleEn)}" placeholder="Title" dir="ltr">
      <textarea class="big-input area" data-field="descEn" rows="6" placeholder="Description" dir="ltr">${esc(t.descEn)}</textarea>
    </section>
    <section class="sec">
      <div class="sec-h"><span class="sec-ic">${icon('languages', 22)}</span><label>العربية</label><span class="pen-badge">${icon('pencil', 18)}</span></div>
      <input class="big-input ar" data-field="titleAr" value="${esc(t.titleAr)}" placeholder="العنوان" dir="rtl">
      <textarea class="big-input area ar" data-field="descAr" rows="6" placeholder="الوصف" dir="rtl">${esc(t.descAr)}</textarea>
    </section>
  </main>
  <footer class="cta"><button class="btn ok" data-act="tr-save">${icon('check', 24)} Enregistrer</button></footer>`;
}

/* ---- Visites ---- */
export function stats(state){
  const s = state.stats;
  let body;
  if(!state.settings.hasGc){
    body = `<div class="empty">${icon('chart-column', 56)}<h2 class="display">Pas encore de statistiques</h2>
      <p class="muted">Créez un compte gratuit sur goatcounter.com, puis entrez le code dans les réglages.</p>
      <button class="btn primary" data-act="go-settings">${icon('settings', 22)} Ouvrir les réglages</button></div>`;
  }else if(s.loading){
    body = `<div class="empty"><i class="spin"></i><p class="muted">Chargement…</p></div>`;
  }else if(s.error){
    body = `<div class="empty">${icon('circle-alert', 56)}<h2 class="display">Chiffres indisponibles</h2>
      <p class="muted">${esc(s.error)}</p>
      <a class="btn primary" href="https://${esc(s.code)}.goatcounter.com" target="_blank" rel="noopener">${icon('external-link', 22)} Ouvrir mes statistiques</a>
      <button class="btn ghost" data-act="stats-reload">Réessayer</button></div>`;
  }else{
    const max = Math.max(1, ...s.days.map(d => d.n));
    body = `
      <div class="kpis">
        <div class="kpi"><b>${s.today}</b><span>Aujourd’hui</span></div>
        <div class="kpi"><b>${s.week}</b><span>7 jours</span></div>
        <div class="kpi"><b>${s.month}</b><span>30 jours</span></div>
      </div>
      <section class="sec"><div class="sec-h"><span class="sec-ic">${icon('chart-column', 22)}</span><label>Visiteurs par jour</label></div>
        <div class="bars">${s.days.map(d => `<i title="${esc(d.day)} : ${d.n}" style="height:${Math.max(3, Math.round(d.n / max * 100))}%"></i>`).join('')}</div></section>
      ${s.top.length ? `<section class="sec"><div class="sec-h"><span class="sec-ic">${icon('eye', 22)}</span><label>Tableaux les plus vus</label></div>
        <ol class="rank">${s.top.map(t => `<li><span>${esc(t.title)}</span><b>${t.n}</b></li>`).join('')}</ol></section>` : ''}
      <a class="btn ghost" href="https://${esc(s.code)}.goatcounter.com" target="_blank" rel="noopener">${icon('external-link', 22)} Tous les détails</a>`;
  }
  return `<header class="top"><div class="top-in"><h1 class="display">Visites</h1>${state.settings.hasGc ? `<button class="round light" aria-label="Actualiser" data-act="stats-reload">${icon('refresh-cw', 22)}</button>` : ''}</div></header>
  <main class="screen with-tabs">${body}</main>${tabbar('stats')}`;
}

/* ---- Fiche de l'artiste : photo + textes dans les 3 langues ---- */
const ABOUT_FIELDS = [
  ['about.kicker', 'Petit titre', 'input'],
  ['about.title', 'Titre', 'input'],
  ['about.desc', 'Présentation', 'area'],
  ['about.val1', 'Chiffre 1', 'input'], ['about.stat1', 'Légende 1', 'input'],
  ['about.val2', 'Chiffre 2', 'input'], ['about.stat2', 'Légende 2', 'input'],
  ['about.stat3label', 'Chiffre 3', 'input'], ['about.stat3', 'Légende 3', 'input']
];
const LANGS = [['fr', 'Français'], ['en', 'English'], ['ar', 'العربية']];

export function about(state){
  const a = state.about, L = a.lang, tx = a.texts[L] || {};
  const dir = L === 'ar' ? 'rtl' : 'ltr';
  return `${back('Fiche de l’artiste', 'go-settings')}
  <main class="screen form">
    <section class="sec avatar-sec">
      <div class="avatar"><img src="${esc(a.photoPreview)}" alt="Photo de l’artiste"></div>
      <div class="avatar-btns">
        <input id="aboutFile" class="vh" type="file" accept="image/*" data-field="aboutFile">
        <label for="aboutFile" class="btn primary">${icon('camera', 22)} Changer la photo</label>
        <button class="btn ghost" data-act="about-recrop">${icon('pencil', 22)} Recadrer la photo</button>
      </div>
    </section>
    <div class="seg" role="tablist">${LANGS.map(([k, n]) => `<button class="${L === k ? 'on' : ''}" data-act="about-lang" data-id="${k}">${n}</button>`).join('')}</div>
    ${L !== 'fr' ? `<button class="btn primary" data-act="about-tr">${icon('sparkles', 22)} Traduire le titre et la présentation depuis le français</button>` : ''}
    <section class="sec">
      ${ABOUT_FIELDS.map(([key, label, kind]) => `
        <label class="fld"><span>${label}</span>
          ${kind === 'area'
            ? `<textarea class="big-input area" data-field="ab:${key}" rows="7" dir="${dir}">${esc(tx[key] || '')}</textarea>`
            : `<input class="big-input" data-field="ab:${key}" value="${esc(tx[key] || '')}" dir="${dir}">`}
        </label>`).join('')}
    </section>
  </main>
  <footer class="cta"><button class="btn ok" data-act="about-save">${icon('check', 24)} Enregistrer</button></footer>`;
}

/* ---- Recadrage de la photo (comme la photo de profil d'Instagram) ---- */
export function crop(state){
  return `${back('Recadrer la photo', 'crop-cancel')}
  <main class="screen cropscreen">
    <p class="help" style="text-align:center">Faites glisser la photo avec le doigt, et pincez (ou utilisez la barre) pour agrandir.</p>
    <div class="cropstage" id="cropStage"><img id="cropImg" alt="" draggable="false"><div class="cropring"></div></div>
    <div class="zoomrow">${icon('zoom-in', 22)}<input id="cropZoom" type="range" min="0" max="100" value="0" data-field="cropZoom" aria-label="Zoom"></div>
    <div class="cropbtns">
      <button class="btn ghost" data-act="crop-rotate">${icon('rotate-cw', 22)} Pivoter</button>
      <input id="cropFile" class="vh" type="file" accept="image/*" data-field="cropFile">
      <label for="cropFile" class="btn ghost">${icon('camera', 22)} Autre photo</label>
    </div>
  </main>
  <footer class="cta"><button class="btn ok" data-act="crop-ok">${icon('check', 24)} Valider</button></footer>`;
}
