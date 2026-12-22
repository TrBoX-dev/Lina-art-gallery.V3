/* Point d'entrée du site : charge les données puis démarre chaque module */
import { loadTranslations, applyTranslations, initLanguageButtons } from './i18n.js';
import { createIcons } from './icons.js';
import { initUI } from './ui.js';
import { initGallery } from './gallery.js';
import { initLightbox } from './lightbox.js';

/* Statistiques de visites (GoatCounter) : activées depuis l'administration, le code est dans data/settings.json */
async function loadAnalytics(){
  try{
    const res = await fetch('data/settings.json', { cache: 'no-cache' });
    const s = res.ok ? await res.json() : null;
    if(s && /^[a-z0-9-]+$/.test(s.goatcounter || '')){
      const sc = document.createElement('script');
      sc.async = true;
      sc.dataset.goatcounter = `https://${s.goatcounter}.goatcounter.com/count`;
      sc.src = 'https://gc.zgo.at/count.js';
      document.head.appendChild(sc);
    }
  }catch(_){ /* sans statistiques, le site fonctionne normalement */ }
}

async function start(){
  const [artworks] = await Promise.all([
    fetch('data/artworks.json', { cache: 'no-cache' }).then(r => r.json()),
    loadTranslations()
  ]);

  initLanguageButtons();
  applyTranslations();
  initGallery(artworks);
  initLightbox(artworks);
  initUI();
  createIcons();
  document.addEventListener('langchange', () => createIcons());
  loadAnalytics();
}

start().catch(err => {
  console.error('Erreur de chargement du site :', err);
  const grid = document.getElementById('galleryGrid');
  if(grid) grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:3rem 1rem">Impossible de charger la galerie. Veuillez rafraîchir la page.</p>';
});
