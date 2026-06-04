const SUPABASE_URL = "https://vnsojkarmachsplwvqar.supabase.co";
// Use the "anon public" JWT from Supabase → Project Settings → API if requests fail.
const SUPABASE_ANON_KEY = "sb_publishable_qJ-Vkgv6VQzaBuD8bGbmjw_cWMaMpRw";
const STORAGE_BUCKET = "pdfs";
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

let supabaseClient = null;
let authCooldownUntil = 0;

if (typeof SUPABASE_URL === "undefined" || typeof SUPABASE_ANON_KEY === "undefined" || !SUPABASE_ANON_KEY) {
    console.error("Supabase config missing. Ensure config.js loads before script.js and is deployed to GitHub Pages.");
} else {
    supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
        },
        global: {
            headers: {
                apikey: SUPABASE_ANON_KEY,
            },
        },
    });
}

function normalizeProfile(profile) {
    if (!profile) {
        return null;
    }
    return {
        id: profile.id,
        username: profile.username,
        email: profile.email || null,
        avatar: profile.avatar || profile.avatar_url || "Reference/profiledefault.png",
        lastLogin: profile.lastLogin || profile.last_login || null,
        ip: profile.ip || "unknown",
        banned: !!profile.banned,
        messages: profile.messages || [],
        notifications: profile.notifications || [],
    };
}

function normalizeSheetMusicItem(row) {
    return {
        id: row.id,
        title: row.title,
        subtitle: row.subtitle || "",
        composer: row.composer,
        genre: row.genre || "Unknown",
        description: row.description || "",
        uploadedBy: row.profiles?.username || row.uploaded_by_username || "Unknown",
        uploadedById: row.uploaded_by,
        uploadDate: row.created_at,
        pdfPath: row.pdf_path,
        comments: row.comments || [],
        ratings: row.ratings || [],
    };
}

function getPdfPublicUrl(pdfPath) {
    if (!pdfPath) {
        return "";
    }
    const { data } = supabaseClient.storage.from(STORAGE_BUCKET).getPublicUrl(pdfPath);
    return data.publicUrl;
}

async function getPdfViewerUrl(pdfPath) {
    if (!pdfPath || !supabaseClient) {
        return "";
    }

    try {
        const { data, error } = await supabaseClient.storage
            .from(STORAGE_BUCKET)
            .createSignedUrl(pdfPath, 3600);

        if (!error && data?.signedUrl) {
            // try a quick HEAD request to detect missing objects (may be blocked by CORS; ignore failures)
            try {
                const res = await fetch(data.signedUrl, { method: "HEAD" });
                if (res.ok) {
                    return data.signedUrl;
                }
                console.warn("Signed URL returned non-OK status", res.status, "for", pdfPath);
            } catch (headErr) {
                // HEAD may be blocked by CORS; still return the signed URL and let the browser handle it
                console.warn("HEAD check failed for signed url (CORS or network):", headErr);
                return data.signedUrl;
            }
        }
    } catch (err) {
        console.error("createSignedUrl error:", err);
    }

    // fallback to public url
    try {
        const { data } = supabaseClient.storage.from("pdfs").getPublicUrl(pdfPath);
        if (data?.publicUrl) {
            return data.publicUrl;
        }
    } catch (err) {
        console.error("getPublicUrl error:", err);
    }

    return "";
}

function requireSupabaseClient() {
    if (!supabaseClient) {
        alert("Supabase is not configured. Check config.js and reload the page.");
        return false;
    }
    return true;
}

function setAuthSubmitDisabled(disabled) {
    const loginSubmit = document.getElementById("loginSubmitBtn");
    const registerSubmit = document.getElementById("registerSubmitBtn");
    if (loginSubmit) loginSubmit.disabled = disabled;
    if (registerSubmit) registerSubmit.disabled = disabled;
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isItemOwner(item) {
    return isUserLoggedIn && currentUserData?.id && item.uploadedById === currentUserData.id;
}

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
        void renderHome();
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
    void renderCatalog();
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
    void renderProfile();
}

async function renderProfile() {
    const profileUsername = document.getElementById("ProfileUsername");
    const profileEmail = document.getElementById("ProfileEmail");
    const profileIP = document.getElementById("ProfileIP");
    const profileLastLogin = document.getElementById("ProfileLastLogin");
    const profileStatus = document.getElementById("ProfileStatus");

    profileUsername.innerText = currentUserData?.username || "Unknown";
    profileEmail.innerText = currentUserData?.email || "Not set";
    profileIP.innerText = currentUserData?.ip || "Unknown";
    profileLastLogin.innerText = currentUserData?.lastLogin ? new Date(currentUserData.lastLogin).toLocaleString() : "Never";
    document.getElementById("ProfileStatus").innerText = "Update your password below.";
    document.getElementById("profileCurrentPassword").value = "";
    document.getElementById("profileNewPassword").value = "";
    document.getElementById("profileConfirmNewPassword").value = "";
    const avatarPreview = document.getElementById("ProfileAvatarPreview");
    const avatarSrc = currentUserData?.avatar || "Reference/profiledefault.png";
    if (avatarPreview) {
        avatarPreview.src = avatarSrc;
    }
    updateProfileNav();
    const stats = await getProfileStats(currentUserData.username);
    const statsElement = document.getElementById("ProfileStats");
    if (statsElement) {
        statsElement.innerHTML = `
            <div class="profile-stats">
                <p><strong>Uploads:</strong> ${stats.totalUploads}</p>
                <p><strong>Comments:</strong> ${stats.totalComments}</p>
                <p><strong>Ratings given:</strong> ${stats.totalRatings}</p>
                <p><strong>Average rating given:</strong> ${stats.averageGiven}</p>
            </div>
        `;
    }
    document.getElementById("profileAvatarFile").value = "";
    await renderCommunityUsers();
    renderInbox();
}

