// Five persistent rows. Only the row beyond the clipped edge gets recycled.
export class Wheel {
  constructor(element, labels, index, focus, confirm) {
    this.element = element;
    this.labels = labels;
    this.index = index;
    this.focus = focus;
    this.confirm = confirm;
    this.nodes = Array.from({ length: 5 }, (_, i) => {
      const row = document.createElement('button');
      row.className = 'slot';
      row.type = 'button';
      this.paint(row, i - 2);
      return row;
    });
    element.replaceChildren(...this.nodes);
    // A compatibility click after a touch release could activate a newly
    // opened dialog behind the finger. Pointer events handle taps directly.
    element.ontouchstart = (event) => event.preventDefault();
    let drag = null;
    element.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0 || drag || this.moving) return;
      e.preventDefault();
      element.setPointerCapture(e.pointerId);
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        slot: e.target.closest('button'),
        moved: false,
      };
    };
    element.onpointermove = (e) => {
      if (
        drag?.id === e.pointerId &&
        Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 12
      )
        drag.moved = true;
    };
    element.onlostpointercapture = element.onpointercancel = (e) => {
      if (e.pointerId === drag?.id) drag = null;
    };
    element.onpointerup = (e) => {
      if (drag?.id !== e.pointerId) return;
      const { x, y, slot, moved } = drag;
      drag = null;
      const dx = x - e.clientX,
        dy = y - e.clientY;
      if (Math.abs(dy) > 24 && Math.abs(dy) > Math.abs(dx))
        this.step(Math.sign(dy));
      else if (!moved && Math.hypot(dx, dy) < 13 && slot) this.pick(slot);
    };
    element.onclick = (e) => {
      if (e.detail === 0 && this.nodes.includes(e.target)) this.pick(e.target);
    };
    element.onwheel = (e) => {
      e.preventDefault();
      if (Math.abs(e.deltaY) > 2) this.step(Math.sign(e.deltaY));
    };
    element.onkeydown = (e) => {
      if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        this.step(e.key === 'ArrowDown' ? 1 : -1);
      }
    };
  }
  paint(row, p) {
    const n = this.labels.length;
    row.dataset.pos = p;
    row.style.setProperty('--pos', p);
    row.tabIndex = p === 0 ? 0 : -1;
    row.setAttribute('aria-hidden', Math.abs(p) > 1 || (n === 1 && p !== 0));
    row.setAttribute('aria-current', String(p === 0));
    const item = this.labels[(this.index + p + 2 * n) % n];
    const label = typeof item === 'string' ? item : item.label;
    if (row.dataset.label === label) return;
    row.dataset.label = label;
    row.textContent = label;
    if (item.badge) {
      const badge = document.createElement('small');
      badge.textContent = item.badge;
      row.append(badge);
    }
  }
  reset() {
    this.index = 0;
    this.nodes.forEach((row, i) => this.paint(row, i - 2));
  }
  pick(row) {
    if (this.moving || this.element.closest('[inert]')) return;
    const p = Number(row.dataset.pos);
    if (!p) this.confirm();
    else if (Math.abs(p) === 1) this.step(p);
  }
  step(d) {
    const n = this.labels.length;
    if (n < 2 || this.moving || this.element.closest('[inert]')) return;
    this.index = (this.index + d + n) % n;
    const keyboard = this.element.contains(document.activeElement);
    if (keyboard) document.activeElement.blur();
    const recycled = this.nodes.find((row) => +row.dataset.pos === -2 * d);
    for (const row of this.nodes) {
      if (row === recycled) continue;
      const pos = Number(row.dataset.pos) - d;
      this.paint(row, pos);
      if (keyboard && !pos) row.focus({ preventScroll: true });
    }
    recycled.style.transition = 'none';
    this.paint(recycled, 2 * d);
    void recycled.offsetHeight;
    recycled.style.transition = '';
    this.moving = true;
    setTimeout(
      () => (this.moving = false),
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260,
    );
    this.focus(this.index);
  }
}
