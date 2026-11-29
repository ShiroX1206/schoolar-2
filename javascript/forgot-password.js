// This file controls the two-step "Forgot password" page.
// Step 1 proves identity with email + birth date.
// Step 2 sends the one-time reset token and the new password.

const verifyForm = document.getElementById("verify-form");
const resetForm = document.getElementById("reset-form");
const verifyPanel = document.getElementById("verify-panel");
const resetPanel = document.getElementById("reset-panel");
const successCard = document.getElementById("success-card");
const verifyError = document.getElementById("error-msg");
const resetError = document.getElementById("reset-error-msg");
const verifyButton = document.getElementById("verify-btn");
const resetButton = document.getElementById("reset-btn");
const tokenNote = document.getElementById("token-note");

let resetToken = "";

function showError(element, message) {
    element.textContent = message;
    element.classList.add("show");
}

function clearError(element) {
    element.textContent = "";
    element.classList.remove("show");
}

async function postJson(url, body) {
    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
    });

    let data = {};

    try {
        data = await response.json();
    } catch (error) {
        data = {};
    }

    if (!response.ok) {
        throw new Error(data.error || "The server could not complete the request.");
    }

    return data;
}

verifyForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (verifyButton.disabled) return;
    clearError(verifyError);

    const email = document.getElementById("email").value.trim();
    const birthDate = document.getElementById("birth-date").value;

    if (email === "") {
        showError(verifyError, "Please enter your email address.");
        return;
    }

    if (!email.includes("@") || !email.includes(".")) {
        showError(verifyError, "Please enter a valid email address.");
        return;
    }

    if (birthDate === "") {
        showError(verifyError, "Please enter your birth date.");
        return;
    }

    verifyButton.disabled = true;
    verifyButton.setAttribute("aria-busy", "true");
    verifyButton.textContent = "Checking...";

    try {
        const data = await postJson("/SCHOOlar/api/auth/forgot-verify.php", {
            email: email,
            birth_date: birthDate
        });

        resetToken = data.reset_token;
        tokenNote.textContent =
            "Your identity is verified. This reset is valid for " +
            data.minutes_valid +
            " minutes.";

        verifyPanel.hidden = true;
        verifyForm.hidden = true;
        resetPanel.hidden = false;
        resetForm.hidden = false;
        document.getElementById("new-password").focus();
    } catch (error) {
        showError(verifyError, error.message);
    } finally {
        verifyButton.disabled = false;
        verifyButton.removeAttribute("aria-busy");
        verifyButton.textContent = "Verify identity";
    }
});

resetForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (resetButton.disabled) return;
    clearError(resetError);

    const newPassword = document.getElementById("new-password").value;
    const confirmPassword = document.getElementById("confirm-password").value;

    if (resetToken === "") {
        showError(resetError, "This reset session is missing. Please start again.");
        return;
    }

    if (newPassword.length < 8) {
        showError(resetError, "Password must be at least 8 characters.");
        return;
    }

    if (newPassword !== confirmPassword) {
        showError(resetError, "The two passwords do not match.");
        return;
    }

    resetButton.disabled = true;
    resetButton.setAttribute("aria-busy", "true");
    resetButton.textContent = "Saving...";

    try {
        await postJson("/SCHOOlar/api/auth/reset-password.php", {
            reset_token: resetToken,
            new_password: newPassword,
            confirm_password: confirmPassword
        });

        resetPanel.hidden = true;
        resetForm.hidden = true;
        document.getElementById("recovery-footer").hidden = true;
        successCard.hidden = false;
        document.getElementById("success-heading").focus();
    } catch (error) {
        showError(resetError, error.message);
    } finally {
        resetButton.disabled = false;
        resetButton.removeAttribute("aria-busy");
        resetButton.textContent = "Change password";
    }
});
