/* Effets visuels : menu mobile, apparition au scroll, compteur, bandeau artiste */

/* Observateur partagé : la galerie l'utilise aussi pour les cartes créées dynamiquement */
export const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if(entry.isIntersecting){ entry.target.classList.add('in'); revealObserver.unobserve(entry.target); }
  });
}, { threshold: 0.15 });

function initMenu(){
  const menu = document.getElementById('mobileMenu');
  document.getElementById('menuBtn').addEventListener('click', () => menu.classList.toggle('hidden'));
  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => menu.classList.add('hidden')));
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
  initReveal();
  initCounters();
  initAbout();
  document.getElementById('year').textContent = new Date().getFullYear();
}
