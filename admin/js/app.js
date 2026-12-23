/* Contrôleur de l'administration : état, actions, publication sur GitHub, traduction, statistiques */
import * as gh from './github.js';
import { processPhoto } from './images.js';
import * as V from './views.js';
import { TOKEN_KEY, SETTINGS_PATH, CATEGORIES_PATH, DEFAULT_CATEGORIES } from './config.js';
import { translate, getKey, setKey, getLastInfo } from './translate.js';
import { loadStats, getGcKey, setGcKey } from './stats.js';
import { slugify, normKey, dupIn, catsOf, num, fmtNum, fmtPrice, uniqueId } from './util.js';
import { sharePageHtml, sharePagePath, shareImgPath, shareUrl, makeShareImage } from './share.js';
import { SITE_BASE } from './config.js';
import { initDnd } from './dnd.js';

const root = document.getElementById('app');
const store = {
  get(){ try{ return localStorage.getItem(TOKEN_KEY) || ''; }catch(_){ return ''; } },
  set(v){ try{ localStorage.setItem(TOKEN_KEY, v); }catch(_){} },
  del(){ try{ localStorage.removeItem(TOKEN_KEY); }catch(_){} }
};
/* Les visites faites depuis l'administration ne sont pas comptées dans les statistiques (même navigateur que le site) */
try{ localStorage.setItem('skipgc', 't'); }catch(_){}

const state = {
  token: store.get(), list: [], categories: DEFAULT_CATEGORIES, view: 'list', filterCat: 'all',
  order: null, orderInitial: [], orderDirty: false, barShown: false, barAnim: false,
  draft: null, initial: '', priceEdit: null, step: 0, done: null,
  busy: '', abort: null, confirm: null, toast: null, thumbs: {}, trDraft: null, catDraft: null,
  dups: new Set(), triPrice: '999 DT', triPriceDraft: '999',
  settings: { gemini: '', gcCode: '', gcKey: '', hasGemini: !!getKey(), hasGc: false },
  stats: { code: '', loading: false, error: '', today: 0, week: 0, month: 0, days: [], top: [] }
};
const refreshFlags = () => { state.settings.hasGemini = !!getKey(); state.settings.hasGc = !!(state.settings.gcCode && getGcKey()); state.stats.code = state.settings.gcCode; };
const recomputeDups = () => {
  const m = new Map();
  state.list.forEach(a => { const k = normKey(a.titleFr || ''); if(k){ (m.get(k) || m.set(k, []).get(k)).push(a.id); } });
  state.dups = new Set([...m.values()].filter(ids => ids.length > 1).flat());
};
const setList = (l) => { state.list = l; recomputeDups(); };

/* ---------- messages ---------- */
function friendly(e){
  if(e && e.duplicate) return `Ce nom existe déjà : « ${e.title} ». Choisissez un nom différent.`;
  if(e && e.noCat) return `« ${e.title} » n’aurait plus aucune catégorie. Ajoutez-lui d’abord une autre catégorie.`;
  if(e && e.offline) return 'Pas de connexion internet. Réessayez.';
  if(e && e.status === 401) return 'Le code d’accès est invalide ou a expiré.';
  if(e && (e.status === 403 || e.status === 404)) return 'Accès refusé. Vérifiez le code d’accès.';
  return 'Un problème est survenu. Réessayez dans un instant.';
}
function friendlyTr(e){
  if(e && e.timeout) return 'Google met trop de temps à répondre. Réessayez dans un instant.';
  if(e instanceof TypeError) return 'Pas de connexion internet. Réessayez.';
  if(e && (e.status === 400 || e.status === 401 || e.status === 403)) return 'Clé de traduction invalide.';
  if(e && e.status === 429) return 'Limite gratuite atteinte. Réessayez plus tard.';
  return 'La traduction n’a pas fonctionné. Réessayez.';
}
function showToast(text, kind, ms = 4500){
  state.toast = { text, kind };
  render();
  setTimeout(() => { state.toast = null; root.querySelector('.toast')?.remove(); }, ms);
}

