/* Contrôleur de l'administration : état, actions, publication sur GitHub, traduction, statistiques */
import * as gh from './github.js';
import { processPhoto } from './images.js';
import * as V from './views.js';
import { TOKEN_KEY, SETTINGS_PATH } from './config.js';
import { translate, getKey, setKey, getLastInfo } from './translate.js';
import { loadStats, getGcKey, setGcKey } from './stats.js';

const root = document.getElementById('app');
const store = {
  get(){ try{ return localStorage.getItem(TOKEN_KEY) || ''; }catch(_){ return ''; } },
  set(v){ try{ localStorage.setItem(TOKEN_KEY, v); }catch(_){} },
  del(){ try{ localStorage.removeItem(TOKEN_KEY); }catch(_){} }
};
/* Les visites faites depuis l'administration ne sont pas comptées dans les statistiques (même navigateur que le site) */
try{ localStorage.setItem('skipgc', 't'); }catch(_){}

const state = {
  token: store.get(), list: [], view: 'list', order: null, draft: null, initial: '', priceEdit: null, step: 0, done: null,
  busy: '', abort: null, confirm: null, toast: null, thumbs: {}, trDraft: null,
  settings: { gemini: '', gcCode: '', gcKey: '', hasGemini: !!getKey(), hasGc: false },
  stats: { code: '', loading: false, error: '', today: 0, week: 0, month: 0, days: [], top: [] }
};
const refreshFlags = () => { state.settings.hasGemini = !!getKey(); state.settings.hasGc = !!(state.settings.gcCode && getGcKey()); state.stats.code = state.settings.gcCode; };

/* ---------- utilitaires ---------- */
const slugify = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '-').replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '') || 'tableau';
const uniqueId = (base, list) => { let id = base, n = 2; while(list.some(a => a.id === id)) id = `${base}-${n++}`; return id; };
const num = (v) => String(v).replace(',', '.').replace(/[^\d.]/g, '');
const fmtNum = (v) => { const n = parseFloat(num(v)); return Number.isInteger(n) ? String(n) : String(n).replace('.', ','); };
const fmtPrice = (v) => String(parseInt(String(v).replace(/\D/g, ''), 10)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' DT';

function friendly(e){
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
    case 'trlist': return V.trlist(state);
    case 'tredit': return V.tredit(state);
    case 'stats': return V.stats(state);
    default: return V.list(state);
  }
}
function render(){
  const html = screen()
    + (state.priceEdit ? V.priceModal(state.priceEdit) : '') + (state.busy ? V.busy(state.busy, !!state.abort) : '')
    + (state.confirm ? V.confirmBox(state.confirm) : '') + (state.toast ? V.toast(state.toast) : '');
  root.innerHTML = html;
  syncNext();
  if(state.priceEdit){ const q = document.getElementById('quickPrice'); if(q){ q.focus(); q.select(); } }
}

function stepValid(){
  const d = state.draft; if(!d) return false;
  if(!d.isNew) return !!(d.photo || d.existing) && d.titleFr.trim().length >= 2 && parseFloat(num(d.width)) > 0 && parseFloat(num(d.height)) > 0 && parseInt(String(d.price).replace(/\D/g, ''), 10) > 0 && !!d.category;
  switch(V.STEPS[state.step].key){
    case 'photo': return !!(d.photo || d.existing);
    case 'title': return d.titleFr.trim().length >= 2;
    case 'size':  return parseFloat(num(d.width)) > 0 && parseFloat(num(d.height)) > 0 && parseInt(String(d.price).replace(/\D/g, ''), 10) > 0;
    case 'cat':   return !!d.category;
    default:      return true;
  }
}
function syncNext(){ const b = document.getElementById('nextBtn'); if(b) b.disabled = !stepValid(); }

/* ---------- chargement ---------- */
async function loadList(){
  state.busy = 'Chargement…'; render();
  try{
    state.list = await gh.loadArtworks(state.token);
  }catch(e){
    if(e.status === 401){ store.del(); state.token = ''; }
    state.busy = ''; render(); showToast(friendly(e)); return;
  }
  try{
    const s = await gh.readJsonOrNull(state.token, SETTINGS_PATH);
    state.settings.gcCode = (s && s.goatcounter) || '';
  }catch(_){}
  refreshFlags();
  state.busy = ''; render();
  translatePending();
}

