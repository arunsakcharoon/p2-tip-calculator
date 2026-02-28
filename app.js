/* ═══════════════════════════════════════════════════════════════════════
   TIP CALCULATOR PWA — app.js
   ═══════════════════════════════════════════════════════════════════════ */

/* ═══ CONFIG ═══════════════════════════════════════════════════════════ */
const HISTORY_KEY   = 'tip-calc-history';
const HISTORY_LIMIT = 50;
const DEFAULT_TIP   = 20;     // pre-selected preset on load
const MIN_PEOPLE    = 1;
const MAX_PEOPLE    = 99;
const CURRENCY      = 'USD';
const LOCALE        = undefined; // undefined = browser locale

/* ═══ STATE ════════════════════════════════════════════════════════════ */
const state = {
  bill:      0,
  tipPct:    DEFAULT_TIP,
  people:    1,
  tipAmount: 0,
  total:     0,
  perPerson: 0,
};

/* ═══ DOM REFERENCES ════════════════════════════════════════════════════ */

/* ─── Inputs ─────────────────────────────────────────────────────────── */
const billInput      = document.getElementById('bill-input');
const tipBtns        = document.querySelectorAll('.tip-btn');
const customTipInput = document.getElementById('custom-tip-input');
const btnPeopleDec   = document.getElementById('btn-people-dec');
const btnPeopleInc   = document.getElementById('btn-people-inc');
const peopleCount    = document.getElementById('people-count');

/* ─── Results ────────────────────────────────────────────────────────── */
const resultTip         = document.getElementById('result-tip');
const resultTotal       = document.getElementById('result-total');
const resultPerPerson   = document.getElementById('result-per-person');
const perPersonLabel    = document.getElementById('per-person-label');
const resultPerPersonCard = document.getElementById('result-per-person-card');
const btnSave           = document.getElementById('btn-save');

/* ─── History ────────────────────────────────────────────────────────── */
const btnHistoryToggle = document.getElementById('btn-history-toggle');
const historyPanel     = document.getElementById('history-panel');
const historyList      = document.getElementById('history-list');
const historyEmpty     = document.getElementById('history-empty');
const btnClearHistory  = document.getElementById('btn-clear-history');

/* ─── Install ────────────────────────────────────────────────────────── */
const installBanner = document.getElementById('install-banner');
const btnInstall    = document.getElementById('btn-install');
const btnDismiss    = document.getElementById('btn-dismiss');

/* ═══ CALCULATOR CORE ═══════════════════════════════════════════════════ */

/**
 * Round a number to 2 decimal places (avoids floating-point drift).
 */
function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Format a number as a currency string (e.g. $12.50).
 */
function formatCurrency(n) {
  return new Intl.NumberFormat(LOCALE, {
    style:                 'currency',
    currency:              CURRENCY,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

/**
 * Run the core calculation and update state + DOM.
 */
function calculate() {
  const bill   = parseFloat(billInput.value) || 0;
  const tipPct = state.tipPct;
  const people = state.people;

  state.bill      = bill;
  state.tipAmount = round2(bill * (tipPct / 100));
  state.total     = round2(bill + state.tipAmount);
  state.perPerson = people > 0 ? round2(state.total / people) : 0;

  renderResults();
  btnSave.disabled = bill <= 0;
}

/* ═══ RENDER ════════════════════════════════════════════════════════════ */

/**
 * Update all result display elements with current state.
 */
function renderResults() {
  animateValue(resultTip,       formatCurrency(state.tipAmount));
  animateValue(resultTotal,     formatCurrency(state.total));
  animateValue(resultPerPerson, formatCurrency(state.perPerson));

  // Update "Per Person" label to reflect single vs. split
  if (state.people === 1) {
    perPersonLabel.textContent = 'Total (1 Person)';
  } else {
    perPersonLabel.textContent = `Per Person (÷${state.people})`;
  }
}

/**
 * Set a new value on a display element and play the pulse animation.
 */
function animateValue(el, newValue) {
  if (el.textContent === newValue) return;
  el.textContent = newValue;
  el.classList.remove('updated');
  void el.offsetWidth; // force reflow to retrigger animation
  el.classList.add('updated');
}

/**
 * Highlight the active tip preset button.
 * Pass -1 to deactivate all (used when custom tip is typed).
 */
function setActiveTipBtn(tipValue) {
  tipBtns.forEach(btn => {
    const isActive = parseInt(btn.dataset.tip, 10) === tipValue;
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  });
}

/**
 * Sync the people counter button disabled states.
 */
function syncCounterButtons() {
  btnPeopleDec.disabled = state.people <= MIN_PEOPLE;
  btnPeopleInc.disabled = state.people >= MAX_PEOPLE;
  const label = state.people === 1 ? '1 person' : `${state.people} people`;
  peopleCount.setAttribute('aria-label', label);
}

/* ═══ HISTORY ════════════════════════════════════════════════════════════ */

/**
 * Load history array from localStorage (newest first).
 */
function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch {
    return [];
  }
}

/**
 * Persist the history array to localStorage.
 */
function saveHistory(entries) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
}

/**
 * Save the current calculation as a new history entry.
 */
function saveEntry() {
  if (state.bill <= 0) return;

  const now   = new Date();
  const entry = {
    id:        Date.now().toString(),
    date:      now.toISOString(),
    dateLabel: new Intl.DateTimeFormat(LOCALE, {
                 month:  'short',
                 day:    'numeric',
                 hour:   'numeric',
                 minute: '2-digit',
               }).format(now),
    bill:      state.bill,
    tipPct:    state.tipPct,
    tipAmount: state.tipAmount,
    total:     state.total,
    people:    state.people,
    perPerson: state.perPerson,
  };

  const history = loadHistory();
  history.unshift(entry);           // newest first
  saveHistory(history.slice(0, HISTORY_LIMIT));

  // If the history panel is currently visible, refresh it
  if (!historyPanel.classList.contains('hidden')) {
    renderHistory();
  }

  showToast('Saved to history!');
}

/**
 * Ask for confirmation, then clear all history entries.
 */
function clearHistory() {
  if (!window.confirm('Clear all tip history?')) return;
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
  showToast('History cleared.');
}

/**
 * Render the history list from localStorage.
 */
function renderHistory() {
  const history = loadHistory();
  historyList.innerHTML = '';

  if (history.length === 0) {
    historyEmpty.classList.remove('hidden');
    return;
  }

  historyEmpty.classList.add('hidden');

  history.forEach(entry => {
    const li = document.createElement('li');
    li.className = 'history-item';
    li.setAttribute('role', 'listitem');

    const peopleStr = entry.people === 1
      ? '1 person'
      : `${entry.people} people`;

    li.innerHTML = `
      <span class="history-item-primary">
        ${formatCurrency(entry.bill)} &bull; ${entry.tipPct}% tip
      </span>
      <span class="history-item-secondary">
        ${entry.dateLabel} &bull; ${peopleStr}
      </span>
      <span class="history-item-per-person"
            aria-label="${formatCurrency(entry.perPerson)} per person">
        ${formatCurrency(entry.perPerson)}
      </span>
    `;

    historyList.appendChild(li);
  });
}

/* ═══ TOAST ═════════════════════════════════════════════════════════════ */

/**
 * Show a temporary toast notification.
 */
function showToast(msg, duration = 2500) {
  document.querySelector('.toast')?.remove();
  const toast = document.createElement('div');
  toast.className   = 'toast';
  toast.textContent = msg;
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), duration);
}