/* ---------- affichage ---------- */
function screen(){
  if(!state.token) return V.setup();
  if(state.done) return V.done(state);
  if(state.draft) return state.draft.isNew ? V.wizard(state) : V.editForm(state);
  switch(state.view){
    case 'settings': return V.settings(state);
    case 'cats': return V.cats(state);
    case 'catedit': return V.catedit(state);
    case 'tri': return V.tri(state);
    case 'trlist': return V.trlist(state);
    case 'tredit': return V.tredit(state);
    case 'stats': return V.stats(state);
    default: return V.list(state);
  }
}
function render(){
  // La barre « Enregistrer l'ordre » n'apparaît (avec animation) que lorsque l'ordre a vraiment changé
  if(state.order){
    state.orderDirty = JSON.stringify(state.order) !== JSON.stringify(state.orderInitial);
    state.barAnim = state.orderDirty && !state.barShown;
    state.barShown = state.orderDirty;
  }
  const html = screen()
    + (state.priceEdit ? V.priceModal(state.priceEdit) : '') + (state.busy ? V.busy(state.busy, !!state.abort) : '')
    + (state.confirm ? V.confirmBox(state.confirm) : '') + (state.toast ? V.toast(state.toast) : '');
  root.innerHTML = html;
  syncNext(); syncCat();
  if(state.priceEdit){ const q = document.getElementById('quickPrice'); if(q){ q.focus(); q.select(); } }
}

/* ---------- validation (titre unique, champs obligatoires) ---------- */
function titleDup(){
  const d = state.draft; if(!d) return null;
  const t = d.titleFr.trim(); if(t.length < 2) return null;
  if(!d.isNew){ const old = state.list.find(a => a.id === d.id); if(old && normKey(old.titleFr || '') === normKey(t)) return null; }
  return dupIn(state.list, t, d.id);
}
function stepValid(){
  const d = state.draft; if(!d) return false;
  const photo = !!(d.photo || d.existing), title = d.titleFr.trim().length >= 2 && !titleDup();
  const size = parseFloat(num(d.width)) > 0 && parseFloat(num(d.height)) > 0 && parseInt(String(d.price).replace(/\D/g, ''), 10) > 0;
  if(!d.isNew) return d.tri ? (photo && title) : (photo && title && size && d.categories.length > 0);
  switch(V.STEPS[state.step].key){
    case 'photo': return photo;
    case 'title': return title;
    case 'size':  return size;
    case 'cat':   return d.categories.length > 0;
    default:      return true;
  }
}
function syncNext(){
  const b = document.getElementById('nextBtn'); if(b) b.disabled = !stepValid();
  const msg = document.getElementById('dupMsg');
  if(msg){ const dup = titleDup(); msg.hidden = !dup; if(dup) msg.textContent = `Ce nom existe déjà : « ${dup.titleFr} ». Choisissez un nom différent.`; }
}
function catDup(){
  const c = state.catDraft; if(!c) return null;
  const k = normKey(c.fr); if(!k) return null;
  return state.categories.find(x => x.id !== c.id && normKey(x.fr) === k) || null;
}
function syncCat(){
  const b = document.getElementById('catSave'); if(!b) return;
  const dup = catDup(), msg = document.getElementById('catDup');
  if(msg){ msg.hidden = !dup; if(dup) msg.textContent = `Cette catégorie existe déjà : « ${dup.fr} ».`; }
  b.disabled = state.catDraft.fr.trim().length < 2 || !!dup;
}

/* ---------- chargement ---------- */
async function loadList(){
  state.busy = 'Chargement…'; render();
  try{
    setList(await gh.loadArtworks(state.token));
  }catch(e){
    if(e.status === 401){ store.del(); state.token = ''; }
    state.busy = ''; render(); showToast(friendly(e)); return;
  }
  try{
    const s = await gh.readJsonOrNull(state.token, SETTINGS_PATH);
    state.settings.gcCode = (s && s.goatcounter) || '';
    state.triPrice = (s && s.triptychPrice) || '999 DT';
    const c = await gh.readJsonOrNull(state.token, CATEGORIES_PATH);
    if(Array.isArray(c) && c.length) state.categories = c;
  }catch(_){}
  refreshFlags();
  state.busy = ''; render();
  translatePending();
}

/* Traduit en arrière-plan les tableaux restés « en attente » (si la clé Gemini est enregistrée sur cet appareil) */
async function translatePending(){
  const key = getKey(); if(!key) return;
  const todo = state.list.filter(a => a.needsTranslation && a.titleFr).slice(0, 8);
  if(!todo.length) return;
  state.busy = 'Traduction en cours…'; render();
  const results = {};
  for(const a of todo){
    const need = { title: a.titleFr }; if(a.descFr) need.desc = a.descFr;
    try{ results[a.id] = { r: await translate(key, need), fr: [a.titleFr, a.descFr || ''] }; }
    catch(e){ if([400, 401, 403].includes(e.status) || e instanceof TypeError) break; }
  }
  const ids = Object.keys(results);
  try{
    if(ids.length){
      const out = await gh.updateArtworks(state.token, 'Admin : traductions automatiques', (cur) => ({
        list: cur.map(x => {
          const r = results[x.id];
          if(!r || x.titleFr !== r.fr[0] || (x.descFr || '') !== r.fr[1]) return x;
          const y = { ...x, ...r.r }; delete y.needsTranslation; return y;
        }), files: []
      }));
      setList(out.list);
    }
  }catch(e){ state.busy = ''; render(); showToast(friendly(e)); return; }
  state.busy = ''; render();
  if(ids.length) showToast(ids.length === 1 ? 'Un tableau traduit' : `${ids.length} tableaux traduits`, 'ok');
}

