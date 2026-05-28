# Design Document

## Overview

The Expense & Budget Visualizer is a single-page, zero-dependency client-side web application. All logic lives in three files: `index.html`, `css/style.css`, and `js/app.js`. There is no build step, no server, and no package manager — the app opens directly from the file system via `file://` and also runs inside browser extension sandboxes.

The application lets users log expense transactions (name, amount, category), see a running total balance, browse a reverse-chronological transaction list, and view a pie chart of spending by category. All data is persisted to `localStorage` as a JSON array under a single key. Chart.js is loaded from a CDN; if the CDN is unreachable the chart area shows a non-blocking notice and all other features continue to work.

### Design Goals

- **Simplicity**: one file per layer, no abstractions beyond what the feature requires.
- **Resilience**: every `localStorage` read/write is wrapped in try/catch; CDN failure degrades gracefully.
- **Correctness**: all state mutations go through a single source of truth (the in-memory `transactions` array), which is always kept in sync with `localStorage` and the UI.
- **Responsiveness**: layout adapts from 320 px to 1920 px with no horizontal scroll.

---

## Architecture

### High-Level Component Interaction

```
┌─────────────────────────────────────────────────────────┐
│                        index.html                       │
│  ┌──────────────┐  ┌──────────────────────────────────┐ │
│  │  Input_Form  │  │         Right Panel              │ │
│  │  (form)      │  │  ┌────────────────────────────┐  │ │
│  └──────┬───────┘  │  │     Balance_Display        │  │ │
│         │ submit   │  └────────────────────────────┘  │ │
│         ▼          │  ┌────────────────────────────┐  │ │
│  ┌──────────────┐  │  │       Pie_Chart            │  │ │
│  │  Validator   │  │  └────────────────────────────┘  │ │
│  └──────┬───────┘  │  ┌────────────────────────────┐  │ │
│         │ valid    │  │    Transaction_List         │  │ │
│         ▼          │  └────────────────────────────┘  │ │
│  ┌──────────────┐  └──────────────────────────────────┘ │
│  │  LocalStorage│                                        │
│  │    Layer     │◄──────── read on page load ───────────┤
│  └──────────────┘                                        │
└─────────────────────────────────────────────────────────┘
```

### Data Flow — Add Transaction

1. User fills `Input_Form` and clicks **Add**.
2. `Validator` checks all fields; on failure it shows inline errors and stops.
3. On success, a new transaction object is constructed with a UUID-style `id` and ISO 8601 `timestamp`.
4. The `LocalStorage` layer attempts to persist the updated array.
   - If it throws, an error message is shown and the transaction is **not** added to the in-memory array or the UI.
5. On success, the transaction is prepended to the in-memory `transactions` array.
6. `Transaction_List`, `Balance_Display`, and `Pie_Chart` are each re-rendered from the updated array.
7. `Input_Form` is reset to its default state.

### Data Flow — Delete Transaction

1. User clicks the delete button on a transaction row.
2. The `LocalStorage` layer attempts to persist the array with that transaction removed.
   - If it throws, an error message is shown and the transaction is **retained** in the UI (UI-storage consistency).
3. On success, the transaction is removed from the in-memory `transactions` array.
4. `Transaction_List`, `Balance_Display`, and `Pie_Chart` are re-rendered.

### Page Load / Restore Flow

1. `app.js` runs after `DOMContentLoaded`.
2. The `LocalStorage` layer checks for `localStorage` availability (try/catch on a test write).
   - If unavailable: set `storageAvailable = false`, show a session-only notice, initialize `transactions = []`.
3. If available: read the stored JSON string under the key `expense_budget_transactions`.
   - If missing: `transactions = []`.
   - If present but unparseable or structurally invalid: discard, `transactions = []`, show a non-blocking corruption warning.
4. Render `Transaction_List`, `Balance_Display`, and `Pie_Chart` from the loaded array.

---

## Components and Interfaces

All components are plain JavaScript objects/functions defined in `app.js`. There are no classes or modules — just clearly named function groups.

### Validator

Responsible for validating form input before any state mutation occurs.

```
validateForm(name, amount, category) → { valid: boolean, errors: { name?, amount? } }
```

