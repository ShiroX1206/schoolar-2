if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("/service-worker.js", { updateViaCache: "none" })
        .catch(error => console.warn("Schoolar offline support could not start.", error));
}

(() => {
    const progress = document.createElement("div");
    progress.className = "schoolar-navigation-progress";
    progress.setAttribute("aria-hidden", "true");
    document.body.append(progress);

    let progressTimer;
    const start = () => {
        if (progressTimer) window.clearTimeout(progressTimer);
        progressTimer = window.setTimeout(() => {
            progressTimer = undefined;
            document.documentElement.classList.add("schoolar-navigation-pending");
        }, 120);
    };
    window.schoolarNavigation = { start };
    window.addEventListener("pageshow", () => {
        window.clearTimeout(progressTimer);
        progressTimer = undefined;
        document.documentElement.classList.remove("schoolar-navigation-pending");
    });

    document.addEventListener("click", event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
            event.shiftKey || event.altKey) return;

        const link = event.target.closest("a[href]");
        if (!link || link.hasAttribute("download") ||
            (link.target && link.target.toLowerCase() !== "_self")) return;

        const destination = new URL(link.href, window.location.href);
        if (destination.origin !== window.location.origin ||
            (destination.pathname === window.location.pathname &&
                destination.search === window.location.search)) return;

        start();
    });
})();
