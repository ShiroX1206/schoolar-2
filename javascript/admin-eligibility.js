(() => {
    const endpoint = "/admin/eligibility-results.php";
    const byId = (id) => document.getElementById(id);
    const filter = byId("activity-scholarship");
    const feedback = byId("activity-feedback");
    const message = byId("activity-message");
    const retry = byId("activity-retry");
    const results = byId("activity-results");
    const list = byId("activity-list");
    const pager = byId("activity-pagination");
    const previous = byId("activity-previous");
    const next = byId("activity-next");
    const announcement = byId("activity-announcement");
    const dialog = byId("eligibility-dialog");
    const breakdownMessage = byId("breakdown-message");
    const breakdownRetry = byId("breakdown-retry");
    const breakdownData = byId("breakdown-data");
    const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

    const outcomes = {
        eligible: ["Meets criteria", "positive", "check"],
        not_eligible: ["Criteria not met", "negative", "x"],
        incomplete: ["Incomplete profile", "warning", "clock"],
        criteria_unavailable: ["Needs confirmation", "neutral", "info"]
    };
    const ruleStatuses = {
        met: ["Met", "positive", "check"],
        not_met: ["Not met", "negative", "x"],
        missing: ["Missing", "warning", "clock"],
        needs_review: ["Needs confirmation", "neutral", "info"]
    };

    let currentPage = 1;
    let requestedPage = 1;
    let listRequest;
    let detailRequest;
    let selectedResult;
    let dialogOpener;

    function createFromTemplate(id) {
        return byId(id).content.firstElementChild.cloneNode(true);
    }

    function statusBadge(status) {
        const [label, tone, icon] = status || outcomes.criteria_unavailable;
        const badge = createFromTemplate("eligibility-status-template");
        badge.dataset.tone = tone;
        badge.querySelector("use").setAttribute("href", "#admin-icon-" + icon);
        badge.querySelector("span").textContent = label;
        return badge;
    }

    function renderTime(element, checkedAt) {
        const time = new Date(checkedAt);
        const valid = checkedAt && !Number.isNaN(time.getTime());
        element.textContent = valid ? dateFormat.format(time) : "Time unavailable";
        if (valid) {
            element.dateTime = time.toISOString();
        } else {
            element.removeAttribute("datetime");
        }
    }

    function activityRow(item) {
        const row = createFromTemplate("activity-row-template");
        row.querySelector("[data-student]").textContent = item.student_name;
        row.querySelector("[data-scholarship]").textContent = item.scholarship_name;
        row.querySelector("[data-status]").append(statusBadge(outcomes[item.status]));
        const count = row.querySelector("[data-count]");
        count.hidden = !(item.total_checks > 0);
        count.textContent = `${item.met_checks} of ${item.total_checks} met`;
        renderTime(row.querySelector("[data-time]"), item.checked_at);
        const button = row.querySelector("button");
        button.setAttribute("aria-label", `View breakdown for ${item.student_name}, ${item.scholarship_name}`);
        button.addEventListener("click", () => openBreakdown(item, button));
        return row;
    }

    function setFeedback(text, failure = false) {
        feedback.hidden = !text;
        feedback.toggleAttribute("data-error", failure);
        feedback.querySelector("use").setAttribute("href", failure ? "#admin-icon-info" : "#admin-icon-report");
        message.textContent = text;
        retry.hidden = !failure;
    }

    async function loadActivity(page, focusPageButton) {
        listRequest?.abort();
        const controller = new AbortController();
        listRequest = controller;
        requestedPage = page;
        const selectedScholarship = filter.value;

        setFeedback("Loading eligibility activity…");
        announcement.textContent = "";
        results.hidden = true;
        pager.hidden = true;

        const query = new URLSearchParams({ page: String(page) });
        if (selectedScholarship) {
            query.set("scholarship", selectedScholarship);
        }

        try {
            const data = await apiRequest(`${endpoint}?${query}`, { signal: controller.signal });
            if (controller.signal.aborted) return;

            filter.replaceChildren(
                new Option("All scholarships", ""),
                ...data.scholarships.map(({ id, name }) => new Option(name, String(id)))
            );
            filter.value = selectedScholarship;
            if (filter.selectedIndex < 0) {
                filter.value = "";
                loadActivity(1);
                return;
            }
            filter.disabled = false;
            currentPage = Number(data.page);

            list.replaceChildren(...data.items.map(activityRow));
            results.hidden = data.items.length === 0;
            setFeedback(data.items.length ? "" : "No saved eligibility checks yet.");
            if (data.items.length) {
                announcement.textContent = `Page ${currentPage}. ${data.items.length} ${data.items.length === 1 ? "check" : "checks"} shown.`;
            }

            pager.hidden = currentPage <= 1 && !data.has_more;
            byId("activity-page").textContent = `Page ${currentPage}`;
            previous.disabled = currentPage <= 1;
            next.disabled = !data.has_more;
            if (focusPageButton) {
                const target = focusPageButton.disabled ? (focusPageButton === next ? previous : next) : focusPageButton;
                (pager.hidden ? filter : target).focus();
            }
        } catch (error) {
            if (controller.signal.aborted) return;
            setFeedback("Eligibility activity could not load.", true);
            if (focusPageButton) retry.focus();
        }
    }

    function breakdownRow(check) {
        const row = createFromTemplate("breakdown-row-template");
        row.querySelector("h4").textContent = check.label;
        row.querySelector("[data-status]").append(statusBadge(ruleStatuses[check.status]));
        row.querySelector("[data-profile]").textContent = check.profile;
        row.querySelector("[data-requirement]").textContent = check.requirement;
        const detail = row.querySelector("[data-detail]");
        detail.textContent = check.detail;
        detail.hidden = !check.detail;
        return row;
    }

    async function loadBreakdown(id) {
        detailRequest?.abort();
        const controller = new AbortController();
        detailRequest = controller;
        breakdownMessage.classList.remove("dashboard-sr-only");
        breakdownMessage.textContent = "Loading eligibility breakdown…";
        breakdownRetry.hidden = true;
        breakdownData.hidden = true;

        try {
            const result = await apiRequest(`${endpoint}?result=${encodeURIComponent(id)}`, { signal: controller.signal });
            if (controller.signal.aborted) return;

            byId("breakdown-scholarship").textContent = result.scholarship_name;
            byId("breakdown-student").textContent = result.student_name;
            renderTime(byId("breakdown-time"), result.checked_at);
            byId("breakdown-status").replaceChildren(statusBadge(outcomes[result.status]));
            byId("breakdown-list").replaceChildren(...result.checks.map(breakdownRow));
            byId("breakdown-empty").hidden = result.checks.length > 0;
            breakdownData.hidden = false;
            breakdownMessage.textContent = "Eligibility breakdown loaded.";
            breakdownMessage.classList.add("dashboard-sr-only");
        } catch (error) {
            if (controller.signal.aborted) return;
            breakdownMessage.textContent = "This eligibility breakdown could not load.";
            breakdownRetry.hidden = false;
        }
    }

    function openBreakdown(item, opener) {
        selectedResult = item.id;
        dialogOpener = opener;
        byId("breakdown-scholarship").textContent = item.scholarship_name;
        dialog.showModal();
        loadBreakdown(selectedResult);
    }

    filter.addEventListener("change", () => loadActivity(1));
    retry.addEventListener("click", () => loadActivity(requestedPage, previous));
    previous.addEventListener("click", () => loadActivity(currentPage - 1, previous));
    next.addEventListener("click", () => loadActivity(currentPage + 1, next));
    breakdownRetry.addEventListener("click", () => loadBreakdown(selectedResult));
    dialog.addEventListener("close", () => {
        detailRequest?.abort();
        if (dialogOpener?.isConnected) dialogOpener.focus();
        else filter.focus();
    });
    loadActivity(1);
})();
