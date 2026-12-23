/* Glisser-déposer pour changer l'ordre : on maintient le doigt sur un tableau, puis on le déplace.
   La liste défile toute seule quand on approche du haut ou du bas de l'écran. */

export function initDnd(root, hooks){
  // hooks : { active(): bool, onDrop(id, newIndex) }
  const HOLD_MS = 320, MOVE_TOL = 10, EDGE = 130, TOP_EDGE = 150;
  let pending = null, drag = null, raf = 0;

  const list = () => root.querySelector('ul.cards');

  root.addEventListener('pointerdown', (e) => {
    if(!hooks.active()) return;
    if(e.pointerType === 'mouse' && e.button !== 0) return;
    const card = e.target.closest('li.card.order'); if(!card) return;
    const timer = setTimeout(() => begin(card, e), HOLD_MS);
    pending = { timer, x: e.clientX, y: e.clientY };
  });

  const clearPending = () => { if(pending){ clearTimeout(pending.timer); pending = null; } };

  window.addEventListener('pointermove', (e) => {
    if(pending && !drag && Math.hypot(e.clientX - pending.x, e.clientY - pending.y) > MOVE_TOL) clearPending();
    if(drag){ drag.lastY = e.clientY; update(); }
  });
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  // Pendant le glissement, la page ne doit pas défiler avec le doigt (sauf par notre défilement automatique)
  window.addEventListener('touchmove', (e) => { if(drag) e.preventDefault(); }, { passive: false });
  root.addEventListener('contextmenu', (e) => { if(hooks.active() && e.target.closest('li.card.order')) e.preventDefault(); });

  function begin(card, e){
    pending = null;
    const ul = list(); if(!ul) return;
    const lis = [...ul.children];
    const items = lis.map(el => { const r = el.getBoundingClientRect(); return { el, id: el.dataset.id, top: r.top + window.scrollY, h: r.height }; });
    const idx0 = lis.indexOf(card);
    const gap = items.length > 1 ? Math.max(0, items[1].top - (items[0].top + items[0].h)) : 12;
    drag = { items, idx0, idx: idx0, gap, startY: e.clientY, lastY: e.clientY, startScroll: window.scrollY, el: card, id: card.dataset.id };
    ul.classList.add('sorting');
    card.classList.add('dragging');
    document.body.classList.add('no-select');
    if(navigator.vibrate) try{ navigator.vibrate(12); }catch(_){}
    loop();
  }

  function update(){
    if(!drag) return;
    const { items, idx0, gap } = drag;
    const dy = (drag.lastY - drag.startY) + (window.scrollY - drag.startScroll);
    drag.el.style.transform = `translateY(${dy}px) scale(1.03)`;
    const center = items[idx0].top + items[idx0].h / 2 + dy;
    let idx = 0;
    for(let j = 0; j < items.length; j++){
      if(j === idx0) continue;
      if(items[j].top + items[j].h / 2 < center) idx++;
    }
    drag.idx = idx;
    const shift = items[idx0].h + gap;
    items.forEach((it, j) => {
      if(j === idx0) return;
      let t = 0;
      if(idx > idx0 && j > idx0 && j <= idx) t = -shift;
      if(idx < idx0 && j >= idx && j < idx0) t = shift;
      it.el.style.transform = t ? `translateY(${t}px)` : '';
    });
  }

  /* Défilement automatique près des bords de l'écran */
  function loop(){
    if(!drag) return;
    const y = drag.lastY, vh = window.innerHeight;
    let speed = 0;
    if(y < TOP_EDGE) speed = -Math.min(20, (TOP_EDGE - y) * 0.22);
    else if(y > vh - EDGE) speed = Math.min(20, (y - (vh - EDGE)) * 0.22);
    if(speed){ window.scrollBy(0, speed); update(); }
    raf = requestAnimationFrame(loop);
  }

  function end(){
    clearPending();
    if(!drag) return;
    cancelAnimationFrame(raf);
    const d = drag; drag = null;
    const { items, idx0, idx, gap } = d;
    // on glisse le tableau jusqu'à sa nouvelle place, puis on enregistre l'ordre
    let finalDy = 0;
    if(idx > idx0) for(let j = idx0 + 1; j <= idx; j++) finalDy += items[j].h + gap;
    if(idx < idx0) for(let j = idx; j < idx0; j++) finalDy -= items[j].h + gap;
    d.el.style.transition = 'transform .22s cubic-bezier(.2,.9,.3,1), box-shadow .22s';
    d.el.style.transform = `translateY(${finalDy}px) scale(1)`;
    document.body.classList.remove('no-select');
    setTimeout(() => { hooks.onDrop(d.id, idx); }, 230);
  }
}