function previewProfileAvatar(event) {
    const fileInput = event.target;
    const preview = document.getElementById("ProfileAvatarPreview");
    if (!fileInput.files || fileInput.files.length === 0 || !preview) {
        return;
    }
    const file = fileInput.files[0];
    if (!file.type.startsWith("image/")) {
        document.getElementById("ProfileAvatarStatus").innerText = "Please select an image file.";
        return;
    }
    const reader = new FileReader();
    reader.onload = function () {
        preview.src = reader.result;
    };
    reader.readAsDataURL(file);
}

function saveProfileAvatar() {
    const fileInput = document.getElementById("profileAvatarFile");
    const status = document.getElementById("ProfileAvatarStatus");
    if (!fileInput.files || fileInput.files.length === 0) {
        status.innerText = "Choose an image before saving.";
        return;
    }
    const file = fileInput.files[0];
    if (!file.type.startsWith("image/")) {
        status.innerText = "Only image files are allowed.";
        return;
    }
    const reader = new FileReader();
    reader.onload = function () {
        const dataUrl = reader.result;
        currentUserData.avatar = dataUrl;
        void saveUserCredentials(currentUserData);
        updateProfileNav();
        document.getElementById("ProfileAvatarPreview").src = dataUrl;
        status.innerText = "Avatar updated successfully.";
    };
    reader.readAsDataURL(file);
}

async function renderCommunityUsers() {
    if (!isUserLoggedIn) {
        return;
    }
    const communityList = document.getElementById("CommunityList");
    if (!communityList) {
        return;
    }
    const users = (await getSavedUsers()).filter(user => user.username !== currentUserData.username);
    if (users.length === 0) {
        communityList.innerHTML = "<p>No other community members found yet.</p>";
        return;
    }
    const items = await getSheetMusicLibrary();
    const rows = users.map(user => {
        const uploads = items.filter(item => item.uploadedBy === user.username).length;
        return `
            <div class="community-user-card">
                <strong>${escapeHtml(user.username)}</strong> <span>${user.banned ? "(banned)" : ""}</span>
                <div>Last login: ${user.lastLogin ? new Date(user.lastLogin).toLocaleString() : "Never"}</div>
                <div>Uploads: ${uploads}</div>
                <button type="button" onclick="showOtherUserProfile('${encodeURIComponent(user.username)}')">View profile</button>
            </div>
        `;
    }).join("");
    communityList.innerHTML = rows;
}

function renderInbox() {
    if (!isUserLoggedIn) {
        return;
    }
    const inboxElement = document.getElementById("InboxList");
    if (!inboxElement) {
        return;
    }
    const messages = currentUserData.messages || [];
    if (messages.length === 0) {
        inboxElement.innerHTML = "<p>Your inbox is empty.</p>";
        return;
    }
    const html = messages.slice().reverse().map(message => {
        const readStatus = message.read ? "" : "<strong>(new)</strong> ";
        return `
            <div class="message-item">
                <div>${readStatus}${escapeHtml(message.from)} wrote on ${new Date(message.date).toLocaleString()}:</div>
                <div>${escapeHtml(message.text)}</div>
            </div>
        `;
    }).join("");
    inboxElement.innerHTML = html;
    markMessagesRead();
}

function showOtherUserProfile(username, fromCatalog = false) {
    username = decodeURIComponent(username);
    const targetId = fromCatalog ? "CatalogUserProfile" : "OtherUserProfile";
    const target = document.getElementById(targetId);
    if (!target) {
        return;
    }
    void renderUserProfilePanel(username, target, fromCatalog);
    target.classList.remove("hidden-panel");
    target.classList.add("active-panel");
}

async function renderUserProfilePanel(username, container, isCatalog) {
    const user = await findUser(username);
    if (!user) {
        alert("User not found.");
        return;
    }
    const items = await getSheetMusicLibrary();
    const uploads = items.filter(item => item.uploadedBy === user.username);
    const publicUploads = uploads.length > 0 ? uploads.map(item => `<li>${escapeHtml(item.title)} (${escapeHtml(item.genre || "Unknown")})</li>`).join("") : "<li>No uploads yet.</li>";
    const panelTitle = isCatalog ? "Uploader profile" : `${escapeHtml(user.username)}'s profile`;
    const containerId = encodeURIComponent(user.username);
    container.innerHTML = `
        <div class="other-user-profile">
            <h3>${panelTitle}</h3>
            <p><strong>Username:</strong> ${escapeHtml(user.username)}</p>
            <p><strong>Last login:</strong> ${user.lastLogin ? new Date(user.lastLogin).toLocaleString() : "Never"}</p>
            <p><strong>Uploads:</strong> ${uploads.length}</p>
            <ul>${publicUploads}</ul>
            <div>
                <label for="messageTo${containerId}">Send message to ${escapeHtml(user.username)}:</label>
                <textarea id="messageTo${containerId}" rows="3" placeholder="Write a message..."></textarea>
                <button type="button" onclick="sendUserMessage('${containerId}')">Send message</button>
                ${isCatalog ? `<button type="button" onclick="hideCatalogUserProfile()" style="margin-left:8px;">Close</button>` : ""}
            </div>
        </div>
    `;
}