Rules:
- `name`: non-empty string after trimming, max 100 characters.
- `amount`: parseable as a finite number, in range [0.01, 999999.99] inclusive.
- `category`: one of `"Food"`, `"Transport"`, `"Fun"`.

Returns an errors object with keys for each failing field. If `valid` is `false`, the caller displays inline error messages and does not proceed.

### Input_Form

Reads the three form fields, calls `Validator`, and on success triggers the add-transaction flow.

Key functions:
- `initInputForm()` — attaches the `submit` event listener to `#input-form`.
- `resetInputForm()` — clears name/amount fields, resets category to `"Food"`, clears any displayed errors.
- `showFormErrors(errors)` — renders inline error text next to each invalid field.

### Transaction_List

Renders the scrollable list of transactions from the in-memory array.

Key functions:
- `renderTransactionList(transactions)` — clears `#transaction-list` and rebuilds all rows; shows empty-state message when array is empty.
- `buildTransactionRow(transaction)` — returns a DOM element for a single transaction row (name, formatted amount, category badge, delete button).

Each delete button carries a `data-id` attribute matching the transaction's `id`. A single delegated click listener on `#transaction-list` handles all deletes.

### Balance_Display

Computes and renders the running total.

Key functions:
- `renderBalanceDisplay(transactions)` — sums all `amount` values, formats to 2 decimal places with `$` prefix, writes to `#balance-amount`. Displays `$0.00` when array is empty. Negative totals render as `-$X.XX`.

### Pie_Chart

Wraps Chart.js to render/update the spending distribution chart.

Key functions:
- `initPieChart()` — creates the Chart.js instance on `#pie-chart-canvas`; called once after CDN load is confirmed.
- `renderPieChart(transactions)` — aggregates amounts by category, calls `chart.data` update + `chart.update()`. Shows `#pie-chart-placeholder` and hides the canvas when all category totals are zero.
- `showChartUnavailable()` — called when Chart.js CDN fails to load; shows a static notice in the chart area.

CDN load detection: a `window.Chart` existence check after the `<script>` tag's `onerror` event. If `window.Chart` is undefined at `DOMContentLoaded`, `showChartUnavailable()` is called and `initPieChart` is skipped.

### LocalStorage Layer

Centralizes all reads and writes; never called directly from UI components.

```
loadTransactions()  → Transaction[]   (reads + parses; returns [] on any failure)
saveTransactions(transactions)        (serializes + writes; throws on failure so caller can handle)
isStorageAvailable() → boolean        (test write/read/delete in try/catch)
```

The single storage key is: **`expense_budget_transactions`**

---

## Data Models

### Transaction Object

```json
{
  "id": "ebv_1718000000000_a3f2",
  "name": "Coffee",
  "amount": 4.50,
  "category": "Food",
  "timestamp": "2024-06-10T08:00:00.000Z"
}
```

| Field | Type | Constraints |
|---|---|---|
| `id` | string | Unique; generated as `"ebv_" + Date.now() + "_" + random 4-char hex` |
| `name` | string | 1–100 characters (trimmed) |
| `amount` | number | 0.01 – 999999.99 inclusive; stored as a JS number |
| `category` | string | Exactly one of: `"Food"`, `"Transport"`, `"Fun"` |
| `timestamp` | string | ISO 8601 UTC string from `new Date().toISOString()` |

### In-Memory State

```js
let transactions = [];        // Single source of truth; Transaction[]
let storageAvailable = true;  // Set once at startup
let chartInstance = null;     // Chart.js instance or null
```

### LocalStorage Serialization

The entire `transactions` array is serialized with `JSON.stringify` and stored under the key `expense_budget_transactions`. On read, `JSON.parse` is called inside a try/catch. Structural validation checks that the parsed value is an array and that each element has the required fields with correct types; any element failing validation is discarded (partial corruption recovery).

### Category Aggregation (for Pie Chart)

```js
// Derived on every renderPieChart call — not stored
const totals = { Food: 0, Transport: 0, Fun: 0 };
transactions.forEach(t => { totals[t.category] += t.amount; });
// Only categories with totals > 0 are passed to Chart.js
```

---

