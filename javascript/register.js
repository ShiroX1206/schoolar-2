(() => {
    const form = document.getElementById("register-form");
    const steps = Array.from(form.querySelectorAll(".form-step"));
    const markers = Array.from(document.querySelectorAll(".step-marker"));
    const previousButton = document.getElementById("previous-step");
    const submitButton = document.getElementById("submit-btn");
    const stepPosition = document.getElementById("step-position");
    const errorMessage = document.getElementById("error-msg");
    let currentStep = 0;
    let submitting = false;
    let invalidField;

    async function fetchLocations(path, signal) {
        const response = await fetch("https://psgc.cloud/api" + path, { signal });
        if (!response.ok) throw new Error("Location lookup failed.");
        return response.json();
    }

    const lookups = {
        municipality: {
            label: "city or municipality",
            plural: "cities and municipalities",
            load: (_, signal) => fetchLocations("/cities-municipalities", signal),
            key: "code"
        },
        barangay: {
            label: "barangay",
            plural: "barangays",
            parent: "municipality",
            load: (code, signal) => fetchLocations("/cities-municipalities/" + encodeURIComponent(code) + "/barangays", signal),
            key: "code"
        },
        school: {
            label: "school",
            plural: "schools",
            load: (_, signal) => apiRequest("/reference.php?type=schools", { signal }),
            key: "id",
            abbreviation: "acronym"
        },
        course: {
            label: "course",
            plural: "courses",
            parent: "school",
            load: (id, signal) => apiRequest("/reference.php?type=courses&school_id=" + encodeURIComponent(id), { signal }),
            key: "id",
            abbreviation: "code"
        }
    };

    function clearError() {
        errorMessage.hidden = true;
        errorMessage.textContent = "";
        if (invalidField) {
            invalidField.removeAttribute("aria-invalid");
            const description = (invalidField.getAttribute("aria-describedby") || "")
                .split(" ").filter(id => id && id !== errorMessage.id).join(" ");
            if (description) invalidField.setAttribute("aria-describedby", description);
            else invalidField.removeAttribute("aria-describedby");
            invalidField = undefined;
        }
    }

    function showError(message, field) {
        clearError();
        errorMessage.textContent = message;
        errorMessage.hidden = false;
        if (field && !field.disabled) {
            invalidField = field;
            field.setAttribute("aria-invalid", "true");
            const description = field.getAttribute("aria-describedby");
            field.setAttribute("aria-describedby", description ? description + " " + errorMessage.id : errorMessage.id);
        }
        const retry = field && lookups[field.id]?.retry;
        const target = invalidField || (retry && !retry.hidden ? retry : errorMessage);
        target.focus();
    }

    async function loadOptions(lookup) {
        const { select, status, retry, label, plural } = lookup;
        lookup.request?.abort();
        const parent = lookups[lookup.parent];
        const parentValue = parent ? parent.select.value : "";
        const placeholder = "Select your " + label;
        select.replaceChildren(new Option(placeholder, ""));
        select.disabled = true;
        status.hidden = true;
        retry.hidden = true;

        if (parent && !parentValue) {
            select.options[0].text = "Select your " + parent.label + " first";
            return;
        }

        const request = new AbortController();
        lookup.request = request;
        select.options[0].text = "Loading " + plural + "…";
        status.textContent = "Loading " + plural + "…";
        status.hidden = false;
        try {
            const records = await lookup.load(parentValue, request.signal);
            if (request.signal.aborted) return;
            if (!Array.isArray(records)) throw new Error("Invalid lookup response.");
            const options = records.filter(record => record?.[lookup.key] && record.name);
            if (lookup.key === "code") options.sort((a, b) => a.name.localeCompare(b.name));
            select.replaceChildren(new Option(placeholder, ""));
            if (!options.length) {
                status.textContent = "No " + plural + " are available. " +
                    (parent ? "Select another " + parent.label + " or try again." : "Try loading them again.");
                retry.hidden = false;
                return;
            }
            for (const record of options) {
                const abbreviation = record[lookup.abbreviation];
                const name = abbreviation ? record.name + " (" + abbreviation + ")" : record.name;
                select.add(new Option(name, record[lookup.key]));
            }
            select.disabled = false;
            status.hidden = true;
            if (document.activeElement === retry) select.focus();
        } catch {
            if (request.signal.aborted) return;
            select.options[0].text = placeholder;
            status.textContent = "Could not load " + plural + ". Try again.";
            retry.hidden = false;
        }
    }

    for (const [id, lookup] of Object.entries(lookups)) {
        lookup.select = document.getElementById(id);
        lookup.status = document.getElementById(id + "-status");
        lookup.retry = form.querySelector('[data-retry="' + id + '"]');
        lookup.select.setAttribute("aria-describedby", lookup.status.id);
        lookup.retry.addEventListener("click", () => {
            clearError();
            loadOptions(lookup);
        });
    }

    lookups.municipality.select.addEventListener("change", () => loadOptions(lookups.barangay));
    lookups.school.select.addEventListener("change", () => loadOptions(lookups.course));
    loadOptions(lookups.municipality);
    loadOptions(lookups.school);

    const birthDate = document.getElementById("birth-date");
    const today = new Date();
    birthDate.max = [
        today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"), String(today.getDate()).padStart(2, "0")
    ].join("-");

    function showStep(step) {
        currentStep = step;
        clearError();
        steps.forEach((fieldset, index) => { fieldset.hidden = index !== step; });
        markers.forEach((marker, index) => {
            if (index === step) marker.setAttribute("aria-current", "step");
            else marker.removeAttribute("aria-current");
            marker.classList.toggle("is-complete", index < step);
        });
        stepPosition.textContent = "Step " + (step + 1) + " of " + steps.length;
        previousButton.hidden = step === 0;
        submitButton.textContent = step === steps.length - 1 ? "Create account" : "Continue";
        steps[step].querySelector("h2").focus();
    }

    const fieldMessages = {
        name: "Enter your full name.",
        email: "Enter a valid email address.",
        password: "Use at least 8 characters for your password.",
        "birth-date": "Enter a valid birth date that is today or earlier.",
        "year-level": "Choose your year level.",
        gwa: "Enter a grade from 1.00 to 5.00, with up to two decimal places.",
        "family-income": "Enter a non-negative annual income, with up to two decimal places."
    };

    function fieldError(field) {
        const lookup = lookups[field.id];
        if (field.disabled) {
            return lookup.retry.hidden
                ? "Wait for " + lookup.plural + " to load."
                : "Load " + lookup.plural + " before continuing.";
        }
        if (field.id === "name" && !field.value.trim()) return fieldMessages.name;
        if (field.id === "email" && !/^[^@]+@[^@]+\.[^@]+$/.test(field.value.trim())) return fieldMessages.email;
        if (field.id === "password" && field.value.length < 8) return fieldMessages.password;
        if (!field.validity.valid) return lookup ? "Choose your " + lookup.label + "." : fieldMessages[field.id];
        return "";
    }

    function validateStep(step) {
        for (const field of steps[step].querySelectorAll("input, select")) {
            const message = fieldError(field);
            if (message) {
                if (step !== currentStep) showStep(step);
                showError(message, field);
                return false;
            }
        }
        return true;
    }

    previousButton.addEventListener("click", () => showStep(currentStep - 1));
    form.addEventListener("input", event => {
        if (event.target === invalidField) clearError();
    });
    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (submitting) return;
        const lastStep = steps.length - 1;
        if (currentStep < lastStep) {
            if (validateStep(currentStep)) showStep(currentStep + 1);
            return;
        }
        if (!steps.every((_, index) => validateStep(index))) return;
        clearError();

        const values = Object.fromEntries(new FormData(form));
        values.name = values.name.trim();
        values.email = values.email.trim();
        submitting = true;
        submitButton.disabled = true;
        previousButton.disabled = true;
        submitButton.textContent = "Creating account…";
        let registered = false;
        try {
            const response = await fetch("/SCHOOlar/api/auth/register.php", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(values)
            });
            const data = await response.json();
            if (response.status === 409) {
                showStep(0);
                showError("An account with this email already exists. Sign in or use a different email address.", form.elements.email);
                return;
            }
            if (!response.ok || data.success !== true) {
                showError(data.error || "Could not create your account. Try again.");
                return;
            }
            registered = true;
            window.location.href = "/dashboard";
        } catch {
            showError("Could not reach the server. Try again.");
        } finally {
            if (!registered) {
                submitting = false;
                submitButton.disabled = false;
                previousButton.disabled = false;
                submitButton.textContent = currentStep === lastStep ? "Create account" : "Continue";
            }
        }
    });
})();
