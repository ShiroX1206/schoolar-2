// This file controls the User Dashboard.

const dashboardName = document.getElementById("name");
const dashboardCard = document.querySelector(".scholarship-card");

async function loadUserDashboard() {
    try {
        const profile = await apiRequest("/user/profile.php");
        const scholarships = await getScholarships(false);

        dashboardName.textContent = profile.name;

        if (scholarships.length === 0) {
            dashboardCard.textContent = "No available scholarships right now.";
            return;
        }

        const newCard = createScholarshipCard(scholarships[0]);
        dashboardCard.replaceWith(newCard);
    } catch (error) {
        console.log("Could not load dashboard:", error.message);
    }
}

loadUserDashboard();
