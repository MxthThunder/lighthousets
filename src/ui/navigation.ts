import { appState } from '../core/state';
import { AppView } from '../types';
import { clearTether } from './tether';
import { renderHomeShelf, esc } from './views/homeView';
import { renderLibrary } from './views/libView';
import { renderSaved } from './views/notesView';
import { renderMap } from './views/mapView';
import { renderPage, restoreHistory } from './views/chatView';

let turning = false;

export function switchView(
  name: AppView,
  onSelectDoc: (id: number) => void,
  onAddDoc: () => void,
  onJumpToTerm: (term: string) => void
): void {
  appState.currentView = name;
  const app = document.querySelector('.app');
  if (app) {
    if (name === 'home') {
      app.classList.add('home-mode');
    } else {
      app.classList.remove('home-mode');
    }
  }

  document.querySelectorAll('.cview').forEach(v => {
    v.classList.toggle('on', v.id === 'view-' + name);
  });

  document.querySelectorAll('.nav button').forEach(b => {
    b.classList.toggle('on', (b as HTMLElement).dataset.view === name);
  });

  clearTether();

  if (name === 'home') {
    renderHomeShelf(onSelectDoc, onAddDoc);
  } else if (name === 'notes') {
    renderSaved();
  } else if (name === 'map') {
    renderMap(onJumpToTerm);
  } else if (name === 'documents') {
    renderLibrary(onSelectDoc, onAddDoc);
  }

  renderRailRecents(onSelectDoc);
}

export function renderRailRecents(onSelectDoc: (id: number) => void): void {
  const docsList = document.getElementById('railDocsList');
  if (docsList) {
    docsList.innerHTML = appState.library.map(d => `
      <div class="rail-item ${d.id === appState.activeDocId ? 'active' : ''}" data-id="${d.id}" title="${esc(d.name)}">
        <svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6"/></svg>
        <span style="overflow:hidden;text-overflow:ellipsis">${esc(d.name)}</span>
      </div>`).join('');

    docsList.querySelectorAll('.rail-item').forEach(c => {
      (c as HTMLElement).onclick = () => {
        onSelectDoc(+(c as HTMLElement).dataset.id!);
        window.dispatchEvent(new CustomEvent('lighthouse:switch-view', { detail: { view: 'chat' } }));
      };
    });
  }

  const histList = document.getElementById('railHistList');
  const histLabel = document.getElementById('railHistLabel');

  if (histList && histLabel) {
    if (!appState.history.length) {
      histLabel.style.display = 'none';
      histList.innerHTML = '';
    } else {
      histLabel.style.display = 'block';
      histList.innerHTML = appState.history.slice(0, 6).map((h, i) => `
        <div class="rail-item" data-i="${i}" title="${esc(h.q)}">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          <span style="overflow:hidden;text-overflow:ellipsis">${esc(h.q)}</span>
        </div>`).join('');

      histList.querySelectorAll('.rail-item').forEach(el => {
        (el as HTMLElement).onclick = () => {
          restoreHistory(+(el as HTMLElement).dataset.i!);
          window.dispatchEvent(new CustomEvent('lighthouse:switch-view', { detail: { view: 'chat' } }));
        };
      });
    }
  }
}

export function syncPager(): void {
  const activeDoc = appState.activeDoc;
  if (!activeDoc) return;

  const pgNow = document.getElementById('pgNow');
  const prevPg = document.getElementById('prevPg') as HTMLButtonElement | null;
  const nextPg = document.getElementById('nextPg') as HTMLButtonElement | null;

  const cur = +(pgNow?.textContent || 0);
  const i = activeDoc.pages.indexOf(cur);

  if (prevPg) prevPg.disabled = i <= 0;
  if (nextPg) nextPg.disabled = i < 0 || i >= activeDoc.pages.length - 1;
}

export function goToPage(pageNo: number, dir?: 'next' | 'prev'): void {
  if (turning || pageNo === undefined) return;

  const pgNow = document.getElementById('pgNow');
  const cur = +(pgNow?.textContent || 0);
  if (pageNo === cur) return;

  dir = dir || (pageNo > cur ? 'next' : 'prev');
  turning = true;
  clearTether();

  const sheet = document.getElementById('paras');
  const shade = document.getElementById('pageShadow');
  const page = document.getElementById('page');

  if (shade) {
    shade.style[dir === 'next' ? 'left' : 'right'] = '0';
    shade.style[dir === 'next' ? 'right' : 'left'] = 'auto';
    shade.classList.add('on');
  }

  if (sheet) {
    sheet.classList.add('turn-' + dir);
  }

  setTimeout(() => {
    renderPage(pageNo);
    if (page) page.scrollTop = 0;
  }, 260);

  setTimeout(() => {
    if (sheet) sheet.classList.remove('turn-next', 'turn-prev');
    if (shade) shade.classList.remove('on');
    turning = false;
    syncPager();
  }, 540);
}

export function stepPage(delta: number): void {
  const activeDoc = appState.activeDoc;
  if (!activeDoc) return;

  const pgNow = document.getElementById('pgNow');
  const cur = +(pgNow?.textContent || 0);
  const i = activeDoc.pages.indexOf(cur);
  const next = activeDoc.pages[i + delta];

  if (next !== undefined) {
    goToPage(next, delta > 0 ? 'next' : 'prev');
  }
}
