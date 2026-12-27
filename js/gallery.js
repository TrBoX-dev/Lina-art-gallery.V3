/* Galerie : grille des tableaux, filtres par catégorie, tri, et ensembles (plusieurs tableaux vendus ensemble) */
import { WHATSAPP_NUMBER } from './config.js';
import { getLang, langKey, t } from './i18n.js';
import { createIcons } from './icons.js';
import { catsOf, catLabel, getCategories } from './categories.js';

let artworks = [];
let sets = [];

const titleOf = (art) => art['title' + langKey(getLang())] || art.titleFr || art.titleEn || art.titleAr || '';
const arClass = () => getLang() === 'ar' ? '-ar' : '';
const fmt = (key, vars) => String(t(key) || '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
const priceNum = (a) => parseInt(String(a.price || '').replace(/\D/g, ''), 10) || 0;
const area = (a) => { const m = String(a.dims || '').match(/(\d+(?:[.,]\d+)?)\s*[×xX]\s*(\d+(?:[.,]\d+)?)/); return m ? parseFloat(m[1].replace(',', '.')) * parseFloat(m[2].replace(',', '.')) : 0; };
const priceLabel = (a) => a.sold ? t('art.sold') : a.price;
const showPrice = (p) => getLang() === 'ar' ? String(p || '').replace(/\s*DT$/i, ' د.ت') : String(p || '');

const activeFilter = () => document.querySelector('#filterTabs .tab-pill.active')?.dataset.filter || 'all';
const matchesFilter = (cats, filter) => filter === 'all' || String(cats).split(' ').includes(filter);

/* ---------- Ensembles ---------- */
/* Sans data/sets.json, l'ensemble « triptyque » est formé des tableaux de la catégorie « triptyques ». */
function buildSets(data, settings, setsData){
  if(Array.isArray(setsData) && setsData.length){
    return setsData.map(s => ({
      id: s.id, price: s.price, title: s.title || {}, desc: s.desc || {}, legacy: false,
      panels: (s.panels || []).map(id => data.find(a => a.id === id)).filter(Boolean)
    })).filter(s => s.panels.length);
  }
  const panels = data.filter(a => a.category === 'triptyques');
  return panels.length ? [{ id: 'triptyque', panels, price: (settings && settings.triptychPrice) || '999 DT', legacy: true }] : [];
}
const setTitle = (s) => s.legacy ? t('triptyque.title') : (s.title[getLang()] || s.title.fr || '');
const setDesc = (s) => s.legacy ? t('triptyque.desc') : (s.desc[getLang()] || s.desc.fr || '');

function setMessage(s){
  const lang = getLang(), title = setTitle(s), n = s.panels.length;
  const m = {
    en: `Hello Lina, I would like to order the set "${title}" (${n} pieces) — Price: ${s.price}. Could you confirm availability and next steps?`,
    fr: `Bonjour Lina, je souhaite commander l'ensemble « ${title} » (${n} pièces) — Prix : ${s.price}. Pouvez-vous confirmer la disponibilité et les modalités ?`,
    ar: `مرحباً لينا، أرغب في طلب المجموعة "${title}" (${n} قطع) — السعر: ${s.price}. هل يمكنكم تأكيد التوفر وطريقة الطلب؟`
  };
  return m[lang];
}

function renderSets(){
  const wrap = document.getElementById('sets');
  wrap.innerHTML = '';
  sets.forEach(s => {
    const n = s.panels.length, cols = Math.min(n, 4);
    const panels = s.panels.map(p => `
      <div class="set-panel group cursor-pointer" style="flex:1 1 0%;min-width:0" data-art-id="${p.id}" data-group="set:${s.id}">
        <div class="frame-zoom rounded-lg md:rounded-2xl overflow-hidden painting-shadow">
          <img src="${p.thumb || p.img}" alt="${titleOf(p)}" loading="lazy" decoding="async" class="block w-full h-auto">
        </div>
        <p data-role="title" class="font-display${arClass()} italic text-[11.5px] md:text-[15px] text-center mt-2.5 md:mt-4 text-charcoal/80 leading-snug">${titleOf(p)}</p>
      </div>`).join('');
    const desc = setDesc(s);
    const block = document.createElement('div');
    block.className = 'set-block mb-16 md:mb-24 last:mb-0';
    block.innerHTML = `
      <div class="flex flex-col items-center text-center mb-8 md:mb-12">
        <span class="tracked uppercase text-[11px] text-[var(--terracotta)] mb-3">${t('set.kicker')}</span>
        <h2 class="font-display${arClass()} text-2xl md:text-5xl"><span class="italic gold-text">${setTitle(s)}</span></h2>
        ${desc ? `<p class="max-w-2xl mt-4 text-sm md:text-base text-charcoal/65 leading-relaxed">${desc}</p>` : ''}
      </div>
      <div class="relative rounded-[24px] md:rounded-[32px] border border-gold/25 bg-gradient-to-b from-[var(--ivory-deep)] to-[var(--ivory)] px-3 py-7 md:px-10 md:py-12 overflow-hidden">
        <div class="pointer-events-none absolute inset-0 rounded-[24px] md:rounded-[32px] border border-gold/10"></div>
        <div class="relative flex justify-center mb-6 md:mb-10">
          <span class="inline-flex items-center gap-2 rounded-full border border-[var(--gold)] px-4 md:px-5 py-2 text-[10px] md:text-[11px] tracked uppercase gold-text bg-[var(--charcoal)] shadow-[0_10px_26px_-14px_rgba(212,175,55,0.7)]">
            <i data-lucide="sparkles" class="w-3.5 h-3.5"></i><span>${fmt('set.badge', { n })}</span>
          </span>
        </div>
        <div class="set-row relative ${n <= 4 ? 'flex items-start' : 'grid'} gap-2 md:gap-7" style="${n <= 4 ? '' : `grid-template-columns:repeat(${cols},minmax(0,1fr))`}">${panels}</div>
        <div class="hairline my-7 md:my-11"></div>
        <div class="relative flex flex-col items-center text-center gap-2">
          <span class="text-[10.5px] tracked uppercase text-charcoal/45">${fmt('set.note', { n })}</span>
          <p class="font-display text-4xl md:text-5xl italic gold-text leading-none">${showPrice(s.price)}</p>
          <p class="text-[11px] tracked uppercase text-charcoal/50 max-w-sm">${fmt('set.priceNote', { n })}</p>
          <a href="https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(setMessage(s))}" target="_blank" rel="noopener" class="btn-whatsapp rounded-full px-8 py-4 mt-5 text-xs tracked uppercase inline-flex items-center gap-2">
            <i data-lucide="message-circle"></i><span>${fmt('set.orderBtn', { price: showPrice(s.price) })}</span>
          </a>
        </div>
      </div>`;
    wrap.appendChild(block);
    // Les panneaux ont la même hauteur : chaque panneau reçoit une largeur proportionnelle à sa forme réelle
    if(n <= 4){
      block.querySelectorAll('.set-panel img').forEach(img => {
        const fit = () => { if(img.naturalWidth && img.naturalHeight) img.closest('.set-panel').style.flex = `${img.naturalWidth / img.naturalHeight} 1 0%`; };
        if(img.complete) fit(); else img.addEventListener('load', fit);
      });
    }
  });
  createIcons(wrap);
}

/* Les ensembles sont visibles pour « Tous » et « Triptyques & Ensembles », masqués sinon */
function updateSetsVisibility(filter){
  document.getElementById('sets').classList.toggle('hidden', !(filter === 'all' || filter === 'triptyques'));
}

/* ---------- Grille ---------- */
function renderGallery(){
  const grid = document.getElementById('galleryGrid');
  const filter = activeFilter();
  grid.innerHTML = '';
  artworks.filter(art => art.category !== 'triptyques').forEach((art, i) => {
    const title = titleOf(art);
    const card = document.createElement('div');
    card.className = 'gallery-item reveal in cursor-pointer group';
    card.dataset.category = catsOf(art).join(' ');
    card.dataset.artId = art.id;
    card.dataset.group = 'grid';
    card.dataset.idx = String(i);
    if(!matchesFilter(catsOf(art).join(' '), filter)) card.classList.add('hide');
    card.innerHTML = `
      <div class="frame-zoom rounded-xl md:rounded-2xl overflow-hidden painting-shadow relative">
        <img src="${art.thumb || art.img}" alt="${title}" loading="lazy" decoding="async" class="w-full aspect-[4/5] object-cover">
        <div class="absolute inset-0 bg-gradient-to-t from-charcoal/60 via-transparent to-transparent opacity-0 md:group-hover:opacity-100 transition-opacity duration-500"></div>
        ${art.sold ? `<span data-role="sold" class="absolute top-2 left-2 md:top-3 md:left-3 bg-charcoal/85 text-[var(--gold)] text-[10px] tracked uppercase px-2.5 py-1 rounded-full">${t('art.sold')}</span>` : ''}
      </div>
      <div class="mt-2.5 md:mt-4">
        <p data-role="title" class="font-display${arClass()} italic text-[14px] md:text-[17px] leading-snug text-charcoal/85">${title}</p>
        <p class="mt-1 text-[11.5px] md:text-[13px] text-charcoal/55 flex flex-wrap gap-x-2">
          <span>${art.dims || ''}</span><span data-role="price" class="font-semibold" style="color:#A0801B">${priceLabel(art)}</span>
        </p>
      </div>
    `;
    grid.appendChild(card);
  });
}

/* Met à jour seulement les textes déjà affichés (changement de langue) */
function updateCardTexts(){
  document.querySelectorAll('#galleryGrid [data-art-id], #sets [data-art-id]').forEach(card => {
    const art = artworks.find(a => a.id === card.dataset.artId); if(!art) return;
    const titleEl = card.querySelector('[data-role="title"]');
    if(titleEl){
      titleEl.textContent = titleOf(art);
      titleEl.classList.toggle('font-display-ar', getLang() === 'ar');
      titleEl.classList.toggle('font-display', getLang() !== 'ar');
    }
    const p = card.querySelector('[data-role="price"]'); if(p) p.textContent = priceLabel(art);
    const sold = card.querySelector('[data-role="sold"]'); if(sold) sold.textContent = t('art.sold');
  });
}

/* ---------- Filtres par catégorie ---------- */
/* Les boutons viennent de data/categories.json (une catégorie sans tableau n'est pas affichée) */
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

function updateCount(){
  const el = document.getElementById('resultCount'); if(!el) return;
  const filter = activeFilter();
  let n = document.querySelectorAll('#galleryGrid .gallery-item:not(.hide)').length;
  if(filter === 'all' || filter === 'triptyques') n += sets.reduce((s, x) => s + x.panels.length, 0);
  el.textContent = fmt('gallery.count', { n });
}

function initFilters(){
  document.querySelectorAll('#filterTabs .tab-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#filterTabs .tab-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      btn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      const filter = btn.dataset.filter;
      document.querySelectorAll('.gallery-item').forEach(item => {
        item.classList.toggle('hide', !matchesFilter(item.dataset.category, filter));
      });
      updateSetsVisibility(filter);
      updateCount();
    });
  });
}