/* ---------- brouillon ---------- */
function startNew(){
  state.toast = null; state.done = null; state.order = null; state.view = 'list';
  state.draft = { isNew: true, id: null, tri: false, titleFr: '', descFr: '', width: '', height: '', price: '', categories: [], sold: false, photo: null, existing: null };
  state.step = 0; render();
}
const snapshot = () => JSON.stringify([state.draft.titleFr, state.draft.descFr, state.draft.width, state.draft.height, state.draft.price, state.draft.categories, state.draft.sold]);
const dirty = () => !!state.draft && (!!state.draft.photo || snapshot() !== state.initial);
function startEdit(id){
  state.toast = null;
  const a = state.list.find(x => x.id === id); if(!a) return;
  const m = String(a.dims || '').match(/(\d+(?:[.,]\d+)?)\s*[×xX]\s*(\d+(?:[.,]\d+)?)/);
  const ids = new Set(state.categories.map(c => c.id));
  state.draft = { isNew: false, id: a.id, tri: a.category === 'triptyques', titleFr: a.titleFr || '', descFr: a.descFr || '', width: m ? m[1] : '', height: m ? m[2] : '', price: String(a.price || '').replace(/\D/g, ''), categories: catsOf(a).filter(c => ids.has(c)), sold: !!a.sold, photo: null, existing: { img: a.img, thumb: a.thumb } };
  state.step = 0; state.initial = snapshot(); render(); window.scrollTo(0, 0);
}
const draftTouched = () => { const d = state.draft; return !!(d && (d.photo || d.titleFr || d.descFr || d.width || d.price)); };

/* ---------- publication ---------- */
async function publish(){
  const d = state.draft, photo = d.photo;
  const title = d.titleFr.trim(), desc = d.descFr.trim();
  const dims = `${fmtNum(d.width)} × ${fmtNum(d.height)} cm`, price = d.price ? fmtPrice(d.price) : '';
  const old = d.isNew ? null : state.list.find(a => a.id === d.id);

  // 1) Traduction automatique des textes nouveaux ou modifiés (avant la publication, pour tout envoyer d'un coup)
  const need = {};
  if(d.isNew){ need.title = title; if(desc) need.desc = desc; }
  else if(old){ if(old.titleFr !== title) need.title = title; if(desc && (old.descFr || '') !== desc) need.desc = desc; }
  let tr = null;
  if(Object.keys(need).length && getKey()){
    state.busy = 'Traduction en cours…'; render();
    try{ tr = await translate(getKey(), need, { deadline: 35000, perCall: 18000 }); }catch(_){ tr = null; }
  }
  const pending = Object.keys(need).length > 0 && !tr;

  state.busy = 'Publication en cours…'; render();
  try{
    let shareBlob = null;
    if(photo && !d.tri){ try{ shareBlob = await makeShareImage(photo.big); }catch(_){} }
    let finalId = d.id;
    const out = await gh.updateArtworks(state.token, d.isNew ? `Admin : ajout « ${title} »` : `Admin : modification « ${title} »`, (cur) => {
      const files = []; const list = cur.slice();
      if(d.isNew){
        if(dupIn(cur, title, null)){ const e = new Error('dup'); e.duplicate = true; e.title = dupIn(cur, title, null).titleFr; throw e; }
        const id = uniqueId(slugify(title), cur); finalId = id;
        const art = { id, category: d.categories[0], categories: d.categories.slice(), img: `images/paintings/${id}.${photo.ext}`, thumb: `images/paintings/thumbs/${id}.${photo.ext}`,
          titleEn: (tr && tr.titleEn) || '', titleFr: title, titleAr: (tr && tr.titleAr) || '', dims, price,
          descEn: (tr && tr.descEn) || '', descFr: desc, descAr: (tr && tr.descAr) || '', sold: d.sold };
        if(pending) art.needsTranslation = true;
        files.push({ path: art.img, blob: photo.big }, { path: art.thumb, blob: photo.thumb }, { path: sharePagePath(id), text: sharePageHtml(art) });
        if(shareBlob) files.push({ path: shareImgPath(id), blob: shareBlob });
        const at = list.findIndex(a => a.category !== 'triptyques');
        list.splice(at < 0 ? list.length : at, 0, art);
      }else{
        const i = list.findIndex(a => a.id === d.id); if(i < 0) throw new Error('missing');
        const cur0 = list[i];
        if(normKey(cur0.titleFr || '') !== normKey(title)){ const dd = dupIn(cur, title, cur0.id); if(dd){ const e = new Error('dup'); e.duplicate = true; e.title = dd.titleFr; throw e; } }
        const art = d.tri ? { ...cur0, titleFr: title, descFr: desc }
                          : { ...cur0, category: d.categories[0], categories: d.categories.slice(), titleFr: title, descFr: desc, dims, price, sold: d.sold };
        if(cur0.titleFr !== title){ art.titleEn = (tr && tr.titleEn) || ''; art.titleAr = (tr && tr.titleAr) || ''; }
        if((cur0.descFr || '') !== desc){ art.descEn = (tr && tr.descEn) || ''; art.descAr = (tr && tr.descAr) || ''; }
        if(pending) art.needsTranslation = true; else if(Object.keys(need).length) delete art.needsTranslation;
        if(photo){
          art.img = `images/paintings/${cur0.id}.${photo.ext}`; art.thumb = `images/paintings/thumbs/${cur0.id}.${photo.ext}`;
          files.push({ path: art.img, blob: photo.big }, { path: art.thumb, blob: photo.thumb });
          if(cur0.img !== art.img) files.push({ path: cur0.img, remove: true }, { path: cur0.thumb, remove: true });
        }
        if(!d.tri){
          files.push({ path: sharePagePath(art.id), text: sharePageHtml(art) });
          if(shareBlob) files.push({ path: shareImgPath(art.id), blob: shareBlob });
        }
        list[i] = art;
      }
      return { list, files };
    });
    setList(out.list);
    if(photo) state.thumbs[finalId] = photo.previewUrl;
    state.done = { message: d.isNew ? 'Tableau publié !' : 'Modifications enregistrées !', sub: 'Il sera visible sur le site dans environ une minute.', again: d.isNew };
    state.draft = null; state.view = d.tri ? 'tri' : 'list';
  }catch(e){
    state.busy = ''; render(); showToast(friendly(e), '', 6000); return;
  }
  state.busy = ''; render();
}

