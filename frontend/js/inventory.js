
const API_BASE_URL = "http://127.0.0.1:8000";

const transactionModal = document.getElementById("transactionModal");
const transactionForm = document.getElementById("transactionForm");

let products = [];
let transactions = [];
let currentUser = null;

document.addEventListener("DOMContentLoaded", async () => {
    if (!Auth.getToken()) {
        window.location.href = "login.html";
        return;
    }

    currentUser = Auth.getCurrentUser();

    setupProfile();
    setupEventListeners();

    await loadInventoryData();
});

function setupProfile() {
    if (!currentUser) return;

    const name = currentUser.name || "User";
    const role = currentUser.role || "staff";
    const initial = name.charAt(0).toUpperCase();

    document.getElementById("sidebarName").textContent = name;
    document.getElementById("sidebarRole").textContent = role;
    document.getElementById("sidebarAvatar").textContent = initial;
    document.getElementById("topAvatar").textContent = initial;
    document.getElementById("roleBadge").textContent = role.toUpperCase();

    document.querySelectorAll(".admin-only").forEach(element => {
        element.style.display = role === "admin" ? "" : "none";
    });
}

function setupEventListeners() {
    document.getElementById("logoutButton").addEventListener("click", () => {
        Auth.logout();
    });

    document.getElementById("addTransactionButton").addEventListener("click", openModal);

    document.getElementById("closeModalButton").addEventListener("click", closeModal);
    document.getElementById("cancelTransactionButton").addEventListener("click", closeModal);

    document.getElementById("refreshInventory").addEventListener("click", loadInventoryData);

    document.getElementById("transactionSearch").addEventListener("input", renderTransactions);
    document.getElementById("transactionFilter").addEventListener("change", renderTransactions);

    document.getElementById("transactionProduct").addEventListener("change", showProductStock);

    transactionForm.addEventListener("submit", submitTransaction);

    transactionModal.addEventListener("click", event => {
        if (event.target === transactionModal) {
            closeModal();
        }
    });
}

/* API REQUEST */

async function apiRequest(endpoint, options = {}) {
    const token = Auth.getToken();

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
            ...(options.headers || {})
        }
    });

    if (response.status === 401) {
        Auth.logout();
        throw new Error("Session expired. Please log in again.");
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(
            data.detail || data.message || "Something went wrong."
        );
    }

    return data;
}

/* LOAD DATA */