/* Traduit en arrière-plan les tableaux restés « en attente » (si la clé Gemini est enregistrée sur cet appareil) */
async function translatePending(){
  const key = getKey(); if(!key) return;
  const todo = state.list.filter(a => a.needsTranslation && a.category !== 'triptyques' && a.titleFr).slice(0, 8);
  if(!todo.length) return;
  state.busy = 'Traduction en cours…'; render();
  const results = {};
  for(const a of todo){
    const need = { title: a.titleFr }; if(a.descFr) need.desc = a.descFr;
    try{ results[a.id] = { r: await translate(key, need), fr: [a.titleFr, a.descFr || ''] }; }
    catch(e){ if([400, 401, 403, 429].includes(e.status) || e instanceof TypeError) break; }
  }
  const ids = Object.keys(results);
  try{
    if(ids.length){
      state.list = await gh.updateArtworks(state.token, 'Admin : traductions automatiques', (cur) => ({
        list: cur.map(x => {
          const r = results[x.id];
          if(!r || x.titleFr !== r.fr[0] || (x.descFr || '') !== r.fr[1]) return x;
          const y = { ...x, ...r.r }; delete y.needsTranslation; return y;
        }), files: []
      }));
    }
  }catch(e){ state.busy = ''; render(); showToast(friendly(e)); return; }
  state.busy = ''; render();
  if(ids.length) showToast(ids.length === 1 ? 'Un tableau traduit' : `${ids.length} tableaux traduits`, 'ok');
}

/* ---------- brouillon ---------- */
function startNew(){
  state.toast = null; state.done = null; state.order = null; state.view = 'list';
  state.draft = { isNew: true, id: null, titleFr: '', descFr: '', width: '', height: '', price: '', category: '', sold: false, photo: null, existing: null };
  state.step = 0; render();
}
const snapshot = () => JSON.stringify([state.draft.titleFr, state.draft.descFr, state.draft.width, state.draft.height, state.draft.price, state.draft.category, state.draft.sold]);
const dirty = () => !!state.draft && (!!state.draft.photo || snapshot() !== state.initial);
function startEdit(id){
  state.toast = null;
  const a = state.list.find(x => x.id === id); if(!a) return;
  const m = String(a.dims || '').match(/(\d+(?:[.,]\d+)?)\s*[×xX]\s*(\d+(?:[.,]\d+)?)/);
  state.draft = { isNew: false, id: a.id, titleFr: a.titleFr || '', descFr: a.descFr || '', width: m ? m[1] : '', height: m ? m[2] : '', price: String(a.price || '').replace(/\D/g, ''), category: a.category, sold: !!a.sold, photo: null, existing: { img: a.img, thumb: a.thumb } };
  state.step = 0; state.initial = snapshot(); render(); window.scrollTo(0, 0);
}
const draftTouched = () => { const d = state.draft; return !!(d && (d.photo || d.titleFr || d.descFr || d.width || d.price)); };

