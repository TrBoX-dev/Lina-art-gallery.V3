/* Point d'entrée du site : charge les données puis démarre chaque module */
import { loadTranslations, applyTranslations, initLanguageButtons } from './i18n.js';
import { createIcons } from './icons.js';
import { initUI } from './ui.js';
import { initGallery } from './gallery.js';
import { initLightbox } from './lightbox.js';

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
}

start().catch(err => {
  console.error('Erreur de chargement du site :', err);
  const grid = document.getElementById('galleryGrid');
  if(grid) grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:3rem 1rem">Impossible de charger la galerie. Veuillez rafraîchir la page.</p>';
});
