var isHomeShown = true;
var isCatalogShown = false;
var isAboutUSShown = false;
var isContactShown = false;
var isLoginShown = false;

var isUserLoggedIn = false; // New variable to track login status
var currentUserData = null;
var isDeveloper = false;
var currentSheetMusicId = null;
const DEVELOPER_USERNAME = "Andrii_Gyrya";
const DEVELOPER_PASSWORD = "devpass";

function Home() {
    if (!isHomeShown) {
        document.getElementById("HomeContent").style.display = "block";
        document.getElementById("CatalogContent").style.display = "none";
        document.getElementById("SheetMusicViewer").style.display = "none";
        document.getElementById("AboutUSContent").style.display = "none";
        document.getElementById("ContactContent").style.display = "none";
        document.getElementById("NotificationsContent").style.display = "none";
        document.getElementById("LoginRegContent").style.display = "none";
        document.getElementById("DeveloperContent").style.display = "none";
        document.getElementById("ProfileContent").style.display = "none";
        document.getElementById("HomeMessage").innerText = isUserLoggedIn ? `Welcome back, ${currentUserData.username}! Browse the catalog or upload new sheet music.` : "Browse the catalog, upload sheet music, and enjoy the score library.";
        isHomeShown = true;
        isCatalogShown = false;
        isAboutUSShown = false;
        isContactShown = false;
        isLoginShown = false;
    }
}

function Catalog() {
    document.getElementById("HomeContent").style.display = "none";
    document.getElementById("CatalogContent").style.display = "block";
    document.getElementById("CatalogList").style.display = "block";
    document.getElementById("SheetMusicViewer").style.display = "none";
    document.getElementById("AboutUSContent").style.display = "none";
    document.getElementById("ContactContent").style.display = "none";
    document.getElementById("NotificationsContent").style.display = "none";
    document.getElementById("LoginRegContent").style.display = "none";
    document.getElementById("DeveloperContent").style.display = "none";
    document.getElementById("ProfileContent").style.display = "none";
    isHomeShown = false;
    isCatalogShown = true;
    isAboutUSShown = false;
    isContactShown = false;
    isLoginShown = false;
    renderCatalog();
}

function AboutUS() {
    if (!isAboutUSShown) {
        document.getElementById("HomeContent").style.display = "none";
        document.getElementById("CatalogContent").style.display = "none";
        document.getElementById("AboutUSContent").style.display = "block";
        document.getElementById("ContactContent").style.display = "none";
        document.getElementById("LoginRegContent").style.display = "none";
        document.getElementById("DeveloperContent").style.display = "none";
        isHomeShown = false;
        isCatalogShown = false;
        isAboutUSShown = true;
        isContactShown = false;
        isLoginShown = false;
    }
}

function Contact() {
    if (!isContactShown) {
        document.getElementById("HomeContent").style.display = "none";
        document.getElementById("CatalogContent").style.display = "none";
        document.getElementById("SheetMusicViewer").style.display = "none";
        document.getElementById("AboutUSContent").style.display = "none";
        document.getElementById("ContactContent").style.display = "block";
        document.getElementById("NotificationsContent").style.display = "none";
        document.getElementById("LoginRegContent").style.display = "none";
        document.getElementById("DeveloperContent").style.display = "none";
        document.getElementById("ProfileContent").style.display = "none";
        isHomeShown = false;
        isCatalogShown = false;
        isAboutUSShown = false;
        isContactShown = true;
        isLoginShown = false;
    }
}

function Login() {
    if (!isLoginShown) {
        document.getElementById("HomeContent").style.display = "none";
        document.getElementById("CatalogContent").style.display = "none";
        document.getElementById("SheetMusicViewer").style.display = "none";
        document.getElementById("AboutUSContent").style.display = "none";
        document.getElementById("ContactContent").style.display = "none";
        document.getElementById("NotificationsContent").style.display = "none";
        document.getElementById("DeveloperContent").style.display = "none";
        document.getElementById("ProfileContent").style.display = "none";
        document.getElementById("LoginRegContent").style.display = "block";
        loginFormHTML.style.display = "none";
        registerFormHTML.style.display = "none";
        isHomeShown = false;
        isCatalogShown = false;
        isAboutUSShown = false;
        isContactShown = false;
        isLoginShown = true;
    }
}

