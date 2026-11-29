// This file controls the Settings page.

const helpLink = document.getElementById("help-support-link");
const settingsUserName = document.getElementById("user-name");

async function loadSettingsProfile() {
    if (settingsUserName === null) {
        return;
    }

    try {
        const profile = await apiRequest("/user/profile.php");
        settingsUserName.textContent = profile.name;
    } catch (error) {
        settingsUserName.textContent = "Student";
        console.log("Could not load the profile name.");
    }
}

if (helpLink !== null) {
    helpLink.addEventListener("click", function (event) {
        event.preventDefault();
        alert("For help, please contact your SCHOOlar administrator.");
    });
}

loadSettingsProfile();
