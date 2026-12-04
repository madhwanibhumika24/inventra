
/* =========================================
   INVENTRA - SUPPLIER MANAGEMENT
========================================= */

document.addEventListener("DOMContentLoaded", async () => {

    if (!Auth.getToken()) {
        window.location.href = "login.html";
        return;
    }

    const $ = id => document.getElementById(id);

    const tbody = $("suppliersTableBody");
    const modal = $("supplierModal");
    const form = $("supplierForm");
    const message = $("pageMessage");

    let currentUser = null;
    let suppliers = [];
    let editingSupplierId = null;

    function showMessage(text, type = "success") {
        message.textContent = text;
        message.className = `page-message visible ${type}`;

        setTimeout(() => {
            message.className = "page-message";
        }, 4000);
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    // LOAD USER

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

        document.querySelectorAll(".admin-only").forEach(element => {
            if (!isAdmin) {
                element.style.display = "none";
            }
        });

        $("addSupplierButton").style.display =
            isAdmin ? "inline-flex" : "none";
    }

    // LOAD SUPPLIERS

    async function loadSuppliers() {

        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    Loading suppliers...
                </td>
            </tr>
        `;

        try {

            const response = await Auth.request("/suppliers/");

            if (!Array.isArray(response)) {
                throw new Error("Unexpected suppliers response.");
            }

            suppliers = response;
            renderSuppliers();

        } catch (error) {

            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="empty-state">
                        Unable to load suppliers.
                    </td>
                </tr>
            `;

            showMessage(error.message, "error");
        }
    }

    // RENDER SUPPLIERS

    function renderSuppliers() {

        const search = $("supplierSearch").value.trim().toLowerCase();
        const isAdmin = currentUser?.role?.toLowerCase() === "admin";

        const filtered = suppliers.filter(supplier => {

            return [
                supplier.name,
                supplier.email,
                supplier.phone,
                supplier.address
            ].some(value =>
                String(value || "").toLowerCase().includes(search)
            );
        });

        $("supplierCount").textContent = suppliers.length;

        $("tableNote").textContent =
            `Showing ${filtered.length} of ${suppliers.length} suppliers`;

        if (!filtered.length) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="${isAdmin ? 6 : 5}" class="empty-state">
                        No suppliers found.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = filtered.map(supplier => `
            <tr>
                <td>${supplier.id}</td>

                <td>
                    <strong class="supplier-name">
                        ${escapeHTML(supplier.name)}
                    </strong>
                </td>

                <td>
                    <span class="supplier-email">
                        ${escapeHTML(supplier.email || "—")}
                    </span>
                </td>

                <td>${escapeHTML(supplier.phone || "—")}</td>

                <td>
                    <div class="supplier-address">
                        ${escapeHTML(supplier.address || "—")}
                    </div>
                </td>

                ${isAdmin ? `
                    <td>
                        <div class="action-group">
                            <button
                                class="table-action edit"
                                data-action="edit"
                                data-id="${supplier.id}">
                                Edit
                            </button>

                            <button
                                class="table-action delete"
                                data-action="delete"
                                data-id="${supplier.id}">
                                Delete
                            </button>
                        </div>
                    </td>
                ` : ""}
            </tr>
        `).join("");
    }

    // OPEN ADD MODAL

    function openAddModal() {

        if (currentUser?.role?.toLowerCase() !== "admin") {
            showMessage("Only Admin can add suppliers.", "error");
            return;
        }

        editingSupplierId = null;
        form.reset();

        $("modalTitle").textContent = "Add Supplier";
        $("saveSupplierButton").textContent = "Save Supplier";

        modal.classList.add("open");
    }

    // OPEN EDIT MODAL

    function openEditModal(supplier) {

        editingSupplierId = supplier.id;

        $("modalTitle").textContent = "Edit Supplier";
        $("supplierName").value = supplier.name || "";
        $("supplierEmail").value = supplier.email || "";
        $("supplierPhone").value = supplier.phone || "";
        $("supplierAddress").value = supplier.address || "";

        $("saveSupplierButton").textContent = "Update Supplier";

        modal.classList.add("open");
    }

    // CLOSE MODAL

    function closeModal() {
        modal.classList.remove("open");
        editingSupplierId = null;
        form.reset();
    }

    // CREATE / UPDATE

    form.addEventListener("submit", async event => {

        event.preventDefault();

        if (currentUser?.role?.toLowerCase() !== "admin") {
            showMessage("Only Admin can manage suppliers.", "error");
            return;
        }

        const data = {
            name: $("supplierName").value.trim(),
            email: $("supplierEmail").value.trim() || null,
            phone: $("supplierPhone").value.trim() || null,
            address: $("supplierAddress").value.trim() || null
        };

        const isEditing = editingSupplierId !== null;
        const button = $("saveSupplierButton");

        button.disabled = true;
        button.textContent = "Saving...";

        try {

            if (isEditing) {

                await Auth.request(`/suppliers/${editingSupplierId}`, {
                    method: "PUT",
                    body: JSON.stringify(data)
                });

                showMessage("Supplier updated successfully.");

            } else {

                await Auth.request("/suppliers/", {
                    method: "POST",
                    body: JSON.stringify(data)
                });

                showMessage("Supplier added successfully.");
            }

            closeModal();
            await loadSuppliers();

        } catch (error) {

            showMessage(
                error.message || "Unable to save supplier.",
                "error"
            );

        } finally {

            button.disabled = false;
            button.textContent = isEditing
                ? "Update Supplier"
                : "Save Supplier";
        }
    });

    // EDIT / DELETE

    tbody.addEventListener("click", async event => {

        const button = event.target.closest("button[data-action]");

        if (!button) return;

        if (currentUser?.role?.toLowerCase() !== "admin") {
            showMessage("Admin permission required.", "error");
            return;
        }

        const id = Number(button.dataset.id);
        const action = button.dataset.action;

        const supplier = suppliers.find(item => item.id === id);

        if (!supplier) return;

        if (action === "edit") {
            openEditModal(supplier);
            return;
        }

        if (action === "delete") {

            if (!confirm(`Delete supplier "${supplier.name}"?`)) {
                return;
            }

            button.disabled = true;

            try {

                await Auth.request(`/suppliers/${id}`, {
                    method: "DELETE"
                });

                showMessage("Supplier deleted successfully.");
                await loadSuppliers();

            } catch (error) {

                showMessage(
                    error.message || "Unable to delete supplier.",
                    "error"
                );

                button.disabled = false;
            }
        }
    });

    // EVENTS

    $("addSupplierButton").addEventListener("click", openAddModal);
    $("closeModalButton").addEventListener("click", closeModal);
    $("cancelSupplierButton").addEventListener("click", closeModal);
    $("refreshSuppliers").addEventListener("click", loadSuppliers);

    $("supplierSearch").addEventListener("input", renderSuppliers);

    modal.addEventListener("click", event => {
        if (event.target === modal) closeModal();
    });

    $("logoutButton").addEventListener("click", () => Auth.logout());

    // INITIALIZE

    try {
        await loadUser();
        await loadSuppliers();
    } catch (error) {
        console.error(error);
        showMessage(error.message, "error");
    }

});
