const form = document.querySelector("#transactionForm");
const descriptionInput = document.querySelector("#description");
const amountInput = document.querySelector("#amount");
const typeInput = document.querySelector("#type");
const categoryInput = document.querySelector("#category");
const dateInput = document.querySelector("#date");
const message = document.querySelector("#formMessage");
const transactionList = document.querySelector("#transactionList");
const filterType = document.querySelector("#filterType");
const searchInput = document.querySelector("#searchInput");

let transactions = JSON.parse(localStorage.getItem("moneyMateTransactions")) || [];

const today = new Date();
dateInput.value = today.toISOString().split("T")[0];

const formatMoney = (amount) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2
}).format(amount);

const saveTransactions = () => {
  localStorage.setItem("moneyMateTransactions", JSON.stringify(transactions));
};

const updateSummary = () => {
  const income = transactions
    .filter((item) => item.type === "income")
    .reduce((total, item) => total + item.amount, 0);

  const expenses = transactions
    .filter((item) => item.type === "expense")
    .reduce((total, item) => total + item.amount, 0);

  document.querySelector("#totalIncome").textContent = formatMoney(income);
  document.querySelector("#totalExpense").textContent = formatMoney(expenses);
  document.querySelector("#balance").textContent = formatMoney(income - expenses);
};

const showTransactions = () => {
  const searchText = searchInput.value.trim().toLowerCase();
  const selectedType = filterType.value;

  const visibleTransactions = transactions.filter((item) => {
    const matchesType = selectedType === "all" || item.type === selectedType;
    const matchesSearch = item.description.toLowerCase().includes(searchText) ||
      item.category.toLowerCase().includes(searchText);
    return matchesType && matchesSearch;
  });

  if (visibleTransactions.length === 0) {
    transactionList.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon" aria-hidden="true">◎</span>
        <h3>${transactions.length ? "No matching transactions" : "No transactions yet"}</h3>
        <p>${transactions.length ? "Try changing your search or filter." : "Add your first transaction to see it here."}</p>
      </div>`;
    return;
  }

  transactionList.innerHTML = visibleTransactions.map((item) => {
    const isIncome = item.type === "income";
    const sign = isIncome ? "+" : "−";
    const icon = isIncome ? "↙" : "↗";
    const readableDate = new Date(`${item.date}T00:00:00`).toLocaleDateString("en-IN", {
      day: "numeric", month: "short", year: "numeric"
    });

    return `
      <article class="transaction-item">
        <span class="transaction-icon ${item.type}" aria-hidden="true">${icon}</span>
        <div class="transaction-info">
          <h3>${escapeHTML(item.description)}</h3>
          <p>${escapeHTML(item.category)} · ${readableDate}</p>
        </div>
        <div class="transaction-right">
          <div class="transaction-amount ${item.type}">${sign}${formatMoney(item.amount)}</div>
          <button class="delete-button" type="button" data-id="${item.id}" aria-label="Delete ${escapeHTML(item.description)}">Delete</button>
        </div>
      </article>`;
  }).join("");
};

const showCategorySummary = () => {
  const totals = transactions
    .filter((item) => item.type === "expense")
    .reduce((groups, item) => {
      groups[item.category] = (groups[item.category] || 0) + item.amount;
      return groups;
    }, {});

  const categories = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const summary = document.querySelector("#categorySummary");

  if (categories.length === 0) {
    summary.innerHTML = '<p class="muted">Your category summary will appear after you add an expense.</p>';
    return;
  }

  summary.innerHTML = categories.map(([category, total]) => `
    <div class="category-chip">${escapeHTML(category)}<strong>${formatMoney(total)}</strong></div>
  `).join("");
};

const refreshApp = () => {
  updateSummary();
  showTransactions();
  showCategorySummary();
};

const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
})[character]);

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const description = descriptionInput.value.trim();
  const amount = Number(amountInput.value);
  const type = typeInput.value;
  const category = categoryInput.value;
  const date = dateInput.value;

  if (!description || !amountInput.value || !category || !date) {
    message.textContent = "Please fill in all the fields.";
    return;
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    message.textContent = "Please enter an amount greater than zero.";
    amountInput.focus();
    return;
  }

  const newTransaction = {
    id: Date.now(),
    description,
    amount,
    type,
    category,
    date
  };

  transactions.unshift(newTransaction);
  saveTransactions();
  refreshApp();
  form.reset();
  dateInput.value = today.toISOString().split("T")[0];
  message.textContent = "";
  descriptionInput.focus();
});

transactionList.addEventListener("click", (event) => {
  const deleteButton = event.target.closest(".delete-button");
  if (!deleteButton) return;

  const transactionId = Number(deleteButton.dataset.id);
  transactions = transactions.filter((item) => item.id !== transactionId);
  saveTransactions();
  refreshApp();
});

filterType.addEventListener("change", showTransactions);
searchInput.addEventListener("input", showTransactions);

document.querySelector("#themeButton").addEventListener("click", (event) => {
  document.body.classList.toggle("dark");
  const darkModeOn = document.body.classList.contains("dark");
  event.currentTarget.textContent = darkModeOn ? "☀ Light mode" : "☾ Dark mode";
  localStorage.setItem("moneyMateDarkMode", String(darkModeOn));
});

if (localStorage.getItem("moneyMateDarkMode") === "true") {
  document.body.classList.add("dark");
  document.querySelector("#themeButton").textContent = "☀ Light mode";
}

document.querySelector("#exportButton").addEventListener("click", () => {
  if (transactions.length === 0) {
    message.textContent = "Add a transaction before exporting.";
    return;
  }

  const headings = ["Description", "Amount", "Type", "Category", "Date"];
  const rows = transactions.map(({ description, amount, type, category, date }) =>
    [description, amount, type, category, date]
  );
  const csvContent = [headings, ...rows]
    .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const file = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "moneymate-transactions.csv";
  link.click();
  URL.revokeObjectURL(link.href);
});

refreshApp();
