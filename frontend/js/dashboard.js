
/* =========================================
   INVENTRA - DASHBOARD
========================================= */

document.addEventListener("DOMContentLoaded", async () => {

    const token = Auth.getToken();

    // Require login
    if (!token) {
        window.location.href = "login.html";
        return;
    }

    const errorBox = document.getElementById("dashboardError");

    function showError(message) {
        errorBox.textContent = message;
        errorBox.classList.add("visible");
    }

    function formatNumber(value) {
        return Number(value || 0).toLocaleString("en-IN");
    }

    function formatCurrency(value) {
        return "₹" + Number(value || 0).toLocaleString("en-IN", {
            maximumFractionDigits: 2
        });
    }

    function formatDate(value) {
        if (!value) return "-";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return "-";

        return date.toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short"
        });
    }

    // =====================================
    // USER PROFILE AND ROLE
    // =====================================

    async function loadUser() {

        const user = await Auth.getCurrentUser();

        const name = user.name || "User";
        const role = (user.role || "staff").toLowerCase();
        const initial = name.charAt(0).toUpperCase();

        document.getElementById("sidebarName").textContent = name;
        document.getElementById("sidebarRole").textContent = role;
        document.getElementById("welcomeMessage").textContent =
            `Welcome back, ${name}!`;

        document.getElementById("sidebarAvatar").textContent = initial;
        document.getElementById("topAvatar").textContent = initial;

        const roleBadge = document.getElementById("roleBadge");
        roleBadge.textContent = role === "admin" ? "ADMIN" : "STAFF";

        // Show admin navigation only for Admin
        document.querySelectorAll(".admin-only").forEach(element => {
            element.style.display =
                role === "admin" ? "" : "none";
        });

        return user;
    }


    // =====================================
    // DASHBOARD STATISTICS
    // GET /reports/dashboard
    // =====================================

    async function loadDashboardStats() {

        const data = await Auth.request("/reports/dashboard");

        document.getElementById("totalProducts").textContent =
            formatNumber(data.total_products);

        document.getElementById("totalStock").textContent =
            formatNumber(data.total_stock_units);

        document.getElementById("inventoryValue").textContent =
            formatCurrency(data.total_inventory_value);

        document.getElementById("lowStock").textContent =
            formatNumber(data.low_stock_products);

        document.getElementById("stockInUnits").textContent =
            formatNumber(data.stock_in?.total_units_added);

        document.getElementById("stockInOps").textContent =
            formatNumber(data.stock_in?.total_operations);

        document.getElementById("stockOutUnits").textContent =
            formatNumber(data.stock_out?.total_units_removed);

        document.getElementById("stockOutOps").textContent =
            formatNumber(data.stock_out?.total_operations);
    }


    // =====================================
    // RECENT TRANSACTIONS
    // GET /inventory/transactions
    // =====================================

    async function loadRecentTransactions() {

        const tbody = document.getElementById("recentTransactions");

        try {

            const transactions = await Auth.request(
                "/inventory/transactions"
            );

            tbody.innerHTML = "";

            if (!transactions.length) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="5" class="empty-state">
                            No inventory transactions found.
                        </td>
                    </tr>
                `;
                return;
            }

            transactions.slice(0, 5).forEach(transaction => {

                const type = transaction.transaction_type.toUpperCase();

                const row = document.createElement("tr");

                const values = [
                    `#${transaction.id}`,
                    `#${transaction.product_id}`,
                    type,
                    formatNumber(transaction.quantity),
                    formatDate(transaction.created_at)
                ];

                values.forEach((value, index) => {

                    const cell = document.createElement("td");

                    if (index === 2) {
                        const badge = document.createElement("span");

                        badge.className =
                            `transaction-type ${type.toLowerCase()}`;

                        badge.textContent = type;

                        cell.appendChild(badge);

                    } else {
                        cell.textContent = value;
                    }

                    row.appendChild(cell);
                });

                tbody.appendChild(row);
            });

        } catch (error) {

            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="empty-state">
                        Unable to load recent transactions.
                    </td>
                </tr>
            `;

            console.error("Transaction loading error:", error);
        }
    }


    // =====================================
    // DOWNLOAD PDF REPORT
    // GET /reports/pdf
    // =====================================

    async function downloadReport() {

        const button = document.getElementById("downloadReport");

        button.disabled = true;
        button.textContent = "Preparing report...";

        try {

            const token = Auth.getToken();

            const response = await fetch(
                `${API_BASE}/reports/pdf`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (response.status === 401) {
                Auth.clearToken();
                window.location.href = "login.html";
                return;
            }

            if (!response.ok) {
                throw new Error("Unable to download the report.");
            }

            const blob = await response.blob();

            const url = URL.createObjectURL(blob);

            const link = document.createElement("a");
            link.href = url;
            link.download = "Inventra_Inventory_Report.pdf";

            document.body.appendChild(link);
            link.click();
            link.remove();

            URL.revokeObjectURL(url);

        } catch (error) {

            showError(error.message);

        } finally {

            button.disabled = false;
            button.textContent = "↓ Download Report";
        }
    }


    // =====================================
    // LOGOUT
    // =====================================

    document.getElementById("logoutButton").addEventListener(
        "click",
        () => Auth.logout()
    );

    document.getElementById("downloadReport").addEventListener(
        "click",
        downloadReport
    );


    // =====================================
    // INITIALIZE DASHBOARD
    // =====================================

    try {

        await loadUser();

        await Promise.all([
            loadDashboardStats(),
            loadRecentTransactions()
        ]);

    } catch (error) {

        console.error("Dashboard initialization error:", error);

        if (
            error.message.toLowerCase().includes("token") ||
            error.message.toLowerCase().includes("authentication")
        ) {
            Auth.clearToken();
            window.location.href = "login.html";
            return;
        }

        showError(
            "Unable to load dashboard. Please check that the backend is running and try again."
        );
    }

});
