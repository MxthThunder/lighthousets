import { appState } from '../../core/state';

export function esc(s: string | number): string {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c] || c));
}

export function renderHomeShelf(
  onSelectDoc: (id: number) => void,
  onAddDoc: () => void
): void {
  const grid = document.getElementById('homeShelfGrid');
  if (!grid) return;

  grid.innerHTML = appState.library.map(d => `
    <div class="shelf-card ${d.id === appState.activeDocId ? 'active' : ''}" data-id="${d.id}">
      <div class="sc-title">${esc(d.name)}</div>
      <div class="sc-meta">${d.passages.length} passages \u00B7 ${d.pages.length} page${d.pages.length > 1 ? 's' : ''}</div>
    </div>`).join('') +
    `<div class="shelf-card" id="shelfAddBtn" style="border-style:dashed;display:flex;align-items:center;gap:8px;color:var(--muted)">
      <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" fill="none" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
      <span>Add document</span>
    </div>`;

  grid.querySelectorAll('.shelf-card[data-id]').forEach(card => {
    (card as HTMLElement).onclick = () => {
      const id = +(card as HTMLElement).dataset.id!;
      onSelectDoc(id);
    };
  });

  const addBtn = document.getElementById('shelfAddBtn');
  if (addBtn) {
    addBtn.onclick = () => onAddDoc();
  }
}
