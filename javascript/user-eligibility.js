(() => {
    const cleanPath = window.location.pathname.match(/^\/eligibility\/(\d+)\/?$/);
    const scholarshipId = cleanPath ? cleanPath[1] : new URLSearchParams(window.location.search).get("id");
    const checkerPath = "/user/eligibility.php" +
        (scholarshipId ? "?id=" + encodeURIComponent(scholarshipId) : "");

    const byId = (id) => document.getElementById(id);
    const loadFeedback = byId("loadFeedback");
    const loadMessage = byId("loadMessage");
    const retryButton = byId("retryButton");
    const checkerContent = byId("checkerContent");
    const checkButton = byId("checkButton");
    const checkFeedback = byId("checkFeedback");
    const checkDialog = byId("checkDialog");
    const dialogClose = byId("dialogClose");
    const dialogDetails = byId("dialogDetails");
    const dialogRetry = byId("dialogRetry");
    const dialogPhoto = byId("dialogPhoto");
    const dialogPhotoFallback = byId("dialogPhotoFallback");
    const dialogOutcome = byId("dialogOutcome");
    const resultArea = byId("resultArea");
    const resultDetails = byId("resultDetails");
    const detailsButton = byId("detailsButton");
    const profileFields = byId("profileFields");
    const profileTemplate = byId("profileFieldTemplate");
    const checkTemplate = byId("checkTemplate");
    const checksList = byId("checksList");

    const currency = new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    });
    const averages = new Intl.NumberFormat("en-PH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
    const summaries = {
        eligible: {
            title: "Congratulations, you’re highly eligible!",
            description: "Your saved profile meets every requirement checked here. The scholarship provider confirms final eligibility.",
            icon: "icon-check"
        },
        not_eligible: {
            title: "Sorry, you don’t meet all requirements",
            description: "One or more requirements do not match your saved profile.",
            icon: "icon-cross"
        },
        incomplete: {
            title: "Complete your profile to check eligibility",
            description: "Some required details are missing. View the result to see what to update in your profile.",
            icon: "icon-info"
        },
        criteria_unavailable: {
            title: "Eligibility can’t be confirmed yet",
            description: "Review the scholarship requirements and confirm them with the provider.",
            icon: "icon-info"
        }
    };
    const rowStatuses = {
        met: { label: "Met", icon: "icon-check" },
        not_met: { label: "Not met", icon: "icon-cross" },
        missing: { label: "Missing from profile", icon: "icon-info" },
        needs_review: { label: "Needs confirmation", icon: "icon-info" }
    };

    let checking = false;

    function formatNumber(value, format) {
        return value !== null && value !== "" && value !== undefined && Number.isFinite(Number(value))
            ? format(Number(value))
            : "";
    }

    function renderProfile(profile) {
        const address = profile.barangay && profile.municipality
            ? "Barangay and municipality saved"
            : profile.barangay ? "Barangay saved" : profile.municipality ? "Municipality saved" : "";
        const fields = [
            { label: "School", value: profile.school },
            { label: "Course", value: profile.course },
            { label: "Year level", value: profile.year },
            { label: "Age", value: formatNumber(profile.age, (age) => age + " years") },
            { label: "GWA", value: formatNumber(profile.gwa, (gwa) => averages.format(gwa)) },
            { label: "Annual family income", value: formatNumber(profile.income, (income) => currency.format(income)) },
            { label: "Saved address", value: address, wide: true }
        ];
        profileFields.replaceChildren(...fields.map(({ label, value, wide }) => {
            const field = profileTemplate.content.firstElementChild.cloneNode(true);
            field.querySelector("dt").textContent = label;
            const description = field.querySelector("dd");
            description.textContent = value || "Not saved";
            description.toggleAttribute("data-missing", !value);
            field.classList.toggle("profile-wide", Boolean(wide));
            return field;
        }));
    }

    function setDetailsOpen(open, restoreFocus = false) {
        detailsButton.setAttribute("aria-expanded", String(open));
        detailsButton.querySelector("span").textContent = open ? "Hide eligibility result" : "View eligibility result";
        resultDetails.hidden = !open;
        if (open) {
            byId("detailsHeading").focus();
        } else if (restoreFocus) {
            detailsButton.focus();
        }
    }

    function renderResult(result, requirements) {
        const summary = summaries[result.status] || summaries.criteria_unavailable;
        resultArea.hidden = false;
        const resultSummary = byId("resultSummary");
        resultSummary.dataset.tone = result.status;
        resultSummary.querySelector("use").setAttribute("href", "#" + summary.icon);
        byId("resultTitle").textContent = summary.title;
        byId("resultDescription").textContent = summary.description;

        const checks = result.checks;
        const metCount = checks.filter((check) => check.status === "met").length;
        byId("detailsCount").textContent = checks.length
            ? metCount + " of " + checks.length + " requirements met"
            : "";
        byId("emptyChecks").hidden = checks.length > 0;
        checksList.replaceChildren(...checks.map((check) => {
            const row = checkTemplate.content.firstElementChild.cloneNode(true);
            const status = rowStatuses[check.status] || rowStatuses.needs_review;
            const badge = row.querySelector(".check-status");
            badge.dataset.tone = check.status;
            badge.querySelector("use").setAttribute("href", "#" + status.icon);
            badge.querySelector("span").textContent = status.label;
            row.querySelector("h3").textContent = check.label;
            row.querySelector("[data-profile]").textContent = check.profile;
            row.querySelector("[data-requirement]").textContent = check.requirement;
            const detail = row.querySelector(".check-detail");
            detail.textContent = check.detail;
            detail.hidden = !check.detail;
            return row;
        }));

        byId("manualRequirements").hidden = requirements.length === 0;
        byId("manualList").replaceChildren(...requirements.map((requirement) => {
            const item = document.createElement("li");
            item.textContent = requirement;
            return item;
        }));
    }

    function setScholarshipLink(id) {
        if (id) {
            byId("backLink").href = "/scholarships/" + encodeURIComponent(id);
            byId("backLabel").textContent = "Back to scholarship";
        }
    }

    function setPhotoVisible(visible) {
        dialogPhoto.hidden = !visible;
        dialogPhotoFallback.toggleAttribute("hidden", visible);
    }

    function renderChecker(data) {
        byId("scholarshipName").textContent = data.scholarship.name;
        const provider = byId("scholarshipProvider");
        provider.textContent = data.scholarship.provider || "";
        provider.hidden = !data.scholarship.provider;
        setScholarshipLink(data.scholarship.id);
        renderProfile(data.profile);
        const studentName = byId("dialogStudentName");
        studentName.textContent = data.profile.name || "";
        studentName.hidden = !data.profile.name;
        if (data.profile.has_photo) {
            if (!dialogPhoto.hasAttribute("src")) {
                dialogPhoto.src = "/SCHOOlar/api/user/profile-photo.php?v=" + Date.now();
            }
        } else {
            dialogPhoto.removeAttribute("src");
            setPhotoVisible(false);
        }
        checkerContent.hidden = false;
    }

    function requestErrorMessage(error) {
        return error instanceof SyntaxError || error instanceof TypeError
            ? "We couldn’t load eligibility. Check your connection and try again."
            : error.message || "We couldn’t load eligibility. Please try again.";
    }

    async function loadChecker() {
        retryButton.disabled = true;
        retryButton.hidden = true;
        loadFeedback.removeAttribute("data-error");
        loadFeedback.hidden = false;
        loadMessage.textContent = "Loading your profile and scholarship…";

        try {
            renderChecker(await apiRequest(checkerPath));
            loadFeedback.hidden = true;
        } catch (error) {
            loadFeedback.setAttribute("data-error", "");
            loadMessage.textContent = requestErrorMessage(error);
            retryButton.hidden = false;
        } finally {
            retryButton.disabled = false;
        }
    }

    function updateDialog(state, summary, tone = "") {
        checkDialog.dataset.state = state;
        checkDialog.dataset.tone = tone;
        byId("dialogTitle").textContent = summary.title;
        byId("dialogDescription").textContent = summary.description;
        dialogDetails.hidden = state !== "result";
        dialogRetry.hidden = state !== "error";
        dialogOutcome.hidden = !summary.icon;
        if (summary.icon) {
            dialogOutcome.querySelector("use").setAttribute("href", "#" + summary.icon);
        }
    }

    async function checkEligibility() {
        if (checking) {
            return;
        }
        checking = true;
        checkButton.disabled = true;
        checkButton.querySelector("span").textContent = "Checking eligibility…";
        checkFeedback.hidden = true;
        setDetailsOpen(false);
        resultArea.hidden = true;

        updateDialog("checking", {
            title: "Checking eligibility…",
            description: "Comparing your saved profile with the scholarship requirements."
        });
        if (checkDialog.open) {
            dialogClose.focus();
        } else if (typeof checkDialog.showModal === "function") {
            checkDialog.returnValue = "";
            checkDialog.showModal();
        }
        const started = performance.now();

        try {
            const data = await apiRequest(checkerPath, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: "{}"
            });
            const remaining = 520 - (performance.now() - started);
            if (checkDialog.open && remaining > 0 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                await new Promise((resolve) => window.setTimeout(resolve, remaining));
            }
            renderChecker(data);
            renderResult(data.result, data.scholarship.requirements);
            if (checkDialog.open) {
                const summary = summaries[data.result.status] || summaries.criteria_unavailable;
                updateDialog("result", summary, data.result.status);
            }
        } catch (error) {
            const description = requestErrorMessage(error);
            checkFeedback.textContent = description;
            checkFeedback.hidden = false;
            if (checkDialog.open) {
                updateDialog("error", { title: "The check couldn’t finish", description, icon: "icon-info" }, "not_eligible");
            }
        } finally {
            checking = false;
            checkButton.querySelector("span").textContent = "Check eligibility";
            checkButton.disabled = false;
        }
    }

    setScholarshipLink(scholarshipId);
    dialogPhoto.addEventListener("load", () => setPhotoVisible(dialogPhoto.hasAttribute("src")));
    dialogPhoto.addEventListener("error", () => {
        dialogPhoto.removeAttribute("src");
        setPhotoVisible(false);
    });
    checkButton.addEventListener("click", checkEligibility);
    retryButton.addEventListener("click", loadChecker);
    dialogRetry.addEventListener("click", checkEligibility);
    dialogClose.addEventListener("click", () => checkDialog.close());
    dialogDetails.addEventListener("click", () => checkDialog.close("details"));
    checkDialog.addEventListener("close", () => {
        if (checkDialog.returnValue === "details") {
            setDetailsOpen(true);
        } else if (checking) {
            byId("assessmentHeading").focus();
        } else {
            checkButton.focus();
        }
    });
    detailsButton.addEventListener("click", () => setDetailsOpen(resultDetails.hidden));
    byId("closeDetailsButton").addEventListener("click", () => setDetailsOpen(false, true));
    loadChecker();
})();
