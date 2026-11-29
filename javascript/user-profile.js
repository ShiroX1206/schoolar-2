// This file controls the User Profile page.
// Profile information is now loaded from and saved to MySQL.

const profileForm = document.getElementById("profile-form");
const editButton = document.getElementById("edit-btn");
const saveButton = document.getElementById("save-btn");
const municipalityDropdown = document.getElementById("municipality");
const barangayDropdown = document.getElementById("barangay");
const schoolDropdown = document.getElementById("school");
const courseDropdown = document.getElementById("course");
const birthDateInput = document.getElementById("birth-date");
const ageInput = document.getElementById("age");
const photo = document.getElementById("profile-photo");
const photoInput = document.getElementById("photo-input");
const choosePhotoButton = document.getElementById("choose-photo");
const removePhotoButton = document.getElementById("remove-photo");
const photoStatus = document.getElementById("photo-status");
const photoPath = "/user/profile-photo.php";
const photoPlaceholder = "/SCHOOlar/icons/icons8-profile-30.png";
let currentProfile = null;
let isEditing = false;

function calculateAge(birthDateValue) {
    if (!birthDateValue) {
        return "";
    }

    const birthDate = new Date(birthDateValue + "T00:00:00");

    if (isNaN(birthDate.getTime())) {
        return "";
    }

    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDifference = today.getMonth() - birthDate.getMonth();

    if (monthDifference < 0 || (monthDifference === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }

    return age >= 0 ? age : "";
}

function updateAgeFromBirthDate() {
    ageInput.value = calculateAge(birthDateInput.value);
}

function syncDependentDropdowns() {
    if (!isEditing) {
        courseDropdown.disabled = true;
        barangayDropdown.disabled = true;
        return;
    }

    courseDropdown.disabled = schoolDropdown.value === "";
    barangayDropdown.disabled = municipalityDropdown.value === "";
}

function setProfileFieldsDisabled(disabled) {
    isEditing = !disabled;

    const fields = profileForm.querySelectorAll(".user-info input, .user-info select");

    for (let i = 0; i < fields.length; i++) {
        fields[i].disabled = disabled;
    }

    // Age is always calculated from the birth date, never typed by hand.
    ageInput.disabled = true;

    if (!disabled) {
        syncDependentDropdowns();
    }

    editButton.disabled = !disabled;
    saveButton.disabled = disabled;
}

function showProfilePhoto(hasPhoto) {
    photo.classList.toggle("profile-photo-placeholder", !hasPhoto);
    photo.alt = hasPhoto ? "Your profile photo" : "";
    photo.src = hasPhoto ? API_BASE + photoPath + "?v=" + Date.now() : photoPlaceholder;
    choosePhotoButton.textContent = hasPhoto ? "Change photo" : "Add photo";
    removePhotoButton.hidden = !hasPhoto;
}

async function prepareProfilePhoto(file) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
        throw new Error("Choose a JPG, PNG or WebP image up to 8 MB.");
    }

    let bitmap;
    try {
        bitmap = await createImageBitmap(file);
    } catch {
        throw new Error("This photo could not be opened. Choose another image.");
    }

    try {
        const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext("2d", { alpha: false });
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const image = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
        if (!image) throw new Error("Could not prepare this photo.");
        return image;
    } finally {
        bitmap.close();
    }
}

async function changeProfilePhoto(file) {
    const adding = Boolean(file);
    choosePhotoButton.disabled = true;
    removePhotoButton.disabled = true;
    photoStatus.textContent = adding ? "Saving photo…" : "Removing photo…";
    try {
        const options = adding ? {
            method: "PUT",
            headers: { "Content-Type": "image/jpeg" },
            body: await prepareProfilePhoto(file)
        } : { method: "DELETE" };
        await apiRequest(photoPath, options);
        showProfilePhoto(adding);
        if (!adding) {
            choosePhotoButton.disabled = false;
            choosePhotoButton.focus();
        }
        photoStatus.textContent = adding ? "Profile photo saved." : "Profile photo removed.";
    } catch (error) {
        photoStatus.textContent = error.message || "Could not update your photo. Try again.";
    } finally {
        choosePhotoButton.disabled = false;
        removePhotoButton.disabled = false;
    }
}

photo.addEventListener("error", () => {
    if (photo.classList.contains("profile-photo-placeholder")) return;
    photo.classList.add("profile-photo-placeholder");
    photo.alt = "";
    photo.src = photoPlaceholder;
});
choosePhotoButton.addEventListener("click", () => photoInput.click());
photoInput.addEventListener("change", () => {
    const file = photoInput.files[0];
    photoInput.value = "";
    if (file) changeProfilePhoto(file);
});
removePhotoButton.addEventListener("click", () => changeProfilePhoto(null));