async function savePrice(){
  const p = state.priceEdit; const n = parseInt(String(p.value).replace(/\D/g, ''), 10);
  if(!(n > 0)){ showToast('Entrez un prix valide.'); return; }
  const price = fmtPrice(n);
  state.priceEdit = null; state.busy = 'Enregistrement…'; render();
  try{
    const out = await gh.updateArtworks(state.token, 'Admin : nouveau prix', (cur) => {
      const files = [];
      const list = cur.map(x => {
        if(x.id !== p.id) return x;
        const y = { ...x, price };
        if(x.category !== 'triptyques') files.push({ path: sharePagePath(y.id), text: sharePageHtml(y) });
        return y;
      });
      return { list, files };
    });
    setList(out.list);
    state.busy = ''; render(); showToast('Prix modifié : ' + price, 'ok');
  }catch(e){ state.busy = ''; render(); showToast(friendly(e)); }
}

async function removeArt(id){
  state.busy = 'Suppression…'; render();
  try{
    const out = await gh.updateArtworks(state.token, 'Admin : suppression d’un tableau', (cur) => {
      const a = cur.find(x => x.id === id);
      return { list: cur.filter(x => x.id !== id), files: a ? [{ path: a.img, remove: true }, { path: a.thumb, remove: true }, { path: sharePagePath(id), remove: true }, { path: shareImgPath(id), remove: true }] : [] };
    });
    setList(out.list);
    state.draft = null; state.view = 'list';
    state.done = { message: 'Tableau supprimé', sub: 'Il disparaîtra du site dans environ une minute.', again: false };
  }catch(e){ state.busy = ''; render(); showToast(friendly(e)); return; }
  state.busy = ''; render();
}

