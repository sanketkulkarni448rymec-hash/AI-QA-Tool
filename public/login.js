
document.addEventListener("DOMContentLoaded", () => {

    const loginForm = document.getElementById("loginForm");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");

    const loginButton = document.getElementById("loginButton");
    const loginButtonText = document.getElementById("loginButtonText");

    const togglePassword = document.getElementById("togglePassword");
    const loginMessage = document.getElementById("loginMessage");

    // ==========================================
    // DISPLAY LOGIN MESSAGE
    // ==========================================

    function showMessage(message, type = "error") {

        loginMessage.textContent = message;
        loginMessage.className = `login-message ${type}`;

    }

    function clearMessage() {

        loginMessage.textContent = "";
        loginMessage.className = "login-message";

    }

    // ==========================================
    // SHOW / HIDE PASSWORD
    // ==========================================

    togglePassword.addEventListener("click", () => {

        const isPassword = passwordInput.type === "password";

        passwordInput.type = isPassword ? "text" : "password";

        togglePassword.textContent = isPassword ? "Hide" : "Show";

        togglePassword.setAttribute(
            "aria-label",
            isPassword ? "Hide password" : "Show password"
        );

    });

    // ==========================================
    // CHECK EXISTING LOGIN SESSION
    // ==========================================

    async function checkExistingSession() {

        try {

            const response = await fetch("/api/auth/me", {
                method: "GET",
                credentials: "same-origin"
            });

            if (response.ok) {
                window.location.replace("/dashboard.html");
            }

        } catch (error) {

            console.error("Session check error:", error);

        }

    }

    checkExistingSession();

    // ==========================================
    // LOGIN FORM SUBMISSION
    // ==========================================

    loginForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        clearMessage();

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        if (!email || !password) {

            showMessage("Please enter your email and password.");
            return;

        }

        loginButton.disabled = true;
        loginButtonText.textContent = "Signing in...";

        try {

            const response = await fetch("/api/auth/login", {
                method: "POST",

                credentials: "same-origin",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    email,
                    password
                })
            });

            const data = await response.json();

            if (!response.ok || !data.success) {

                throw new Error(
                    data.message || "Login failed. Please try again."
                );

            }

            showMessage("Login successful! Redirecting...", "success");

            loginButtonText.textContent = "Welcome!";

            // Open the existing QualiAI dashboard.
            window.location.replace("/dashboard.html");

        } catch (error) {

            console.error("Login error:", error);

            showMessage(
                error.message || "Unable to connect. Please try again."
            );

            loginButton.disabled = false;
            loginButtonText.textContent = "Sign In";

        }

    });

});
