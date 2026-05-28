# Product Overview

**Expense & Budget Visualizer** is a standalone, client-side personal finance web app. Users can log expenses by name, amount, and category, then see a running total balance and a pie chart breaking down spending by category.

## Key Characteristics

- No backend, no server, no build step — runs directly from the file system via `file://`
- All data persisted in the browser's LocalStorage
- Designed to also work as a browser extension
- Target users: individuals tracking personal spending

## Core Features

- Add/delete expense transactions (name, amount, category: Food / Transport / Fun)
- Running total balance display
- Pie chart of spending distribution by category
- Data survives page refresh via LocalStorage
- Graceful degradation when LocalStorage is unavailable (session-only mode)

## Constraints

- Maximum 1000 stored transactions
- Amount range: 0.01 – 999,999.99
- Responsive from 320px to 1920px screen width
- Must work in Chrome, Firefox, Edge, and Safari (current stable releases)
