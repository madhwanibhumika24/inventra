
const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const message = document.getElementById("loginMessage");
    const button = document.getElementById("loginButton");

    message.textContent = "";
    button.disabled = true;
    button.textContent = "Signing in...";

    try {
        const result = await Auth.request("/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password })
        });

        Auth.saveToken(result.access_token);

        const user = await Auth.getCurrentUser();

        sessionStorage.setItem("inventra_user", JSON.stringify(user));

        window.location.href = "dashboard.html";

    } catch (error) {
        Auth.clearToken();
        message.textContent = error.message;
    } finally {
        button.disabled = false;
        button.textContent = "Sign In";
    }
});
