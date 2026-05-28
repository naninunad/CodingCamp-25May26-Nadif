'use strict';

// ── In-Memory State ──────────────────────────────────────
let transactions = [];
let storageAvailable = true;
let chartInstance = null;
let sortState = 'date-desc';   // current sort order
let spendingLimit = 0;         // 0 = no limit set

// ── Entry Point ──────────────────────────────────────────
document.addEventListener('DOMContentLoaded', function () {
  initApp();
});

function initApp() {
  // Check LocalStorage availability
  storageAvailable = isStorageAvailable();
  if (!storageAvailable) {
    showNotice('storage-unavailable');
  }

  // Load persisted transactions
  if (storageAvailable) {
    transactions = loadTransactions();
  }

  // Restore spending limit from localStorage
  spendingLimit = loadSpendingLimit();
  var limitInput = document.getElementById('input-limit');
  if (spendingLimit > 0) {
    limitInput.value = spendingLimit.toFixed(2);
  }

  // Restore sort preference
  sortState = loadSortState();
  document.getElementById('sort-select').value = sortState;

  // Apply saved theme
  applyTheme(loadTheme());

  // Wire up event listeners
  initInputForm();
  initTransactionList();
  initSortControl();
  initLimitControl();
  initThemeToggle();

  // Initial render
  renderAll(transactions);

  // Show chart CDN failure notice if Chart.js didn't load
  if (window.__chartLoadFailed) {
    showNotice('chart-unavailable');
  }
}

// ── LocalStorage Layer ───────────────────────────────────

/**
 * Tests whether localStorage is available and functional.
 * Attempts a test write, read, and delete; returns false if any step throws.
 * @returns {boolean}
 */
