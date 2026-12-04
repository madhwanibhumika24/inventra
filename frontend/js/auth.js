/* =========================================
   INVENTRA - AUTHENTICATION SERVICE
========================================= */

// Backend API URL
const API_BASE = "http://127.0.0.1:8000";


const Auth = {

    // =====================================
    // GET JWT TOKEN
    // =====================================

    getToken() {
        return sessionStorage.getItem("inventra_token");
    },


    // =====================================
    // SAVE JWT TOKEN
    // =====================================

    saveToken(token) {
        sessionStorage.setItem("inventra_token", token);
    },


    // =====================================
    // REMOVE JWT TOKEN
    // =====================================

    clearToken() {
        sessionStorage.removeItem("inventra_token");
        sessionStorage.removeItem("inventra_user");
    },


    // =====================================
    // CHECK AUTHENTICATION
    // =====================================

    isAuthenticated() {
        return !!this.getToken();
    },


    // =====================================
    // API REQUEST HANDLER
    // Automatically attaches JWT token
    // =====================================

    async request(endpoint, options = {}) {

        const token = this.getToken();

        const headers = {
            ...options.headers
        };

        // Add JSON content type when appropriate
        if (
            options.body &&
            !(options.body instanceof FormData) &&
            !headers["Content-Type"]
        ) {
            headers["Content-Type"] = "application/json";
        }

        // Automatically attach JWT token
        if (token) {
            headers["Authorization"] = `Bearer ${token}`;
        }

        try {

            const response = await fetch(
                `${API_BASE}${endpoint}`,
                {
                    ...options,
                    headers: headers
                }
            );

            // Handle empty responses
            if (response.status === 204) {
                if (!response.ok) {
                    throw new Error("Request failed.");
                }

                return null;
            }

            const contentType = response.headers.get("content-type");

            let result;

            if (contentType && contentType.includes("application/json")) {
                result = await response.json();
            } else {
                result = await response.text();
            }

            // Handle API errors
            if (!response.ok) {

                const errorMessage =
                    typeof result === "object" && result !== null
                        ? result.detail || result.message || "Something went wrong."
                        : result || "Something went wrong.";

                throw new Error(errorMessage);
            }

            return result;

        } catch (error) {

            console.error("API Request Error:", error);

            throw error;
        }
    },


    // =====================================
    // GET CURRENT LOGGED-IN USER
    // =====================================

    async getCurrentUser() {

        const user = await this.request("/auth/me", {
            method: "GET"
        });

        sessionStorage.setItem(
            "inventra_user",
            JSON.stringify(user)
        );

        return user;
    },


    // =====================================
    // GET STORED USER
    // =====================================

    getStoredUser() {

        const user = sessionStorage.getItem("inventra_user");

        return user ? JSON.parse(user) : null;
    },


    // =====================================
    // LOGOUT
    // =====================================

    logout() {

        this.clearToken();

        window.location.href = "login.html";
    }

};