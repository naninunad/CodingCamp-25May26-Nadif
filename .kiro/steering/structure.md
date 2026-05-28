# Project Structure

## File Layout

```
project-root/
├── index.html          # Single HTML entry point; all UI markup lives here
├── css/
│   └── style.css       # All styles; no preprocessors
├── js/
│   └── app.js          # All application logic; single JS file
└── .kiro/              # Kiro AI assistant config (specs, steering, skills)
```

This structure is fixed by the requirements — do not add additional HTML, CSS, or JS files.

## Architectural Conventions

- **Single-file per layer**: one HTML, one CSS, one JS — no splitting into modules or components
- **No external dependencies at runtime** except the CDN charting library loaded via `<script>`
- All logic (validation, storage, rendering, chart updates) lives in `app.js`

## Key Logical Components (within app.js)

| Component | Responsibility |
|---|---|
| `Validator` | Input validation before form submission |
| `Input_Form` | Reads form fields, triggers add transaction flow |
| `Transaction_List` | Renders and updates the scrollable transaction list |
| `Balance_Display` | Computes and renders the running total |
| `Pie_Chart` | Renders/updates the category spending chart via CDN library |
| LocalStorage layer | Read/write/parse transactions; handles errors and unavailability |

## Naming Conventions

- Use the glossary terms from the requirements as identifiers where practical (e.g., `transactionList`, `balanceDisplay`, `pieChart`)
- JS: camelCase for variables and functions
- CSS: kebab-case for class names
- HTML IDs should match the logical component names (e.g., `id="transaction-list"`)

## Data Model

A transaction object stored in LocalStorage:
```json
{
  "id": "<unique string>",
  "name": "<string, max 100 chars>",
  "amount": "<number, 0.01–999999.99>",
  "category": "Food | Transport | Fun",
  "timestamp": "<ISO 8601 string>"
}
```

All transactions stored as a JSON array under a single consistent LocalStorage key.
