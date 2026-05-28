# Implementation Plan: Expense & Budget Visualizer

## Overview

Implement a zero-dependency, single-page expense tracker in three files (`index.html`, `css/style.css`, `js/app.js`). Each task builds incrementally on the previous ones, ending with full wiring and integration. All logic lives in `app.js`; there are no modules, no build steps, and no package manager. The app must run via `file://` and degrade gracefully when LocalStorage or the Chart.js CDN is unavailable.

---

## Tasks

- [x] 1. Scaffold project files
  - [x] 1.1 Create `index.html` skeleton
    - Create `index.html` at the project root with `<!DOCTYPE html>`, `<html lang="en">`, `<head>` (charset, viewport, title, `<link>` to `css/style.css`), an empty `<body>`, the Chart.js CDN `<script>` tag with `onerror="window.__chartLoadFailed = true"`, and a `<script src="js/app.js">` tag
    - Do not add any body content yet — that is covered in task 2
    - _Requirements: 8.1, 8.2, 8.3_

  - [x] 1.2 Create `css/style.css` skeleton
    - Create `css/style.css` with a `:root` block declaring all CSS custom properties: `--color-food: #FF6384`, `--color-transport: #36A2EB`, `--color-fun: #FFCE56`, `--color-bg: #f8f9fa`, `--color-panel: #ffffff`, `--color-error: #dc3545`, `--color-notice: #fff3cd`
    - Add `*, *::before, *::after { box-sizing: border-box; }` and a `body` rule setting `background: var(--color-bg)` and `margin: 0`
    - _Requirements: 8.1_

  - [x] 1.3 Create `js/app.js` skeleton
    - Create `js/app.js` with a top-level `'use strict';` declaration and the three in-memory state variables: `let transactions = [];`, `let storageAvailable = true;`, `let chartInstance = null;`
    - Add a `DOMContentLoaded` listener that calls `initApp()` (stub the function body for now)
    - _Requirements: 8.1, 8.2_

- [x] 2. Build HTML structure
  - [x] 2.1 Add notice elements and main layout to `index.html`
    - Inside `<body>`, add a `<header>` with `<h1>Expense &amp; Budget Visualizer</h1>`
    - Add the three notice `<div>` elements: `id="notice-storage"`, `id="notice-corruption"`, `id="notice-chart-unavailable"`, each with `hidden` attribute and appropriate `class="notice notice--warning"` or `notice--info`
    - Add `<main class="app-layout">` containing two `<section>` elements: `class="panel panel--input" aria-label="Add Transaction"` (left) and `class="panel panel--main" aria-label="Overview"` (right)
    - _Requirements: 5.4, 5.5, 8.3_

  - [x] 2.2 Add Input_Form markup inside the left panel
    - Inside the left `<section>`, add `<h2>Add Transaction</h2>` and `<form id="input-form" novalidate>`
    - Add three `.field-group` divs: one for `<input id="input-name" type="text" maxlength="100">` with `<label>` and `<span id="error-name" class="field-error" aria-live="polite">`, one for `<input id="input-amount" type="number" step="0.01" min="0.01" max="999999.99">` with `<label>` and `<span id="error-amount" class="field-error" aria-live="polite">`, and one for `<select id="input-category">` with options Food, Transport, Fun
    - Add `<button type="submit" class="btn btn--primary">Add</button>`
    - _Requirements: 1.1_

  - [x] 2.3 Add Balance_Display, Pie_Chart, and Transaction_List markup inside the right panel
    - Inside the right `<section>`, add `<div id="balance-display" class="balance-display">Total: <span id="balance-amount">$0.00</span></div>`
    - Add `<div id="pie-chart-container" class="chart-container">` containing `<canvas id="pie-chart-canvas" aria-label="Spending by category">` and `<div id="pie-chart-placeholder" class="chart-placeholder">No spending data yet.</div>`
    - Add `<div id="transaction-list-container">` containing `<h2>Transactions</h2>` and `<ul id="transaction-list" class="transaction-list" aria-live="polite">`
    - _Requirements: 2.1, 2.6, 3.1, 4.4_

