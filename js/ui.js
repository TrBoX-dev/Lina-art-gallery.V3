/* Effets visuels : curseur, menu mobile, parallaxe, apparition au scroll, compteur */

/* Observateur partagé : la galerie l'utilise aussi pour les cartes créées dynamiquement */
export const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if(entry.isIntersecting){ entry.target.classList.add('in'); revealObserver.unobserve(entry.target); }
  });
}, { threshold: 0.15 });

function initCursor(){
  const dot = document.getElementById('cursorDot');
  const ring = document.getElementById('cursorRing');
  if(window.matchMedia('(hover:none)').matches) return;
  let mx = 0, my = 0, rx = 0, ry = 0;
  window.addEventListener('mousemove', e => {
    mx = e.clientX; my = e.clientY;
    dot.style.left = mx + 'px'; dot.style.top = my + 'px';
  });
  (function loop(){
    rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16;
    ring.style.left = rx + 'px'; ring.style.top = ry + 'px';
    requestAnimationFrame(loop);
  })();
  // Les éléments créés plus tard (cartes) sont gérés par délégation
  const grow = (e) => { if(e.target.closest && e.target.closest('a, button, .frame-zoom, input[type="range"]')) ring.classList.add('grow'); };
  const shrink = (e) => { if(e.target.closest && e.target.closest('a, button, .frame-zoom, input[type="range"]')) ring.classList.remove('grow'); };
  document.addEventListener('mouseover', grow);
  document.addEventListener('mouseout', shrink);
}

function initMenu(){
  const menu = document.getElementById('mobileMenu');
  document.getElementById('menuBtn').addEventListener('click', () => menu.classList.toggle('hidden'));
  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => menu.classList.add('hidden')));
}

function initParallax(){
  const heroBg = document.getElementById('heroBg');
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if(y < window.innerHeight * 1.2){
      heroBg.style.transform = `translateY(${y * 0.25}px) scale(1.1)`;
    }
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

export function initUI(){
  initCursor();
  initMenu();
  initParallax();
  initReveal();
  initCounters();
  document.getElementById('year').textContent = new Date().getFullYear();
}