/* ---------- ordre des tableaux ---------- */
function startOrder(){
  state.filterCat = 'all';
  state.order = state.list.filter(a => a.category !== 'triptyques').map(a => a.id);
  state.orderInitial = state.order.slice(); state.barShown = false; render();
}
function exitOrder(){ state.order = null; state.orderInitial = []; state.barShown = false; render(); }
async function saveOrder(){
  state.busy = 'Enregistrement…'; render();
  const ids = state.order.slice();
  try{
    const out = await gh.updateArtworks(state.token, 'Admin : nouvel ordre des tableaux', (cur) => {
      const tri = cur.filter(a => a.category === 'triptyques');
      const pos = new Map(ids.map((id, i) => [id, i]));
      const others = cur.filter(a => a.category !== 'triptyques').sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : -1) - (pos.has(b.id) ? pos.get(b.id) : -1));
      return { list: [...tri, ...others], files: [] };
    });
    setList(out.list); state.busy = ''; exitOrder(); showToast('Ordre enregistré', 'ok');
  }catch(e){ state.busy = ''; render(); showToast(friendly(e)); }
}
initDnd(root, {
  active: () => !!state.order,
  onDrop: (id, idx) => {
    if(!state.order) return;
    const from = state.order.indexOf(id); if(from < 0) return;
    state.order.splice(from, 1); state.order.splice(idx, 0, id); render();
  }
});

/* ---------- catégories ---------- */
function openCat(id){
  const c = state.categories.find(x => x.id === id);
  const members = new Set(state.list.filter(a => a.category !== 'triptyques' && catsOf(a).includes(id)).map(a => a.id));
  state.catDraft = c ? { isNew: false, id: c.id, emoji: c.emoji || '🖼', fr: c.fr, en: c.en || '', ar: c.ar || '', members, was: c.fr }
                     : { isNew: true, id: null, emoji: '🌿', fr: '', en: '', ar: '', members: new Set(), was: '' };
  state.view = 'catedit'; render(); window.scrollTo(0, 0);
}
async function saveCat(){
  const c = state.catDraft, fr = c.fr.trim();
  if(fr.length < 2 || catDup()) return;
  let en = c.en, ar = c.ar;
  if(getKey() && (c.isNew || fr !== c.was || !en || !ar)){
    state.busy = 'Traduction en cours…'; render();
    try{ const r = await translate(getKey(), { title: fr }, { deadline: 30000, perCall: 15000 }); en = r.titleEn; ar = r.titleAr; }catch(_){ if(fr !== c.was){ en = ''; ar = ''; } }
  }
  state.busy = 'Enregistrement…'; render();
  try{
    const out = await gh.updateArtworks(state.token, c.isNew ? `Admin : nouvelle catégorie « ${fr} »` : `Admin : catégorie « ${fr} »`, (cur, extra) => {
      const cats = (extra.categories && extra.categories.length ? extra.categories : state.categories).map(x => ({ ...x }));
      let id = c.id;
      if(!id){ id = slugify(fr).replace(/-/g, ''); while(cats.some(x => x.id === id) || ['all', 'triptyques'].includes(id)) id += '2'; }
      const entry = { id, emoji: c.emoji, fr, en, ar };
      const at = cats.findIndex(x => x.id === id);
      if(at >= 0) cats[at] = entry; else cats.push(entry);
      const list = cur.map(a => {
        if(a.category === 'triptyques') return a;
        const before = catsOf(a); const has = before.includes(id), want = c.members.has(a.id);
        if(has === want) return a;
        const next = want ? [...before, id] : before.filter(x => x !== id);
        if(!next.length){ const e = new Error('nocat'); e.noCat = true; e.title = a.titleFr; throw e; }
        return { ...a, categories: next, category: next[0] };
      });
      return { list, files: [], categories: cats };
    });
    setList(out.list); if(out.categories) state.categories = out.categories;
    state.busy = ''; state.view = 'cats'; render(); showToast('Catégorie enregistrée', 'ok');
  }catch(e){ state.busy = ''; render(); showToast(friendly(e), '', 7000); }
}
async function deleteCat(){
  const c = state.catDraft;
  state.busy = 'Suppression…'; render();
  try{
    const out = await gh.updateArtworks(state.token, `Admin : suppression de la catégorie « ${c.fr} »`, (cur, extra) => {
      const cats = (extra.categories && extra.categories.length ? extra.categories : state.categories).filter(x => x.id !== c.id);
      const list = cur.map(a => {
        if(a.category === 'triptyques' || !catsOf(a).includes(c.id)) return a;
        const next = catsOf(a).filter(x => x !== c.id);
        if(!next.length){ const e = new Error('nocat'); e.noCat = true; e.title = a.titleFr; throw e; }
        return { ...a, categories: next, category: next[0] };
      });
      return { list, files: [], categories: cats };
    });
    setList(out.list); state.categories = out.categories || state.categories;
    state.busy = ''; state.view = 'cats'; render(); showToast('Catégorie supprimée', 'ok');
  }catch(e){ state.busy = ''; render(); showToast(friendly(e), '', 7000); }
}

