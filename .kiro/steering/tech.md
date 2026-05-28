# Tech Stack

## Core Technologies

- **HTML5** — single `index.html` at project root
- **CSS3** — `css/style.css`
- **Vanilla JavaScript (ES6+)** — `js/app.js`
- **No frameworks, no npm, no build tools**

## Libraries

- **Charting**: A CDN-loaded charting library (e.g., Chart.js) via `<script>` tag in `index.html`
  - Must have a fallback notice if the CDN is unreachable
  - No local installation; no bundling

## Storage

- **LocalStorage** — sole persistence mechanism, single consistent key for all transactions
- Data stored as JSON-serialized transaction array

## Runtime Environment

- Runs via `file://` protocol — no localhost or web server required
- Also compatible with browser extension sandboxed environments

## Commands

There are no build, compile, or package manager commands. To run the app:

```
# Simply open the file in a browser
index.html  →  open with Chrome / Firefox / Edge / Safari
```

For browser extension testing, load the project folder as an unpacked extension via the browser's extension developer tools.

## Browser Targets

Chrome, Firefox, Edge, and Safari — current stable releases at time of release.