function hideCatalogUserProfile() {
    const catalogProfile = document.getElementById("CatalogUserProfile");
    if (catalogProfile) {
        catalogProfile.classList.remove("active-panel");
        catalogProfile.classList.add("hidden-panel");
        catalogProfile.innerHTML = "";
    }
}

async function sendUserMessage(recipientUsername) {
    recipientUsername = decodeURIComponent(recipientUsername);
    if (!isUserLoggedIn) {
        alert("Please log in to send messages.");
        return;
    }
    if (!recipientUsername || recipientUsername === currentUserData.username) {
        alert("Invalid recipient.");
        return;
    }
    const textArea = document.getElementById(`messageTo${encodeURIComponent(recipientUsername)}`);
    if (!textArea) {
        return;
    }
    const messageText = textArea.value.trim();
    if (!messageText) {
        alert("Enter a message.");
        return;
    }
    const recipient = await findUser(recipientUsername);
    if (!recipient) {
        alert("Recipient not found.");
        return;
    }
    recipient.messages = recipient.messages || [];
    recipient.messages.push({
        from: currentUserData.username,
        to: recipient.username,
        text: messageText,
        date: new Date().toISOString(),
        read: false,
    });
    recipient.notifications = recipient.notifications || [];
    recipient.notifications.push({
        text: `New message from ${currentUserData.username}`,
        date: new Date().toISOString(),
    });
    await saveUserCredentials(recipient);
    textArea.value = "";
    alert(`Message sent to ${recipient.username}.`);
}

async function markMessagesRead() {
    if (!currentUserData?.messages) {
        return;
    }
    currentUserData.messages = currentUserData.messages.map(message => ({ ...message, read: true }));
    await saveUserCredentials(currentUserData);
}

async function clearUserMessages() {
    if (!isUserLoggedIn) {
        return;
    }
    currentUserData.messages = [];
    await saveUserCredentials(currentUserData);
    renderInbox();
}

async function saveProfileChanges() {
    if (!isUserLoggedIn) {
        alert("Please log in to edit your profile.");
        return;
    }

    const currentPassword = document.getElementById("profileCurrentPassword").value;
    const newPassword = document.getElementById("profileNewPassword").value;
    const confirmNewPassword = document.getElementById("profileConfirmNewPassword").value;
    const status = document.getElementById("ProfileStatus");

    if (!currentPassword) {
        status.innerText = "Enter your current password to save changes.";
        return;
    }

    const email = currentUserData.email || `${currentUserData.username}@yourapp.local`;
    const { error: verifyError } = await supabaseClient.auth.signInWithPassword({
        email,
        password: currentPassword,
    });
    if (verifyError) {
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
        const { error: passwordError } = await supabaseClient.auth.updateUser({ password: newPassword });
        if (passwordError) {
            status.innerText = passwordError.message;
            return;
        }
    }

    await renderProfile();
    status.innerText = "Profile updated successfully.";
}

async function getProfileStats(username) {
    const items = await getSheetMusicLibrary();
    const uploads = items.filter(entry => entry.uploadedBy === username);
    const comments = items.reduce((sum, entry) => {
        return sum + (entry.comments?.filter(comment => comment.user === username).length || 0);
    }, 0);
    const ratings = items.reduce((sum, entry) => {
        return sum + (entry.ratings?.filter(rating => rating.user === username).length || 0);
    }, 0);
    const averageRating = items.reduce((acc, entry) => {
        const own = entry.ratings?.filter(rating => rating.user === username) || [];
        return acc.concat(own);
    }, []).reduce((sum, rating) => sum + rating.value, 0);
    const ratingEntries = items.reduce((count, entry) => count + (entry.ratings?.filter(rating => rating.user === username).length || 0), 0);
    return {
        totalUploads: uploads.length,
        totalComments: comments,
        totalRatings: ratings,
        averageGiven: ratingEntries > 0 ? (averageRating / ratingEntries).toFixed(1) : "N/A",
        totalLibrary: items.length,
        latestUploads: items.slice(-3).reverse(),
    };
}

async function renderHome() {
    const message = isUserLoggedIn
        ? `Welcome back, ${currentUserData.username}! Browse the catalog or upload new sheet music.`
        : "Browse the catalog, upload sheet music, and enjoy the score library. Register to save your uploads and personalize your profile.";
    document.getElementById("HomeMessage").innerText = message;
    const highlights = document.getElementById("HomeHighlights");
    const items = await getSheetMusicLibrary();
    if (!highlights) return;

    if (isUserLoggedIn) {
        const stats = await getProfileStats(currentUserData.username);
        highlights.innerHTML = `
            <div class="home-summary">
                <p><strong>Your current status:</strong> logged in as ${currentUserData.username}.</p>
                <p><strong>Your uploads:</strong> ${stats.totalUploads} of ${stats.totalLibrary} available scores.</p>
                <p><strong>Comments written:</strong> ${stats.totalComments}, ratings given: ${stats.totalRatings}.</p>
            </div>
        `;
    } else {
        const recent = items.slice(-3).reverse();
        const listItems = recent.length
            ? recent.map(entry => `<li>${escapeHtml(entry.title)} by ${escapeHtml(entry.composer)}</li>`).join("")
            : "<li>No uploads yet. Be the first to share a score!</li>";
        highlights.innerHTML = `
            <div class="home-summary">
                <p><strong>Recent sheet music:</strong></p>
                <ul>${listItems}</ul>
            </div>
        `;
    }
}

