
const registerForm = document.getElementById("registerForm");

registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = document.getElementById("fullName").value.trim();
    const email = document.getElementById("registerEmail").value.trim();
    const password = document.getElementById("registerPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const role = document.getElementById("registerRole").value;

    const message = document.getElementById("registerMessage");
    const button = document.getElementById("registerButton");

    message.className = "auth-message";
    message.textContent = "";

    // Validate passwords
    if (password !== confirmPassword) {
        message.className = "auth-message error";
        message.textContent = "Passwords do not match.";
        return;
    }

    if (password.length < 8) {
        message.className = "auth-message error";
        message.textContent = "Password must contain at least 8 characters.";
        return;
    }

    // Admin registration requires an existing Admin session
    if (role === "admin" && !Auth.getToken()) {
        message.className = "auth-message error";
        message.textContent =
            "Only a logged-in Admin can create an Admin account. Please sign in as Admin first.";
        return;
    }

    button.disabled = true;
    button.textContent = "Creating account...";

    try {
        const userData = {
            name: name,
            email: email,
            password: password
        };

        let endpoint;

        if (role === "admin") {
            endpoint = "/auth/admin/register";
            userData.role = "admin";
        } else {
            endpoint = "/auth/register";
        }

        await Auth.request(endpoint, {
            method: "POST",
            body: JSON.stringify(userData)
        });

        message.className = "auth-message success";

        if (role === "admin") {
            message.textContent = "Admin account created successfully!";
        } else {
            message.textContent = "Staff account created successfully!";
        }

        registerForm.reset();

        setTimeout(() => {
            window.location.href = "login.html";
        }, 1500);

    } catch (error) {
        message.className = "auth-message error";
        message.textContent = error.message || "Registration failed.";

    } finally {
        button.disabled = false;
        button.textContent = "Create Account";
    }
});