function Profile() {
    if (!isUserLoggedIn) {
        alert("Please log in to view and edit your profile.");
        return;
    }

    document.getElementById("HomeContent").style.display = "none";
    document.getElementById("CatalogContent").style.display = "none";
    document.getElementById("SheetMusicViewer").style.display = "none";
    document.getElementById("AboutUSContent").style.display = "none";
    document.getElementById("ContactContent").style.display = "none";
    document.getElementById("NotificationsContent").style.display = "none";
    document.getElementById("DeveloperContent").style.display = "none";
    document.getElementById("LoginRegContent").style.display = "none";
    document.getElementById("ProfileContent").style.display = "block";
    renderProfile();
}

function renderProfile() {
    const profileUsername = document.getElementById("ProfileUsername");
    const profileIP = document.getElementById("ProfileIP");
    const profileLastLogin = document.getElementById("ProfileLastLogin");
    const profileStatus = document.getElementById("ProfileStatus");

    profileUsername.innerText = currentUserData?.username || "Unknown";
    profileIP.innerText = currentUserData?.ip || "Unknown";
    profileLastLogin.innerText = currentUserData?.lastLogin ? new Date(currentUserData.lastLogin).toLocaleString() : "Never";
    document.getElementById("ProfileStatus").innerText = "Update your password or email address below.";
    document.getElementById("profileCurrentPassword").value = "";
    document.getElementById("profileNewPassword").value = "";
    document.getElementById("profileConfirmNewPassword").value = "";
    document.getElementById("profileEmail").value = currentUserData?.email || "";
}

function saveProfileChanges() {
    if (!isUserLoggedIn) {
        alert("Please log in to edit your profile.");
        return;
    }

    const currentPassword = document.getElementById("profileCurrentPassword").value;
    const newPassword = document.getElementById("profileNewPassword").value;
    const confirmNewPassword = document.getElementById("profileConfirmNewPassword").value;
    const newEmail = document.getElementById("profileEmail").value.trim();
    const status = document.getElementById("ProfileStatus");

    if (!currentPassword) {
        status.innerText = "Enter your current password to save changes.";
        return;
    }

    const savedUser = findUser(currentUserData.username);
    if (!savedUser || savedUser.password !== currentPassword) {
        status.innerText = "Current password is incorrect.";
        return;
    }

    if (newPassword || confirmNewPassword) {
        if (newPassword !== confirmNewPassword) {
            status.innerText = "New passwords do not match.";
            return;
        }
        if (newPassword.length < 4) {
            status.innerText = "New password must be at least 4 characters.";
            return;
        }
        savedUser.password = newPassword;
    }

    if (newEmail) {
        if (!/^\S+@\S+\.\S+$/.test(newEmail)) {
            status.innerText = "Please enter a valid email address.";
            return;
        }
        savedUser.email = newEmail;
    }

    saveUserCredentials(savedUser);
    currentUserData = savedUser;
    saveSession();
    renderProfile();
    status.innerText = "Profile updated successfully.";
}

async function SiteLoaded() {
    ensureDeveloperAccount();
    loadUserSession();
    document.getElementById("LoginForm").style.display = "none";
    document.getElementById("RegisterForm").style.display = "none";
    document.getElementById("HomeContent").style.display = "block";
    document.getElementById("CatalogContent").style.display = "none";
    document.getElementById("AboutUSContent").style.display = "none";
    document.getElementById("ContactContent").style.display = "none";
    document.getElementById("DeveloperContent").style.display = "none";
    document.getElementById("ProfileContent").style.display = "none";
    document.getElementById("LoginRegContent").style.display = "none";
    updateAuthNav();
    updateDevNav();
}

