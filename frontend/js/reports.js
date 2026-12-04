
const API_BASE_URL = "http://127.0.0.1:8000";

document.addEventListener("DOMContentLoaded", async () => {
    if (!Auth.getToken()) {
        window.location.href = "login.html";
        return;
    }

    setupProfile();
    setupEventListeners();

    await loadReportData();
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

    document.getElementById("refreshReportsButton").addEventListener(
        "click",
        loadReportData
    );

    document.getElementById("downloadReportButton").addEventListener(
        "click",
        downloadPDFReport
    );

    document.getElementById("downloadReportButtonSecondary").addEventListener(
        "click",
        downloadPDFReport
    );
}

async function apiRequest(endpoint, options = {}) {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers: {
            "Authorization": `Bearer ${Auth.getToken()}`,
            ...(options.headers || {})
        }
    });

    if (response.status === 401) {
        Auth.logout();
        throw new Error("Session expired. Please log in again.");
    }

    if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.detail || "Unable to complete request.");
    }

    return response;
}

/* LOAD DASHBOARD REPORT */

async function loadReportData() {
    try {
        const response = await apiRequest("/reports/dashboard");
        const data = await response.json();

        displayReportData(data);

        document.getElementById("lastUpdated").textContent =
            `Last updated: ${new Date().toLocaleString()}`;

    } catch (error) {
        showMessage(error.message, "error");
    }
}

function displayReportData(data) {
    document.getElementById("totalProducts").textContent =
        formatNumber(data.total_products);

    document.getElementById("totalStockUnits").textContent =
        formatNumber(data.total_stock_units);

    document.getElementById("inventoryValue").textContent =
        formatCurrency(data.total_inventory_value);

    document.getElementById("lowStockProducts").textContent =
        formatNumber(data.low_stock_products);

    const stockIn = data.stock_in || {};
    const stockOut = data.stock_out || {};

    document.getElementById("stockInOperations").textContent =
        formatNumber(stockIn.total_operations);

    document.getElementById("stockInUnits").textContent =
        formatNumber(stockIn.total_units_added);

    document.getElementById("stockOutOperations").textContent =
        formatNumber(stockOut.total_operations);

    document.getElementById("stockOutUnits").textContent =
        formatNumber(stockOut.total_units_removed);
}

/* DOWNLOAD PDF */

async function downloadPDFReport() {
    const buttons = [
        document.getElementById("downloadReportButton"),
        document.getElementById("downloadReportButtonSecondary")
    ];

    buttons.forEach(button => {
        button.disabled = true;
        button.textContent = "Generating...";
    });

    try {
        const response = await apiRequest("/reports/pdf");

        const blob = await response.blob();

        if (!blob.size) {
            throw new Error("The PDF report is empty.");
        }

        const contentType = response.headers.get("content-type") || "";

        if (!contentType.includes("pdf") && blob.type !== "application/pdf") {
            throw new Error("The server did not return a PDF file.");
        }

        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = `Inventra_Report_${new Date().toISOString().slice(0, 10)}.pdf`;

        document.body.appendChild(link);
        link.click();
        link.remove();

        window.URL.revokeObjectURL(url);

        showMessage("PDF report downloaded successfully.", "success");

    } catch (error) {
        showMessage(error.message, "error");
    } finally {
        buttons.forEach(button => {
            button.disabled = false;
        });

        buttons[0].textContent = "↓ Download PDF Report";
        buttons[1].textContent = "Download PDF";
    }
}

/* FORMATTERS */

function formatNumber(value) {
    const number = Number(value);

    if (!Number.isFinite(number)) return "0";

    return number.toLocaleString("en-IN");
}

function formatCurrency(value) {
    const number = Number(value);

    if (!Number.isFinite(number)) return "₹0";

    return number.toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2
    });
}

/* MESSAGES */

function showMessage(message, type) {
    const messageBox = document.getElementById("pageMessage");

    messageBox.textContent = message;
    messageBox.className = `page-message visible ${type}`;

    window.clearTimeout(showMessage.timeout);

    showMessage.timeout = window.setTimeout(() => {
        messageBox.className = "page-message";
    }, 4500);
}
