
/* =========================================
   INVENTRA - PRODUCT MANAGEMENT
========================================= */

document.addEventListener("DOMContentLoaded", async () => {

    // =====================================
    // AUTHENTICATION CHECK
    // =====================================

    if (!Auth.getToken()) {
        window.location.href = "login.html";
        return;
    }

    const $ = id => document.getElementById(id);

    const tbody = $("productsTableBody");
    const modal = $("productModal");
    const form = $("productForm");
    const message = $("pageMessage");

    let currentUser = null;
    let products = [];
    let categories = [];
    let suppliers = [];
    let editingProductId = null;

    // =====================================
    // MESSAGE
    // =====================================

    function showMessage(text, type = "success") {
        message.textContent = text;
        message.className = `page-message visible ${type}`;

        setTimeout(() => {
            message.className = "page-message";
        }, 4000);
    }

    // =====================================
    // HTML ESCAPING
    // =====================================

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    // =====================================
    // FORMAT CURRENCY
    // =====================================

    function formatCurrency(value) {
        return "₹" + Number(value || 0).toLocaleString("en-IN", {
            maximumFractionDigits: 2
        });
    }

    // =====================================
    // STOCK STATUS
    // =====================================

    function isLowStock(product) {
        return Number(product.quantity) > 0 &&
            Number(product.quantity) <= Number(product.min_stock_level);
    }

    function getStatus(product) {
        if (Number(product.quantity) <= 0) {
            return ["Out of Stock", "out"];
        }

        if (isLowStock(product)) {
            return ["Low Stock", "low"];
        }

        return ["Available", "available"];
    }

    // =====================================
    // LOAD USER AND ROLE
    // =====================================

    async function loadUser() {

        currentUser = await Auth.getCurrentUser();

        if (!currentUser) {
            throw new Error("Unable to load user information.");
        }

        const name = currentUser.name || "User";
        const role = (currentUser.role || "staff").toLowerCase();
        const initial = name.charAt(0).toUpperCase();

        const isAdmin = role === "admin";

        $("sidebarName").textContent = name;
        $("sidebarRole").textContent = role;
        $("sidebarAvatar").textContent = initial;
        $("topAvatar").textContent = initial;
        $("roleBadge").textContent = role.toUpperCase();

        // Show or hide Admin-only elements.
        document.querySelectorAll(".admin-only").forEach(element => {

            if (!isAdmin) {
                element.style.display = "none";
                return;
            }

            // Explicitly set display for visible Admin elements.
            if (element.id === "addProductButton") {
                element.style.display = "inline-flex";
            } else if (element.tagName === "TH") {
                element.style.display = "table-cell";
            } else {
                element.style.display = "block";
            }
        });

        // Extra safety: explicitly show the Add Product button for Admin.
        const addButton = $("addProductButton");

        if (addButton) {
            addButton.style.display = isAdmin ? "inline-flex" : "none";
        }
    }

    // =====================================
    // LOAD CATEGORIES AND SUPPLIERS
    // =====================================

    async function loadDropdowns() {

        const results = await Promise.allSettled([
            Auth.request("/categories/"),
            Auth.request("/suppliers/")
        ]);

        if (results[0].status === "fulfilled" &&
            Array.isArray(results[0].value)) {
            categories = results[0].value;
        }

        if (results[1].status === "fulfilled" &&
            Array.isArray(results[1].value)) {
            suppliers = results[1].value;
        }

        $("productCategory").innerHTML =
            '<option value="">No Category</option>' +
            categories.map(item =>
                `<option value="${item.id}">${escapeHTML(item.name)}</option>`
            ).join("");

        $("productSupplier").innerHTML =
            '<option value="">No Supplier</option>' +
            suppliers.map(item =>
                `<option value="${item.id}">${escapeHTML(item.name)}</option>`
            ).join("");
    }

    // =====================================
    // LOAD PRODUCTS
    // =====================================

    async function loadProducts() {

        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">Loading products...</td>
            </tr>
        `;

        try {
            products = await Auth.request("/products/");

            if (!Array.isArray(products)) {
                throw new Error("Unexpected products response.");
            }

            renderProducts();

        } catch (error) {

            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="empty-state">
                        Unable to load products.
                    </td>
                </tr>
            `;

            showMessage(error.message, "error");
        }
    }

    // =====================================
    // RENDER PRODUCTS
    // =====================================

    function renderProducts() {

        const search = $("productSearch").value.trim().toLowerCase();
        const filter = $("stockFilter").value;

        const isAdmin = currentUser?.role?.toLowerCase() === "admin";

        const filtered = products.filter(product => {

            const matchesSearch =
                String(product.name || "").toLowerCase().includes(search) ||
                String(product.sku || "").toLowerCase().includes(search);

            const [status] = getStatus(product);

            const matchesFilter =
                filter === "all" ||
                (filter === "low" && status === "Low Stock") ||
                (filter === "available" && status === "Available") ||
                (filter === "out" && status === "Out of Stock");

            return matchesSearch && matchesFilter;
        });

        // Summary cards
        $("productCount").textContent = products.length;

        $("unitCount").textContent = products.reduce(
            (sum, item) => sum + Number(item.quantity || 0),
            0
        ).toLocaleString("en-IN");

        $("lowStockCount").textContent = products.filter(
            product =>
                isLowStock(product) ||
                Number(product.quantity) <= 0
        ).length;

        $("tableNote").textContent =
            `Showing ${filtered.length} of ${products.length} products`;

        // Empty state
        if (!filtered.length) {

            tbody.innerHTML = `
                <tr>
                    <td colspan="${isAdmin ? 7 : 6}" class="empty-state">
                        No products found.
                    </td>
                </tr>
            `;

            return;
        }

        // Product rows
        tbody.innerHTML = filtered.map(product => {

            const [status, statusClass] = getStatus(product);

            return `
                <tr>
                    <td>
                        <div class="product-name-cell">
                            <strong>${escapeHTML(product.name)}</strong>
                            <small>
                                ${escapeHTML(product.description || "No description")}
                            </small>
                        </div>
                    </td>

                    <td>${escapeHTML(product.sku)}</td>

                    <td>${formatCurrency(product.price)}</td>

                    <td>
                        ${Number(product.quantity).toLocaleString("en-IN")}
                    </td>

                    <td>${Number(product.min_stock_level)}</td>

                    <td>
                        <span class="stock-status ${statusClass}">
                            ${status}
                        </span>
                    </td>

                    ${isAdmin ? `
                        <td>
                            <div class="action-group">
                                <button
                                    class="table-action edit"
                                    data-action="edit"
                                    data-id="${product.id}">
                                    Edit
                                </button>

                                <button
                                    class="table-action delete"
                                    data-action="delete"
                                    data-id="${product.id}">
                                    Delete
                                </button>
                            </div>
                        </td>
                    ` : ""}
                </tr>
            `;
        }).join("");
    }

    // =====================================
    // OPEN ADD PRODUCT MODAL
    // =====================================

    function openAddModal() {

        if (currentUser?.role?.toLowerCase() !== "admin") {
            showMessage("Only Admin can add products.", "error");
            return;
        }

        editingProductId = null;

        form.reset();

        $("modalTitle").textContent = "Add Product";
        $("productSku").disabled = false;
        $("productQuantity").value = 0;
        $("minimumStock").value = 5;
        $("saveProductButton").textContent = "Save Product";

        modal.classList.add("open");
    }

    // =====================================
    // OPEN EDIT PRODUCT MODAL
    // =====================================

    function openEditModal(product) {

        editingProductId = product.id;

        $("modalTitle").textContent = "Edit Product";

        $("productName").value = product.name || "";
        $("productSku").value = product.sku || "";
        $("productSku").disabled = true;

        $("productDescription").value = product.description || "";
        $("productPrice").value = product.price;
        $("productQuantity").value = product.quantity;
        $("minimumStock").value = product.min_stock_level;

        $("productCategory").value = product.category_id ?? "";
        $("productSupplier").value = product.supplier_id ?? "";

        $("saveProductButton").textContent = "Update Product";

        modal.classList.add("open");
    }

    // =====================================
    // CLOSE MODAL
    // =====================================

    function closeModal() {

        modal.classList.remove("open");

        $("productSku").disabled = false;

        editingProductId = null;

        form.reset();
    }

    // =====================================
    // CREATE / UPDATE PRODUCT
    // =====================================

    form.addEventListener("submit", async event => {

        event.preventDefault();

        if (currentUser?.role?.toLowerCase() !== "admin") {
            showMessage("Only Admin can manage products.", "error");
            return;
        }

        const data = {
            name: $("productName").value.trim(),

            price: Number($("productPrice").value),

            quantity: Number($("productQuantity").value),

            min_stock_level: Number($("minimumStock").value),

            description:
                $("productDescription").value.trim() || null,

            category_id: $("productCategory").value
                ? Number($("productCategory").value)
                : null,

            supplier_id: $("productSupplier").value
                ? Number($("productSupplier").value)
                : null
        };

        if (!editingProductId) {
            data.sku = $("productSku").value.trim();
        }

        const button = $("saveProductButton");

        const isEditing = Boolean(editingProductId);

        button.disabled = true;
        button.textContent = "Saving...";

        try {

            if (isEditing) {

                await Auth.request(`/products/${editingProductId}`, {
                    method: "PUT",
                    body: JSON.stringify(data)
                });

                showMessage("Product updated successfully.");

            } else {

                await Auth.request("/products/", {
                    method: "POST",
                    body: JSON.stringify(data)
                });

                showMessage("Product added successfully.");
            }

            closeModal();

            await loadProducts();

        } catch (error) {

            showMessage(
                error.message || "Unable to save product.",
                "error"
            );

        } finally {

            button.disabled = false;
            button.textContent = isEditing
                ? "Update Product"
                : "Save Product";
        }
    });

    // =====================================
    // EDIT / DELETE BUTTONS
    // =====================================

    tbody.addEventListener("click", async event => {

        const button = event.target.closest("button[data-action]");

        if (!button) return;

        if (currentUser?.role?.toLowerCase() !== "admin") {
            showMessage("Admin permission required.", "error");
            return;
        }

        const id = Number(button.dataset.id);
        const action = button.dataset.action;

        const product = products.find(item => item.id === id);

        if (!product) return;

        if (action === "edit") {
            openEditModal(product);
            return;
        }

        if (action === "delete") {

            const confirmed = confirm(
                `Are you sure you want to delete "${product.name}"?`
            );

            if (!confirmed) return;

            button.disabled = true;

            try {

                await Auth.request(`/products/${id}`, {
                    method: "DELETE"
                });

                showMessage("Product deleted successfully.");

                await loadProducts();

            } catch (error) {

                showMessage(
                    error.message || "Unable to delete product.",
                    "error"
                );

                button.disabled = false;
            }
        }
    });

    // =====================================
    // EVENT LISTENERS
    // =====================================

    $("addProductButton").addEventListener("click", openAddModal);

    $("closeModalButton").addEventListener("click", closeModal);

    $("cancelProductButton").addEventListener("click", closeModal);

    modal.addEventListener("click", event => {
        if (event.target === modal) {
            closeModal();
        }
    });

    $("productSearch").addEventListener("input", renderProducts);

    $("stockFilter").addEventListener("change", renderProducts);

    $("refreshProducts").addEventListener("click", loadProducts);

    $("logoutButton").addEventListener("click", () => {
        Auth.logout();
    });

    // =====================================
    // INITIALIZE PAGE
    // =====================================

    try {

        await loadUser();

        await loadDropdowns();

        await loadProducts();

    } catch (error) {

        console.error(error);

        const errorMessage = (error.message || "").toLowerCase();

        if (
            errorMessage.includes("token") ||
            errorMessage.includes("authentication") ||
            errorMessage.includes("unauthorized")
        ) {
            Auth.clearToken();
            window.location.href = "login.html";

        } else {

            showMessage(
                "Unable to initialize Products page: " + error.message,
                "error"
            );
        }
    }

});