function isStorageAvailable() {
  try {
    localStorage.setItem('__test__', '1');
    localStorage.getItem('__test__');
    localStorage.removeItem('__test__');
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * Serializes the transactions array and writes it to localStorage.
 * Does NOT catch errors — the caller is responsible for handling thrown exceptions.
 * @param {Array} transactions
 */
function saveTransactions(transactions) {
  localStorage.setItem('expense_budget_transactions', JSON.stringify(transactions));
}

/**
 * Reads and parses transactions from localStorage.
 * Returns [] if the key is absent.
 * On parse failure, calls showNotice('corruption') and returns [].
 * On success, passes the parsed value through validateTransactionArray and returns the result.
 * @returns {Array}
 */
function loadTransactions() {
  var raw = localStorage.getItem('expense_budget_transactions');
  if (raw === null) {
    return [];
  }
  try {
    var parsed = JSON.parse(raw);
    return validateTransactionArray(parsed);
  } catch (e) {
    showNotice('corruption');
    return [];
  }
}

/**
 * Filters an array of raw data, returning only entries that are valid
 * transaction objects. Invalid entries are silently discarded.
 *
 * Validates: Requirements 5.4
 *
 * @param {*} data - The value to validate (expected to be an array).
 * @returns {Array} A filtered array containing only valid transaction objects.
 */
function validateTransactionArray(data) {
  if (!Array.isArray(data)) {
    return [];
  }

  const VALID_CATEGORIES = ['Food', 'Transport', 'Fun'];

  return data.filter(function (entry) {
    if (!entry || typeof entry !== 'object') {
      return false;
    }

    // id: non-empty string
    if (typeof entry.id !== 'string' || entry.id.length === 0) {
      return false;
    }

    // name: string with 1–100 trimmed characters
    if (typeof entry.name !== 'string') {
      return false;
    }
    var trimmedName = entry.name.trim();
    if (trimmedName.length < 1 || trimmedName.length > 100) {
      return false;
    }

    // amount: finite number in [0.01, 999999.99]
    if (typeof entry.amount !== 'number' || !isFinite(entry.amount)) {
      return false;
    }
    if (entry.amount < 0.01 || entry.amount > 999999.99) {
      return false;
    }

    // category: one of "Food", "Transport", "Fun"
    if (VALID_CATEGORIES.indexOf(entry.category) === -1) {
      return false;
    }

    // timestamp: non-empty string
    if (typeof entry.timestamp !== 'string' || entry.timestamp.length === 0) {
      return false;
    }

    return true;
  });
}

// ── Validation ───────────────────────────────────────────

/**
 * Validates the add-transaction form inputs.
 *
 * Rules:
 *   name   — must be non-empty after trimming and at most 100 characters.
 *   amount — must parse as a finite number in the inclusive range [0.01, 999999.99].
 *   category is not validated (the dropdown always holds a valid value).
 *
 * @param {string} name
 * @param {string} amount  - raw string value from the amount input
 * @param {string} category
 * @returns {{ valid: boolean, errors: { name?: string, amount?: string } }}
 */
function validateForm(name, amount, category) {
  var errors = {};

  // Name validation
  var trimmedName = typeof name === 'string' ? name.trim() : '';
  if (trimmedName.length === 0 || trimmedName.length > 100) {
    errors.name = trimmedName.length === 0
      ? 'Item name is required.'
      : 'Item name must be 100 characters or fewer.';
  }

  // Amount validation
  var parsed = parseFloat(amount);
  if (isNaN(parsed) || !isFinite(parsed) || parsed < 0.01 || parsed > 999999.99) {
    errors.amount = 'Amount must be a number between 0.01 and 999,999.99.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors: errors
  };
}

// ── Input Form ───────────────────────────────────────────

/**
 * Displays inline validation error messages next to the relevant fields.
 * Only sets text for fields that have an error present in the errors object.
 *
 * Validates: Requirements 1.3, 1.4
 *
 * @param {{ name?: string, amount?: string }} errors
 */
function showFormErrors(errors) {
  if (errors.name) {
    document.getElementById('error-name').textContent = errors.name;
  }
  if (errors.amount) {
    document.getElementById('error-amount').textContent = errors.amount;
  }
}

/**
 * Clears any inline validation error messages from both error spans.
 *
 * Validates: Requirements 1.3, 1.4
 */
function clearFormErrors() {
  document.getElementById('error-name').textContent = '';
  document.getElementById('error-amount').textContent = '';
}

/**
 * Resets the input form fields to their default values and clears any
 * displayed validation errors.
 *
 * Validates: Requirements 1.5
 */
function resetInputForm() {
  document.getElementById('input-name').value = '';
  document.getElementById('input-amount').value = '';
  document.getElementById('input-category').value = 'Food';
  clearFormErrors();
}

// ── Transaction Operations ───────────────────────────────

/**
 * Generates a unique ID for a new transaction.
 * Format: 'ebv_' + current timestamp in ms + '_' + 4 random hex characters.
 *
 * Validates: Requirements 1.2
 *
 * @returns {string}
 */
function generateId() {
  return 'ebv_' + Date.now() + '_' + Math.random().toString(16).slice(2, 6);
}

/**
 * Constructs a new transaction object and attempts to persist it to
 * localStorage. If saving throws, shows an error notice and returns without
 * mutating state. On success, prepends the transaction to the in-memory
 * transactions array, re-renders the UI, and resets the input form.
 *
 * Validates: Requirements 1.2, 1.5, 1.6, 5.1
 *
 * @param {string} name     - Raw name string from the form input.
 * @param {number} amount   - Validated numeric amount.
 * @param {string} category - One of "Food", "Transport", "Fun".
 */
function addTransaction(name, amount, category) {
  var transaction = {
    id: generateId(),
    name: name.trim(),
    amount: amount,
    category: category,
    timestamp: new Date().toISOString()
  };

  try {
    saveTransactions([transaction].concat(transactions));
  } catch (e) {
    showNotice('storage');
    return;
  }

  transactions = [transaction].concat(transactions);
  renderAll(transactions);
  resetInputForm();
}

/**
 * Removes the transaction with the given id from the in-memory array and
 * persists the updated array to localStorage. If saving throws, shows an
 * error notice and returns without mutating state (transaction is retained).
 * On success, updates the in-memory transactions array and re-renders the UI.
 *
 * Validates: Requirements 2.5, 5.2
 *
 * @param {string} id - The id of the transaction to delete.
 */
function deleteTransaction(id) {
  var updated = transactions.filter(function (t) { return t.id !== id; });

  try {
    saveTransactions(updated);
  } catch (e) {
    showNotice('storage');
    return;
  }

  transactions = updated;
  renderAll(transactions);
}

/**
 * Attaches a single delegated click listener on #transaction-list.
 * Uses event.target.closest('[data-id]') to locate the delete button for a
 * transaction row and calls deleteTransaction with the matched id.
 *
 * Validates: Requirements 2.5
 */
function initTransactionList() {
  document.getElementById('transaction-list').addEventListener('click', function (event) {
    var target = event.target.closest('[data-id]');
    if (target) {
      deleteTransaction(target.getAttribute('data-id'));
    }
  });
}

/**
 * Attaches a submit event listener to #input-form.
 * On submit: prevents default, reads and validates the form fields,
 * shows inline errors on failure, or clears errors and adds the transaction on success.
 *
 * Validates: Requirements 1.2, 1.3, 1.4
 */
function initInputForm() {
  document.getElementById('input-form').addEventListener('submit', function (event) {
    event.preventDefault();

    var name = document.getElementById('input-name').value.trim();
    var amount = document.getElementById('input-amount').value;
    var category = document.getElementById('input-category').value;

    var result = validateForm(name, amount, category);

    if (!result.valid) {
      showFormErrors(result.errors);
      return;
    }

    clearFormErrors();
    addTransaction(name, parseFloat(amount), category);
  });
}

// ── Notices ──────────────────────────────────────────────

/**
 * Shows a non-blocking notice banner.
 * @param {'storage-unavailable'|'corruption'|'chart-unavailable'|'storage'} type
 */
function showNotice(type) {
  var idMap = {
    'storage-unavailable': 'notice-storage',
    'corruption':          'notice-corruption',
    'chart-unavailable':   'notice-chart-unavailable',
    'storage':             'notice-storage'
  };
  var el = document.getElementById(idMap[type]);
  if (el) {
    el.hidden = false;
  }
}

// ── Rendering ────────────────────────────────────────────

/**
 * Master render function — updates all three UI components at once.
 * @param {Array} txns
 */
function renderAll(txns) {
  renderTransactionList(txns);
  renderBalanceDisplay(txns);
  renderPieChart(txns);
}

/**
 * Renders the transaction list.
 * Shows an empty-state message when there are no transactions.
 * Displays up to 1000 entries sorted by the current sortState.
 * Highlights items that exceed the spending limit.
 *
 * Validates: Requirements 2.1, 2.2, 2.3, 2.6, 2.7
 *
 * @param {Array} txns
 */
function renderTransactionList(txns) {
  var list = document.getElementById('transaction-list');
  list.innerHTML = '';

  if (txns.length === 0) {
    var empty = document.createElement('li');
    empty.className = 'transaction-item transaction-item--empty';
    empty.textContent = 'No transactions recorded yet.';
    list.appendChild(empty);
    return;
  }

  var sorted = sortTransactions(txns.slice(0, 1000), sortState);

  sorted.forEach(function (t) {
    var li = document.createElement('li');
    var isOver = spendingLimit > 0 && t.amount > spendingLimit;
    li.className = 'transaction-item' + (isOver ? ' transaction-item--over-limit' : '');

    var badgeClass = 'category-badge category-badge--' + t.category.toLowerCase();
    var overIcon = isOver ? ' <span title="Exceeds spending limit" aria-label="Over limit">⚠️</span>' : '';

    li.innerHTML =
      '<span class="transaction-name">' + escapeHtml(t.name) + overIcon + '</span>' +
      '<span class="' + badgeClass + '">' + escapeHtml(t.category) + '</span>' +
      '<span class="transaction-amount">$' + t.amount.toFixed(2) + '</span>' +
      '<button class="btn-delete" data-id="' + escapeHtml(t.id) + '" aria-label="Delete ' + escapeHtml(t.name) + '">Delete</button>';

    list.appendChild(li);
  });
}

/**
 * Renders the balance display.
 * Formats to 2 decimal places with a $ prefix.
 * Shows negative sign before $ when total is negative.
 *
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5
 *
 * @param {Array} txns
 */
function renderBalanceDisplay(txns) {
  var total = txns.reduce(function (sum, t) { return sum + t.amount; }, 0);
  var el = document.getElementById('balance-amount');

  if (total < 0) {
    el.textContent = '-$' + Math.abs(total).toFixed(2);
  } else {
    el.textContent = '$' + total.toFixed(2);
  }
}

/**
 * Renders or updates the pie chart using Chart.js.
 * Shows placeholder when there are no transactions or Chart.js failed to load.
 * Only includes categories with a total > 0.
 *
 * Validates: Requirements 4.1–4.7
 *
 * @param {Array} txns
 */
function renderPieChart(txns) {
  var canvas      = document.getElementById('pie-chart-canvas');
  var placeholder = document.getElementById('pie-chart-placeholder');

  // If Chart.js is unavailable, keep placeholder visible and bail out
  if (window.__chartLoadFailed || typeof Chart === 'undefined') {
    canvas.hidden = true;
    placeholder.style.display = 'block';
    return;
  }

  // Aggregate totals per category
  var totals = { Food: 0, Transport: 0, Fun: 0 };
  txns.forEach(function (t) {
    if (totals[t.category] !== undefined) {
      totals[t.category] += t.amount;
    }
  });

  // Filter to categories with spending > 0
  var labels  = [];
  var data    = [];
  var colors  = [];
  var colorMap = {
    Food:      '#FF6384',
    Transport: '#36A2EB',
    Fun:       '#FFCE56'
  };

  Object.keys(totals).forEach(function (cat) {
    if (totals[cat] > 0) {
      labels.push(cat);
      data.push(totals[cat]);
      colors.push(colorMap[cat]);
    }
  });

  // No data — show placeholder, destroy chart if it exists
  if (data.length === 0) {
    placeholder.style.display = 'block';
    canvas.hidden = true;
    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }
    return;
  }

  // Has data — hide placeholder, show canvas
  placeholder.style.display = 'none';
  canvas.hidden = false;

  // Compute percentages for legend labels
  var grandTotal = data.reduce(function (s, v) { return s + v; }, 0);
  var legendLabels = labels.map(function (label, i) {
    var pct = grandTotal > 0 ? ((data[i] / grandTotal) * 100).toFixed(1) : '0.0';
    return label + ' (' + pct + '%)';
  });

  var chartData = {
    labels: legendLabels,
    datasets: [{
      data: data,
      backgroundColor: colors,
      borderWidth: 1
    }]
  };

  var chartOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: 'bottom',
        labels: { font: { size: 13 } }
      }
    }
  };

  if (chartInstance) {
    // Update existing chart in-place
    chartInstance.data = chartData;
    chartInstance.options = chartOptions;
    chartInstance.update();
  } else {
    // Create new chart
    chartInstance = new Chart(canvas, {
      type: 'pie',
      data: chartData,
      options: chartOptions
    });
  }
}

