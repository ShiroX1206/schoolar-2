// This file controls the Admin Login page.

const adminLoginForm = document.getElementById("admin-login-form");
const adminErrorMessage = document.getElementById("error-msg");
const adminLoginButton = document.getElementById("login-btn");

adminLoginForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (adminLoginButton.disabled) return;

    const email = document.getElementById("admin-email").value.trim();
    const password = document.getElementById("admin-password").value;

    adminErrorMessage.textContent = "";
    adminErrorMessage.classList.remove("show");

    if (email === "") {
        adminErrorMessage.textContent = "Please enter the admin email address.";
        adminErrorMessage.classList.add("show");
        return;
    }

    if (!email.includes("@") || !email.includes(".")) {
        adminErrorMessage.textContent = "Please enter a valid email address.";
        adminErrorMessage.classList.add("show");
        return;
    }

    if (password === "") {
        adminErrorMessage.textContent = "Please enter the admin password.";
        adminErrorMessage.classList.add("show");
        return;
    }

    adminLoginButton.disabled = true;
    adminLoginButton.setAttribute("aria-busy", "true");
    adminLoginButton.textContent = "Signing in…";
    try {
        const response = await fetch("/SCHOOlar/api/auth/login.php", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email: email,
                password: password,
                role: "admin"
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Login failed.");
        }

        // XAMPP serves this project from /SCHOOlar, while the deployed site
        // rewrites /admin to this file at the domain root.
        const isLocalSubdirectory = /^\/schoolar\//i.test(window.location.pathname);
        window.location.href = isLocalSubdirectory
            ? "/SCHOOlar/Admin/admin-dashboard.html"
            : "/admin";
    } catch (error) {
        adminErrorMessage.textContent = error.message;
        adminErrorMessage.classList.add("show");
        adminLoginButton.disabled = false;
        adminLoginButton.removeAttribute("aria-busy");
        adminLoginButton.textContent = "Sign in";
    }
});