function loadUserSession() {
    const savedSession = localStorage.getItem("sessionData");
    if (!savedSession) {
        isUserLoggedIn = false;
        currentUserData = null;
        setProfileVisibility(false);
        isDeveloper = false;
        return;
    }

    try {
        const sessionData = JSON.parse(savedSession);
        if (sessionData?.isUserLoggedIn) {
            isUserLoggedIn = true;
            currentUserData = sessionData?.userData || null;
            setProfileVisibility(true);
            isDeveloper = currentUserData?.username === DEVELOPER_USERNAME;
        } else {
            isUserLoggedIn = false;
            currentUserData = null;
            setProfileVisibility(false);
            isDeveloper = false;
        }
    } catch (error) {
        console.warn("Failed to load user session:", error);
        isUserLoggedIn = false;
        currentUserData = null;
        setProfileVisibility(false);
        isDeveloper = false;
    }
}

function setProfileVisibility(visible) {
    const profileElement = document.getElementById("Profile");
    if (visible) {
        profileElement.style.display = "table-cell";
    } else {
        profileElement.style.display = "none";
    }
}

function updateAuthNav() {
    const loginNav = document.getElementById("LoginReg");
    const logoutNav = document.getElementById("Logout");
    if (isUserLoggedIn) {
        loginNav.style.display = "none";
        logoutNav.style.display = "table-cell";
    } else {
        loginNav.style.display = "table-cell";
        logoutNav.style.display = "none";
    }
}

function updateDevNav() {
    const devNav = document.getElementById("DevPanel");
    if (!devNav) return;
    devNav.style.display = isDeveloper ? "table-cell" : "none";
}

function showDeveloperPanel() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }

    document.getElementById("HomeContent").style.display = "none";
    document.getElementById("CatalogContent").style.display = "none";
    document.getElementById("SheetMusicViewer").style.display = "none";
    document.getElementById("AboutUSContent").style.display = "none";
    document.getElementById("ContactContent").style.display = "none";
    document.getElementById("NotificationsContent").style.display = "none";
    document.getElementById("LoginRegContent").style.display = "none";
    document.getElementById("DeveloperContent").style.display = "block";
    document.getElementById("ProfileContent").style.display = "none";
    isHomeShown = false;
    isCatalogShown = false;
    isAboutUSShown = false;
    isContactShown = false;
    isLoginShown = false;
    document.getElementById("DevOutput").innerText = "Developer mode active. Use the buttons to inspect users.";
}

function ShowNotifications() {
    if (!isUserLoggedIn) {
        alert("Please log in to see notifications.");
        return;
    }

    document.getElementById("HomeContent").style.display = "none";
    document.getElementById("CatalogContent").style.display = "none";
    document.getElementById("SheetMusicViewer").style.display = "none";
    document.getElementById("AboutUSContent").style.display = "none";
    document.getElementById("ContactContent").style.display = "none";
    document.getElementById("DeveloperContent").style.display = "none";
    document.getElementById("LoginRegContent").style.display = "none";
    document.getElementById("NotificationsContent").style.display = "block";
    document.getElementById("ProfileContent").style.display = "none";
    renderNotifications();
}

function renderNotifications() {
    const notificationList = document.getElementById("NotificationList");
    const savedCurrentUser = findUser(currentUserData?.username);
    const notifications = savedCurrentUser?.notifications || [];

    if (!notificationList) {
        return;
    }

    if (notifications.length === 0) {
        notificationList.innerText = "No new notifications.";
        return;
    }

    notificationList.innerHTML = "";
    const ul = document.createElement("ul");
    notifications.slice().reverse().forEach(notification => {
        const li = document.createElement("li");
        li.innerText = `${notification.date}: ${notification.text}`;
        ul.appendChild(li);
    });
    notificationList.appendChild(ul);
}

function getCatalogFilters() {
    return {
        title: document.getElementById("filterTitle").value.trim().toLowerCase(),
        composer: document.getElementById("filterComposer").value.trim().toLowerCase(),
        genre: document.getElementById("filterGenre").value.trim().toLowerCase(),
    };
}

function clearCatalogFilters() {
    document.getElementById("filterTitle").value = "";
    document.getElementById("filterComposer").value = "";
    document.getElementById("filterGenre").value = "";
    renderCatalog();
}

function isItemOwner(item) {
    return isUserLoggedIn && currentUserData?.username && item.uploadedBy === currentUserData.username;
}

function getSheetMusicLibrary() {
    const saved = localStorage.getItem("sheetMusicLibrary");
    if (!saved) {
        return [];
    }

    try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
            return parsed;
        }
    } catch (error) {
        console.warn("Failed to parse sheet music library:", error);
    }
    return [];
}