## HTML Structure Overview

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Expense & Budget Visualizer</title>
  <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <header>
    <h1>Expense &amp; Budget Visualizer</h1>
  </header>

  <!-- Non-blocking notices (hidden by default) -->
  <div id="notice-storage" class="notice notice--warning" hidden>
    LocalStorage is unavailable. Data will not be saved between sessions.
  </div>
  <div id="notice-corruption" class="notice notice--warning" hidden>
    Saved data could not be read and has been cleared.
  </div>
  <div id="notice-chart-unavailable" class="notice notice--info" hidden>
    Chart could not be loaded (CDN unreachable). All other features are available.
  </div>

  <main class="app-layout">
    <!-- Left column: input form -->
    <section class="panel panel--input" aria-label="Add Transaction">
      <h2>Add Transaction</h2>
      <form id="input-form" novalidate>
        <div class="field-group">
          <label for="input-name">Item Name</label>
          <input id="input-name" type="text" maxlength="100" autocomplete="off">
          <span id="error-name" class="field-error" aria-live="polite"></span>
        </div>
        <div class="field-group">
          <label for="input-amount">Amount ($)</label>
          <input id="input-amount" type="number" step="0.01" min="0.01" max="999999.99">
          <span id="error-amount" class="field-error" aria-live="polite"></span>
        </div>
        <div class="field-group">
          <label for="input-category">Category</label>
          <select id="input-category">
            <option value="Food">Food</option>
            <option value="Transport">Transport</option>
            <option value="Fun">Fun</option>
          </select>
        </div>
        <button type="submit" class="btn btn--primary">Add</button>
      </form>
    </section>

    <!-- Right column: balance, chart, list -->
    <section class="panel panel--main" aria-label="Overview">
      <!-- Balance Display -->
      <div id="balance-display" class="balance-display">
        Total: <span id="balance-amount">$0.00</span>
      </div>

      <!-- Pie Chart -->
      <div id="pie-chart-container" class="chart-container">
        <canvas id="pie-chart-canvas" aria-label="Spending by category"></canvas>
        <div id="pie-chart-placeholder" class="chart-placeholder">
          No spending data yet.
        </div>
      </div>

      <!-- Transaction List -->
      <div id="transaction-list-container">
        <h2>Transactions</h2>
        <ul id="transaction-list" class="transaction-list" aria-live="polite">
          <!-- Populated by JS -->
        </ul>
      </div>
    </section>
  </main>

  <!-- Chart.js CDN -->
  <script
    src="https://cdn.jsdelivr.net/npm/chart.js@4/dist/chart.umd.min.js"
    onerror="window.__chartLoadFailed = true">
  </script>
  <script src="js/app.js"></script>
</body>
</html>
```

---

## CSS Layout Approach

### Responsive Strategy

The layout uses CSS Grid at the `main.app-layout` level with a two-column design on wide screens and a single-column stacked layout on narrow screens. No media query breakpoints are needed beyond one — the grid uses `auto-fit` / `minmax` to collapse naturally.

```css
/* Two columns on ≥ 640px, single column below */
.app-layout {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1.5rem;
  padding: 1rem;
  max-width: 1920px;
  margin: 0 auto;
}
```

Key layout rules:
- `box-sizing: border-box` on all elements.
- `min-width: 0` on grid children to prevent overflow.
- `#transaction-list-container` has `max-height` + `overflow-y: auto` to create the scrollable list.
- `#pie-chart-canvas` has `max-width: 100%` and a fixed `max-height` to prevent the chart from growing unbounded.
- No horizontal scrollbar at any width from 320 px to 1920 px — verified by ensuring no element has a fixed width wider than its container.

### Color Palette

| Token | Value | Usage |
|---|---|---|
| `--color-food` | `#FF6384` | Food category (chart + badge) |
| `--color-transport` | `#36A2EB` | Transport category |
| `--color-fun` | `#FFCE56` | Fun category |
| `--color-bg` | `#f8f9fa` | Page background |
| `--color-panel` | `#ffffff` | Panel background |
| `--color-error` | `#dc3545` | Inline validation errors |
| `--color-notice` | `#fff3cd` | Warning notices |

CSS custom properties are declared on `:root` and referenced throughout `style.css`.

---

## JavaScript Module Design (within app.js)

`app.js` is organized into clearly separated function groups. There are no ES modules (`import`/`export`) — all functions are in the same scope, which is compatible with `file://` and extension sandboxes without any CORS or module-loading issues.