// ── Utilities ────────────────────────────────────────────

/**
 * Escapes HTML special characters to prevent XSS when inserting
 * user-supplied strings into innerHTML.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ── Feature: Sort ────────────────────────────────────────

/**
 * Returns a sorted copy of the transactions array based on the given sort key.
 * Does not mutate the original array.
 *
 * @param {Array}  txns
 * @param {string} sort - 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc' | 'category-asc'
 * @returns {Array}
 */
function sortTransactions(txns, sort) {
  var copy = txns.slice();
  switch (sort) {
    case 'date-asc':
      return copy.sort(function (a, b) { return a.timestamp < b.timestamp ? -1 : 1; });
    case 'amount-desc':
      return copy.sort(function (a, b) { return b.amount - a.amount; });
    case 'amount-asc':
      return copy.sort(function (a, b) { return a.amount - b.amount; });
    case 'category-asc':
      return copy.sort(function (a, b) { return a.category.localeCompare(b.category); });
    case 'date-desc':
    default:
      return copy.sort(function (a, b) { return a.timestamp > b.timestamp ? -1 : 1; });
  }
}

/**
 * Attaches a change listener to #sort-select.
 * Updates sortState, persists the preference, and re-renders the list.
 */
function initSortControl() {
  document.getElementById('sort-select').addEventListener('change', function (e) {
    sortState = e.target.value;
    saveSortState(sortState);
    renderTransactionList(transactions);
  });
}

