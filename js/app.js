/* Point d'entrée du site : charge les données puis démarre chaque module */
import { loadTranslations, setLanguage, initialLang, initLanguageButtons, overrideTexts } from './i18n.js';
import { setCategories } from './categories.js';
import { createIcons } from './icons.js';
import { initUI } from './ui.js';
import { initGallery } from './gallery.js';
import { initLightbox } from './lightbox.js';

const DEFAULT_CATEGORIES = [
  { id: 'patrimoine', fr: 'Patrimoine Tunisien', en: 'Tunisian Heritage', ar: 'التراث التونسي' },
  { id: 'desert', fr: 'Désert & Nomades', en: 'Desert & Nomads', ar: 'الصحراء والبدو' },
  { id: 'chevaux', fr: 'Chevaux & Nature', en: 'Horses & Nature', ar: 'الخيول والطبيعة' },
  { id: 'paysages', fr: 'Paysages & Bord de Mer', en: 'Landscapes & Seascapes', ar: 'المناظر الطبيعية وسواحل البحر' },
  { id: 'moderne', fr: 'Portraits Modernes', en: 'Modern Portraits', ar: 'بورتريهات عصرية' }
];

const getJson = (url, fallback) => fetch(url, { cache: 'no-cache' }).then(r => r.ok ? r.json() : fallback).catch(() => fallback);

/* Statistiques de visites (GoatCounter) : activées depuis l'administration, le code est dans data/settings.json */
function loadAnalytics(settings){
  if(/^[a-z0-9-]+$/.test(settings.goatcounter || '')){
    const sc = document.createElement('script');
    sc.async = true;
    sc.dataset.goatcounter = `https://${settings.goatcounter}.goatcounter.com/count`;
    sc.src = 'https://gc.zgo.at/count.js';
    document.head.appendChild(sc);
  }
}

async function start(){
  const [artworks, categories, settings, setsData, about] = await Promise.all([
    fetch('data/artworks.json', { cache: 'no-cache' }).then(r => r.json()),
    getJson('data/categories.json', DEFAULT_CATEGORIES),
    getJson('data/settings.json', {}),
    getJson('data/sets.json', null),
    getJson('data/about.json', null),
    loadTranslations()
  ]);

  setCategories(categories);
  // Le compteur « œuvres exposées » suit le nombre réel de tableaux
  const counter = document.querySelector('.counter');
  if(counter) counter.dataset.target = String(artworks.length);

  // Fiche de l'artiste modifiée depuis l'administration (textes + photo)
  if(about){
    overrideTexts(about.texts);
    const ph = document.getElementById('aboutPhoto');
    if(ph && about.photo) ph.src = about.photo;
  }

  initLanguageButtons();
  setLanguage(initialLang());   // langue choisie auparavant, sinon celle du téléphone

  initGallery(artworks, { settings, setsData });
  initLightbox(artworks);
  initUI();
  createIcons();
  document.addEventListener('langchange', () => createIcons());
  loadAnalytics(settings);
}

start().catch(err => {
  console.error('Erreur de chargement du site :', err);
  const grid = document.getElementById('galleryGrid');
  if(grid) grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:3rem 1rem">Impossible de charger la galerie. Veuillez rafraîchir la page.</p>';
});