/* ---------- publication ---------- */
async function publish(){
  const d = state.draft, photo = d.photo;
  const title = d.titleFr.trim(), desc = d.descFr.trim();
  const dims = `${fmtNum(d.width)} × ${fmtNum(d.height)} cm`, price = fmtPrice(d.price);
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
    let finalId = d.id;
    const list = await gh.updateArtworks(state.token, d.isNew ? `Admin : ajout « ${title} »` : `Admin : modification « ${title} »`, (cur) => {
      const files = []; const list = cur.slice();
      if(d.isNew){
        const id = uniqueId(slugify(title), cur); finalId = id;
        const art = { id, category: d.category, img: `images/paintings/${id}.${photo.ext}`, thumb: `images/paintings/thumbs/${id}.${photo.ext}`,
          titleEn: (tr && tr.titleEn) || '', titleFr: title, titleAr: (tr && tr.titleAr) || '', dims, price,
          descEn: (tr && tr.descEn) || '', descFr: desc, descAr: (tr && tr.descAr) || '', sold: d.sold };
        if(pending) art.needsTranslation = true;
        files.push({ path: art.img, blob: photo.big }, { path: art.thumb, blob: photo.thumb });
        const at = list.findIndex(a => a.category !== 'triptyques');
        list.splice(at < 0 ? list.length : at, 0, art);
      }else{
        const i = list.findIndex(a => a.id === d.id); if(i < 0) throw new Error('missing');
        const cur0 = list[i];
        const art = { ...cur0, category: d.category, titleFr: title, descFr: desc, dims, price, sold: d.sold };
        if(cur0.titleFr !== title){ art.titleEn = (tr && tr.titleEn) || ''; art.titleAr = (tr && tr.titleAr) || ''; }
        if((cur0.descFr || '') !== desc){ art.descEn = (tr && tr.descEn) || ''; art.descAr = (tr && tr.descAr) || ''; }
        if(pending) art.needsTranslation = true; else if(Object.keys(need).length) delete art.needsTranslation;
        if(photo){
          art.img = `images/paintings/${cur0.id}.${photo.ext}`; art.thumb = `images/paintings/thumbs/${cur0.id}.${photo.ext}`;
          files.push({ path: art.img, blob: photo.big }, { path: art.thumb, blob: photo.thumb });
          if(cur0.img !== art.img) files.push({ path: cur0.img, remove: true }, { path: cur0.thumb, remove: true });
        }
        list[i] = art;
      }
      return { list, files };
    });
    state.list = list;
    if(photo) state.thumbs[finalId] = photo.previewUrl;
    state.done = { message: d.isNew ? 'Tableau publié !' : 'Modifications enregistrées !', sub: 'Il sera visible sur le site dans environ une minute.', again: d.isNew };
    state.draft = null; state.view = 'list';
  }catch(e){
    state.busy = ''; render(); showToast(friendly(e)); return;
  }
  state.busy = ''; render();
}

async function savePrice(){
  const p = state.priceEdit; const n = parseInt(String(p.value).replace(/\D/g, ''), 10);
  if(!(n > 0)){ showToast('Entrez un prix valide.'); return; }
  const price = fmtPrice(n);
  state.priceEdit = null; state.busy = 'Enregistrement…'; render();
  try{
    state.list = await gh.updateArtworks(state.token, 'Admin : nouveau prix', (cur) => ({ list: cur.map(x => x.id === p.id ? { ...x, price } : x), files: [] }));
    state.busy = ''; render(); showToast('Prix modifié : ' + price, 'ok');
  }catch(e){ state.busy = ''; render(); showToast(friendly(e)); }
}

async function removeArt(id){
  state.busy = 'Suppression…'; render();
  try{
    state.list = await gh.updateArtworks(state.token, 'Admin : suppression d’un tableau', (cur) => {
      const a = cur.find(x => x.id === id);
      return { list: cur.filter(x => x.id !== id), files: a ? [{ path: a.img, remove: true }, { path: a.thumb, remove: true }] : [] };
    });
    state.draft = null; state.view = 'list';
    state.done = { message: 'Tableau supprimé', sub: 'Il disparaîtra du site dans environ une minute.', again: false };
  }catch(e){ state.busy = ''; render(); showToast(friendly(e)); return; }
  state.busy = ''; render();
}

async function saveOrder(){
  state.busy = 'Enregistrement…'; render();
  const ids = state.order.slice();
  try{
    state.list = await gh.updateArtworks(state.token, 'Admin : nouvel ordre des tableaux', (cur) => {
      const tri = cur.filter(a => a.category === 'triptyques');
      const pos = new Map(ids.map((id, i) => [id, i]));
      const others = cur.filter(a => a.category !== 'triptyques').sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : -1) - (pos.has(b.id) ? pos.get(b.id) : -1));
      return { list: [...tri, ...others], files: [] };
    });
    state.order = null; state.busy = ''; render(); showToast('Ordre enregistré', 'ok');
  }catch(e){ state.busy = ''; render(); showToast(friendly(e)); }
}

/* ---------- réglages : traduction ---------- */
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

/* ---------- réglages : statistiques ---------- */
async function saveGc(){
  const code = state.settings.gcCode.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\.goatcounter\.com.*$/, '');
  if(!/^[a-z0-9-]{2,}$/.test(code)){ showToast('Le code ne doit contenir que des lettres et des chiffres.'); return; }
  const key = state.settings.gcKey.trim();
  state.busy = 'Enregistrement…'; render();
  try{
    await gh.commitFiles(state.token, 'Admin : statistiques de visites', [{ path: SETTINGS_PATH, text: JSON.stringify({ goatcounter: code }, null, 2) + '\n' }]);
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
    state.list = await gh.updateArtworks(state.token, 'Admin : correction des traductions', (cur) => ({
      list: cur.map(x => { if(x.id !== t.id) return x; const y = { ...x, titleEn: t.titleEn.trim(), titleAr: t.titleAr.trim(), descEn: t.descEn.trim(), descAr: t.descAr.trim() }; delete y.needsTranslation; return y; }), files: []
    }));
    state.busy = ''; state.view = 'trlist'; render(); showToast('Traduction enregistrée', 'ok');
  }catch(e){ state.busy = ''; render(); showToast(friendly(e)); }
}