/* ---------- triptyque ---------- */
async function saveTriPrice(){
  const n = parseInt(String(state.triPriceDraft).replace(/\D/g, ''), 10);
  if(!(n > 0)){ showToast('Entrez un prix valide.'); return; }
  state.busy = 'Enregistrement…'; render();
  try{
    const cur = (await gh.readJsonOrNull(state.token, SETTINGS_PATH)) || {};
    cur.triptychPrice = fmtPrice(n);
    await gh.commitFiles(state.token, 'Admin : prix du triptyque', [{ path: SETTINGS_PATH, text: JSON.stringify(cur, null, 2) + '\n' }]);
    state.triPrice = cur.triptychPrice; state.triPriceDraft = String(n);
    state.busy = ''; render(); showToast('Prix du triptyque : ' + state.triPrice, 'ok');
  }catch(e){ state.busy = ''; render(); showToast(friendly(e)); }
}

/* ---------- partage ---------- */
async function shareOne(id){
  const a = state.list.find(x => x.id === id); if(!a) return;
  const url = shareUrl(id);
  try{
    if(navigator.share){ await navigator.share({ title: a.titleFr, url }); return; }
  }catch(e){ if(e && e.name === 'AbortError') return; }
  try{ await navigator.clipboard.writeText(url); showToast('Lien copié', 'ok'); }
  catch(_){ showToast(url, '', 9000); }
}
async function generateShare(){
  const arts = state.list.filter(a => a.category !== 'triptyques');
  const files = [];
  let n = 0;
  for(const a of arts){
    n++; state.busy = `Aperçus de partage… ${n}/${arts.length}`; render();
    try{
      const blob = await (await fetch(SITE_BASE + a.img, { cache: 'no-cache' })).blob();
      files.push({ path: shareImgPath(a.id), blob: await makeShareImage(blob) });
    }catch(_){}
    files.push({ path: sharePagePath(a.id), text: sharePageHtml(a) });
  }
  state.busy = 'Publication…'; render();
  try{
    await gh.commitFiles(state.token, 'Admin : pages de partage', files);
    state.busy = ''; render(); showToast('Pages de partage créées', 'ok', 6000);
  }catch(e){ state.busy = ''; render(); showToast(friendly(e)); }
}

/* ---------- réglages : traduction & statistiques ---------- */
async function saveGemini(){
  const key = state.settings.gemini.trim();
  if(!key){ showToast(state.settings.hasGemini ? 'La clé est déjà enregistrée.' : 'Collez la clé Gemini.'); return; }
  const ac = new AbortController(); state.abort = ac;
  state.busy = 'Test de la traduction…'; render();
  try{
    const r = await translate(key, { title: 'Le joueur de oud' }, { signal: ac.signal });
    if(!r.titleEn) throw new Error('empty');
    setKey(key); state.settings.gemini = ''; refreshFlags();
    const info = getLastInfo();
    state.abort = null; state.busy = ''; render();
    showToast(`Traduction activée (${info.model}, ${(info.ms / 1000).toFixed(1)} s) : « ${r.titleEn} »`, 'ok', 8000);
    translatePending();
  }catch(e){
    state.abort = null; state.busy = ''; render();
    if(e.cancelled){ showToast('Test annulé.'); return; }
    const detail = e.status ? ` [${e.status}${e.detail ? ' — ' + String(e.detail).slice(0, 110) : ''}]` : '';
    showToast(friendlyTr(e) + detail, '', 10000);
  }
}
async function saveGc(){
  const code = state.settings.gcCode.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\.goatcounter\.com.*$/, '');
  if(!/^[a-z0-9-]{2,}$/.test(code)){ showToast('Le code ne doit contenir que des lettres et des chiffres.'); return; }
  const key = state.settings.gcKey.trim();
  state.busy = 'Enregistrement…'; render();
  try{
    const cur = (await gh.readJsonOrNull(state.token, SETTINGS_PATH)) || {};
    cur.goatcounter = code;
    await gh.commitFiles(state.token, 'Admin : statistiques de visites', [{ path: SETTINGS_PATH, text: JSON.stringify(cur, null, 2) + '\n' }]);
    state.settings.gcCode = code; if(key) setGcKey(key); state.settings.gcKey = ''; refreshFlags();
    state.busy = ''; render(); showToast('Statistiques enregistrées', 'ok');
  }catch(e){ state.busy = ''; render(); showToast(friendly(e)); }
}
async function loadStatsNow(){
  if(!state.settings.hasGc){ render(); return; }
  state.stats.loading = true; state.stats.error = ''; render();
  try{ Object.assign(state.stats, await loadStats(state.settings.gcCode, getGcKey(), state.list), { loading: false }); }
  catch(e){
    state.stats.loading = false;
    state.stats.error = (e && (e.status === 401 || e.status === 403)) ? 'La clé API est refusée. Vérifiez-la dans les réglages.' : 'Impossible de lire les chiffres depuis cet appareil.';
  }
  render();
}