/**
 * Persists the sort preference to localStorage.
 * @param {string} sort
 */
function saveSortState(sort) {
  if (storageAvailable) {
    try { localStorage.setItem('ebv_sort', sort); } catch (e) { /* non-critical */ }
  }
}

/**
 * Loads the sort preference from localStorage.
 * Falls back to 'date-desc' if not set or unavailable.
 * @returns {string}
 */
function loadSortState() {
  if (!storageAvailable) return 'date-desc';
  try {
    return localStorage.getItem('ebv_sort') || 'date-desc';
  } catch (e) {
    return 'date-desc';
  }
}

// ── Feature: Spending Limit ──────────────────────────────

/**
 * Attaches an input listener to #input-limit.
 * Parses the value, updates spendingLimit, persists it, and re-renders the list.
 */
function initLimitControl() {
  document.getElementById('input-limit').addEventListener('input', function (e) {
    var val = parseFloat(e.target.value);
    spendingLimit = (isFinite(val) && val > 0) ? val : 0;
    saveSpendingLimit(spendingLimit);
    renderTransactionList(transactions);
  });
}

/**
 * Persists the spending limit to localStorage.
 * @param {number} limit
 */
function saveSpendingLimit(limit) {
  if (storageAvailable) {
    try { localStorage.setItem('ebv_limit', String(limit)); } catch (e) { /* non-critical */ }
  }
}