async function SiteLoaded() {
    await loadUserSession();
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
    await renderHome();
}

async function loadUserSession() {
  if (!supabaseClient) {
    UserLoggedOut();
    return;
  }

  const { data: { session } } = await supabaseClient.auth.getSession();

  if (!session) {
    UserLoggedOut();
    return;
  }

  const { data: profile } = await supabaseClient
    .from("profiles")
    .select("*")
    .eq("id", session.user.id)
    .single();

  if (profile) {
    UserLoggedIn(normalizeProfile(profile));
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

function updateProfileNav() {
    const profileImage = document.getElementById("profileImg");
    const navName = document.getElementById("NavProfileName");
    if (profileImage) {
        profileImage.src = currentUserData?.avatar || "Reference/profiledefault.png";
    }
    if (navName) {
        navName.innerText = currentUserData?.username || "Profile";
    }
}

function resetProfileNav() {
    const profileImage = document.getElementById("profileImg");
    const navName = document.getElementById("NavProfileName");
    if (profileImage) {
        profileImage.src = "Reference/profiledefault.png";
    }
    if (navName) {
        navName.innerText = "Profile";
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
    void renderNotifications();
}

async function renderNotifications() {
    const notificationList = document.getElementById("NotificationList");
    const savedCurrentUser = await findUser(currentUserData?.username);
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
    void renderCatalog();
}

async function getSheetMusicLibrary() {
  if (!supabaseClient) {
    return [];
  }
  const { data, error } = await supabaseClient
    .from("sheet_music")
    .select(`
      *,
      profiles:uploaded_by (username)
    `)
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    return [];
  }
  return (data || []).map(normalizeSheetMusicItem);
}

async function renderCatalog() {
    let items = await getSheetMusicLibrary();
    const catalogList = document.getElementById("CatalogList");
    const status = document.getElementById("UploadStatus");
    catalogList.style.display = "block";
    document.getElementById("SheetMusicViewer").style.display = "none";
    catalogList.innerHTML = "";
    status.innerText = "";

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
            const matchesSubtitle = filters.title ? (item.subtitle || "").toLowerCase().includes(filters.title) : true;
            return (matchesTitle || matchesSubtitle) && matchesComposer && matchesGenre;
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
    ["Title", "Subtitle", "Composer", "Genre", "Uploaded by", "Rating", "Actions"].forEach(text => {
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

        const values = [
            item.title,
            item.subtitle || "",
            item.composer,
            item.genre || "Unknown",
            null,
            rating,
        ];

        values.forEach((value, index) => {
            const td = document.createElement("td");
            td.style.border = "1px solid #ddd";
            td.style.padding = "8px";
            if (index === 4) {
                const uploader = document.createElement("button");
                uploader.type = "button";
                uploader.className = "uploader-link";
                uploader.innerText = item.uploadedBy;
                uploader.onclick = () => showOtherUserProfile(encodeURIComponent(item.uploadedBy));
                td.appendChild(uploader);
            } else {
                td.innerText = value;
            }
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
        } else if (isUserLoggedIn) {
            const messageButton = document.createElement("button");
            messageButton.type = "button";
            messageButton.style.marginLeft = "8px";
            messageButton.innerText = "Message uploader";
            messageButton.onclick = () => showOtherUserProfile(encodeURIComponent(item.uploadedBy), true);
            actionsTd.appendChild(messageButton);
        }

        row.appendChild(actionsTd);
        table.appendChild(row);
    });

    catalogList.appendChild(table);
}

async function addSheetMusic() {
  if (!requireSupabaseClient()) {
    return;
  }
  if (!isUserLoggedIn) {
    alert("Please log in to upload sheet music.");
    return;
  }

  const fileInput = document.getElementById("sheetFile");
  const title = document.getElementById("sheetTitle").value.trim();
  const composer = document.getElementById("sheetComposer").value.trim();
  const genre = document.getElementById("sheetGenre").value.trim();
  const status = document.getElementById("UploadStatus");

  if (!title || !composer) {
    status.innerText = "Enter title and composer.";
    return;
  }
  if (!fileInput.files || fileInput.files.length === 0) {
    status.innerText = "Please select a PDF file.";
    return;
  }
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

  const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
  const filePath = `${currentUserData.id}/${Date.now()}-${sanitizedFileName}`;

  let uploadError;
  try {
    const { error } = await supabaseClient.storage
      .from(STORAGE_BUCKET)
      .upload(filePath, file, { cacheControl: "3600", upsert: false });
    uploadError = error;
  } catch (error) {
    console.error("Supabase storage upload exception:", error);
    document.getElementById("UploadStatus").innerText = "Upload failed: unable to send file to storage. Check your network and bucket configuration.";
    return;
  }

  if (uploadError) {
    console.error("Supabase storage upload error:", uploadError);
    const statusText = uploadError.status === 400
      ? uploadError.message && uploadError.message.includes("Bucket not found")
        ? `Upload failed: storage bucket '${STORAGE_BUCKET}' was not found. Create this bucket in Supabase or update STORAGE_BUCKET.`
        : "Upload failed: invalid storage request. Check bucket configuration and file name."
      : uploadError.message || "Upload failed.";
    document.getElementById("UploadStatus").innerText = statusText;
    return;
  }

  const { error: dbError } = await supabaseClient.from("sheet_music").insert({
    title,
    composer,
    genre,
    subtitle: document.getElementById("sheetSubtitle").value.trim(),
    description: document.getElementById("sheetDescription").value.trim(),
    uploaded_by: currentUserData.id,
    pdf_path: filePath
  });

  if (dbError) {
    document.getElementById("UploadStatus").innerText = dbError.message;
    return;
  }

  document.getElementById("UploadStatus").innerText = "Sheet music uploaded successfully.";
  fileInput.value = "";
  document.getElementById("sheetTitle").value = "";
  document.getElementById("sheetComposer").value = "";
  document.getElementById("sheetSubtitle").value = "";
  document.getElementById("sheetGenre").value = "";
  document.getElementById("sheetDescription").value = "";
  await renderCatalog();
}

function toggleUploadSection() {
    const panel = document.getElementById("CatalogUpload");
    const button = document.getElementById("UploadPanelToggle");
    if (!panel || !button) {
        return;
    }
    const isOpen = panel.classList.contains("active-panel");
    if (isOpen) {
        panel.classList.remove("active-panel");
        panel.classList.add("hidden-panel");
        button.innerText = "Open Upload / Edit Panel";
    } else {
        panel.classList.remove("hidden-panel");
        panel.classList.add("active-panel");
        button.innerText = "Close Upload / Edit Panel";
    }
}

function toggleViewerEditSection() {
    const editButton = document.getElementById("ViewerEditToggle");
    const editSection = document.getElementById("ViewerEdit");
    if (!editButton || !editSection) {
        return;
    }
    const isOpen = editSection.classList.contains("active-panel");
    if (isOpen) {
        editSection.classList.remove("active-panel");
        editSection.classList.add("hidden-panel");
        editButton.innerText = "Show edit panel";
    } else {
        editSection.classList.remove("hidden-panel");
        editSection.classList.add("active-panel");
        editButton.innerText = "Hide edit panel";
    }
}

async function showSheetMusicViewer(id) {
    const items = await getSheetMusicLibrary();
    const item = items.find(entry => entry.id === id);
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
    await renderSheetMusicViewer(item);
}

function closeSheetMusicViewer() {
    currentSheetMusicId = null;
    document.getElementById("SheetMusicViewer").style.display = "none";
    document.getElementById("CatalogList").style.display = "block";
    void renderCatalog();
}

async function renderSheetMusicViewer(item) {
    document.getElementById("ViewerTitle").innerText = item.title;
    const subtitleText = item.subtitle ? ` — ${escapeHtml(item.subtitle)}` : "";
    const uploaderButton = `<button type="button" class="uploader-link" onclick="showOtherUserProfile('${encodeURIComponent(item.uploadedBy)}', true)">${escapeHtml(item.uploadedBy)}</button>`;
    document.getElementById("ViewerMeta").innerHTML = `${escapeHtml(item.composer)}${subtitleText} | Genre: ${escapeHtml(item.genre || "Unknown")} | Uploaded by: ${uploaderButton} | Uploaded: ${new Date(item.uploadDate).toLocaleString()}`;
    const viewerUrl = await getPdfViewerUrl(item.pdfPath);
    const viewerEl = document.getElementById("ViewerPdf");
    if (viewerUrl) {
        viewerEl.src = viewerUrl;
    } else {
        viewerEl.src = "";
        const missingMsg = `<p style="color:red;"><strong>PDF not available (404). The file may be missing or access is restricted.</strong></p>`;
        if (descriptionContainer) {
            descriptionContainer.innerHTML = descriptionHtml + missingMsg;
        } else {
            document.getElementById("ViewerDescription").innerHTML = missingMsg;
        }
    }
    const descriptionHtml = item.description ? `<p><strong>Description:</strong> ${escapeHtml(item.description)}</p>` : "";
    const descriptionContainer = document.getElementById("ViewerDescription");
    if (descriptionContainer) {
        descriptionContainer.innerHTML = descriptionHtml;
    }

    const commentsSection = document.getElementById("ViewerComments");
    const user = currentUserData?.username || "Guest";
    const commentsHtml = document.createElement("div");
    commentsHtml.innerHTML = `<h3>Comments</h3>`;
    const commentsList = document.createElement("div");
    const comments = item.comments || [];
    if (comments.length === 0) {
        commentsList.innerText = "No comments yet.";
    } else {
        comments.slice().reverse().forEach(comment => {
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
    const ratings = item.ratings || [];
    const averageRating = ratings.length > 0 ? (ratings.reduce((sum, r) => sum + r.value, 0) / ratings.length).toFixed(1) : "Not rated yet";
    let ratingHtml = `<h3>Rating</h3><p>Average: ${averageRating}</p>`;
    if (isUserLoggedIn) {
        ratingHtml += `<label for=\"RatingValue\">Your rating:</label> <select id=\"RatingValue\"><option value=\"1\">1</option><option value=\"2\">2</option><option value=\"3\">3</option><option value=\"4\">4</option><option value=\"5\">5</option></select> <button type=\"button\" onclick=\"submitRating()\">Rate</button>`;
    }
    ratingSection.innerHTML = ratingHtml;

    const editSection = document.getElementById("ViewerEdit");
    const editButton = document.getElementById("ViewerEditToggle");
    if (isItemOwner(item)) {
        editButton.style.display = "inline-block";
        editSection.innerHTML = `
            <h3>Edit your upload</h3>
            <div>
                <label for="EditTitle">Title:</label>
                <input type="text" id="EditTitle" value="${escapeHtml(item.title)}">
            </div>
            <div>
                <label for="EditSubtitle">Subtitle:</label>
                <input type="text" id="EditSubtitle" value="${escapeHtml(item.subtitle || "")}">
            </div>
            <div>
                <label for="EditComposer">Composer:</label>
                <input type="text" id="EditComposer" value="${escapeHtml(item.composer)}">
            </div>
            <div>
                <label for="EditGenre">Genre:</label>
                <input type="text" id="EditGenre" value="${escapeHtml(item.genre || "")}">
            </div>
            <div>
                <label for="EditDescription">Description / notes:</label>
                <textarea id="EditDescription" rows="3">${escapeHtml(item.description || "")}</textarea>
            </div>
            <button type="button" onclick="saveSheetMusicChanges()">Save Changes</button>
            <button type="button" onclick="deleteSheetMusic()">Delete Sheet</button>
        `;
        editSection.classList.add("hidden-panel");
        editButton.innerText = "Show edit panel";
    } else {
        editButton.style.display = "none";
        editSection.innerHTML = "";
    }
}

function escapeHtml(value) {
    return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#39;");
}

async function saveSheetMusicChanges() {
    if (!isUserLoggedIn || !currentSheetMusicId) {
        alert("Please log in and select your sheet music to edit.");
        return;
    }

    const title = document.getElementById("EditTitle").value.trim();
    const subtitle = document.getElementById("EditSubtitle").value.trim();
    const composer = document.getElementById("EditComposer").value.trim();
    const genre = document.getElementById("EditGenre").value.trim();
    const description = document.getElementById("EditDescription").value.trim();

    if (!title || !composer || !genre) {
        alert("Title, composer, and genre are required.");
        return;
    }

    const items = await getSheetMusicLibrary();
    const item = items.find(entry => entry.id === currentSheetMusicId);
    if (!item) {
        alert("Sheet music not found.");
        return;
    }
    if (!isItemOwner(item)) {
        alert("Only the owner can edit this upload.");
        return;
    }

    const { error } = await supabaseClient
        .from("sheet_music")
        .update({ title, subtitle, composer, genre, description })
        .eq("id", currentSheetMusicId)
        .eq("uploaded_by", currentUserData.id);

    if (error) {
        alert(error.message);
        return;
    }

    const updatedItem = { ...item, title, subtitle, composer, genre, description };
    await renderSheetMusicViewer(updatedItem);
    await renderCatalog();
    alert("Your upload details have been updated.");
}

async function deleteSheetMusic() {
    if (!isUserLoggedIn || !currentSheetMusicId) {
        alert("Please log in and select your sheet music to delete.");
        return;
    }
    const items = await getSheetMusicLibrary();
    const item = items.find(entry => entry.id === currentSheetMusicId);
    if (!item) {
        alert("Sheet music not found.");
        return;
    }
    if (!isItemOwner(item)) {
        alert("Only the owner can delete this upload.");
        return;
    }
    const confirmed = confirm("Delete this sheet music permanently?");
    if (!confirmed) {
        return;
    }

    if (item.pdfPath) {
        await supabaseClient.storage.from("pdfs").remove([item.pdfPath]);
    }

    const { error } = await supabaseClient
        .from("sheet_music")
        .delete()
        .eq("id", currentSheetMusicId)
        .eq("uploaded_by", currentUserData.id);

    if (error) {
        alert(error.message);
        return;
    }

    currentSheetMusicId = null;
    alert("Sheet music deleted.");
    closeSheetMusicViewer();
}

async function submitComment() {
    if (!isUserLoggedIn) {
        alert("Log in to comment.");
        return;
    }
    const commentText = document.getElementById("CommentText").value.trim();
    if (!commentText) {
        alert("Enter a comment.");
        return;
    }
    const items = await getSheetMusicLibrary();
    const item = items.find(entry => entry.id === currentSheetMusicId);
    if (!item) {
        alert("Sheet music not found.");
        return;
    }
    const comments = [...(item.comments || []), {
        user: currentUserData.username,
        text: commentText,
        date: new Date().toISOString(),
    }];

    const { error } = await supabaseClient
        .from("sheet_music")
        .update({ comments })
        .eq("id", currentSheetMusicId);

    if (error) {
        alert(error.message);
        return;
    }

    await renderSheetMusicViewer({ ...item, comments });
}

async function submitRating() {
    if (!isUserLoggedIn) {
        alert("Log in to rate.");
        return;
    }
    const ratingValue = parseInt(document.getElementById("RatingValue").value, 10);
    if (!ratingValue || ratingValue < 1 || ratingValue > 5) {
        alert("Select a valid rating.");
        return;
    }
    const items = await getSheetMusicLibrary();
    const item = items.find(entry => entry.id === currentSheetMusicId);
    if (!item) {
        alert("Sheet music not found.");
        return;
    }
    const ratings = [...(item.ratings || [])];
    const existing = ratings.find(r => r.user === currentUserData.username);
    if (existing) {
        existing.value = ratingValue;
        existing.date = new Date().toISOString();
    } else {
        ratings.push({
            user: currentUserData.username,
            value: ratingValue,
            date: new Date().toISOString(),
        });
    }

    const { error } = await supabaseClient
        .from("sheet_music")
        .update({ ratings })
        .eq("id", currentSheetMusicId);

    if (error) {
        alert(error.message);
        return;
    }

    await renderSheetMusicViewer({ ...item, ratings });
}

function submitContact() {
    const name = document.getElementById("contactName").value.trim();
    const email = document.getElementById("contactEmail").value.trim();
    const message = document.getElementById("contactMessage").value.trim();
    const status = document.getElementById("ContactStatus");
    if (!name || !email || !message) {
        status.innerText = "Please fill in all contact fields.";
        return;
    }
    status.innerText = `Thank you, ${name}. Your message has been received.`;
    document.getElementById("contactName").value = "";
    document.getElementById("contactEmail").value = "";
    document.getElementById("contactMessage").value = "";
}

async function refreshCurrentUserData() {
    if (!currentUserData?.username) {
        return;
    }
    const latest = await findUser(currentUserData.username);
    if (latest) {
        currentUserData = latest;
    }
}

async function getSavedUsers() {
    const { data, error } = await supabaseClient.from("profiles").select("*");
    if (error) {
        console.error(error);
        return [];
    }
    return (data || []).map(normalizeProfile);
}

async function findUser(username) {
    const { data, error } = await supabaseClient
        .from("profiles")
        .select("*")
        .eq("username", username)
        .maybeSingle();

    if (error) {
        console.error(error);
        return null;
    }
    return data ? normalizeProfile(data) : null;
}

async function saveUserCredentials(userData) {
    const normalized = normalizeProfile(userData);
    if (!normalized?.id) {
        return;
    }

    const { error } = await supabaseClient
        .from("profiles")
        .update({
            avatar_url: normalized.avatar,
            messages: normalized.messages,
            notifications: normalized.notifications,
            banned: normalized.banned,
            last_login: normalized.lastLogin,
            ip: normalized.ip,
            email: normalized.email,
        })
        .eq("id", normalized.id);

    if (error) {
        console.error(error);
    }
}

function setLoginStatus(message) {
    const status = document.getElementById("LoginStatus");
    if (status) {
        status.innerText = message;
    }
}

async function clearAllUsers() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    alert("Clearing all users must be done from the Supabase dashboard.");
}

async function showDevUserStats() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    const users = await getSavedUsers();
    let output = `Total registered users: ${users.length}`;
    if (users.length > 0) {
        output += "\n\nUsers:\n" + users.map(u => `${u.username} (last login: ${u.lastLogin}, ip: ${u.ip}, banned: ${u.banned ? "yes" : "no"}, notifications: ${u.notifications?.length || 0})`).join("\n");
    }
    document.getElementById("DevOutput").innerText = output;
}

async function banUser() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    const username = document.getElementById("DevUsername").value.trim();
    if (!username) {
        alert("Enter a username to ban.");
        return;
    }
    const user = await findUser(username);
    if (!user) {
        alert("User not found.");
        return;
    }
    if (user.banned) {
        alert("User is already banned.");
        return;
    }
    user.banned = true;
    await saveUserCredentials(user);
    document.getElementById("DevOutput").innerText = `User ${username} has been banned.`;
}

async function unbanUser() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    const username = document.getElementById("DevUsername").value.trim();
    if (!username) {
        alert("Enter a username to unban.");
        return;
    }
    const user = await findUser(username);
    if (!user) {
        alert("User not found.");
        return;
    }
    if (!user.banned) {
        alert("User is not banned.");
        return;
    }
    user.banned = false;
    await saveUserCredentials(user);
    document.getElementById("DevOutput").innerText = `User ${username} has been unbanned.`;
}

async function showBannedUsers() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    const users = (await getSavedUsers()).filter(user => user.banned);
    if (users.length === 0) {
        document.getElementById("DevOutput").innerText = "No banned users.";
        return;
    }
    document.getElementById("DevOutput").innerText = `Banned users:\n${users.map(user => user.username).join("\n")}`;
}

async function notifyUsers() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    const message = document.getElementById("DevMessage").value.trim();
    if (!message) {
        alert("Enter a notification message.");
        return;
    }
    const users = await getSavedUsers();
    if (users.length === 0) {
        document.getElementById("DevOutput").innerText = "No users to notify.";
        return;
    }
    for (const user of users) {
        user.notifications = user.notifications || [];
        user.notifications.push({ text: message, date: new Date().toISOString() });
        await saveUserCredentials(user);
    }
    document.getElementById("DevOutput").innerText = `Notified ${users.length} users.`;
}