/* ---------- traductions : correction manuelle ---------- */
function openTr(id){
  const a = state.list.find(x => x.id === id); if(!a) return;
  state.trDraft = { id, titleFr: a.titleFr || '', descFr: a.descFr || '', titleEn: a.titleEn || '', titleAr: a.titleAr || '', descEn: a.descEn || '', descAr: a.descAr || '' };
  state.view = 'tredit'; render(); window.scrollTo(0, 0);
}
async function autoTr(){
  const key = getKey(); const t = state.trDraft;
  if(!key){ showToast('Activez d’abord la traduction dans les réglages.'); return; }
  const need = { title: t.titleFr }; if(t.descFr) need.desc = t.descFr;
  state.busy = 'Traduction en cours…'; render();
  try{ Object.assign(state.trDraft, await translate(key, need)); state.busy = ''; render(); }
  catch(e){ state.busy = ''; render(); showToast(friendlyTr(e)); }
}
async function saveTr(){
  const t = state.trDraft;
  state.busy = 'Enregistrement…'; render();
  try{
    const out = await gh.updateArtworks(state.token, 'Admin : correction des traductions', (cur) => ({
      list: cur.map(x => { if(x.id !== t.id) return x; const y = { ...x, titleEn: t.titleEn.trim(), titleAr: t.titleAr.trim(), descEn: t.descEn.trim(), descAr: t.descAr.trim() }; delete y.needsTranslation; return y; }), files: []
    }));
    setList(out.list); state.busy = ''; state.view = 'trlist'; render(); showToast('Traduction enregistrée', 'ok');
  }catch(e){ state.busy = ''; render(); showToast(friendly(e)); }
}

/* ---------- événements ---------- */
root.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-act]'); if(!el) return;
  const act = el.dataset.act, id = el.dataset.id;
  if(state.order && !['order-cancel', 'order-save', 'confirm-yes', 'confirm-no', 'cancel-busy'].includes(act)) return;   // en mode « ordre », seuls ces boutons réagissent
  if(act === 'connect'){
    const v = (document.getElementById('tokenInput').value || '').trim();
    if(!v){ showToast('Entrez le code d’accès.'); return; }
    state.busy = 'Connexion…'; render();
    try{ await gh.checkToken(v); store.set(v); state.token = v; state.busy = ''; await loadList(); }
    catch(e){ state.busy = ''; render(); showToast(friendly(e)); }
  }
  else if(act === 'logout'){ state.confirm = { text: 'Se déconnecter ?', yes: 'Oui, me déconnecter', no: 'Non', danger: false, run: () => { store.del(); state.token = ''; setList([]); state.view = 'list'; render(); } }; render(); }
  else if(act === 'go-list'){ state.done = null; state.draft = null; state.view = 'list'; render(); }
  else if(act === 'go-settings'){ state.view = 'settings'; state.draft = null; state.done = null; refreshFlags(); render(); window.scrollTo(0, 0); }
  else if(act === 'go-cats'){ state.view = 'cats'; render(); window.scrollTo(0, 0); }
  else if(act === 'go-tri'){ state.view = 'tri'; state.triPriceDraft = String(state.triPrice).replace(/\D/g, ''); render(); window.scrollTo(0, 0); }
  else if(act === 'go-trlist'){ state.view = 'trlist'; render(); window.scrollTo(0, 0); }
  else if(act === 'go-stats'){ state.done = null; state.draft = null; state.view = 'stats'; loadStatsNow(); }
  else if(act === 'filter'){ state.filterCat = id; render(); }
  else if(act === 'stats-reload') loadStatsNow();
  else if(act === 'save-gemini') saveGemini();
  else if(act === 'save-gc') saveGc();
  else if(act === 'gen-share') generateShare();
  else if(act === 'share') shareOne(id);
  else if(act === 'tri-save') saveTriPrice();
  else if(act === 'cat-edit') openCat(id);
  else if(act === 'cat-new') openCat(null);
  else if(act === 'cat-emoji'){ state.catDraft.emoji = id; render(); }
  else if(act === 'cat-member'){ const m = state.catDraft.members; m.has(id) ? m.delete(id) : m.add(id); render(); }
  else if(act === 'cat-save') saveCat();
  else if(act === 'cat-delete'){ state.confirm = { text: `Supprimer la catégorie « ${state.catDraft.fr} » ? Les tableaux ne seront pas supprimés.`, yes: 'Oui, supprimer', no: 'Non', danger: true, run: deleteCat }; render(); }
  else if(act === 'cancel-busy'){ if(state.abort) state.abort.abort(); }
  else if(act === 'tr-edit') openTr(id);
  else if(act === 'tr-auto') autoTr();
  else if(act === 'tr-save') saveTr();
  else if(act === 'price'){ const x = state.list.find(q => q.id === id); if(!x) return; state.priceEdit = { id, title: x.titleFr || x.id, value: String(x.price || '').replace(/\D/g, '') }; render(); }
  else if(act === 'price-cancel'){ state.priceEdit = null; render(); }
  else if(act === 'price-save') savePrice();
  else if(act === 'new') startNew();
  else if(act === 'edit') startEdit(id);
  else if(act === 'back'){
    if(state.draft && !state.draft.isNew){
      const goTo = state.draft.tri ? 'tri' : 'list';
      if(dirty()){ state.confirm = { text: 'Abandonner les modifications ?', yes: 'Oui, abandonner', no: 'Non, continuer', danger: true, run: () => { state.draft = null; state.view = goTo; render(); } }; render(); }
      else { state.draft = null; state.view = goTo; render(); }
    }
    else if(state.step > 0){ state.step--; render(); }
    else if(draftTouched() && state.draft.isNew){ state.confirm = { text: 'Abandonner ce tableau ?', yes: 'Oui, abandonner', no: 'Non, continuer', danger: true, run: () => { state.draft = null; render(); } }; render(); }
    else { state.draft = null; render(); }
  }
  else if(act === 'next'){ if(!stepValid()) return; if(state.draft && !state.draft.isNew){ publish(); return; } if(state.step < V.STEPS.length - 1){ state.step++; render(); window.scrollTo(0, 0); } else publish(); }
  else if(act === 'cat'){ const cs = state.draft.categories; const i = cs.indexOf(id); i >= 0 ? cs.splice(i, 1) : cs.push(id); render(); }
  else if(act === 'sold'){ state.draft.sold = !state.draft.sold; render(); }
  else if(act === 'delete'){ state.confirm = { text: 'Supprimer définitivement ce tableau ?', yes: 'Oui, supprimer', no: 'Non', danger: true, run: () => removeArt(state.draft.id) }; render(); }
  else if(act === 'confirm-yes'){ const c = state.confirm; state.confirm = null; render(); c && c.run && c.run(); }
  else if(act === 'confirm-no'){ state.confirm = null; render(); }
  else if(act === 'order-start') startOrder();
  else if(act === 'order-cancel'){
    if(state.orderDirty){ state.confirm = { text: 'Abandonner le nouvel ordre ?', yes: 'Oui, abandonner', no: 'Non, continuer', danger: true, run: exitOrder }; render(); }
    else exitOrder();
  }
  else if(act === 'order-save') saveOrder();
});