/**
 * Loads the spending limit from localStorage.
 * Returns 0 if not set or unavailable.
 * @returns {number}
 */
function loadSpendingLimit() {
  if (!storageAvailable) return 0;
  try {
    var val = parseFloat(localStorage.getItem('ebv_limit'));
    return (isFinite(val) && val > 0) ? val : 0;
  } catch (e) {
    return 0;
  }
}

// ── Feature: Dark / Light Mode ───────────────────────────

/**
 * Applies the given theme to the document body and updates the toggle button label.
 * @param {'dark'|'light'} theme
 */
function applyTheme(theme) {
  var btn = document.getElementById('theme-toggle');
  if (theme === 'dark') {
    document.body.classList.add('dark');
    btn.textContent = '☀️ Light Mode';
  } else {
    document.body.classList.remove('dark');
    btn.textContent = '🌙 Dark Mode';
  }
}

/**
 * Attaches a click listener to #theme-toggle.
 * Toggles between dark and light, persists the preference.
 */
function initThemeToggle() {
  document.getElementById('theme-toggle').addEventListener('click', function () {
    var isDark = document.body.classList.contains('dark');
    var next = isDark ? 'light' : 'dark';
    applyTheme(next);
    saveTheme(next);
  });
}

/**
 * Persists the theme preference to localStorage.
 * @param {'dark'|'light'} theme
 */
function saveTheme(theme) {
  if (storageAvailable) {
    try { localStorage.setItem('ebv_theme', theme); } catch (e) { /* non-critical */ }
  }
}

/**
 * Loads the theme preference from localStorage.
 * Falls back to 'light' if not set.
 * @returns {'dark'|'light'}
 */
function loadTheme() {
  if (!storageAvailable) return 'light';
  try {
    var t = localStorage.getItem('ebv_theme');
    return t === 'dark' ? 'dark' : 'light';
  } catch (e) {
    return 'light';
  }
}
