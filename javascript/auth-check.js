// This file protects Admin and User pages.
// It also handles the Logout links.

async function checkPageAccess() {
    const path = window.location.pathname;
    let requiredRole = "";

    if (path.indexOf("/Admin/") !== -1 || /^\/admin(?:\/scholarships)?\/?$/.test(path)) {
        requiredRole = "admin";
    }

    if (path.indexOf("/User/") !== -1 ||
        /^\/(?:dashboard|profile|search|nearby|saved|notifications|settings|(?:eligibility|scholarships)(?:\/\d+)?)\/?$/.test(path)) {
        requiredRole = "user";
    }

    if (requiredRole === "") {
        return;
    }

    try {
        const response = await fetch("/SCHOOlar/api/auth/me.php");
        const data = await response.json();

        if (!response.ok || data.role !== requiredRole) {
            window.schoolarNavigation?.start();
            if (requiredRole === "admin") {
                window.location.href = "/admin/sign-in";
            } else {
                window.location.href = "/login";
            }
            return;
        }

        document.querySelectorAll(".logout-link").forEach(function (link) {
            link.addEventListener("click", async function (event) {
                event.preventDefault();
                window.schoolarNavigation?.start();

                try {
                    await fetch("/SCHOOlar/api/auth/logout.php", {
                        method: "POST"
                    });
                } catch (error) {
                    console.log("Logout request failed.");
                }

                // Local XAMPP serves the app from /SCHOOlar; the deployed
                // site serves its home page at the domain root.
                window.location.href = /^\/schoolar\//i.test(window.location.pathname)
                    ? "/SCHOOlar/index.html"
                    : "/";
            });
        });
    } catch (error) {
        window.schoolarNavigation?.start();
        if (requiredRole === "admin") {
            window.location.href = "/admin/sign-in";
        } else {
            window.location.href = "/login";
        }
    }
}

checkPageAccess();
