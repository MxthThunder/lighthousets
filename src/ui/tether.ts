/**
 * Handles the animated glowing beam connecting a document passage to the chat answer.
 */

export function getTetherPath(): SVGPathElement | null {
  return document.getElementById('tetherPath') as SVGPathElement | null;
}

export function drawTether(fromEl: HTMLElement | null, toEl: HTMLElement | null): void {
  const tetherPath = getTetherPath();
  if (!fromEl || !toEl || !tetherPath) return;

  const a = fromEl.getBoundingClientRect();
  const b = toEl.getBoundingClientRect();

  const x1 = a.right - 4;
  const y1 = a.top + a.height / 2;
  const x2 = b.left + 10;
  const y2 = b.top + 16;
  const dx = (x2 - x1) * 0.55;

  const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  tetherPath.setAttribute('d', d);

  const len = tetherPath.getTotalLength();
  tetherPath.style.filter = 'drop-shadow(0 0 7px rgba(242,196,107,.85))';
  tetherPath.style.strokeDasharray = `${len}`;
  tetherPath.style.strokeDashoffset = `${len}`;
  tetherPath.style.opacity = '1';

  tetherPath.animate(
    [{ strokeDashoffset: `${len}` }, { strokeDashoffset: '0' }],
    { duration: 850, easing: 'cubic-bezier(.35,.9,.35,1)', fill: 'forwards' }
  );
}

export function clearTether(): void {
  const tetherPath = getTetherPath();
  if (tetherPath) {
    tetherPath.style.opacity = '0';
  }
}

export function initTetherListeners(): void {
  window.addEventListener('resize', clearTether);
  const page = document.getElementById('page');
  const thread = document.getElementById('thread');
  if (page) page.addEventListener('scroll', clearTether);
  if (thread) thread.addEventListener('scroll', clearTether);
}