/* ---------- événements ---------- */
root.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-act]'); if(!el) return;
  const act = el.dataset.act, id = el.dataset.id;
  if(act === 'connect'){
    const v = (document.getElementById('tokenInput').value || '').trim();
    if(!v){ showToast('Entrez le code d’accès.'); return; }
    state.busy = 'Connexion…'; render();
    try{ await gh.checkToken(v); store.set(v); state.token = v; state.busy = ''; await loadList(); }
    catch(e){ state.busy = ''; render(); showToast(friendly(e)); }
  }
  else if(act === 'logout'){ state.confirm = { text: 'Se déconnecter ?', yes: 'Oui, me déconnecter', no: 'Non', danger: false, run: () => { store.del(); state.token = ''; state.list = []; state.view = 'list'; render(); } }; render(); }
  else if(act === 'go-list'){ state.done = null; state.draft = null; state.view = 'list'; render(); }
  else if(act === 'go-settings'){ state.view = 'settings'; state.draft = null; state.done = null; refreshFlags(); render(); }
  else if(act === 'go-trlist'){ state.view = 'trlist'; render(); }
  else if(act === 'go-stats'){ state.done = null; state.draft = null; state.view = 'stats'; loadStatsNow(); }
  else if(act === 'stats-reload') loadStatsNow();
  else if(act === 'cancel-busy'){ if(state.abort) state.abort.abort(); }
  else if(act === 'save-gemini') saveGemini();
  else if(act === 'save-gc') saveGc();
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
      if(dirty()){ state.confirm = { text: 'Abandonner les modifications ?', yes: 'Oui, abandonner', no: 'Non, continuer', danger: true, run: () => { state.draft = null; render(); } }; render(); }
      else { state.draft = null; render(); }
    }
    else if(state.step > 0){ state.step--; render(); }
    else if(draftTouched() && state.draft.isNew){ state.confirm = { text: 'Abandonner ce tableau ?', yes: 'Oui, abandonner', no: 'Non, continuer', danger: true, run: () => { state.draft = null; render(); } }; render(); }
    else { state.draft = null; render(); }
  }
  else if(act === 'next'){ if(!stepValid()) return; if(state.draft && !state.draft.isNew){ publish(); return; } if(state.step < V.STEPS.length - 1){ state.step++; render(); window.scrollTo(0, 0); } else publish(); }
  else if(act === 'cat'){ state.draft.category = id; render(); }
  else if(act === 'sold'){ state.draft.sold = !state.draft.sold; render(); }
  else if(act === 'delete'){ state.confirm = { text: 'Supprimer définitivement ce tableau ?', yes: 'Oui, supprimer', no: 'Non', danger: true, run: () => removeArt(state.draft.id) }; render(); }
  else if(act === 'confirm-yes'){ const c = state.confirm; state.confirm = null; render(); c && c.run && c.run(); }
  else if(act === 'confirm-no'){ state.confirm = null; render(); }
  else if(act === 'order-start'){ state.order = state.list.filter(a => a.category !== 'triptyques').map(a => a.id); render(); }
  else if(act === 'order-cancel'){ state.order = null; render(); }
  else if(act === 'order-save') saveOrder();
  else if(act === 'up' || act === 'down'){
    const i = state.order.indexOf(id), j = act === 'up' ? i - 1 : i + 1;
    if(i < 0 || j < 0 || j >= state.order.length) return;
    [state.order[i], state.order[j]] = [state.order[j], state.order[i]]; render();
  }
});

root.addEventListener('input', (ev) => {
  const f = ev.target.dataset && ev.target.dataset.field; if(!f) return;
  if(f === 'quickPrice'){ if(state.priceEdit) state.priceEdit.value = ev.target.value; return; }
  if(f === 'gemini' || f === 'gcCode' || f === 'gcKey'){ state.settings[f] = ev.target.value; return; }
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
