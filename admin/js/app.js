/* Contrôleur de l'administration : état, actions, publication sur GitHub */
import * as gh from './github.js';
import { processPhoto } from './images.js';
import * as V from './views.js';
import { TOKEN_KEY } from './config.js';

const root = document.getElementById('app');
const store = {
  get(){ try{ return localStorage.getItem(TOKEN_KEY) || ''; }catch(_){ return ''; } },
  set(v){ try{ localStorage.setItem(TOKEN_KEY, v); }catch(_){} },
  del(){ try{ localStorage.removeItem(TOKEN_KEY); }catch(_){} }
};

const state = { token: store.get(), list: [], order: null, draft: null, initial: '', priceEdit: null, step: 0, done: null, busy: '', confirm: null, toast: null, thumbs: {} };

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

function showToast(text, kind){
  state.toast = { text, kind };
  render();
  setTimeout(() => { state.toast = null; root.querySelector('.toast')?.remove(); }, 4500);
}

/* ---------- affichage ---------- */
function render(){
  let html;
  if(!state.token) html = V.setup();
  else if(state.done) html = V.done(state);
  else if(state.draft && !state.draft.isNew) html = V.editForm(state);
  else if(state.draft) html = V.wizard(state);
  else html = V.list(state);
  html += (state.priceEdit ? V.priceModal(state.priceEdit) : '') + (state.busy ? V.busy(state.busy) : '') + (state.confirm ? V.confirmBox(state.confirm) : '') + (state.toast ? V.toast(state.toast) : '');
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
  state.busy = ''; render();
}

/* ---------- brouillon ---------- */
function startNew(){
  state.toast = null; state.done = null; state.order = null;
  state.draft = { isNew: true, id: null, titleFr: '', descFr: '', width: '', height: '', price: '', category: '', sold: false, photo: null, existing: null };
  state.step = 0; render();
}
function startEdit(id){
  state.toast = null;
  const a = state.list.find(x => x.id === id); if(!a) return;
  const m = String(a.dims || '').match(/(\d+(?:[.,]\d+)?)\s*[×xX]\s*(\d+(?:[.,]\d+)?)/);
  state.draft = { isNew: false, id: a.id, titleFr: a.titleFr || '', descFr: a.descFr || '', width: m ? m[1] : '', height: m ? m[2] : '', price: String(a.price || '').replace(/\D/g, ''), category: a.category, sold: !!a.sold, photo: null, existing: { img: a.img, thumb: a.thumb } };
  state.step = 0; state.initial = snapshot(); render(); window.scrollTo(0, 0);
}
const snapshot = () => JSON.stringify([state.draft.titleFr, state.draft.descFr, state.draft.width, state.draft.height, state.draft.price, state.draft.category, state.draft.sold]);
const dirty = () => !!state.draft && (!!state.draft.photo || snapshot() !== state.initial);
const draftTouched = () => { const d = state.draft; return !!(d && (d.photo || d.titleFr || d.descFr || d.width || d.price)); };

/* ---------- publication ---------- */
async function publish(){
  const d = state.draft, photo = d.photo;
  const title = d.titleFr.trim(), desc = d.descFr.trim();
  const dims = `${fmtNum(d.width)} × ${fmtNum(d.height)} cm`, price = fmtPrice(d.price);
  state.busy = 'Publication en cours…'; render();
  try{
    let finalId = d.id;
    const list = await gh.updateArtworks(state.token, d.isNew ? `Admin : ajout « ${title} »` : `Admin : modification « ${title} »`, (cur) => {
      const files = []; const list = cur.slice();
      if(d.isNew){
        const id = uniqueId(slugify(title), cur); finalId = id;
        const art = { id, category: d.category, img: `images/paintings/${id}.${photo.ext}`, thumb: `images/paintings/thumbs/${id}.${photo.ext}`, titleEn: '', titleFr: title, titleAr: '', dims, price, descEn: '', descFr: desc, descAr: '', sold: d.sold, needsTranslation: true };
        files.push({ path: art.img, blob: photo.big }, { path: art.thumb, blob: photo.thumb });
        const at = list.findIndex(a => a.category !== 'triptyques');
        list.splice(at < 0 ? list.length : at, 0, art);
      }else{
        const i = list.findIndex(a => a.id === d.id); if(i < 0) throw new Error('missing');
        const old = list[i];
        const art = { ...old, category: d.category, titleFr: title, descFr: desc, dims, price, sold: d.sold };
        if(old.titleFr !== title){ art.titleEn = ''; art.titleAr = ''; art.needsTranslation = true; }
        if((old.descFr || '') !== desc){ art.descEn = ''; art.descAr = ''; art.needsTranslation = true; }
        if(photo){
          art.img = `images/paintings/${old.id}.${photo.ext}`; art.thumb = `images/paintings/thumbs/${old.id}.${photo.ext}`;
          files.push({ path: art.img, blob: photo.big }, { path: art.thumb, blob: photo.thumb });
          if(old.img !== art.img) files.push({ path: old.img, remove: true }, { path: old.thumb, remove: true });
        }
        list[i] = art;
      }
      return { list, files };
    });
    state.list = list;
    if(photo) state.thumbs[finalId] = photo.previewUrl;
    state.done = { message: d.isNew ? 'Tableau publié !' : 'Modifications enregistrées !', sub: 'Il sera visible sur le site dans environ une minute.', again: d.isNew };
    state.draft = null;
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
    state.draft = null;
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
    state.order = null;
    state.busy = ''; render(); showToast('Ordre enregistré', 'ok'); return;
  }catch(e){ state.busy = ''; render(); showToast(friendly(e)); return; }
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
  else if(act === 'logout'){ state.confirm = { text: 'Se déconnecter ?', yes: 'Oui, me déconnecter', no: 'Non', danger: false, run: () => { store.del(); state.token = ''; state.list = []; render(); } }; render(); }
  else if(act === 'price'){ const x = state.list.find(q => q.id === id); if(!x) return; state.priceEdit = { id, title: x.titleFr || x.id, value: String(x.price || '').replace(/\D/g, '') }; render(); }
  else if(act === 'price-cancel'){ state.priceEdit = null; render(); }
  else if(act === 'price-save') savePrice();
  else if(act === 'go-list'){ state.done = null; state.draft = null; render(); }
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
  if(ev.target.dataset && ev.target.dataset.field === 'quickPrice' && state.priceEdit){ state.priceEdit.value = ev.target.value; return; }
  const f = ev.target.dataset && ev.target.dataset.field; if(!f || !state.draft || f === 'photo' || f === 'token') return;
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
  if((ev.key === 'Enter' || ev.key === ' ') && ev.target.classList && ev.target.classList.contains('card') && ev.target.dataset.act === 'edit'){ ev.preventDefault(); ev.target.click(); }
});

/* ---------- démarrage ---------- */
render();
if(state.token) loadList();