- [x] 3. Implement CSS layout and component styles
  - [x] 3.1 Implement responsive grid layout in `css/style.css`
    - Add `.app-layout` rule: `display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1.5rem; padding: 1rem; max-width: 1920px; margin: 0 auto;`
    - Add `.panel` rule with `background: var(--color-panel)`, `border-radius`, `padding`, and `min-width: 0` to prevent grid overflow
    - Add `header` rule with padding and a background color
    - Verify no element has a fixed width wider than its container (no horizontal scroll from 320 px to 1920 px)
    - _Requirements: 7.3_

  - [x] 3.2 Style notices, form fields, and buttons
    - Add `.notice` base rule with `padding`, `border-radius`, and `margin`; add `.notice--warning` using `background: var(--color-notice)` and `.notice--info` with a distinct background
    - Add `.field-group` rule with `display: flex; flex-direction: column; gap: 0.25rem; margin-bottom: 1rem`
    - Add `label`, `input`, `select` rules for consistent sizing and border styling
    - Add `.field-error` rule with `color: var(--color-error); font-size: 0.85rem`
    - Add `.btn--primary` rule with background color, padding, border-radius, cursor, and hover state
    - _Requirements: 1.3, 1.4_

  - [x] 3.3 Style Balance_Display, Pie_Chart container, and Transaction_List
    - Add `.balance-display` rule with prominent font size and padding
    - Add `.chart-container` rule with `position: relative`; add `#pie-chart-canvas` rule with `max-width: 100%; max-height: 300px`; add `.chart-placeholder` rule with centered text and muted color
    - Add `.transaction-list` rule with `list-style: none; padding: 0; margin: 0; max-height: 400px; overflow-y: auto`
    - Add transaction row styles: `.transaction-item` with flex layout, `.category-badge` with per-category background colors using `var(--color-food)`, `var(--color-transport)`, `var(--color-fun)`, and a delete button style
    - _Requirements: 2.1, 3.1, 4.1, 7.3_

- [x] 4. Implement LocalStorage layer in `js/app.js`
  - [x] 4.1 Implement `isStorageAvailable`, `saveTransactions`, and `loadTransactions`
    - Write `isStorageAvailable()`: attempt `localStorage.setItem('__test__', '1')`, read it back, then `removeItem`; return `true` on success, `false` if any step throws
    - Write `saveTransactions(transactions)`: call `localStorage.setItem('expense_budget_transactions', JSON.stringify(transactions))`; do not catch — let the caller handle the thrown error
    - Write `loadTransactions()`: call `localStorage.getItem('expense_budget_transactions')`; if `null` return `[]`; otherwise `JSON.parse` inside a try/catch — on parse failure call `showNotice('corruption')` and return `[]`; on success pass the result to `validateTransactionArray` and return the filtered array
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

  - [x] 4.2 Implement `validateTransactionArray`
    - Write `validateTransactionArray(data)`: if `data` is not an array return `[]`
    - Filter each element: keep only entries where `id` is a non-empty string, `name` is a string with 1–100 trimmed characters, `amount` is a finite number in [0.01, 999999.99], `category` is one of `"Food"`, `"Transport"`, `"Fun"`, and `timestamp` is a non-empty string
    - Return the filtered array (silently discard invalid entries)
    - _Requirements: 5.4_

  

- [x] 5. Implement Validator
  - [x] 5.1 Implement `validateForm`
    - Write `validateForm(name, amount, category)` returning `{ valid: boolean, errors: { name?, amount? } }`
    - Name rule: `name.trim().length === 0` or `name.trim().length > 100` → add `errors.name`
    - Amount rule: parse with `parseFloat`; invalid if `NaN`, not finite, `< 0.01`, or `> 999999.99` → add `errors.amount`
    - Category is not validated (dropdown always has a valid value)
    - Return `{ valid: Object.keys(errors).length === 0, errors }`
    - _Requirements: 1.3, 1.4_

  -