async function clearNotifications() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    const users = await getSavedUsers();
    if (users.length === 0) {
        document.getElementById("DevOutput").innerText = "No users to clear notifications for.";
        return;
    }
    for (const user of users) {
        user.notifications = [];
        await saveUserCredentials(user);
    }
    document.getElementById("DevOutput").innerText = "Cleared notifications for all users.";
}

function UserLoggedIn(userData) {
    isUserLoggedIn = true;
    currentUserData = normalizeProfile(userData);
    isDeveloper = currentUserData?.username === DEVELOPER_USERNAME;
    setProfileVisibility(true);
    updateAuthNav();
    updateDevNav();
    updateProfileNav();
    void renderHome();
}

function UserLoggedOut() {
    isUserLoggedIn = false;
    currentUserData = null;
    isDeveloper = false;
    setProfileVisibility(false);
    updateAuthNav();
    updateDevNav();
    resetProfileNav();
    void renderHome();
}

async function Logout() {
    await supabaseClient.auth.signOut();
    UserLoggedOut();
}

const loginFormHTML = document.getElementById("LoginForm");
const registerFormHTML = document.getElementById("RegisterForm");

function showLoginForm() {
    document.getElementById("DeveloperContent").style.display = "none";
    document.getElementById("NotificationsContent").style.display = "none";
    document.getElementById("SheetMusicViewer").style.display = "none";
    document.getElementById("ProfileContent").style.display = "none";
    loginFormHTML.style.display = "block";
    registerFormHTML.style.display = "none";
}

