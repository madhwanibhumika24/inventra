
/* =========================================
   INVENTRA - CATEGORY MANAGEMENT
========================================= */

document.addEventListener("DOMContentLoaded", async () => {

    if (!Auth.getToken()) {
        window.location.href = "login.html";
        return;
    }

    const $ = id => document.getElementById(id);

    const tbody = $("categoriesTableBody");
    const modal = $("categoryModal");
    const form = $("categoryForm");
    const message = $("pageMessage");

    let currentUser = null;
    let categories = [];
    let editingCategoryId = null;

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
    // LOAD USER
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

        document.querySelectorAll(".admin-only").forEach(element => {

            if (!isAdmin) {
                element.style.display = "none";
            } else if (element.tagName === "TH") {
                element.style.display = "table-cell";
            } else {
                element.style.display = "block";
            }
        });

        $("addCategoryButton").style.display =
            isAdmin ? "inline-flex" : "none";
    }

    // =====================================
    // LOAD CATEGORIES
    // =====================================

    async function loadCategories() {

        tbody.innerHTML = `
            <tr>
                <td colspan="4" class="empty-state">
                    Loading categories...
                </td>
            </tr>
        `;

        try {

            const response = await Auth.request("/categories/");

            if (!Array.isArray(response)) {
                throw new Error("Unexpected categories response.");
            }

            categories = response;

            renderCategories();

        } catch (error) {

            tbody.innerHTML = `
                <tr>
                    <td colspan="4" class="empty-state">
                        Unable to load categories.
                    </td>
                </tr>
            `;

            showMessage(error.message, "error");
        }
    }

    // =====================================
    // RENDER CATEGORIES
    // =====================================

    function renderCategories() {

        const search = $("categorySearch").value.trim().toLowerCase();
        const isAdmin = currentUser?.role?.toLowerCase() === "admin";

        const filtered = categories.filter(category => {

            const name = String(category.name || "").toLowerCase();
            const description = String(category.description || "").toLowerCase();

            return name.includes(search) || description.includes(search);
        });

        $("categoryCount").textContent = categories.length;

        $("tableNote").textContent =
            `Showing ${filtered.length} of ${categories.length} categories`;

        if (!filtered.length) {

            tbody.innerHTML = `
                <tr>
                    <td colspan="${isAdmin ? 4 : 3}" class="empty-state">
                        No categories found.
                    </td>
                </tr>
            `;

            return;
        }

        tbody.innerHTML = filtered.map(category => {

            return `
                <tr>
                    <td>${category.id}</td>

                    <td>
                        <div class="category-name-cell">
                            <strong>${escapeHTML(category.name)}</strong>
                        </div>
                    </td>

                    <td>
                        <div class="category-description">
                            ${escapeHTML(category.description || "No description")}
                        </div>
                    </td>

                    ${isAdmin ? `
                        <td>
                            <div class="action-group">

                                <button
                                    class="table-action edit"
                                    data-action="edit"
                                    data-id="${category.id}">
                                    Edit
                                </button>

                                <button
                                    class="table-action delete"
                                    data-action="delete"
                                    data-id="${category.id}">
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
    // OPEN ADD MODAL
    // =====================================

    function openAddModal() {

        if (currentUser?.role?.toLowerCase() !== "admin") {
            showMessage("Only Admin can add categories.", "error");
            return;
        }

        editingCategoryId = null;

        form.reset();

        $("modalTitle").textContent = "Add Category";
        $("saveCategoryButton").textContent = "Save Category";

        modal.classList.add("open");
    }

    // =====================================
    // OPEN EDIT MODAL
    // =====================================

    function openEditModal(category) {

        editingCategoryId = category.id;

        $("modalTitle").textContent = "Edit Category";

        $("categoryName").value = category.name || "";
        $("categoryDescription").value = category.description || "";

        $("saveCategoryButton").textContent = "Update Category";

        modal.classList.add("open");
    }

    // =====================================
    // CLOSE MODAL
    // =====================================

    function closeModal() {

        modal.classList.remove("open");

        editingCategoryId = null;

        form.reset();
    }

    // =====================================
    // CREATE / UPDATE CATEGORY
    // =====================================

    form.addEventListener("submit", async event => {

        event.preventDefault();

        if (currentUser?.role?.toLowerCase() !== "admin") {
            showMessage("Only Admin can manage categories.", "error");
            return;
        }

        const data = {
            name: $("categoryName").value.trim(),
            description: $("categoryDescription").value.trim() || null
        };

        const button = $("saveCategoryButton");
        const isEditing = Boolean(editingCategoryId);

        button.disabled = true;
        button.textContent = "Saving...";

        try {

            if (isEditing) {

                await Auth.request(`/categories/${editingCategoryId}`, {
                    method: "PUT",
                    body: JSON.stringify(data)
                });

                showMessage("Category updated successfully.");

            } else {

                await Auth.request("/categories/", {
                    method: "POST",
                    body: JSON.stringify(data)
                });

                showMessage("Category added successfully.");
            }

            closeModal();

            await loadCategories();

        } catch (error) {

            showMessage(
                error.message || "Unable to save category.",
                "error"
            );

        } finally {

            button.disabled = false;

            button.textContent = isEditing
                ? "Update Category"
                : "Save Category";
        }
    });

    // =====================================
    // EDIT / DELETE ACTIONS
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

        const category = categories.find(item => item.id === id);

        if (!category) return;

        if (action === "edit") {
            openEditModal(category);
            return;
        }

        if (action === "delete") {

            const confirmed = confirm(
                `Are you sure you want to delete "${category.name}"?`
            );

            if (!confirmed) return;

            button.disabled = true;

            try {

                await Auth.request(`/categories/${id}`, {
                    method: "DELETE"
                });

                showMessage("Category deleted successfully.");

                await loadCategories();

            } catch (error) {

                showMessage(
                    error.message || "Unable to delete category.",
                    "error"
                );

                button.disabled = false;
            }
        }
    });

    // =====================================
    // EVENT LISTENERS
    // =====================================

    $("addCategoryButton").addEventListener("click", openAddModal);

    $("closeModalButton").addEventListener("click", closeModal);

    $("cancelCategoryButton").addEventListener("click", closeModal);

    modal.addEventListener("click", event => {
        if (event.target === modal) {
            closeModal();
        }
    });

    $("categorySearch").addEventListener("input", renderCategories);

    $("refreshCategories").addEventListener("click", loadCategories);

    $("logoutButton").addEventListener("click", () => Auth.logout());

    // =====================================
    // INITIALIZE
    // =====================================

    try {

        await loadUser();
        await loadCategories();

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
                "Unable to initialize Categories page: " + error.message,
                "error"
            );
        }
    }

});
