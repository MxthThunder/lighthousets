import { appState } from '../../core/state';
import { esc } from './homeView';

export function renderLibrary(
  onSelectDoc: (id: number) => void,
  onAddDoc: () => void
): void {
  const grid = document.getElementById('libGrid');
  const libMeta = document.getElementById('libMeta');
  if (!grid) return;

  grid.innerHTML = appState.library.map(d => `
    <button class="lib-card ${d.id === appState.activeDocId ? 'active' : ''}" data-id="${d.id}">
      <svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6"/></svg>
      <div class="name">${esc(d.name)}</div>
      <div class="meta">${d.passages.length} passages \u00B7 ${d.pages.length} page${d.pages.length > 1 ? 's' : ''}</div>
    </button>`).join('') +
    `<button class="lib-card add-card" id="addCard">
      <svg viewBox="0 0 24 24" width="22" height="22" style="margin:0"><path d="M12 5v14M5 12h14"/></svg>
      <span>Add a document</span>
    </button>`;

  grid.querySelectorAll('.lib-card[data-id]').forEach(card => {
    (card as HTMLElement).onclick = () => {
      const id = +(card as HTMLElement).dataset.id!;
      onSelectDoc(id);
    };
  });

  const addCard = document.getElementById('addCard');
  if (addCard) {
    addCard.onclick = () => onAddDoc();
  }

  if (libMeta) {
    libMeta.textContent = `${appState.library.length} document${appState.library.length > 1 ? 's' : ''} charted`;
  }
}
