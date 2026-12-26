/* Fenêtre de zoom d'un tableau : navigation (flèches, glissement, clavier), partage,
   et liens directs (?artwork=identifiant) pour les QR codes */
import { WHATSAPP_NUMBER, SITE_NAME } from './config.js';
import { getLang, langKey, t } from './i18n.js';
import { catsOf, catLabel } from './categories.js';
import { createIcons } from './icons.js';

let artworks = [];
let currentArt = null;
let currentGroup = 'grid';
let navList = [];
const lightbox = document.getElementById('lightbox');
const DEFAULT_TITLE = document.title;

const isOpen = () => !lightbox.classList.contains('hidden');
const byId = (id) => artworks.find(a => a.id === id);

/* ---------- Identifiants dans l'URL ---------- */
function slugify(text){
  return String(text)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().trim()
    .replace(/'/g, '-')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '');
}
const slugOf = (art) => (art && art.id) ? art.id : slugify((art && (art.titleFr || art.titleEn || art.titleAr)) || '');

function findBySlug(slug){
  if(!slug) return null;
  const needle = String(slug).toLowerCase().trim();
  if(!needle) return null;
  return artworks.find(a => slugOf(a).toLowerCase() === needle)
      || artworks.find(a => slugify(a.titleFr) === needle || slugify(a.titleEn) === needle || slugify(a.titleAr) === needle)
      || null;
}

const urlFor = (art) => `${location.pathname}?artwork=${encodeURIComponent(slugOf(art))}${location.hash || ''}`;
const pushArtworkURL = (art) => history.pushState({ artworkSlug: slugOf(art) }, '', urlFor(art));
const replaceArtworkURL = (art) => history.replaceState({ artworkSlug: slugOf(art) }, '', urlFor(art));
const resetArtworkURL = () => history.pushState(null, '', location.pathname + (location.hash || ''));

/* ---------- Liste de navigation : les tableaux visibles du même groupe (grille filtrée / ensemble) ---------- */
function groupIds(group){
  const sel = (group && group.startsWith('set:'))
    ? `#sets [data-group="${group}"][data-art-id]`
    : '#galleryGrid .gallery-item:not(.hide)';
  return [...document.querySelectorAll(sel)].map(e => e.dataset.artId);
}
const allIds = () => artworks.filter(a => a.category !== 'triptyques').map(a => a.id);

/* ---------- Contenu ---------- */
function whatsappLink(art){
  const lang = getLang();
  const title = art['title' + langKey(lang)] || art.titleFr;
  const messages = {
    en: `Hello Lina, I would like to order the artwork "${title}" (${art.dims}) — Price: ${art.price}. Could you confirm availability and next steps?`,
    fr: `Bonjour Lina, je souhaite commander l'œuvre "${title}" (${art.dims}) — Prix : ${art.price}. Pouvez-vous confirmer la disponibilité et les modalités ?`,
    ar: `مرحباً لينا، أرغب في طلب لوحة "${title}" (${art.dims}) — السعر: ${art.price}. هل يمكنكم تأكيد التوفر وطريقة الطلب؟`
  };
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(messages[lang])}`;
}

function refreshNav(){
  const n = navList.length, idx = navList.indexOf(currentArt.id);
  document.getElementById('lbCount').textContent = n > 1 ? `${idx + 1} / ${n}` : '';
  document.getElementById('lbPrev').style.display = n > 1 ? '' : 'none';
  document.getElementById('lbNext').style.display = n > 1 ? '' : 'none';
  // « À voir aussi » : les 4 tableaux qui suivent
  const more = document.getElementById('lbMore'), list = document.getElementById('lbMoreList');
  const next = [];
  for(let k = 1; k < n && next.length < 4; k++) next.push(byId(navList[(idx + k) % n]));
  list.innerHTML = next.filter(Boolean).map(a => `
    <button type="button" data-art-id="${a.id}" data-group="${currentGroup}" class="block rounded-lg overflow-hidden bg-[var(--charcoal)]" aria-label="${(a.titleFr || '').replace(/"/g, '')}">
      <img src="${a.thumb || a.img}" alt="" loading="lazy" decoding="async" class="w-full aspect-[4/5] object-cover">
    </button>`).join('');
  more.classList.toggle('hidden', next.length === 0);
  // on précharge le tableau suivant pour que le passage soit instantané
  if(n > 1){ const nx = byId(navList[(idx + 1) % n]); if(nx){ const im = new Image(); im.src = nx.img; } }
}

/* Met à jour textes et image sans changer la visibilité (sans danger lors d'un changement de langue) */
function refreshContent(art){
  const lang = getLang();
  const title = art['title' + langKey(lang)] || art.titleFr;
  const desc = art['desc' + langKey(lang)] || art.descFr || '';
  const img = document.getElementById('lbImage');
  img.src = art.img;
  img.alt = title;
  document.getElementById('lbCategory').textContent = catsOf(art).map(catLabel).filter(Boolean).join(' · ');
  const titleEl = document.getElementById('lbTitle');
  titleEl.textContent = title;
  titleEl.className = `font-display${lang === 'ar' ? '-ar' : ''} italic text-2xl gold-text mb-5`;
  document.getElementById('lbDims').textContent = art.dims;
  document.getElementById('lbPrice').textContent = art.sold ? t('art.sold') : art.price;
  const descEl = document.getElementById('lbDesc');
  descEl.textContent = desc;
  descEl.className = (lang === 'ar' ? 'font-body-ar ' : '') + 'text-[13.5px] leading-relaxed text-charcoal/70 mb-7';
  const wa = document.getElementById('lbWhatsapp');
  wa.href = whatsappLink(art);
  wa.style.display = art.sold ? 'none' : '';
  document.title = `${title} — ${SITE_NAME}`;
}

function open(art, { updateHistory = true, replace = false, group } = {}){
  const wasOpen = isOpen();
  currentArt = art;
  if(group) currentGroup = group;
  navList = groupIds(currentGroup);
  if(!navList.includes(art.id)){ navList = allIds(); currentGroup = 'grid'; }
  refreshContent(art);
  refreshNav();
  lightbox.classList.remove('hidden');
  lightbox.classList.add('flex');
  document.body.style.overflow = 'hidden';
  document.querySelector('.lb-panel').scrollTop = 0;
  if(updateHistory){ (wasOpen || replace) ? replaceArtworkURL(art) : pushArtworkURL(art); }
  // Statistiques : compte l'ouverture du tableau (si GoatCounter est actif)
  try{ if(window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'tableau/' + art.id, title: art.titleFr || art.id, event: true }); }catch(_){}
}

function close({ updateHistory = true } = {}){
  lightbox.classList.add('hidden');
  lightbox.classList.remove('flex');
  document.body.style.overflow = '';
  currentArt = null;
  document.title = DEFAULT_TITLE;
  if(updateHistory) resetArtworkURL();
}

function go(delta){
  if(!currentArt || navList.length < 2) return;
  const idx = navList.indexOf(currentArt.id);
  const art = byId(navList[(idx + delta + navList.length) % navList.length]);
  if(art) open(art, { replace: true });
}

/* ---------- Partage ---------- */
async function share(){
  if(!currentArt) return;
  const art = currentArt, base = location.origin + location.pathname.replace(/[^/]*$/, '');
  const title = art['title' + langKey(getLang())] || art.titleFr;
  let url = `${base}?artwork=${encodeURIComponent(art.id)}`;
  try{ const r = await fetch(`${base}tableau/${encodeURIComponent(art.id)}/`, { method: 'HEAD' }); if(r.ok) url = `${base}tableau/${encodeURIComponent(art.id)}/`; }catch(_){}
  try{ if(navigator.share){ await navigator.share({ title, text: title, url }); return; } }
  catch(e){ if(e && e.name === 'AbortError') return; }
  try{
    await navigator.clipboard.writeText(url);
    const label = document.getElementById('lbShareLabel'), old = label.textContent;
    label.textContent = t('lightbox.copied');
    setTimeout(() => { label.textContent = t('lightbox.share'); }, 1800);
  }catch(_){ window.prompt(title, url); }
}

/* ---------- Démarrage ---------- */
function initDeepLink(){
  const slug = new URLSearchParams(location.search).get('artwork');
  if(!slug) return;
  const art = findBySlug(slug);
  if(art){
    history.replaceState({ artworkSlug: slugOf(art) }, '', urlFor(art));
    open(art, { updateHistory: false, group: 'grid' });
  } else {
    history.replaceState(null, '', location.pathname + (location.hash || ''));
  }
}

export function initLightbox(data){
  artworks = data;
  createIcons(lightbox);

  // Un clic sur n'importe quelle carte (ou miniature « À voir aussi ») ouvre / change le tableau (délégation)
  document.addEventListener('click', (e) => {
    const card = e.target.closest('[data-art-id]');
    if(!card) return;
    const art = byId(card.dataset.artId);
    if(art) open(art, { group: card.dataset.group || 'grid' });
  });

  document.getElementById('lbClose').addEventListener('click', () => close());
  document.getElementById('lbOverlay').addEventListener('click', () => close());
  document.getElementById('lbPrev').addEventListener('click', () => go(document.documentElement.dir === 'rtl' ? 1 : -1));
  document.getElementById('lbNext').addEventListener('click', () => go(document.documentElement.dir === 'rtl' ? -1 : 1));
  document.getElementById('lbShare').addEventListener('click', share);

  window.addEventListener('keydown', (e) => {
    if(!isOpen()) return;
    if(e.key === 'Escape') close();
    const rtl = document.documentElement.dir === 'rtl';
    if(e.key === 'ArrowRight') go(rtl ? -1 : 1);
    if(e.key === 'ArrowLeft') go(rtl ? 1 : -1);
  });

  // Glisser le doigt sur l'image : tableau suivant / précédent
  let sx = 0, sy = 0;
  const wrap = document.getElementById('lbImageWrap');
  wrap.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  wrap.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if(Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5){
      const rtl = document.documentElement.dir === 'rtl';
      go((dx < 0) !== rtl ? 1 : -1);
    }
  }, { passive: true });

  // Boutons Précédent / Suivant du navigateur
  window.addEventListener('popstate', (event) => {
    const slug = event.state && event.state.artworkSlug;
    const art = slug ? findBySlug(slug) : null;
    if(art) open(art, { updateHistory: false });
    else close({ updateHistory: false });
  });

  // Changement de langue : on met à jour la fenêtre seulement si elle est ouverte
  document.addEventListener('langchange', () => {
    if(currentArt && isOpen()){ refreshContent(currentArt); refreshNav(); }
  });

  initDeepLink();
}
