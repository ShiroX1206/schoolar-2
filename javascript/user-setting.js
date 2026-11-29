// This file controls the Settings page.

const helpLink = document.getElementById("help-support-link");
const settingsUserName = document.getElementById("user-name");
const settingsPhoto = document.getElementById("settings-photo");

async function loadSettingsProfile() {
    if (settingsUserName === null) {
        return;
    }

    try {
        const profile = await apiRequest("/user/profile.php");
        settingsUserName.textContent = profile.name;
        if (profile.has_photo && settingsPhoto) {
            settingsPhoto.classList.remove("avatar-placeholder");
            settingsPhoto.addEventListener("error", () => {
                settingsPhoto.classList.add("avatar-placeholder");
                settingsPhoto.src = "/SCHOOlar/icons/icons8-profile-30.png";
            }, { once: true });
            settingsPhoto.src = API_BASE + "/user/profile-photo.php?v=" + Date.now();
        }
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
