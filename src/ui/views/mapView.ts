import { appState } from '../../core/state';
import { keyTerms } from '../../core/quiz';
import { esc } from './homeView';

export function renderMap(onJumpToTerm: (term: string) => void): void {
  const wrap = document.getElementById('mapWrap');
  if (!wrap) return;

  const activeDoc = appState.activeDoc;
  if (!activeDoc || !activeDoc.passages.length) {
    wrap.innerHTML = '<p class="note-empty">Nothing to map yet.</p>';
    return;
  }

  const text = activeDoc.passages.map(p => p.text).join(' ');
  const terms = keyTerms(text, 12);

  if (!terms.length) {
    wrap.innerHTML = '<p class="note-empty">Nothing to map yet.</p>';
    return;
  }

  const maxScore = terms[0][1];
  const W = wrap.clientWidth || 560;
  const H = wrap.clientHeight || 460;
  const cx = W / 2;
  const cy = H / 2;

  // Two concentric rings: strongest terms sit on the inner ring, rest on outer ring
  const inner = terms.slice(0, 5);
  const outer = terms.slice(5);
  const rInner = Math.min(W, H) * 0.20;
  const rOuterX = W * 0.38;
  const rOuterY = H * 0.40;

  const place = (list: Array<[string, number]>, i: number, n: number, isInner: boolean) => {
    const [term, score] = list[i];
    const weight = score / maxScore;
    const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(angle) * (isInner ? rInner : rOuterX);
    const y = cy + Math.sin(angle) * (isInner ? rInner : rOuterY);
    const size = 11 + weight * 7;
    return `<button class="term-chip" data-term="${esc(term)}" style="left:${x}px;top:${y}px;font-size:${size}px;opacity:${0.6 + weight * 0.4}">${esc(term)}</button>`;
  };

  wrap.innerHTML = '<div class="map-center"></div>' +
    inner.map((_, i) => place(inner, i, inner.length, true)).join('') +
    outer.map((_, i) => place(outer, i, outer.length, false)).join('');

  wrap.querySelectorAll('.term-chip').forEach(chip => {
    (chip as HTMLElement).onclick = () => {
      const term = (chip as HTMLElement).dataset.term!;
      onJumpToTerm(term);
    };
  });
}