### Execution Order

```
DOMContentLoaded
  └─ initApp()
       ├─ storageAvailable = isStorageAvailable()
       ├─ if !storageAvailable → showNotice('storage')
       ├─ transactions = loadTransactions()
       │    └─ on corruption → showNotice('corruption')
       ├─ if window.Chart && !window.__chartLoadFailed → initPieChart()
       │    else → showChartUnavailable()
       ├─ renderAll(transactions)
       │    ├─ renderTransactionList(transactions)
       │    ├─ renderBalanceDisplay(transactions)
       │    └─ renderPieChart(transactions)
       └─ initInputForm()
            └─ attaches submit listener
```

### Function Inventory

```
// ── Initialization ──────────────────────────────────────
initApp()
initInputForm()
initPieChart()

// ── Rendering ───────────────────────────────────────────
renderAll(transactions)
renderTransactionList(transactions)
buildTransactionRow(transaction)  → HTMLElement
renderBalanceDisplay(transactions)
renderPieChart(transactions)
showChartUnavailable()
showNotice(type)                  // 'storage' | 'corruption' | 'chart'

// ── Validation ──────────────────────────────────────────
validateForm(name, amount, category) → { valid, errors }
showFormErrors(errors)
clearFormErrors()

// ── Transaction Operations ───────────────────────────────
addTransaction(name, amount, category)
deleteTransaction(id)
resetInputForm()

// ── LocalStorage Layer ───────────────────────────────────
isStorageAvailable()              → boolean
loadTransactions()                → Transaction[]
saveTransactions(transactions)    // throws on failure
validateTransactionArray(data)    → Transaction[]  // filters invalid entries

// ── Utilities ────────────────────────────────────────────
generateId()                      → string
formatCurrency(amount)            → string   // e.g. "$4.50" or "-$4.50"
aggregateByCategory(transactions) → { Food, Transport, Fun }
```

### Chart.js Integration Detail

- Chart.js 4.x is loaded via CDN. The `<script>` tag has an `onerror` handler that sets `window.__chartLoadFailed = true`.
- At `DOMContentLoaded`, `initApp` checks `typeof window.Chart === 'function' && !window.__chartLoadFailed`.
- `initPieChart` creates a `new Chart(canvas, config)` with `type: 'pie'`, three datasets (one per category), and a legend positioned at the bottom.
- `renderPieChart` calls `chart.data.datasets[0].data = [food, transport, fun]` and `chart.update('none')` (no animation on data updates for snappiness). When all totals are zero, the canvas is hidden and the placeholder div is shown.
- Chart colors are hardcoded to match the CSS custom properties: `#FF6384`, `#36A2EB`, `#FFCE56`.

---

## Error Handling

| Scenario | Behavior |
|---|---|
| Form submitted with empty field(s) | Inline error text shown next to each invalid field; form not submitted |
| Amount out of range | Inline error on amount field; form not submitted |
| `localStorage.setItem` throws on add | Error notice shown; transaction NOT added to array or UI |
| `localStorage.setItem` throws on delete | Error notice shown; transaction RETAINED in array and UI |
| `localStorage.getItem` returns unparseable JSON | Corruption notice shown; `transactions = []` |
| Individual transaction fails structural validation on load | That entry is silently discarded; valid entries are kept |
| `localStorage` unavailable entirely | Session-only notice shown; app operates in-memory only |
| Chart.js CDN fails to load | Chart-unavailable notice shown; canvas hidden; all other features work |
| Chart.js `update()` throws | Caught silently; chart may be stale but app does not crash |

All user-facing notices are non-blocking (no modal dialogs, no alerts) and use `aria-live` regions or `hidden` attribute toggling so they appear inline without disrupting the layout.

---

## Testing Strategy

### Unit Tests (Example-Based)

Unit tests cover specific behaviors with concrete inputs:

- `validateForm` with valid inputs returns `{ valid: true }`.
- `validateForm` with empty name returns error on `name` field.
- `validateForm` with amount `0` returns error on `amount` field.
- `validateForm` with amount `1000000` (above max) returns error.
- `validateForm` with amount `0.01` and `999999.99` (boundary values) returns valid.
- `formatCurrency(4.5)` returns `"$4.50"`.
- `formatCurrency(-10)` returns `"-$10.00"`.
- `aggregateByCategory([])` returns `{ Food: 0, Transport: 0, Fun: 0 }`.
- `validateTransactionArray` with a mix of valid and invalid entries returns only valid ones.
- `loadTransactions` when storage contains corrupted JSON returns `[]` and triggers corruption notice.

