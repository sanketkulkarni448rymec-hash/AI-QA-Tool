
document.addEventListener("DOMContentLoaded", async () => {

    const sidebarUser = document.getElementById("sidebarUser");

    if (!sidebarUser) return;

    const emailElement = sidebarUser.querySelector(".user-email");
    const roleElement = sidebarUser.querySelector(".user-role");

    try {

        const response = await fetch("/api/auth/me", {
            method: "GET",
            credentials: "same-origin"
        });

        if (!response.ok) {
            emailElement.textContent = "Session unavailable";
            roleElement.textContent = "";
            return;
        }

        const data = await response.json();

        if (data.success && data.user) {

            emailElement.textContent = data.user.email || "User";
            roleElement.textContent = data.user.role
                ? "Role: " + data.user.role
                : "";

        } else {

            emailElement.textContent = "User not available";
            roleElement.textContent = "";

        }

    } catch (error) {

        console.error("Unable to load user information:", error);

        emailElement.textContent = "Unable to load user";
        roleElement.textContent = "";

    }

});
