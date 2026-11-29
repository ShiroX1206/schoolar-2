// This file controls the User Login page.

const loginForm = document.getElementById("login-form");
const errorMessage = document.getElementById("error-msg");
const loginButton = document.getElementById("login-btn");

loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (loginButton.disabled) return;

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const rememberCheckbox = document.getElementById("remember");

    errorMessage.textContent = "";
    errorMessage.classList.remove("show");

    if (email === "") {
        errorMessage.textContent = "Please enter your email address.";
        errorMessage.classList.add("show");
        return;
    }

    if (!email.includes("@") || !email.includes(".")) {
        errorMessage.textContent = "Please enter a valid email address.";
        errorMessage.classList.add("show");
        return;
    }

    if (password === "") {
        errorMessage.textContent = "Please enter your password.";
        errorMessage.classList.add("show");
        return;
    }

    loginButton.disabled = true;
    loginButton.setAttribute("aria-busy", "true");
    loginButton.textContent = "Signing in…";
    try {
        const response = await fetch("/SCHOOlar/api/auth/login.php", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email: email,
                password: password,
                role: "user",
                remember: rememberCheckbox !== null && rememberCheckbox.checked
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Login failed.");
        }

        // XAMPP serves this project from /SCHOOlar, while the deployed site
        // rewrites /dashboard to this file at the domain root.
        const isLocalSubdirectory = /^\/schoolar\//i.test(window.location.pathname);
        window.location.href = isLocalSubdirectory
            ? "/SCHOOlar/User/user-dashboard.html"
            : "/dashboard";
    } catch (error) {
        errorMessage.textContent = error.message;
        errorMessage.classList.add("show");
        loginButton.disabled = false;
        loginButton.removeAttribute("aria-busy");
        loginButton.textContent = "Sign in";
    }
});