function showRegisterForm() {
    document.getElementById("DeveloperContent").style.display = "none";
    document.getElementById("NotificationsContent").style.display = "none";
    document.getElementById("SheetMusicViewer").style.display = "none";
    document.getElementById("ProfileContent").style.display = "none";
    registerFormHTML.style.display = "block";
    loginFormHTML.style.display = "none";
}

async function submitLog() {
  if (!requireSupabaseClient()) {
    return;
  }
  setAuthSubmitDisabled(true);
  try {
        const username = document.getElementById("username").value.trim();
        const password = document.getElementById("password").value;

        const loginEmail = (document.getElementById("loginEmail")?.value || "").trim();
        if (!loginEmail) {
            alert("Enter your email.");
            return;
        }
        if (!isValidEmail(loginEmail)) {
            alert("Enter a valid email address.");
            return;
        }
        const email = loginEmail;

    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      alert("Login failed: " + error.message);
      return;
    }

    const { data: profile } = await supabaseClient
      .from("profiles")
      .select("*")
      .eq("id", data.user.id)
      .single();

    if (profile?.banned) {
      await supabaseClient.auth.signOut();
      alert("This account has been banned.");
      return;
    }

    const ip = await retrieveIP();
    await supabaseClient
      .from("profiles")
      .update({ last_login: new Date().toISOString(), ip })
      .eq("id", data.user.id);

    UserLoggedIn(normalizeProfile({ ...profile, last_login: new Date().toISOString(), ip }));
    loginFormHTML.style.display = "none";
    registerFormHTML.style.display = "none";
    setLoginStatus("");
  } finally {
    setAuthSubmitDisabled(false);
  }
}

