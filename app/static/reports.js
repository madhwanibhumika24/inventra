
const loginScreen = document.getElementById("loginScreen");
const dashboardScreen = document.getElementById("dashboardScreen");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const dashboardError = document.getElementById("dashboardError");

let authToken = sessionStorage.getItem("inventra_token");
let currentUser = null;

const pageNames = {
    overview: "Dashboard Overview",
    products: "Products",
    categories: "Categories",
    suppliers: "Suppliers",
    transactions: "Stock Transactions",
    "low-stock": "Low Stock",
    users: "User Management"
};

function formatNumber(value) {
    return Number(value || 0).toLocaleString("en-IN");
}

function formatCurrency(value) {
    return "₹" + Number(value || 0).toLocaleString("en-IN", {
        maximumFractionDigits: 2
    });
}

function showLogin() {
    dashboardScreen.hidden = true;
    loginScreen.hidden = false;
}

function logout() {
    sessionStorage.removeItem("inventra_token");
    authToken = null;
    currentUser = null;
    showLogin();
}

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            ...(options.headers || {}),
            "Authorization": `Bearer ${authToken}`,
            "Accept": "application/json"
        }
    });

    if (response.status === 401) {
        logout();
        throw new Error("Your session has expired. Please sign in again.");
    }

    if (response.status === 403) {
        throw new Error("You do not have permission to perform this action.");
    }

    if (!response.ok) {
        let message = "Something went wrong.";

        try {
            const data = await response.json();
            message = data.detail || message;
        } catch {
            // Keep the default error message.
        }

        throw new Error(message);
    }

    return response;
}

async function loadCurrentUser() {
    const response = await apiRequest("/auth/me");
    currentUser = await response.json();

    if (!currentUser || !currentUser.role) {
        throw new Error("Unable to identify your account role.");
    }

    currentUser.role = currentUser.role.toLowerCase();

    if (!["admin", "staff"].includes(currentUser.role)) {
        throw new Error("Your account has an unsupported role.");
    }

    applyRolePermissions();
}

function applyRolePermissions() {
    const isAdmin = currentUser.role === "admin";

    document.getElementById("userName").textContent =
        currentUser.name || currentUser.email;

    document.getElementById("userRole").textContent =
        isAdmin ? "Administrator" : "Staff";

    document.getElementById("welcomeTitle").textContent =
        `Welcome back, ${currentUser.name || "User"}!`;

    document.getElementById("roleBadge").textContent =
        currentUser.role.toUpperCase();

    const initial = (currentUser.name || currentUser.email || "U")
        .trim()
        .charAt(0)
        .toUpperCase();

    document.getElementById("userAvatar").textContent = initial;
    document.getElementById("profileAvatar").textContent = initial;

    document.querySelectorAll(".admin-nav").forEach(element => {
        element.hidden = !isAdmin;
    });
}

async function showDashboard() {
    loginScreen.hidden = true;
    dashboardScreen.hidden = false;

    try {
        await loadCurrentUser();
        await loadDashboard();
        showPage("overview");
    } catch (error) {
        if (authToken) {
            dashboardError.textContent = error.message;
            dashboardError.hidden = false;
        }
    }
}

async function loadDashboard() {
    dashboardError.hidden = true;

    const response = await apiRequest("/reports/dashboard");
    const data = await response.json();

    document.getElementById("totalProducts").textContent =
        formatNumber(data.total_products);

    document.getElementById("totalStock").textContent =
        formatNumber(data.total_stock_units);

    document.getElementById("inventoryValue").textContent =
        formatCurrency(data.total_inventory_value);

    document.getElementById("lowStock").textContent =
        formatNumber(data.low_stock_products);

    document.getElementById("stockInOps").textContent =
        formatNumber(data.stock_in.total_operations);

    document.getElementById("stockInUnits").textContent =
        formatNumber(data.stock_in.total_units_added);

    document.getElementById("stockOutOps").textContent =
        formatNumber(data.stock_out.total_operations);

    document.getElementById("stockOutUnits").textContent =
        formatNumber(data.stock_out.total_units_removed);
}

function showPage(page) {
    if (!pageNames[page]) return;

    if (page === "users" && currentUser.role !== "admin") {
        return;
    }

    document.querySelectorAll(".nav-item").forEach(item => {
        item.classList.toggle("active", item.dataset.page === page);
    });

    document.getElementById("pageTitle").textContent = pageNames[page];
    document.querySelector(".breadcrumb").textContent =
        `Workspace / ${pageNames[page]}`;

    const isOverview = page === "overview";

    document.querySelector(".welcome-section").hidden = !isOverview;
    document.querySelector(".stats-grid").hidden = !isOverview;
    document.querySelectorAll(".section-heading").forEach(section => {
        section.hidden = !isOverview;
    });
    document.querySelector(".movement-grid").hidden = !isOverview;
    document.querySelector(".quick-grid").hidden = !isOverview;
    document.querySelector(".report-card").hidden = !isOverview;

    const placeholder = document.getElementById("placeholderSection");
    placeholder.hidden = isOverview;

    if (!isOverview) {
        document.getElementById("placeholderTitle").textContent =
            pageNames[page];
    }
}

async function downloadPDF() {
    const button = document.getElementById("downloadBtn");
    button.disabled = true;
    button.textContent = "Generating PDF...";

    try {
        const response = await apiRequest("/reports/pdf");
        const blob = await response.blob();

        const downloadUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = downloadUrl;
        link.download = "Inventra_Inventory_Report.pdf";

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(downloadUrl);
    } catch (error) {
        dashboardError.textContent = error.message;
        dashboardError.hidden = false;
    } finally {
        button.disabled = false;
        button.textContent = "↓ Download PDF";
    }
}

loginForm.addEventListener("submit", async event => {
    event.preventDefault();

    loginError.textContent = "";

    const button = document.getElementById("loginBtn");
    button.disabled = true;
    button.textContent = "Signing in...";

    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    try {
        const response = await fetch("/auth/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Login failed.");
        }

        authToken = data.access_token;
        sessionStorage.setItem("inventra_token", authToken);

        await showDashboard();
    } catch (error) {
        loginError.textContent = error.message;
        sessionStorage.removeItem("inventra_token");
        authToken = null;
    } finally {
        button.disabled = false;
        button.textContent = "Sign In";
    }
});

document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => {
        showPage(button.dataset.page);
    });
});

document.getElementById("downloadBtn")
    .addEventListener("click", downloadPDF);

document.getElementById("logoutBtn")
    .addEventListener("click", logout);

if (authToken) {
    showDashboard();
} else {
    showLogin();
}