root.addEventListener('input', (ev) => {
  const f = ev.target.dataset && ev.target.dataset.field; if(!f) return;
  if(f === 'quickPrice'){ if(state.priceEdit) state.priceEdit.value = ev.target.value; return; }
  if(f === 'gemini' || f === 'gcCode' || f === 'gcKey'){ state.settings[f] = ev.target.value; return; }
  if(f === 'triPrice'){ state.triPriceDraft = ev.target.value; return; }
  if(f === 'catFr'){ state.catDraft.fr = ev.target.value; syncCat(); return; }
  if(state.view === 'tredit' && state.trDraft && f in state.trDraft && !state.draft){ state.trDraft[f] = ev.target.value; return; }
  if(!state.draft || f === 'photo' || f === 'token') return;
  state.draft[f] = ev.target.value; syncNext();
});

root.addEventListener('change', async (ev) => {
  if(!(ev.target.dataset && ev.target.dataset.field === 'photo')) return;
  const file = ev.target.files && ev.target.files[0]; if(!file) return;
  state.busy = 'Préparation de la photo…'; render();
  try{ state.draft.photo = await processPhoto(file); }
  catch(_){ state.busy = ''; render(); showToast('Cette photo ne peut pas être lue. Essayez-en une autre.'); return; }
  state.busy = ''; render();
});

root.addEventListener('keydown', (ev) => {
  if(ev.key === 'Enter' && ev.target.id === 'tokenInput') root.querySelector('[data-act="connect"]').click();
  if(ev.key === 'Enter' && ev.target.id === 'quickPrice') root.querySelector('[data-act="price-save"]').click();
  if((ev.key === 'Enter' || ev.key === ' ') && ev.target.classList && ev.target.classList.contains('card') && ev.target.dataset.act){ ev.preventDefault(); ev.target.click(); }
});

/* ---------- démarrage ---------- */
render();
if(state.token) loadList();
