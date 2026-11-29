(() => {
    const name = document.getElementById("name");
    const photo = document.getElementById("dashboard-photo");
    const initials = document.getElementById("dashboard-initials");
    const sidebarName = document.getElementById("sidebar-profile-name");
    const sidebarPhoto = document.getElementById("sidebar-profile-photo");
    const sidebarFallback = document.getElementById("sidebar-profile-fallback");
    const scholarshipsList = document.getElementById("dashboard-scholarships");
    const status = scholarshipsList.querySelector('[role="status"] p');

    async function loadProfile() {
        try {
            const profile = await apiRequest("/user/profile.php");
            const fullName = profile.name?.trim();
            if (fullName) {
                name.textContent = fullName;
                sidebarName.textContent = fullName;
            }
            if (profile.has_photo) {
                try {
                    const response = await fetch(API_BASE + "/user/profile-photo.php?v=" + Date.now(), {
                        credentials: "same-origin",
                        cache: "no-store"
                    });
                    if (!response.ok) throw new Error("Profile photo unavailable");

                    const photoUrl = URL.createObjectURL(await response.blob());
                    const images = [photo, sidebarPhoto];
                    const fallbacks = [initials, sidebarFallback];
                    images.forEach((image, index) => {
                        image.addEventListener("load", () => {
                            image.hidden = false;
                            fallbacks[index].hidden = true;
                        }, { once: true });
                        image.addEventListener("error", () => {
                            image.hidden = true;
                            fallbacks[index].hidden = false;
                        }, { once: true });
                        image.src = photoUrl;
                    });
                } catch (error) {
                    console.log("Could not load dashboard profile photo:", error.message);
                }
            }
        } catch (error) {
            console.log("Could not load dashboard profile:", error.message);
        }
    }

    function createDashboardCard(scholarship, index) {
        const card = createScholarshipCard(scholarship);
        if (index > 0) card.classList.add("dashboard-extra-card");

        const [provider, location, deadline, availability] = card.querySelectorAll("p");
        provider.classList.add("dashboard-scholarship-provider");
        location.classList.add("dashboard-scholarship-location");
        deadline.classList.add("dashboard-scholarship-deadline");
        availability.classList.add("dashboard-scholarship-status");

        const icon = document.createElement("img");
        icon.className = "dashboard-mobile-only dashboard-scholarship-icon";
        icon.src = "/SCHOOlar/icons/icons8-scholarship-30.png";
        icon.alt = "";

        const link = document.createElement("a");
        link.className = "dashboard-mobile-only dashboard-card-link";
        link.href = "/scholarships/" + encodeURIComponent(scholarship.id);
        link.setAttribute("aria-label", "View " + scholarship.name);
        link.addEventListener("click", event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
                event.stopPropagation();
                return;
            }
            // Let the shared card handler record the view and open this scholarship.
            event.preventDefault();
        });

        card.append(icon, link);
        return card;
    }

    async function loadScholarships() {
        try {
            const scholarships = await getScholarships(false);
            if (scholarships.length === 0) {
                status.textContent = "No available scholarships right now.";
                return;
            }

            scholarshipsList.classList.toggle("has-single-scholarship", scholarships.length === 1);
            const cards = scholarships.slice(0, 3).map(createDashboardCard);
            scholarshipsList.replaceChildren(...cards);
        } catch (error) {
            status.textContent = "Could not load scholarships. Refresh to try again.";
            console.log("Could not load dashboard scholarships:", error.message);
        } finally {
            status.parentElement.classList.remove("is-loading");
        }
    }

    loadProfile();
    loadScholarships();
})();
