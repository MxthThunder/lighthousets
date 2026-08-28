import { AppView } from '../types';
import { clearTether } from './tether';
import { stepPage } from './navigation';

const VIEW_KEYS: Record<string, AppView> = {
  '0': 'home',
  '1': 'chat',
  '2': 'documents',
  '3': 'notes',
  '4': 'map'
};

export function initKeyboardShortcuts(
  onSwitchView: (view: AppView) => void
): void {
  document.addEventListener('keydown', e => {
    const activeEl = document.activeElement as HTMLElement | null;
    const typing = activeEl && /^(INPUT|TEXTAREA)$/.test(activeEl.tagName);

    if (e.key === 'Escape') {
      clearTether();
      const selAsk = document.getElementById('selAsk');
      if (selAsk) selAsk.style.display = 'none';
      if (activeEl) activeEl.blur();
      return;
    }

    if (typing) return;

    if (e.key === '/') {
      e.preventDefault();
      const askInput = document.getElementById('ask') as HTMLInputElement | null;
      if (askInput) askInput.focus();
      return;
    }

    if (VIEW_KEYS[e.key]) {
      onSwitchView(VIEW_KEYS[e.key]);
      return;
    }

    if (e.key === '[' || e.key === ']') {
      stepPage(e.key === ']' ? 1 : -1);
    }
  });
}