/* ═══ INSTALL PROMPT ════════════════════════════════════════════════════ */

let deferredInstallPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  installBanner?.classList.remove('hidden');
});

btnInstall?.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  const { outcome } = await deferredInstallPrompt.userChoice;
  console.log('[PWA] Install outcome:', outcome);
  deferredInstallPrompt = null;
  installBanner?.classList.add('hidden');
});

btnDismiss?.addEventListener('click', () => {
  installBanner?.classList.add('hidden');
});

window.addEventListener('appinstalled', () => {
  installBanner?.classList.add('hidden');
  deferredInstallPrompt = null;
  showToast('App installed! 🎉');
});

/* ═══ EVENT LISTENERS ═══════════════════════════════════════════════════ */

/* Bill input — recalculate on every keystroke */
billInput.addEventListener('input', calculate);

/* Tip preset buttons */
tipBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    state.tipPct = parseFloat(btn.dataset.tip);
    customTipInput.value = '';            // clear custom field
    setActiveTipBtn(state.tipPct);
    calculate();
  });
});

/* Custom tip input */
customTipInput.addEventListener('input', () => {
  const val = parseFloat(customTipInput.value);
  if (!isNaN(val) && val >= 0 && val <= 999) {
    state.tipPct = val;
    setActiveTipBtn(-1);                  // deactivate all presets
    calculate();
  }
});

/* Clear custom tip when it's emptied */
customTipInput.addEventListener('change', () => {
  if (customTipInput.value === '') {
    state.tipPct = DEFAULT_TIP;
    setActiveTipBtn(DEFAULT_TIP);
    calculate();
  }
});

/* People counter — decrement */
btnPeopleDec.addEventListener('click', () => {
  if (state.people > MIN_PEOPLE) {
    state.people -= 1;
    peopleCount.textContent = state.people;
    syncCounterButtons();
    calculate();
  }
});

/* People counter — increment */
btnPeopleInc.addEventListener('click', () => {
  if (state.people < MAX_PEOPLE) {
    state.people += 1;
    peopleCount.textContent = state.people;
    syncCounterButtons();
    calculate();
  }
});

/* Save button */
btnSave.addEventListener('click', saveEntry);

/* History toggle (disclosure/expand pattern) */
btnHistoryToggle.addEventListener('click', () => {
  const isNowHidden = historyPanel.classList.toggle('hidden');
  const isNowOpen   = !isNowHidden;
  btnHistoryToggle.setAttribute('aria-expanded', isNowOpen ? 'true' : 'false');
  if (isNowOpen) renderHistory();
});

/* Clear history */
btnClearHistory.addEventListener('click', clearHistory);

/* ═══ SERVICE WORKER REGISTRATION ════════════════════════════════════════ */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(reg  => console.log('[SW] Registered, scope:', reg.scope))
      .catch(err => console.error('[SW] Registration failed:', err));
  });
}

/* ═══ INIT ══════════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  setActiveTipBtn(DEFAULT_TIP);   // highlight the 20% preset
  syncCounterButtons();           // set initial button states
  calculate();                    // render $0.00 baseline values
});
