/* Réglages de l'administration — à modifier seulement si le dépôt GitHub change de nom */
export const OWNER = 'TrBoX-dev';
export const REPO = 'Lina-art-gallery.V3';
export const BRANCH = 'main';
export const DATA_PATH = 'data/artworks.json';
export const SITE_BASE = '../';              // le site est un dossier plus haut que /admin/
export const TOKEN_KEY = 'lina_admin_token';

export const SITE_URL = 'https://trbox-dev.github.io/Lina-art-gallery.V3/';   // adresse publique du site (pour les aperçus de partage)
export const CATEGORIES_PATH = 'data/categories.json';

/* Catégories de départ (modifiables ensuite dans Réglages ▸ Catégories) */
export const DEFAULT_CATEGORIES = [
  { id: 'patrimoine', emoji: '🕌', fr: 'Patrimoine Tunisien', en: 'Tunisian Heritage', ar: 'التراث التونسي' },
  { id: 'desert',     emoji: '🐪', fr: 'Désert & Nomades', en: 'Desert & Nomads', ar: 'الصحراء والبدو' },
  { id: 'chevaux',    emoji: '🐎', fr: 'Chevaux & Nature', en: 'Horses & Nature', ar: 'الخيول والطبيعة' },
  { id: 'paysages',   emoji: '🌊', fr: 'Paysages & Bord de Mer', en: 'Landscapes & Seascapes', ar: 'المناظر الطبيعية وسواحل البحر' },
  { id: 'moderne',    emoji: '👩', fr: 'Portraits Modernes', en: 'Modern Portraits', ar: 'بورتريهات عصرية' }
];

/* Clés propres à chaque appareil (jamais envoyées sur GitHub) */
export const GEMINI_KEY_STORE = 'lina_admin_gemini';
export const GC_KEY_STORE = 'lina_admin_gc_key';
export const SETTINGS_PATH = 'data/settings.json';
