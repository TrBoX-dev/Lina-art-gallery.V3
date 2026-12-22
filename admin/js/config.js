/* Réglages de l'administration — à modifier seulement si le dépôt GitHub change de nom */
export const OWNER = 'TrBoX-dev';
export const REPO = 'Lina-art-gallery.V3';
export const BRANCH = 'main';
export const DATA_PATH = 'data/artworks.json';
export const SITE_BASE = '../';              // le site est un dossier plus haut que /admin/
export const TOKEN_KEY = 'lina_admin_token';

/* Catégories proposées (identifiants identiques à ceux du site) */
export const CATEGORIES = [
  { id: 'patrimoine', emoji: '🕌', label: 'Patrimoine' },
  { id: 'desert',     emoji: '🐪', label: 'Désert' },
  { id: 'chevaux',    emoji: '🐎', label: 'Chevaux' },
  { id: 'paysages',   emoji: '🌊', label: 'Paysages' },
  { id: 'moderne',    emoji: '👩', label: 'Portraits' }
];

/* Clés propres à chaque appareil (jamais envoyées sur GitHub) */
export const GEMINI_KEY_STORE = 'lina_admin_gemini';
export const GC_KEY_STORE = 'lina_admin_gc_key';
export const SETTINGS_PATH = 'data/settings.json';
