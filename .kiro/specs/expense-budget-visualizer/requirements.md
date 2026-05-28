# Requirements Document

## Introduction

The Expense & Budget Visualizer is a standalone client-side web application that allows users to track personal expenses, view a running balance, and visualize spending distribution by category through a pie chart. The app requires no backend server, stores all data in the browser's LocalStorage, and is built using only HTML, CSS, and Vanilla JavaScript. It is designed to be simple, fast, and visually clear — usable as a standalone web page or browser extension.

## Glossary

- **App**: The Expense & Budget Visualizer web application
- **Transaction**: A single expense entry consisting of a name, amount, and category
- **Transaction_List**: The scrollable UI component that displays all recorded transactions
- **Input_Form**: The UI form component used to add new transactions
- **Balance_Display**: The UI component that shows the current total balance
- **Pie_Chart**: The visual chart component that displays spending distribution by category
- **Category**: A classification label for a transaction; one of: Food, Transport, Fun
- **LocalStorage**: The browser's built-in client-side key-value storage API
- **Validator**: The logic component responsible for validating form input before submission

---

## Requirements

### Requirement 1: Transaction Input Form

**User Story:** As a user, I want to fill in a form with an item name, amount, and category so that I can record a new expense transaction.

#### Acceptance Criteria

1. THE Input_Form SHALL provide a text field for the item name (maximum 100 characters), a numeric field for the amount, and a dropdown selector for the category with exactly three options: Food, Transport, and Fun.
2. WHEN the user submits the Input_Form with all fields filled and an amount in the range 0.01 to 999,999.99 inclusive, THE App SHALL add the transaction to the Transaction_List and persist it to LocalStorage.
3. WHEN the user submits the Input_Form with one or more empty fields, THE Validator SHALL prevent submission and display an inline error message indicating which fields are missing.
4. WHEN the user submits the Input_Form with an amount outside the range 0.01 to 999,999.99 inclusive (including zero and negative values), THE Validator SHALL prevent submission and display an inline error message indicating the amount is invalid.
5. WHEN a transaction is successfully added, THE Input_Form SHALL reset the item name field to empty, the amount field to empty, and the category dropdown to "Food".
6. IF saving the transaction to LocalStorage fails due to a technical error, THEN THE App SHALL display an error message to the user and SHALL NOT add the transaction to the Transaction_List.

---

### Requirement 2: Transaction List

**User Story:** As a user, I want to see a scrollable list of all my recorded transactions so that I can review my spending history.

#### Acceptance Criteria

1. THE Transaction_List SHALL display all stored transactions, each showing the item name, amount formatted to two decimal places with a currency symbol, and category. THE Transaction_List SHALL display a maximum of 1000 entries.
2. WHILE transactions exist in LocalStorage, THE Transaction_List SHALL render all of them on page load.
3. WHEN a new transaction is added, THE Transaction_List SHALL update to include the new entry within 500 milliseconds without requiring a page reload.
4. THE Transaction_List SHALL provide a delete button for each transaction entry.
5. WHEN the user clicks the delete button for a transaction, THE App SHALL remove that transaction from the Transaction_List and from LocalStorage. IF the LocalStorage write operation throws an exception or returns an error, THEN THE App SHALL retain the transaction in the Transaction_List to maintain UI-storage consistency.
6. WHILE no transactions exist, THE Transaction_List SHALL display a visible empty-state message indicating that no transactions have been recorded.
7. THE Transaction_List SHALL display transactions in reverse chronological order, with the most recently added transaction appearing at the top.

---

### Requirement 3: Total Balance Display

**User Story:** As a user, I want to see my total spending balance at the top of the page so that I know how much I have spent in total.

#### Acceptance Criteria

1. THE Balance_Display SHALL show the total balance as the sum of all transaction amounts, formatted to exactly 2 decimal places with a currency symbol.
2. WHEN a new transaction is added, THE Balance_Display SHALL update to reflect the new total within 1 second of the transaction being saved.
3. WHEN a transaction is deleted, THE Balance_Display SHALL update to reflect the revised total within 1 second of the deletion being confirmed.
4. WHILE no transactions exist, THE Balance_Display SHALL display a total balance of 0.00.
5. IF the computed total balance is negative, THEN THE Balance_Display SHALL display the value with a negative sign preceding the currency symbol.

---

### Requirement 4: Spending Distribution Pie Chart

