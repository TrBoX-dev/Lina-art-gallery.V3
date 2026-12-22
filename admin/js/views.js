/* Écrans de l'administration (HTML). Tout le texte est en français, court et accompagné d'icônes. */
import { icon } from './icons.js';
import { CATEGORIES, SITE_BASE } from './config.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const STEPS = [
  { key: 'photo', icon: 'camera',     title: 'La photo du tableau', hint: 'Prenez une photo ou choisissez-en une dans la galerie.' },
  { key: 'title', icon: 'pen-line',   title: 'Le nom du tableau',   hint: 'Écrivez le titre en français.' },
  { key: 'desc',  icon: 'align-left', title: 'La description',      hint: 'Quelques phrases sur le tableau (facultatif).' },
  { key: 'size',  icon: 'ruler',      title: 'Taille et prix',      hint: 'Largeur et hauteur en centimètres, puis le prix.' },
  { key: 'cat',   icon: 'tag',        title: 'Le type de tableau',  hint: 'Touchez le thème qui correspond.' }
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

function thumbSrc(state, a){ return state.thumbs[a.id] || (SITE_BASE + a.thumb); }

function item(state, a, i, n){
  const chips = (a.sold ? `<span class="chip sold">Vendu</span>` : '') + (a.needsTranslation ? `<span class="chip wait">Traduction en attente</span>` : '');
  const price = esc(a.price || '');
  const thumb = `<span class="thumb">${icon('image', 26)}<img src="${esc(thumbSrc(state, a))}" alt="" loading="lazy" onerror="this.remove()"></span>`;
  if(state.order){
    return `<li class="card order">${thumb}
      <span class="meta"><strong>${esc(a.titleFr || a.titleEn || a.id)}</strong><small>${esc(a.dims || '')}</small>${chips}</span>
      <span class="arrows">
        <button class="round" aria-label="Monter" data-act="up" data-id="${esc(a.id)}" ${i === 0 ? 'disabled' : ''}>${icon('arrow-up', 22)}</button>
        <button class="round" aria-label="Descendre" data-act="down" data-id="${esc(a.id)}" ${i === n - 1 ? 'disabled' : ''}>${icon('arrow-down', 22)}</button>
      </span></li>`;
  }
  return `<li class="card" data-act="edit" data-id="${esc(a.id)}" role="button" tabindex="0">${thumb}
    <span class="meta"><strong>${esc(a.titleFr || a.titleEn || a.id)}</strong><small>${esc(a.dims || '')}</small>
      <button class="pricebtn" data-act="price" data-id="${esc(a.id)}" aria-label="Modifier le prix">${icon('banknote', 18)}<b>${price}</b>${icon('pencil', 16)}</button>
      ${chips}</span>
    <button class="round pen" data-act="edit" data-id="${esc(a.id)}" aria-label="Modifier ce tableau">${icon('pencil', 24)}</button></li>`;
}