function saveSheetMusicLibrary(items) {
    localStorage.setItem("sheetMusicLibrary", JSON.stringify(items));
}

function renderCatalog() {
    const catalogList = document.getElementById("CatalogList");
    const status = document.getElementById("UploadStatus");
    catalogList.style.display = "block";
    document.getElementById("SheetMusicViewer").style.display = "none";
    catalogList.innerHTML = "";
    status.innerText = "";

    let items = getSheetMusicLibrary();
    if (items.length === 0) {
        catalogList.innerHTML = "<p>No sheet music uploaded yet. Add the first PDF above.</p>";
        return;
    }

    const filters = getCatalogFilters();
    if (filters.title || filters.composer || filters.genre) {
        items = items.filter(item => {
            const matchesTitle = filters.title ? item.title.toLowerCase().includes(filters.title) : true;
            const matchesComposer = filters.composer ? item.composer.toLowerCase().includes(filters.composer) : true;
            const matchesGenre = filters.genre ? (item.genre || "").toLowerCase().includes(filters.genre) : true;
            return matchesTitle && matchesComposer && matchesGenre;
        });
    }

    if (items.length === 0) {
        catalogList.innerHTML = "<p>No sheet music matches the selected filters.</p>";
        return;
    }

    const table = document.createElement("table");
    table.style.width = "100%";
    table.style.borderCollapse = "collapse";
    const header = document.createElement("tr");
    ["Title", "Composer", "Genre", "Uploaded by", "Rating", "Actions"].forEach(text => {
        const th = document.createElement("th");
        th.innerText = text;
        th.style.border = "1px solid #ddd";
        th.style.padding = "8px";
        header.appendChild(th);
    });
    table.appendChild(header);

    items.forEach(item => {
        const row = document.createElement("tr");
        row.style.border = "1px solid #ddd";
        row.style.padding = "8px";
        const rating = item.ratings?.length > 0 ? (item.ratings.reduce((sum, r) => sum + r.value, 0) / item.ratings.length).toFixed(1) : "--";
        [[item.title, item.composer, item.genre || "Unknown", item.uploadedBy, rating]].flat().forEach(value => {
            const td = document.createElement("td");
            td.innerText = value;
            td.style.border = "1px solid #ddd";
            td.style.padding = "8px";
            row.appendChild(td);
        });
        const actionsTd = document.createElement("td");
        actionsTd.style.border = "1px solid #ddd";
        actionsTd.style.padding = "8px";
        const viewButton = document.createElement("button");
        viewButton.type = "button";
        viewButton.innerText = "Open";
        viewButton.onclick = () => showSheetMusicViewer(item.id);
        actionsTd.appendChild(viewButton);

        if (isItemOwner(item)) {
            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.style.marginLeft = "8px";
            editButton.innerText = "Edit";
            editButton.onclick = () => showSheetMusicViewer(item.id);
            actionsTd.appendChild(editButton);
        }

        row.appendChild(actionsTd);
        table.appendChild(row);
    });

    catalogList.appendChild(table);
}

function addSheetMusic() {
    if (!isUserLoggedIn) {
        alert("Please log in to upload sheet music.");
        return;
    }

    const title = document.getElementById("sheetTitle").value.trim();
    const composer = document.getElementById("sheetComposer").value.trim();
    const fileInput = document.getElementById("sheetFile");
    const status = document.getElementById("UploadStatus");

    if (!title || !composer) {
        status.innerText = "Enter title and composer.";
        return;
    }
    if (!fileInput.files || fileInput.files.length === 0) {
        status.innerText = "Please select a PDF file.";
        return;
    }

    const genre = document.getElementById("sheetGenre").value.trim();
    if (!genre) {
        status.innerText = "Please add a genre.";
        return;
    }
    const file = fileInput.files[0];
    if (file.type !== "application/pdf") {
        status.innerText = "Only PDF files are supported.";
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        status.innerText = "PDF too large; max 5 MB.";
        return;
    }

    const reader = new FileReader();
    reader.onload = function () {
        const dataURL = reader.result;
        const items = getSheetMusicLibrary();
        const newItem = {
            id: Date.now().toString(),
            title: title,
            composer: composer,
            genre: genre,
            uploadedBy: currentUserData?.username || "Guest",
            uploadDate: new Date().toISOString(),
            pdfData: dataURL,
            comments: [],
            ratings: [],
            banned: false,
        };
        items.push(newItem);
        saveSheetMusicLibrary(items);
        status.innerText = "Sheet music uploaded successfully.";
        fileInput.value = "";
        document.getElementById("sheetTitle").value = "";
        document.getElementById("sheetComposer").value = "";
        renderCatalog();
    };
    reader.readAsDataURL(file);
}

