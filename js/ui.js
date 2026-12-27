/* Effets visuels : menu mobile, apparition au scroll, compteur, bandeau artiste */

/* Observateur partagé : la galerie l'utilise aussi pour les cartes créées dynamiquement */
export const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if(entry.isIntersecting){ entry.target.classList.add('in'); revealObserver.unobserve(entry.target); }
  });
}, { threshold: 0.15 });

function initMenu(){
  const menu = document.getElementById('mobileMenu'), btn = document.getElementById('menuBtn');
  btn.addEventListener('click', () => menu.classList.toggle('hidden'));
  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => menu.classList.add('hidden')));
  // un toucher en dehors du menu le referme aussitôt (sans ouvrir ce qui se trouve dessous)
  let swallow = false;
  document.addEventListener('pointerdown', (e) => {
    if(menu.classList.contains('hidden')) return;
    if(menu.contains(e.target) || btn.contains(e.target)) return;
    menu.classList.add('hidden');
    swallow = true; setTimeout(() => { swallow = false; }, 450);
  });
  document.addEventListener('click', (e) => {
    if(!swallow) return;
    swallow = false; e.stopPropagation(); e.preventDefault();
  }, true);
}

/* Barre du haut « intelligente » : elle se cache quand on descend, et revient dès qu'on remonte un peu */
function initSmartNav(){
  const nav = document.getElementById('siteNav'), menu = document.getElementById('mobileMenu');
  let lastY = window.scrollY, ticking = false;
  const hide = (v) => {
    nav.classList.toggle('nav-hide', v);
    document.documentElement.classList.toggle('nav-hidden', v);
    if(v) menu.classList.add('hidden');
  };
  window.addEventListener('scroll', () => {
    if(ticking) return; ticking = true;
    requestAnimationFrame(() => {
      const y = Math.max(0, window.scrollY), dy = y - lastY;
      if(Math.abs(dy) > 8){
        if(dy > 0 && y > 140) hide(true);
        else if(dy < 0) hide(false);
        lastY = y;
      }
      if(y < 60) hide(false);
      ticking = false;
    });
  }, { passive: true });
}

function initReveal(){
  document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));
}

function initCounters(){
  const counterIO = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if(!entry.isIntersecting) return;
      const el = entry.target;
      const target = parseInt(el.dataset.target, 10);
      let cur = 0;
      const step = Math.max(1, Math.round(target / 40));
      const timer = setInterval(() => {
        cur += step;
        if(cur >= target){ cur = target; clearInterval(timer); }
        el.textContent = cur;
      }, 30);
      counterIO.unobserve(el);
    });
  }, { threshold: 0.5 });
  document.querySelectorAll('.counter').forEach(c => counterIO.observe(c));
}

/* Bandeau « artiste » : le bouton déplie / replie l'histoire complète */
function initAbout(){
  const box = document.getElementById('aboutBox'), btn = document.getElementById('aboutMore');
  if(box && btn) btn.addEventListener('click', () => box.classList.toggle('open'));
}

export function initUI(){
  initMenu();
  initSmartNav();
  initReveal();
  initCounters();
  initAbout();
  document.getElementById('year').textContent = new Date().getFullYear();
}