**User Story:** As a user, I want to see a pie chart of my spending by category so that I can understand where my money is going.

#### Acceptance Criteria

1. THE Pie_Chart SHALL display the proportional spending distribution for categories that have a total amount greater than zero, using a visually distinct color for each category (Food, Transport, Fun). Categories with a total of zero SHALL be excluded from the chart.
2. WHEN a new transaction is added, THE Pie_Chart SHALL update to reflect the new spending distribution within 1 second of the transaction being saved.
3. WHEN a transaction is deleted, THE Pie_Chart SHALL update to reflect the revised spending distribution within 1 second of the deletion being confirmed.
4. WHILE no transactions exist, THE Pie_Chart SHALL display a visible placeholder state indicating no data is available.
5. WHEN at least one transaction exists, THE Pie_Chart SHALL NOT display the placeholder state.
6. THE Pie_Chart SHALL include a legend that identifies each category by name, its corresponding color, and its percentage of the total spending.
7. WHEN all transactions are deleted and the total spending across all categories returns to zero, THE Pie_Chart SHALL revert to the placeholder state.

---

### Requirement 5: Data Persistence

**User Story:** As a user, I want my transactions to be saved between sessions so that I do not lose my data when I close or refresh the browser.

#### Acceptance Criteria

1. WHEN a transaction is added, THE App SHALL store all transactions in LocalStorage under a consistent key.
2. WHEN a transaction is deleted, THE App SHALL update the LocalStorage entry to reflect the removal.
3. WHEN the App is loaded or refreshed, THE App SHALL read all transactions from LocalStorage and restore the Transaction_List, Balance_Display, and Pie_Chart to their last known state. IF no data exists in LocalStorage, THE App SHALL initialize with an empty transaction list.
4. IF the data retrieved from LocalStorage cannot be parsed as valid transaction data, THEN THE App SHALL discard the corrupted data, initialize with an empty transaction list, and display a non-blocking warning to the user.
5. IF LocalStorage is unavailable (e.g., blocked by browser settings or private browsing restrictions), THEN THE App SHALL operate in a session-only mode, displaying a non-blocking notice that data will not be saved between sessions.

---

### Requirement 6: Browser Compatibility

**User Story:** As a user, I want the app to work correctly in all major modern browsers so that I can use it regardless of my browser preference.

#### Acceptance Criteria

1. THE App SHALL render all UI components and execute all interactions without JavaScript errors in the current stable release versions of Chrome, Firefox, Edge, and Safari at the time of release.
2. THE App SHALL load and operate correctly when opened via the `file://` protocol directly from the local file system, without requiring a web server or localhost environment.
3. WHERE the App is packaged as a browser extension, THE App SHALL load and operate correctly within the extension's sandboxed environment, including access to LocalStorage within that context.

---

### Requirement 7: Performance and Responsiveness

**User Story:** As a user, I want the app to load quickly and respond instantly to my interactions so that I have a smooth experience.

#### Acceptance Criteria

1. THE App SHALL render the full initial UI, including restored transaction data, within 2 seconds of the page load being initiated on a device with at minimum a 4-core CPU, 8 GB RAM, SSD storage, and a current stable browser version.
2. WHEN a transaction is added or deleted, THE App SHALL render the updated Transaction_List, Balance_Display, and Pie_Chart within 100 milliseconds of the triggering action.
3. THE App SHALL display without overlapping elements, without a horizontal scrollbar, and with all interactive controls reachable on screen widths from 320px to 1920px inclusive.
4. THE App is not required to support screen widths exceeding 1920px.

---

### Requirement 8: Code Structure and Maintainability

**User Story:** As a developer, I want the codebase to follow a clean, minimal file structure so that the project is easy to read and maintain.

#### Acceptance Criteria

1. THE App SHALL be structured with exactly one HTML file named `index.html` at the project root, one CSS file named `style.css` inside a `css/` directory, and one JavaScript file named `app.js` inside a `js/` directory.
2. THE App SHALL not depend on any backend server, build tool, or package manager at runtime, and SHALL be fully functional when opened via the `file://` protocol.
3. WHERE a charting library is used, THE App SHALL load it via a CDN `<script>` tag with no local installation required. IF the CDN is unavailable, THE App SHALL display a non-blocking notice that the chart cannot be rendered and SHALL continue to function for all non-chart features.
