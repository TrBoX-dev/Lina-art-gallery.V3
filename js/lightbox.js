/* Fenêtre de zoom d'un tableau + liens directs (?artwork=identifiant) pour les QR codes */
import { WHATSAPP_NUMBER, SITE_NAME } from './config.js';
import { getLang, langKey, t } from './i18n.js';
import { catsOf, catLabel } from './categories.js';

let artworks = [];
let currentArt = null;
const lightbox = document.getElementById('lightbox');
const DEFAULT_TITLE = document.title;

const isOpen = () => !lightbox.classList.contains('hidden');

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

function pushArtworkURL(art){
  const slug = slugOf(art);
  history.pushState({ artworkSlug: slug }, '', `${location.pathname}?artwork=${encodeURIComponent(slug)}${location.hash || ''}`);
}
function resetArtworkURL(){
  history.pushState(null, '', location.pathname + (location.hash || ''));
}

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

function open(art, { updateHistory = true } = {}){
  currentArt = art;
  refreshContent(art);
  lightbox.classList.remove('hidden');
  lightbox.classList.add('flex');
  document.body.style.overflow = 'hidden';
  if(updateHistory) pushArtworkURL(art);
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

/* ---------- Démarrage ---------- */
function initDeepLink(){
  const slug = new URLSearchParams(location.search).get('artwork');
  if(!slug) return;
  const art = findBySlug(slug);
  if(art){
    history.replaceState({ artworkSlug: slugOf(art) }, '', `${location.pathname}?artwork=${encodeURIComponent(slugOf(art))}${location.hash || ''}`);
    open(art, { updateHistory: false });
  } else {
    history.replaceState(null, '', location.pathname + (location.hash || ''));
  }
}

export function initLightbox(data){
  artworks = data;

  // Un clic sur n'importe quelle carte ouvre la fenêtre (délégation)
  document.addEventListener('click', (e) => {
    const card = e.target.closest('[data-art-id]');
    if(!card) return;
    const art = artworks.find(a => a.id === card.dataset.artId);
    if(art) open(art);
  });

  document.getElementById('lbClose').addEventListener('click', () => close());
  document.getElementById('lbOverlay').addEventListener('click', () => close());
  window.addEventListener('keydown', (e) => { if(e.key === 'Escape' && isOpen()) close(); });

  // Boutons Précédent / Suivant du navigateur
  window.addEventListener('popstate', (event) => {
    const slug = event.state && event.state.artworkSlug;
    const art = slug ? findBySlug(slug) : null;
    if(art) open(art, { updateHistory: false });
    else close({ updateHistory: false });
  });

  // Changement de langue : on met à jour la fenêtre seulement si elle est ouverte
  document.addEventListener('langchange', () => {
    if(currentArt && isOpen()) refreshContent(currentArt);
  });

  initDeepLink();
}
