// The visible Μούτζα button for keyboard and mouse players: a small pill in the
// corner controls, next to the menu help. Touch already has the palm button.
import { keyLabel, keybinds } from './keybinds.js';
const PALM = 'M10.9 13.7A1.35 1.35 0 0 1 8.3 14.3L5.9 4.9A1.35 1.35 0 0 1 8.5 4.3zM13.3 13.4A1.35 1.35 0 0 1 10.7 13.4L10.4 2.8A1.35 1.35 0 0 1 13 2.8zM15.6 14.3A1.35 1.35 0 0 1 13 13.7L15 3.9A1.35 1.35 0 0 1 17.6 4.5zM17.1 16.2A1.25 1.25 0 0 1 14.9 15L19.4 7A1.25 1.25 0 0 1 21.6 8.2zM10.5 17.1A1.4 1.4 0 0 1 8.7 19.3L2.3 13.9A1.4 1.4 0 0 1 4.1 11.7zM8.2 13.6h9.2l-.7 5.4a4 4 0 0 1-4 3.5h-.6a4.6 4.6 0 0 1-4.3-3.1z';
const STYLE = `
.moutza-btn { display: inline-flex; align-items: center; gap: 6px; border: 0; border-radius: 4px; padding: 7px 11px 7px 9px; background: var(--panel); color: #fff; font: 600 13px var(--text); cursor: pointer; }
.moutza-btn:hover, .moutza-btn:focus-visible { background: #000; }
.moutza-btn svg { width: 16px; height: 16px; fill: currentColor; flex: none; }
.moutza-btn kbd { font: inherit; opacity: .62; margin-left: 1px; }
.touch .moutza-btn { display: none; }
`;

/** Adds the button to the corner keys box. keys: hud.kb; onAsk: what the key 5 does. */
export function mountMoutzaButton(keys, onAsk) {
  if (!keys || typeof document === 'undefined') return null;
  if (!document.getElementById('moutza-button-style')) {
    const style = document.createElement('style');
    style.id = 'moutza-button-style';
    style.textContent = STYLE;
    document.head?.append(style);
  }
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'moutza-btn';
  b.setAttribute('aria-label', 'Μούτζα');
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PALM}"/></svg><span>Μούτζα</span><kbd class="for-keys">${keyLabel('moutza')}</kbd>`;
  const label = () => {
    const key = keyLabel('moutza');
    b.title = `Μούτζα (${key})`;
    const k = b.querySelector('kbd');
    if (k) k.textContent = key;
  };
  label();
  keybinds.onChange(label);
  b.onclick = (e) => {
    e.preventDefault();
    b.blur();
    onAsk?.();
  };
  keys.prepend(b);
  return b;
}