async function loadInventoryData() {
    const tableBody = document.getElementById("transactionsTableBody");

    tableBody.innerHTML = `
        <tr>
            <td colspan="6" class="empty-state">Loading transactions...</td>
        </tr>
    `;

    try {
        const [productData, transactionData] = await Promise.all([
            apiRequest("/products/"),
            apiRequest("/inventory/transactions")
        ]);

        products = Array.isArray(productData) ? productData : [];
        transactions = Array.isArray(transactionData) ? transactionData : [];

        populateProductDropdown();
        updateSummary();
        renderTransactions();

    } catch (error) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    ${escapeHTML(error.message)}
                </td>
            </tr>
        `;

        showMessage(error.message, "error");
    }
}

/* PRODUCT DROPDOWN */

function populateProductDropdown() {
    const dropdown = document.getElementById("transactionProduct");

    dropdown.innerHTML = `<option value="">Select a product</option>`;

    products.forEach(product => {
        const option = document.createElement("option");

        option.value = product.id;
        option.textContent = `${product.name} (${product.sku})`;

        dropdown.appendChild(option);
    });
}

function showProductStock() {
    const productId = Number(
        document.getElementById("transactionProduct").value
    );

    const product = products.find(item => item.id === productId);
    const information = document.getElementById("stockInformation");

    if (!product) {
        information.textContent = "Select a product to view its current stock.";
        return;
    }

    information.textContent =
        `Current stock: ${product.quantity} units | Minimum stock: ${product.min_stock_level} units`;
}

/* SUMMARY */

function updateSummary() {
    const totalUnits = products.reduce(
        (total, product) => total + Number(product.quantity || 0),
        0
    );

    const stockIn = transactions.filter(
        transaction => transaction.transaction_type === "IN"
    ).length;

    const stockOut = transactions.filter(
        transaction => transaction.transaction_type === "OUT"
    ).length;

    document.getElementById("totalProducts").textContent = products.length;
    document.getElementById("totalUnits").textContent = totalUnits;
    document.getElementById("stockInCount").textContent = stockIn;
    document.getElementById("stockOutCount").textContent = stockOut;
}

/* RENDER TRANSACTIONS */

function renderTransactions() {
    const tableBody = document.getElementById("transactionsTableBody");

    const search = document.getElementById("transactionSearch")
        .value.trim().toLowerCase();

    const filter = document.getElementById("transactionFilter").value;

    const filteredTransactions = transactions.filter(transaction => {
        const product = products.find(
            item => item.id === transaction.product_id
        );

        const productName = product ? product.name.toLowerCase() : "";

        const matchesSearch = productName.includes(search);
        const matchesFilter =
            filter === "all" || transaction.transaction_type === filter;

        return matchesSearch && matchesFilter;
    });

    if (filteredTransactions.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    No transactions found.
                </td>
            </tr>
        `;

        document.getElementById("tableNote").textContent =
            "Showing 0 transactions";

        return;
    }

    tableBody.innerHTML = filteredTransactions.map(transaction => {
        const product = products.find(
            item => item.id === transaction.product_id
        );

        const productName = product ? product.name : `Product #${transaction.product_id}`;

        const type = transaction.transaction_type;
        const date = transaction.created_at
            ? new Date(transaction.created_at).toLocaleString()
            : "—";

        const quantityClass = type === "IN" ? "quantity-in" : "quantity-out";
        const sign = type === "IN" ? "+" : "−";

        return `
            <tr>
                <td>#${transaction.id}</td>
                <td><strong>${escapeHTML(productName)}</strong></td>
                <td>
                    <span class="transaction-badge ${type === "IN" ? "in" : "out"}">
                        Stock ${type}
                    </span>
                </td>
                <td class="${quantityClass}">
                    ${sign}${Number(transaction.quantity)}
                </td>
                <td>${transaction.user_id ?? "—"}</td>
                <td>${escapeHTML(date)}</td>
            </tr>
        `;
    }).join("");

    document.getElementById("tableNote").textContent =
        `Showing ${filteredTransactions.length} of ${transactions.length} transactions`;
}

/* MODAL */

function openModal() {
    transactionForm.reset();

    document.getElementById("stockInformation").textContent =
        "Select a product to view its current stock.";

    document.getElementById("saveTransactionButton").disabled = false;
    document.getElementById("saveTransactionButton").textContent =
        "Submit Transaction";

    transactionModal.classList.add("open");
}

function closeModal() {
    transactionModal.classList.remove("open");
    transactionForm.reset();
}

/* SUBMIT TRANSACTION */

async function submitTransaction(event) {
    event.preventDefault();

    const productId = Number(
        document.getElementById("transactionProduct").value
    );

    const transactionType =
        document.getElementById("transactionType").value;

    const quantity = Number(
        document.getElementById("transactionQuantity").value
    );

    const product = products.find(item => item.id === productId);

    if (!product) {
        showMessage("Please select a valid product.", "error");
        return;
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
        showMessage("Enter a valid quantity greater than zero.", "error");
        return;
    }

    if (transactionType === "OUT" && quantity > product.quantity) {
        showMessage(
            `Insufficient stock. Available quantity: ${product.quantity}`,
            "error"
        );
        return;
    }

    const saveButton = document.getElementById("saveTransactionButton");

    saveButton.disabled = true;
    saveButton.textContent = "Submitting...";

    try {
        await apiRequest("/inventory/transactions", {
            method: "POST",
            body: JSON.stringify({
                product_id: productId,
                transaction_type: transactionType,
                quantity: quantity
            })
        });

        closeModal();

        showMessage("Inventory transaction recorded successfully.", "success");

        await loadInventoryData();

    } catch (error) {
        showMessage(error.message, "error");
    } finally {
        saveButton.disabled = false;
        saveButton.textContent = "Submit Transaction";
    }
}

/* MESSAGE */

function showMessage(message, type) {
    const messageBox = document.getElementById("pageMessage");

    messageBox.textContent = message;
    messageBox.className = `page-message visible ${type}`;

    window.clearTimeout(showMessage.timeout);

    showMessage.timeout = window.setTimeout(() => {
        messageBox.className = "page-message";
    }, 4500);
}

/* HTML ESCAPING */

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];
    });
}