export function list(state){
  const arts = state.order
    ? state.order.map(id => state.list.find(a => a.id === id)).filter(Boolean)
    : state.list.filter(a => a.category !== 'triptyques');
  return `
  <header class="top"><div class="top-in">
    <h1 class="display">Mes tableaux <span class="count">${arts.length}</span></h1>
    ${state.order
      ? `<button class="round light" aria-label="Annuler" data-act="order-cancel">${icon('x', 22)}</button>`
      : `<button class="round light" aria-label="Changer l’ordre" data-act="order-start">${icon('arrow-up-down', 22)}</button>
         <button class="round light" aria-label="Réglages" data-act="go-settings">${icon('settings', 22)}</button>`}
  </div></header>
  <main class="screen with-tabs">
    ${state.order ? `<p class="notice">${icon('arrow-up-down', 20)} Utilisez les flèches, puis touchez « Enregistrer l’ordre ».</p>` : ''}
    <ul class="cards">${arts.map((a, i) => item(state, a, i, arts.length)).join('')}</ul>
    ${state.order ? `<div class="sticky-cta"><button class="btn ok" data-act="order-save">${icon('check', 24)} Enregistrer l’ordre</button></div>` : ''}
  </main>
  ${state.order ? '' : tabbar('list')}`;
}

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
  if(k === 'title'){
    return `<input class="big-input" data-field="titleFr" value="${esc(d.titleFr)}" placeholder="Ex. : La ruelle bleue" maxlength="80" autocomplete="off" enterkeyhint="done">`;
  }
  if(k === 'desc'){
    return `<textarea class="big-input area" data-field="descFr" rows="8" placeholder="Décrivez le tableau : sujet, couleurs, inspiration…" maxlength="900">${esc(d.descFr)}</textarea>`;
  }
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
    <div class="tiles">
      ${CATEGORIES.map(c => `<button class="tile ${d.category === c.id ? 'on' : ''}" data-act="cat" data-id="${c.id}"><b>${c.emoji}</b><span>${c.label}</span></button>`).join('')}
    </div>
    <button class="switch-row ${d.sold ? 'on' : ''}" data-act="sold" role="switch" aria-checked="${d.sold ? 'true' : 'false'}">
      <span>Ce tableau est vendu</span><i class="switch"><i></i></i>
    </button>
    ${d.isNew ? '' : `<button class="btn danger-ghost" data-act="delete">${icon('trash-2', 22)} Supprimer ce tableau</button>`}`;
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
      ${last ? `${icon('check', 24)} ${state.draft.isNew ? 'Publier' : 'Enregistrer'}` : `Continuer ${icon('chevron-right', 24)}`}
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
  const d = state.draft;
  const src = d.photo ? d.photo.previewUrl : (d.existing ? (state.thumbs[d.id] || SITE_BASE + d.existing.thumb) : '');
  return `
  <header class="top"><div class="top-in">
    <button class="round light" aria-label="Retour" data-act="back">${icon('chevron-left', 24)}</button>
    <h1 class="display">Modifier</h1>
    <span class="spacer"></span>
  </div></header>
  <main class="screen wiz form">
    <section class="sec photo-sec">
      <input id="photoInput" class="vh" type="file" accept="image/*" data-field="photo">
      <label for="photoInput" class="photo-edit"><img src="${esc(src)}" alt="Photo du tableau"><span class="photo-pen">${icon('pencil', 20)} Changer la photo</span></label>
    </section>
    ${sec('pen-line', 'Nom du tableau', `<input class="big-input" data-field="titleFr" value="${esc(d.titleFr)}" maxlength="80" autocomplete="off">`)}
    ${sec('banknote', 'Prix', `<div class="unit big"><input data-field="price" inputmode="numeric" value="${esc(d.price)}" placeholder="1500"><em>DT</em></div>`)}
    ${sec('align-left', 'Description', `<textarea class="big-input area" data-field="descFr" rows="6" maxlength="900">${esc(d.descFr)}</textarea>`)}
    ${sec('ruler', 'Taille (cm)', `<div class="pair">
        <label class="mini"><span>Largeur</span><div class="unit"><input data-field="width" inputmode="decimal" value="${esc(d.width)}"><em>cm</em></div></label>
        <span class="times">×</span>
        <label class="mini"><span>Hauteur</span><div class="unit"><input data-field="height" inputmode="decimal" value="${esc(d.height)}"><em>cm</em></div></label></div>`)}
    ${sec('tag', 'Type de tableau', `<div class="tiles compact">${CATEGORIES.map(c => `<button class="tile ${d.category === c.id ? 'on' : ''}" data-act="cat" data-id="${c.id}"><b>${c.emoji}</b><span>${c.label}</span></button>`).join('')}</div>`)}
    <button class="switch-row ${d.sold ? 'on' : ''}" data-act="sold" role="switch" aria-checked="${d.sold ? 'true' : 'false'}">
      <span>Ce tableau est vendu</span><i class="switch"><i></i></i>
    </button>
    <button class="btn danger-ghost" data-act="delete">${icon('trash-2', 22)} Supprimer ce tableau</button>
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
const back = (title) => `
  <header class="top"><div class="top-in">
    <button class="round light" aria-label="Retour" data-act="go-list">${icon('chevron-left', 24)}</button>
    <h1 class="display">${title}</h1><span class="spacer"></span>
  </div></header>`;

export function settings(state){
  const s = state.settings, pending = state.list.filter(a => a.needsTranslation).length;
  return `${back('Réglages')}
  <main class="screen form">
    <section class="sec">
      <div class="sec-h"><span class="sec-ic">${icon('languages', 22)}</span><label>Traduction automatique</label>${s.hasGemini ? `<span class="ok-pill">${icon('check', 16)} Active</span>` : ''}</div>
      <p class="help">Clé gratuite Google Gemini. Elle reste sur cet appareil.</p>
      <label class="field wide">${icon('key-round', 22)}<input type="password" data-field="gemini" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${s.hasGemini ? '•••••••• (déjà enregistrée)' : 'Clé Gemini'}" value="${esc(s.gemini)}"></label>
      <button class="btn primary" data-act="save-gemini">${icon('sparkles', 22)} Enregistrer et tester</button>
    </section>
    <button class="btn ghost big" data-act="go-trlist">${icon('languages', 22)} Vérifier les traductions${pending ? ` <span class="count">${pending}</span>` : ''}</button>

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

/* ---- Vérifier / corriger les traductions ---- */
export function trlist(state){
  const arts = state.list.filter(a => a.category !== 'triptyques');
  const ok = (x) => x ? `<span class="chip good">✓</span>` : `<span class="chip wait">—</span>`;
  return `${back('Traductions')}
  <main class="screen">
    <ul class="cards">${arts.map(a => `
      <li class="card" data-act="tr-edit" data-id="${esc(a.id)}" role="button" tabindex="0">
        <span class="meta"><strong>${esc(a.titleFr || a.id)}</strong>
          <span class="langs"><small>EN</small>${ok(a.titleEn && a.descEn !== undefined && (a.titleEn))}<small>AR</small>${ok(a.titleAr)}</span></span>
        <span class="round pen">${icon('pencil', 22)}</span></li>`).join('')}</ul>
  </main>`;
}

export function tredit(state){
  const t = state.trDraft;
  return `${back('Traduction').replace('data-act="go-list"', 'data-act="go-trlist"')}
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