- [x] 6. Implement Input_Form functions
  - [x] 6.1 Implement `showFormErrors`, `clearFormErrors`, and `resetInputForm`
    - Write `showFormErrors(errors)`: if `errors.name` set `document.getElementById('error-name').textContent` to the error message; if `errors.amount` set `document.getElementById('error-amount').textContent`
    - Write `clearFormErrors()`: set both `#error-name` and `#error-amount` `textContent` to `''`
    - Write `resetInputForm()`: set `#input-name` value to `''`, `#input-amount` value to `''`, `#input-category` value to `'Food'`, then call `clearFormErrors()`
    - _Requirements: 1.3, 1.4, 1.5_

  - [x] 6.2 Implement `initInputForm`
    - Write `initInputForm()`: attach a `submit` event listener to `#input-form`
    - In the handler: call `event.preventDefault()`, read trimmed `#input-name` value, `#input-amount` value, and `#input-category` value
    - Call `validateForm`; if `!result.valid` call `showFormErrors(result.errors)` and return
    - Otherwise call `clearFormErrors()` then `addTransaction(name, parseFloat(amount), category)`
    - _Requirements: 1.2, 1.3, 1.4_

- [ ] 7. Implement Transaction operations
  - [x] 7.1 Implement `generateId` and `addTransaction`
    - Write `generateId()`: return `'ebv_' + Date.now() + '_' + Math.random().toString(16).slice(2, 6)`
    - Write `addTransaction(name, amount, category)`: construct a transaction object with `id`, `name` (trimmed), `amount`, `category`, `timestamp` (`new Date().toISOString()`)
    - Attempt `saveTransactions([transaction, ...transactions])`; if it throws, show an error notice and return without mutating state
    - On success: prepend to `transactions`, call `renderAll(transactions)`, call `resetInputForm()`
    - _Requirements: 1.2, 1.5, 1.6, 5.1_

  - [ ] 7.2 Implement `deleteTransaction` and wire the delegated click listener
    - Write `deleteTransaction(id)`: build `updated = transactions.filter(t => t.id !== id)`; attempt `saveTransactions(updated)`; if it throws show an error notice and return (transaction is retained)
    - On success: set `transactions = updated`, call `renderAll(transactions)`
    - In `initInputForm` (or a separate `initTransactionList` call inside `initApp`), attach a single delegated `click` listener on `#transaction-list`; when the clicked element has `data-id`, call `deleteTransaction(data-id)`
    - _Requirements: 2.5, 5.2_

 

- [ ] 8. Checkpoint — core data layer complete
  - Ensure `isStorageAvailable`, `loadTransactions`, `saveTransactions`, `validateTransactionArray`, `validateForm`, `addTransaction`, and `deleteTransaction` all work correctly
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 9. Implement Balance_Display
  - [ ] 9.1 Implement `formatCurrency` and `renderBalanceDisplay`
    - Write `formatCurrency(amount)`: if `amount < 0` return `'-$' + Math.abs(amount).toFixed(2)`; otherwise return `'$' + amount.toFixed(2)`
    - Write `renderBalanceDisplay(transactions)`: sum all `t.amount` values with `reduce`; call `formatCurrency(sum)`; set `document.getElementById('balance-amount').textContent` to the result
    - _Requirements: 3.1, 3.4, 3.5_



- [ ] 10. Implement Transaction_List rendering
  - [ ] 10.1 Implement `buildTransactionRow` and `renderTransactionList`
    - Write `buildTransactionRow(transaction)`: create an `<li class="transaction-item">` element containing the item name, `formatCurrency(transaction.amount)`, a `<span class="category-badge category-badge--{category.toLowerCase()}">` with the category name, and a `<button class="btn-delete" data-id="{transaction.id}">Delete</button>`
    - Write `renderTransactionList(transactions)`: clear `#transaction-list`; if array is empty append an `<li class="empty-state">` with the empty-state message; otherwise sort a copy of the array by `timestamp` descending and call `buildTransactionRow` for each, appending to the list
    - _Requirements: 2.1, 2.2, 2.3, 2.6, 2.7_

  