### Property-Based Tests

See Correctness Properties section below. Property tests use a library such as [fast-check](https://github.com/dubzzz/fast-check) (loaded via CDN in the test harness only — not in the production app). Each property test runs a minimum of 100 iterations.

Tag format for each test: `// Feature: expense-budget-visualizer, Property N: <property text>`

### Integration / Smoke Tests

- App renders without JS errors in Chrome, Firefox, Edge, Safari (manual or Playwright).
- App loads via `file://` protocol without errors.
- LocalStorage round-trip: add transaction → refresh page → transaction still present.
- CDN failure simulation: block CDN URL → chart-unavailable notice appears, form and list still work.

---

## Correctness Properties


*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Valid Transaction Add Round-Trip

*For any* valid transaction (non-empty name ≤ 100 chars, amount in [0.01, 999999.99], category in {Food, Transport, Fun}), calling `addTransaction` should result in the transaction being present in the in-memory `transactions` array and in the value stored under `expense_budget_transactions` in `localStorage`.

**Validates: Requirements 1.2, 5.1**

### Property 2: Invalid Name Rejected by Validator

*For any* string that is empty or composed entirely of whitespace characters, `validateForm` should return `{ valid: false }` with an error on the `name` field, regardless of the amount and category values.

**Validates: Requirements 1.3**

### Property 3: Out-of-Range Amount Rejected by Validator

*For any* numeric value outside the inclusive range [0.01, 999999.99] (including zero, negative numbers, and values greater than 999999.99), `validateForm` should return `{ valid: false }` with an error on the `amount` field, regardless of the name and category values.

**Validates: Requirements 1.4**

### Property 4: Currency Formatting Invariant

*For any* finite positive number `n`, `formatCurrency(n)` should return a string matching the pattern `$X.XX` where the value is rounded to exactly two decimal places. *For any* finite negative number `n`, `formatCurrency(n)` should return a string matching the pattern `-$X.XX`.

**Validates: Requirements 2.1, 3.1, 3.5**

### Property 5: LocalStorage Persistence Round-Trip

*For any* array of valid transaction objects, serializing the array to `localStorage` under the key `expense_budget_transactions` and then calling `loadTransactions` should return an array containing all the same transactions with identical field values.

**Validates: Requirements 2.2, 5.3**

### Property 6: Every Rendered Row Has a Delete Button

*For any* non-empty array of transactions, calling `renderTransactionList` should produce a list where every rendered row contains exactly one delete button element with a `data-id` attribute matching the corresponding transaction's `id`.

**Validates: Requirements 2.4**

### Property 7: Delete Removes Transaction from Array and Storage

*For any* non-empty array of transactions and any transaction `t` in that array, calling `deleteTransaction(t.id)` should result in `t` being absent from the in-memory `transactions` array and absent from the array stored in `localStorage`.

**Validates: Requirements 2.5, 5.2**

### Property 8: Reverse-Chronological Ordering

*For any* array of transactions with distinct `timestamp` values, calling `renderTransactionList` should produce a DOM list where transactions appear in descending order of `timestamp` (most recent first).

**Validates: Requirements 2.7**

### Property 9: Balance Equals Sum of Amounts

*For any* array of valid transactions, `renderBalanceDisplay` should display a value equal to the arithmetic sum of all `amount` fields in the array, formatted to exactly two decimal places with a currency symbol. For an empty array the displayed value should be `$0.00`.

**Validates: Requirements 3.1, 3.4**

### Property 10: Category Aggregation and Chart Data Correctness

*For any* array of valid transactions, `aggregateByCategory` should return totals where each category's value equals the sum of `amount` for all transactions in that category, and `renderPieChart` should pass only categories with a total greater than zero to the Chart.js dataset. When all category totals are zero (empty array), the chart canvas should be hidden and the placeholder element should be visible.

**Validates: Requirements 4.1, 4.4, 4.5, 4.7**