async function loadSchools() {
    schoolDropdown.innerHTML = '<option value="">Select School</option>';

    try {
        const schools = await apiRequest("/reference.php?type=schools");

        for (let i = 0; i < schools.length; i++) {
            const option = document.createElement("option");
            option.value = schools[i].id;
            option.textContent = schools[i].name + " (" + (schools[i].acronym || "") + ")";
            schoolDropdown.appendChild(option);
        }
    } catch (error) {
        console.log("Could not load schools from the database.");
    }
}

async function loadCourses(schoolId, selectedCourse) {
    courseDropdown.innerHTML = '<option value="">Select Course</option>';

    if (schoolId === "") {
        courseDropdown.disabled = true;
        return;
    }

    try {
        const courses = await apiRequest("/reference.php?type=courses&school_id=" + encodeURIComponent(schoolId));

        for (let i = 0; i < courses.length; i++) {
            const option = document.createElement("option");
            option.value = courses[i].id;
            option.textContent = (courses[i].code || "") + " - " + courses[i].name;
            courseDropdown.appendChild(option);
        }

        courseDropdown.value = selectedCourse || "";
    } catch (error) {
        console.log("Could not load courses from the database.");
    }

    syncDependentDropdowns();
}

async function loadMunicipalities() {
    municipalityDropdown.innerHTML = '<option value="">Select Municipality / City</option>';

    try {
        const response = await fetch("https://psgc.cloud/api/cities-municipalities");
        const cityList = await response.json();

        cityList.sort(function (cityA, cityB) {
            return cityA.name.localeCompare(cityB.name);
        });

        for (let i = 0; i < cityList.length; i++) {
            const option = document.createElement("option");
            option.value = cityList[i].code;
            option.textContent = cityList[i].name;
            municipalityDropdown.appendChild(option);
        }
    } catch (error) {
        console.log("Could not load municipalities.");
    }
}

async function loadBarangays(cityCode, selectedBarangay) {
    barangayDropdown.innerHTML = '<option value="">Select Barangay</option>';

    if (cityCode === "") {
        barangayDropdown.disabled = true;
        return;
    }

    try {
        const url = "https://psgc.cloud/api/cities-municipalities/" + cityCode + "/barangays";
        const response = await fetch(url);
        const barangayList = await response.json();

        barangayList.sort(function (barangayA, barangayB) {
            return barangayA.name.localeCompare(barangayB.name);
        });

        for (let i = 0; i < barangayList.length; i++) {
            const option = document.createElement("option");
            option.value = barangayList[i].code;
            option.textContent = barangayList[i].name;
            barangayDropdown.appendChild(option);
        }

        barangayDropdown.value = selectedBarangay || "";
    } catch (error) {
        console.log("Could not load barangays.");
    }

    syncDependentDropdowns();
}

async function displayProfile(profile) {
    currentProfile = profile;

    document.getElementById("profile-name").textContent = profile.name;
    document.getElementById("name").value = profile.name || "";
    birthDateInput.value = profile.birth_date || "";
    ageInput.value = profile.age === null ? "" : profile.age;
    document.getElementById("year").value = profile.year || "";
    document.getElementById("gpa").value = profile.gwa || "";
    document.getElementById("income").value = profile.income || "";

    municipalityDropdown.value = profile.municipality || "";
    schoolDropdown.value = profile.school || "";

    await loadCourses(profile.school || "", profile.course || "");
    await loadBarangays(profile.municipality || "", profile.barangay || "");
}

editButton.addEventListener("click", function () {
    setProfileFieldsDisabled(false);
});

birthDateInput.addEventListener("change", function () {
    updateAgeFromBirthDate();
});

schoolDropdown.addEventListener("change", async function () {
    await loadCourses(schoolDropdown.value, "");
});

municipalityDropdown.addEventListener("change", async function () {
    await loadBarangays(municipalityDropdown.value, "");
});

profileForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const profile = {
        name: document.getElementById("name").value.trim(),
        birth_date: birthDateInput.value,
        municipality_code: municipalityDropdown.value,
        barangay_code: barangayDropdown.value,
        school_id: schoolDropdown.value,
        course_id: courseDropdown.value,
        year_level: document.getElementById("year").value,
        gwa: document.getElementById("gpa").value,
        annual_family_income: document.getElementById("income").value
    };

    if (profile.name === "") {
        alert("Please enter your name.");
        return;
    }

    if (profile.birth_date === "") {
        alert("Please enter your birth date.");
        return;
    }

    try {
        const data = await apiRequest("/user/profile.php", {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(profile)
        });

        await displayProfile(data.profile);
        setProfileFieldsDisabled(true);
        alert("Profile saved successfully.");
    } catch (error) {
        alert(error.message);
    }
});

async function startProfilePage() {
    try {
        await Promise.all([loadSchools(), loadMunicipalities()]);

        const profile = await apiRequest("/user/profile.php");
        showProfilePhoto(profile.has_photo);
        choosePhotoButton.disabled = false;
        await displayProfile(profile);
        setProfileFieldsDisabled(true);
    } catch (error) {
        console.log("Could not load profile:", error.message);
    }
}

startProfilePage();