function showSheetMusicViewer(id) {
    const item = getSheetMusicLibrary().find(entry => entry.id === id);
    if (!item) {
        alert("Sheet music not found.");
        return;
    }
    currentSheetMusicId = id;
    document.getElementById("HomeContent").style.display = "none";
    document.getElementById("CatalogContent").style.display = "block";
    document.getElementById("CatalogList").style.display = "none";
    document.getElementById("SheetMusicViewer").style.display = "block";
    document.getElementById("AboutUSContent").style.display = "none";
    document.getElementById("ContactContent").style.display = "none";
    document.getElementById("NotificationsContent").style.display = "none";
    document.getElementById("DeveloperContent").style.display = "none";
    document.getElementById("LoginRegContent").style.display = "none";
    renderSheetMusicViewer(item);
}

function closeSheetMusicViewer() {
    currentSheetMusicId = null;
    document.getElementById("SheetMusicViewer").style.display = "none";
    document.getElementById("CatalogList").style.display = "block";
    renderCatalog();
}

function renderSheetMusicViewer(item) {
    document.getElementById("ViewerTitle").innerText = item.title;
    document.getElementById("ViewerMeta").innerText = `Composer: ${item.composer} | Genre: ${item.genre || "Unknown"} | Uploaded by: ${item.uploadedBy} | Uploaded: ${new Date(item.uploadDate).toLocaleString()}`;
    document.getElementById("ViewerPdf").src = item.pdfData;

    const commentsSection = document.getElementById("ViewerComments");
    const user = currentUserData?.username || "Guest";
    const commentsHtml = document.createElement("div");
    commentsHtml.innerHTML = `<h3>Comments</h3>`;
    const commentsList = document.createElement("div");
    if (item.comments.length === 0) {
        commentsList.innerText = "No comments yet.";
    } else {
        item.comments.slice().reverse().forEach(comment => {
            const div = document.createElement("div");
            div.style.borderBottom = "1px solid #ccc";
            div.style.padding = "6px 0";
            div.innerText = `${comment.user} (${new Date(comment.date).toLocaleString()}): ${comment.text}`;
            commentsList.appendChild(div);
        });
    }
    commentsHtml.appendChild(commentsList);
    if (isUserLoggedIn) {
        const commentBox = document.createElement("div");
        commentBox.innerHTML = `<textarea id="CommentText" rows="3" placeholder="Write your comment..."></textarea><br><button type=\"button\" onclick=\"submitComment()\">Add Comment</button>`;
        commentsHtml.appendChild(commentBox);
    }
    commentsSection.innerHTML = "";
    commentsSection.appendChild(commentsHtml);

    const ratingSection = document.getElementById("ViewerRating");
    const averageRating = item.ratings.length > 0 ? (item.ratings.reduce((sum, r) => sum + r.value, 0) / item.ratings.length).toFixed(1) : "Not rated yet";
    let ratingHtml = `<h3>Rating</h3><p>Average: ${averageRating}</p>`;
    if (isUserLoggedIn) {
        ratingHtml += `<label for=\"RatingValue\">Your rating:</label> <select id=\"RatingValue\"><option value=\"1\">1</option><option value=\"2\">2</option><option value=\"3\">3</option><option value=\"4\">4</option><option value=\"5\">5</option></select> <button type=\"button\" onclick=\"submitRating()\">Rate</button>`;
    }
    ratingSection.innerHTML = ratingHtml;

    const editSection = document.getElementById("ViewerEdit");
    if (isItemOwner(item)) {
        editSection.innerHTML = `
    
