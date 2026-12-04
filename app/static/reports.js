const loginScreen = document.getElementById("loginScreen");
const dashboardScreen = document.getElementById("dashboardScreen");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const dashboardError = document.getElementById("dashboardError");

let authToken = sessionStorage.getItem("inventra_token");

function showDashboard() {
    loginScreen.hidden = true;
    dashboardScreen.hidden = false;
    loadDashboard();
}

function showLogin() {
    dashboardScreen.hidden = true;
    loginScreen.hidden = false;
}

function formatNumber(value) {
    return Number(value || 0).toLocaleString("en-IN");
}

function formatCurrency(value) {
    return "₹" + Number(value || 0).toLocaleString("en-IN", {
        maximumFractionDigits: 2
    });
}

async function apiRequest(url) {
    const response = await fetch(url, {
        headers: {
            "Authorization": `Bearer ${authToken}`,
            "Accept": "application/json"
        }
    });

    if (response.status === 401 || response.status === 403) {
        sessionStorage.removeItem("inventra_token");
        authToken = null;
        showLogin();
        throw new Error("Your session expired. Please sign in again.");
    }

    if (!response.ok) {
        throw new Error("Unable to load report data.");
    }

    return response;
}

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginError.textContent = "";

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
        showDashboard();

    } catch (error) {
        loginError.textContent = error.message;
    }
});

async function loadDashboard() {
    dashboardError.hidden = true;

    try {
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

    } catch (error) {
        dashboardError.textContent = error.message;
        dashboardError.hidden = false;
    }
}

async function downloadPDF() {
    const buttons = [
        document.getElementById("downloadBtn"),
        document.getElementById("downloadBtnBottom")
    ];

    buttons.forEach(button => {
        button.disabled = true;
        button.textContent = "Generating PDF...";
    });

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
        buttons[0].innerHTML = "<span>↓</span> Download PDF Report";
        buttons[1].textContent = "↓ Download PDF";
        buttons.forEach(button => button.disabled = false);
    }
}

document.getElementById("downloadBtn").addEventListener(
    "click", downloadPDF
);

document.getElementById("downloadBtnBottom").addEventListener(
    "click", downloadPDF
);

document.getElementById("logoutBtn").addEventListener("click", () => {
    sessionStorage.removeItem("inventra_token");
    authToken = null;
    showLogin();
});

if (authToken) {
    showDashboard();
} else {
    showLogin();
}