/* ---------- Tri ---------- */
function applySort(){
  const grid = document.getElementById('galleryGrid');
  const mode = document.getElementById('sortSelect').value;
  const byId = (el) => artworks.find(a => a.id === el.dataset.artId) || {};
  const idx = (el) => Number(el.dataset.idx);
  [...grid.children].sort((a, b) => {
    if(mode === 'default') return idx(a) - idx(b);
    const A = byId(a), B = byId(b);
    const soldDiff = (!!A.sold) - (!!B.sold);          // les tableaux vendus passent toujours en dernier
    if(soldDiff) return soldDiff;
    if(mode === 'priceAsc') return (priceNum(A) - priceNum(B)) || (idx(a) - idx(b));
    if(mode === 'priceDesc') return (priceNum(B) - priceNum(A)) || (idx(a) - idx(b));
    if(mode === 'sizeDesc') return (area(B) - area(A)) || (idx(a) - idx(b));
    return idx(a) - idx(b);
  }).forEach(el => grid.appendChild(el));
}

export function initGallery(data, { settings = {}, setsData = null } = {}){
  artworks = data;
  sets = buildSets(data, settings, setsData);
  renderGallery();
  renderSets();
  renderFilterTabs();
  updateSetsVisibility(activeFilter());
  initFilters();
  document.getElementById('sortSelect').addEventListener('change', applySort);
  updateCount();
  document.addEventListener('langchange', () => {
    updateTabLabels();
    updateCardTexts();
    renderSets();
    updateCount();
  });
}