- [ ] 11. Implement Pie_Chart
  - [ ] 11.1 Implement `aggregateByCategory` and `showChartUnavailable`
    - Write `aggregateByCategory(transactions)`: initialize `{ Food: 0, Transport: 0, Fun: 0 }`; iterate `transactions` and add each `t.amount` to `totals[t.category]`; return the totals object
    - Write `showChartUnavailable()`: remove `hidden` from `#notice-chart-unavailable`; hide `#pie-chart-container`
    - _Requirements: 4.1, 8.3_

  - [ ] 11.2 Implement `initPieChart` and `renderPieChart`
    - Write `initPieChart()`: create `chartInstance = new Chart(document.getElementById('pie-chart-canvas'), { type: 'pie', data: { labels: ['Food', 'Transport', 'Fun'], datasets: [{ data: [0, 0, 0], backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56'] }] }, options: { plugins: { legend: { position: 'bottom' } } } })`
    - Write `renderPieChart(transactions)`: call `aggregateByCategory`; if all totals are zero, hide `#pie-chart-canvas` and show `#pie-chart-placeholder`; otherwise show canvas, hide placeholder, update `chartInstance.data.datasets[0].data`, and call `chartInstance.update('none')` inside a try/catch (catch silently)
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_


- [ ] 12. Implement App initialization and wiring
  - [ ] 12.1 Implement `showNotice`, `renderAll`, and `initApp`
    - Write `showNotice(type)`: map `'storage'` → `#notice-storage`, `'corruption'` → `#notice-corruption`, `'chart'` → `#notice-chart-unavailable`; remove `hidden` from the matching element
    - Write `renderAll(transactions)`: call `renderTransactionList(transactions)`, `renderBalanceDisplay(transactions)`, and `renderPieChart(transactions)` in sequence
    - Write `initApp()` following the exact execution order from the design: set `storageAvailable = isStorageAvailable()`; if false call `showNotice('storage')` and set `transactions = []`; else set `transactions = loadTransactions()`; check `typeof window.Chart === 'function' && !window.__chartLoadFailed` — if true call `initPieChart()`, else call `showChartUnavailable()`; call `renderAll(transactions)`; call `initInputForm()`
    - _Requirements: 5.3, 5.4, 5.5, 8.3_

  - [ ] 12.2 Wire the delegated delete listener inside `initApp`
    - Inside `initApp` (after `initInputForm()`), attach a single `click` listener on `#transaction-list`
    - In the handler: find the closest `[data-id]` element from `event.target`; if found call `deleteTransaction(element.dataset.id)`
    - _Requirements: 2.4, 2.5_

- [ ] 13. Checkpoint — full integration
  - Open `index.html` via `file://` in Chrome, Firefox, Edge, and Safari
  - Verify: add a transaction → list updates, balance updates, chart updates; delete a transaction → same; refresh page → data restored; block CDN URL → chart-unavailable notice shown, form and list still work; disable LocalStorage → session-only notice shown
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Property tests use fast-check loaded via CDN in a separate test harness file — not in the production app
- Each property test task references the exact property number and requirement clause from the design document
- Checkpoints (tasks 8 and 13) are manual verification steps, not automated tests
- The delegated click listener pattern (task 7.2 / 12.2) means no per-row event listeners are attached, keeping memory usage flat regardless of list size
- `chart.update('none')` disables animation on data updates for snappiness (Requirement 7.2)

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "3.1"] },
    { "id": 2, "tasks": ["3.2", "3.3", "4.1", "4.2"] },
    { "id": 3, "tasks": ["4.3", "5.1"] },
    { "id": 4, "tasks": ["5.2", "5.3", "6.1"] },
    { "id": 5, "tasks": ["6.2", "7.1"] },
    { "id": 6, "tasks": ["7.2"] },
    { "id": 7, "tasks": ["7.3", "7.4", "9.1"] },
    { "id": 8, "tasks": ["9.2", "9.3", "10.1"] },
    { "id": 9, "tasks": ["10.2", "10.3", "11.1"] },
    { "id": 10, "tasks": ["11.2"] },
    { "id": 11, "tasks": ["11.3", "12.1"] },
    { "id": 12, "tasks": ["12.2"] }
  ]
}
```
