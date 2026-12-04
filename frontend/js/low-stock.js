
const API_BASE_URL = "http://127.0.0.1:8000";

let lowStockProducts = [];

document.addEventListener("DOMContentLoaded", async () => {
    if (!Auth.getToken()) {
        window.location.href = "login.html";
        return;
    }

    setupProfile();
    setupEventListeners();

    await loadLowStockProducts();
});

function setupProfile() {
    const user = Auth.getCurrentUser();

    if (!user) return;

    const name = user.name || "User";
    const role = user.role || "staff";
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

    document.getElementById("refreshLowStock").addEventListener(
        "click",
        loadLowStockProducts
    );

    document.getElementById("lowStockSearch").addEventListener(
        "input",
        renderLowStockProducts
    );

    document.getElementById("severityFilter").addEventListener(
        "change",
        renderLowStockProducts
    );
}

async function apiRequest(endpoint) {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "GET",
        headers: {
            "Authorization": `Bearer ${Auth.getToken()}`,
            "Content-Type": "application/json"
        }
    });

    if (response.status === 401) {
        Auth.logout();
        throw new Error("Session expired. Please log in again.");
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.detail || "Unable to load low stock products.");
    }

    return data;
}

async function loadLowStockProducts() {
    const tableBody = document.getElementById("lowStockTableBody");

    tableBody.innerHTML = `
        <tr>
            <td colspan="7" class="empty-state">Loading low stock products...</td>
        </tr>
    `;

    try {
        const data = await apiRequest("/inventory/low-stock");

        // Supports either a direct list or common wrapped list responses.
        lowStockProducts = Array.isArray(data)
            ? data
            : Array.isArray(data.products)
                ? data.products
                : Array.isArray(data.items)
                    ? data.items
                    : [];

        updateSummary();
        renderLowStockProducts();

    } catch (error) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    ${escapeHTML(error.message)}
                </td>
            </tr>
        `;

        showMessage(error.message, "error");
    }
}

function updateSummary() {
    const outOfStock = lowStockProducts.filter(
        product => Number(product.quantity) === 0
    );

    const shortage = lowStockProducts.reduce((total, product) => {
        const quantity = Number(product.quantity || 0);
        const minimum = Number(product.min_stock_level || 0);

        return total + Math.max(minimum - quantity, 0);
    }, 0);

    document.getElementById("lowStockCount").textContent =
        lowStockProducts.length;

    document.getElementById("outOfStockCount").textContent =
        outOfStock.length;

    document.getElementById("shortageCount").textContent =
        shortage;
}

function renderLowStockProducts() {
    const tableBody = document.getElementById("lowStockTableBody");

    const search = document.getElementById("lowStockSearch")
        .value.trim().toLowerCase();

    const filter = document.getElementById("severityFilter").value;

    const filteredProducts = lowStockProducts.filter(product => {
        const name = String(product.name || "").toLowerCase();
        const sku = String(product.sku || "").toLowerCase();

        const quantity = Number(product.quantity || 0);
        const minimum = Number(product.min_stock_level || 0);

        const matchesSearch =
            name.includes(search) || sku.includes(search);

        const matchesFilter =
            filter === "all" ||
            (filter === "out" && quantity === 0) ||
            (filter === "low" && quantity > 0 && quantity <= minimum);

        return matchesSearch && matchesFilter;
    });

    if (filteredProducts.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    No low stock products found.
                </td>
            </tr>
        `;

        document.getElementById("tableNote").textContent =
            "Showing 0 products";

        return;
    }

    tableBody.innerHTML = filteredProducts.map(product => {
        const quantity = Number(product.quantity || 0);
        const minimum = Number(product.min_stock_level || 0);
        const shortage = Math.max(minimum - quantity, 0);

        const isOutOfStock = quantity === 0;
        const statusClass = isOutOfStock ? "out" : "low";
        const statusText = isOutOfStock ? "Out of Stock" : "Low Stock";

        return `
            <tr>
                <td><strong>${escapeHTML(product.name || "Unnamed Product")}</strong></td>
                <td>${escapeHTML(product.sku || "—")}</td>
                <td>${quantity}</td>
                <td>${minimum}</td>
                <td class="shortage-value">${shortage}</td>
                <td>
                    <span class="stock-status ${statusClass}">
                        ${statusText}
                    </span>
                </td>
                <td>
                    <button
                        class="restock-button"
                        type="button"
                        onclick="goToInventory()"
                    >
                        Restock
                    </button>
                </td>
            </tr>
        `;
    }).join("");

    document.getElementById("tableNote").textContent =
        `Showing ${filteredProducts.length} of ${lowStockProducts.length} products`;
}

function goToInventory() {
    window.location.href = "inventory.html";
}

function showMessage(message, type) {
    const messageBox = document.getElementById("pageMessage");

    messageBox.textContent = message;
    messageBox.className = `page-message visible ${type}`;
}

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
