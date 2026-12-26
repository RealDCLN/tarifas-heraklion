// The keybind editor in the settings page: one button per action, click it and
// press the new key. Conflicts are refused in place; Esc cancels.
import { el, esc } from './bits.js';
import { ACTIONS, GROUPS, actionName, codeLabel, keybinds } from './keybinds.js';

const STYLE = `
.keybinds { margin-top: 26px; padding: 15px 0 4px; border-top: 2px solid rgba(243,238,224,.3); }
.keybinds h3 { margin: 0; font-size: 18px; line-height: 1.2; font-weight: 800; }
.kb-help { margin-top: 7px; max-width: 620px; font-size: 13.5px; line-height: 1.42; font-weight: 500; opacity: .78; text-wrap: pretty; }
.kb-status { min-height: 1.35em; margin-top: 7px; font-size: 13.5px; line-height: 1.35; font-weight: 700; color: var(--cab); }
.kb-status.bad { color: #ff9b86; }
.kb-groups { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px 28px; margin-top: 8px; }
.kb-group h4 { margin: 0 0 3px; font-size: 12px; line-height: 1.3; font-weight: 800; letter-spacing: .07em; text-transform: uppercase; opacity: .6; }
.kb-group ul { margin: 0; padding: 0; list-style: none; }
.kb-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 42px; padding: 4px 0; border-top: 1px solid rgba(243,238,224,.13); }
.kb-name { font-size: 14.5px; line-height: 1.25; font-weight: 600; }
.kb-keys { display: flex; align-items: center; justify-content: flex-end; gap: 6px; flex: none; }
.kb-alt { font-size: 11px; line-height: 1.2; opacity: .55; white-space: nowrap; }
.kb-key { min-width: 44px; min-height: 34px; padding: 4px 9px; border: 1.5px solid rgba(243,238,224,.42); border-radius: 4px; background: rgba(243,238,224,.08); color: #f3eee0; font: 700 13px var(--text); cursor: pointer; white-space: nowrap; }
.kb-key:hover { background: rgba(243,238,224,.2); }
.kb-key.changed { border-color: var(--cab); color: var(--cab); }
.kb-key.listening { border-color: var(--cab); background: var(--cab); color: var(--ink); animation: kb-pulse .7s ease-in-out infinite alternate; }
.kb-reset { margin-top: 14px; min-height: 38px; padding: 0 14px; border: 0; border-radius: 0; background: var(--cab); color: var(--ink); font: 800 13.5px var(--text); cursor: pointer; }
.kb-reset:disabled { opacity: .38; cursor: default; }
@keyframes kb-pulse { to { filter: brightness(1.12); } }
`;
function style() {
  if (typeof document === 'undefined' || document.getElementById('keybinds-style')) return;
  const s = document.createElement('style');
  s.id = 'keybinds-style';
  s.textContent = STYLE;
  document.head?.append(s);
}