async function submitReg() {
  if (!requireSupabaseClient()) {
    return;
  }
  const username = document.getElementById("newUsername").value.trim();
  const password = document.getElementById("newPassword").value;
  const confirmPassword = document.getElementById("confirmPassword").value;

  if (!username) {
    alert("Enter a username.");
    return;
  }
  if (!password) {
    alert("Enter a password.");
    return;
  }
  if (password !== confirmPassword) {
    alert("Passwords do not match.");
    return;
  }

  if (Date.now() < authCooldownUntil) {
    const secondsLeft = Math.ceil((authCooldownUntil - Date.now()) / 1000);
    alert(`Too many signup attempts. Please wait ${secondsLeft} seconds and try again.`);
    return;
  }

    setAuthSubmitDisabled(true);
    try {
        const registerEmail = (document.getElementById("registerEmail")?.value || "").trim();
        if (!registerEmail) {
            alert("Enter your email.");
            setAuthSubmitDisabled(false);
            return;
        }
        if (!isValidEmail(registerEmail)) {
            alert("Enter a valid email address.");
            setAuthSubmitDisabled(false);
            return;
        }
        const email = registerEmail;

        const { data, error } = await supabaseClient.auth.signUp({ email, password });

    if (error) {
      if (error.status === 429) {
        authCooldownUntil = Date.now() + 30000;
        alert("Too many signup requests. Please wait 30 seconds and try again.");
      } else {
        alert(error.message);
      }
      return;
    }

    await supabaseClient.from("profiles").insert({
      id: data.user.id,
      username,
      email,
      avatar_url: "Reference/profiledefault.png"
    });

    UserLoggedIn(normalizeProfile({ username, id: data.user.id, email, avatar_url: "Reference/profiledefault.png" }));
    loginFormHTML.style.display = "none";
    registerFormHTML.style.display = "none";
  } finally {
    setAuthSubmitDisabled(false);
  }
}

async function retrieveIP() {
    try {
        const response = await fetch("https://api.ipify.org?format=json");
        if (!response.ok) {
            throw new Error("IP lookup failed");
        }
        const data = await response.json();
        return data.ip || "unknown";
    } catch (error) {
        console.warn("Could not retrieve IP address:", error);
        return "unknown";
    }
}

// after login/registration, Supabase keeps the session in the browser automatically.
