/* Affichage de la galerie : triptyque, grille des tableaux et filtres par catégorie */
import { WHATSAPP_NUMBER } from './config.js';
import { getLang, langKey, t } from './i18n.js';
import { revealObserver } from './ui.js';
import { createIcons } from './icons.js';
import { catsOf, catLabel, getCategories } from './categories.js';

/* Les 3 panneaux du triptyque, dans l'ordre d'affichage */
const TRIPTYCH_IDS = ["tp1", "tp2", "tp3"];

let artworks = [];

const titleOf = (art) => art['title' + langKey(getLang())] || art.titleFr || art.titleEn || art.titleAr || '';
const arClass = () => getLang() === 'ar' ? '-ar' : '';

function activeFilter(){
  return document.querySelector('#filterTabs .tab-pill.active')?.dataset.filter || 'all';
}
const matchesFilter = (cats, filter) => filter === 'all' || String(cats).split(' ').includes(filter);

/* ---------- Triptyque ---------- */
function renderTriptychCards(){
  const el = document.getElementById('triptychCards');
  el.innerHTML = '';
  const seen = new Set();
  TRIPTYCH_IDS
    .map(id => artworks.find(a => a.id === id))
    .filter(a => a && !seen.has(a.id) && seen.add(a.id))
    .forEach((p, i) => {
      const card = document.createElement('div');
      card.className = `reveal in reveal-delay-${i + 1} group cursor-pointer`;
      card.dataset.artId = p.id;
      const title = titleOf(p);
      card.innerHTML = `
        <div class="frame-zoom rounded-2xl overflow-hidden painting-shadow relative">
          <img src="${p.thumb || p.img}" alt="${title}" loading="lazy" decoding="async" class="w-full aspect-[3/4] object-cover">
          <span class="absolute top-3 left-3 bg-charcoal/80 backdrop-blur text-[var(--gold)] text-[10px] tracked uppercase px-3 py-1.5 rounded-full">${p.dims}</span>
        </div>
        <div class="mt-4 text-center">
          <p data-role="title" class="font-display${arClass()} italic text-[15px] text-charcoal/80">${title}</p>
        </div>
      `;
      el.appendChild(card);
      revealObserver.observe(card);
    });
}

function updateTriptychWhatsappLink(){
  const messages = {
    en: "Hello Lina, I would like to order the Luxury African Triptych (60x30cm, 3 panels). Could you tell me the price and terms?",
    fr: "Bonjour Lina, je souhaite commander le Triptyque Africain de Luxe (60x30cm, 3 panneaux). Pouvez-vous me communiquer le prix et les modalités ?",
    ar: "مرحباً لينا، أرغب في طلب الثلاثية الإفريقية الفاخرة (60x30 سم، 3 لوحات). هل يمكنكم إعلامي بالسعر والتفاصيل؟"
  };
  document.getElementById('triptychWhatsapp').href =
    `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(messages[getLang()])}`;
}

/* Le bloc triptyque est visible pour "Tous" et "Triptyques", masqué sinon */
function updateTriptychSectionVisibility(filter){
  const show = (filter === 'all' || filter === 'triptyques');
  document.getElementById('triptyque').classList.toggle('hidden', !show);
}

/* ---------- Grille ---------- */
function renderGallery(){
  const grid = document.getElementById('galleryGrid');
  const filter = activeFilter();
  grid.innerHTML = '';
  artworks.filter(art => art.category !== 'triptyques').forEach(art => {
    const title = titleOf(art);
    const card = document.createElement('div');
    card.className = 'gallery-item reveal in cursor-pointer group';
    card.dataset.category = catsOf(art).join(' ');
    card.dataset.artId = art.id;
    if(!matchesFilter(catsOf(art).join(' '), filter)) card.classList.add('hide');
    card.innerHTML = `
      <div class="frame-zoom rounded-2xl overflow-hidden painting-shadow relative">
        <img src="${art.thumb || art.img}" alt="${title}" loading="lazy" decoding="async" class="w-full aspect-[4/5] object-cover">
        <div class="absolute inset-0 bg-gradient-to-t from-charcoal/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
        <span class="absolute top-3 left-3 price-tag text-[10px] tracked uppercase px-3 py-1.5 rounded-full font-semibold" data-role="price">${art.sold ? t('art.sold') : art.price}</span>
        <span class="absolute bottom-3 left-3 bg-ivory/90 backdrop-blur text-[var(--charcoal)] text-[10px] tracked uppercase px-3 py-1.5 rounded-full">${art.dims}</span>
        <span class="absolute top-3 right-3 w-9 h-9 rounded-full bg-ivory/90 backdrop-blur flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-500"><i data-lucide="maximize-2" class="w-4 h-4"></i></span>
      </div>
      <div class="mt-4 flex items-center justify-between gap-3">
        <p data-role="title" class="font-display${arClass()} italic text-[14px] text-charcoal/70">${title}</p>
        <p data-role="price-inline" class="text-[13px] font-semibold whitespace-nowrap" style="color:#D4AF37">${art.sold ? t('art.sold') : art.price}</p>
      </div>
    `;
    grid.appendChild(card);
    revealObserver.observe(card);
  });
  createIcons(grid);
}

/* Met à jour seulement les titres déjà affichés (changement de langue) */
function updateCardTitles(){
  document.querySelectorAll('#triptychCards [data-art-id], #galleryGrid [data-art-id]').forEach(card => {
    const art = artworks.find(a => a.id === card.dataset.artId);
    const titleEl = card.querySelector('[data-role="title"]');
    if(!art || !titleEl) return;
    titleEl.textContent = titleOf(art);
    titleEl.classList.toggle('font-display-ar', getLang() === 'ar');
    titleEl.classList.toggle('font-display', getLang() !== 'ar');
    if(art.sold){
      card.querySelectorAll('[data-role="price"], [data-role="price-inline"]').forEach(el => { el.textContent = t('art.sold'); });
    }
  });
}

/* Les boutons de catégories viennent de data/categories.json (une catégorie sans tableau n'est pas affichée) */
function renderFilterTabs(){
  const wrap = document.getElementById('filterTabs');
  wrap.querySelectorAll('[data-dyn]').forEach(b => b.remove());
  const used = new Set(artworks.flatMap(catsOf));
  getCategories().forEach(c => {
    if(!used.has(c.id)) return;
    const b = document.createElement('button');
    b.className = 'tab-pill rounded-full px-5 py-2.5 text-[12px] tracked uppercase';
    b.dataset.filter = c.id; b.dataset.dyn = '1';
    b.textContent = catLabel(c.id);
    wrap.appendChild(b);
  });
}
function updateTabLabels(){
  document.querySelectorAll('#filterTabs [data-dyn]').forEach(b => { b.textContent = catLabel(b.dataset.filter); });
}

function initFilters(){
  document.querySelectorAll('#filterTabs .tab-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#filterTabs .tab-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.dataset.filter;
      document.querySelectorAll('.gallery-item').forEach(item => {
        item.classList.toggle('hide', !matchesFilter(item.dataset.category, filter));
      });
      updateTriptychSectionVisibility(filter);
    });
  });
}

export function initGallery(data){
  artworks = data;
  renderTriptychCards();
  updateTriptychWhatsappLink();
  renderGallery();
  renderFilterTabs();
  updateTriptychSectionVisibility(activeFilter());
  initFilters();
  document.addEventListener('langchange', () => {
    updateTabLabels();
    updateCardTitles();
    updateTriptychWhatsappLink();
  });
}