/** A section for Options.show. close() stops listening when the sheet goes. */
export function keybindsPanel() {
  style();
  const root = el('section', 'keybinds for-keys');
  root.innerHTML = `<h3>Πλήκτρα</h3>
    <p class="kb-help">Πατήστε ένα πλήκτρο και μετά το νέο πλήκτρο που θέλετε. Ό,τι χρησιμοποιείται ήδη δεν παίρνεται· πατήστε Esc για άκυρο. Το μενού (Esc), το Enter, η βοήθεια (?) και η ένταση (+ −) μένουν ίδια.</p>
    <div class="kb-status" role="status" aria-live="polite"></div>
    <div class="kb-groups"></div>
    <button type="button" class="kb-reset">Επαναφορά προεπιλογών</button>`;
  const groups = root.querySelector('.kb-groups'), status = root.querySelector('.kb-status'), reset = root.querySelector('.kb-reset');
  let listening = null;

  const say = (text, bad = false) => {
    status.textContent = text;
    status.classList.toggle('bad', bad);
  };
  const render = () => {
    const focused = document.activeElement?.classList?.contains('kb-key') ? document.activeElement.dataset.action : null;
    let html = '';
    for (const g of GROUPS) {
      html += `<div class="kb-group"><h4>${esc(g.name)}</h4><ul>`;
      for (const a of ACTIONS) {
        if (a.group !== g.id) continue;
        const key = keybinds.code(a.id), label = codeLabel(key), on = listening === a.id, changed = !keybinds.isDefault(a.id);
        const alts = (a.alt || []).filter((c) => c !== key).map(codeLabel);
        html += `<li class="kb-row"><span class="kb-name">${esc(a.name)}</span><span class="kb-keys"><button type="button" class="kb-key${changed ? ' changed' : ''}${on ? ' listening' : ''}" data-action="${esc(a.id)}" aria-label="${esc(a.name)}: ${esc(on ? 'πατήστε νέο πλήκτρο' : label)}${changed ? ', αλλαγμένο' : ''}">${esc(on ? 'Πατήστε…' : label)}</button>${alts.length ? `<small class="kb-alt">ή ${esc(alts.join(', '))}</small>` : ''}</span></li>`;
      }
      html += '</ul></div>';
    }
    groups.innerHTML = html;
    reset.disabled = !ACTIONS.some((a) => !keybinds.isDefault(a.id));
    if (focused) groups.querySelector(`[data-action="${focused}"]`)?.focus({ preventScroll: true });
  };

  const detach = () => {
    removeEventListener('keydown', onKey, true);
    removeEventListener('keyup', onUp, true);
    document.removeEventListener('pointerdown', onDown, true);
    listening = null;
  };
  const stop = (cancel = false) => {
    if (!listening) return;
    const was = listening;
    detach();
    render();
    if (cancel) say(`Ακυρώθηκε: το «${actionName(was)}» μένει ${keybinds.label(was)}.`);
  };
  const onUp = (e) => {
    e.stopImmediatePropagation();
  };
  const onDown = (e) => {
    if (!root.contains(e.target)) stop(true);
  };
  const onKey = (e) => {
    if (e.repeat) return void (e.preventDefault(), e.stopImmediatePropagation());
    if (e.metaKey || e.ctrlKey || e.altKey) return; // let browser shortcuts through
    e.preventDefault();
    e.stopImmediatePropagation();
    const action = listening;
    if (e.code === 'Escape') return stop(true);
    const res = keybinds.set(action, e.code);
    if (res.ok) {
      const changed = !res.unchanged;
      detach();
      render();
      say(changed ? `Το «${actionName(action)}» έγινε ${keybinds.label(action)}.` : `Το «${actionName(action)}» είναι ήδη ${keybinds.label(action)}.`);
    } else if (res.why === 'conflict') {
      say(`Το ${codeLabel(e.code)} χρησιμοποιείται ήδη για «${actionName(res.conflict)}». Δοκιμάστε άλλο ή Esc.`, true);
    } else if (res.why === 'reserved') {
      say(`Το ${codeLabel(e.code)} είναι δεσμευμένο για το μενού, τη βοήθεια ή την ένταση. Δοκιμάστε άλλο ή Esc.`, true);
    } else {
      say('Αυτό το πλήκτρο δεν μπορεί να χρησιμοποιηθεί. Δοκιμάστε άλλο ή Esc.', true);
    }
  };

  groups.addEventListener('click', (e) => {
    const b = e.target?.closest?.('button.kb-key');
    if (!b) return;
    const action = b.dataset.action;
    if (!action) return;
    if (listening === action) return stop(true);
    detach();
    listening = action;
    say(`Πατήστε το νέο πλήκτρο για «${actionName(action)}». Esc για άκυρο.`);
    addEventListener('keydown', onKey, true);
    addEventListener('keyup', onUp, true);
    document.addEventListener('pointerdown', onDown, true);
    render();
  });
  reset.onclick = () => {
    stop(true);
    if (keybinds.resetAll()) say('Τα πλήκτρα επανήλθαν στα προεπιλεγμένα.');
  };
  const off = keybinds.onChange(() => {
    if (!root.isConnected) return off();
    render();
  });
  root.close = () => {
    detach();
    off();
  };
  render();
  return root;
}
