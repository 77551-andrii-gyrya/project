var isHomeShown = true;
var isCatalogShown = false;
var isAboutUSShown = false;
var isContactShown = false;
var isLoginShown = false;

var isUserLoggedIn = false; // New variable to track login status
var currentUserData = null;
var isDeveloper = false;
var currentSheetMusicId = null;
var currentSheetMusicItem = null;
const DEVELOPER_USERNAME = "Andrii_Gyrya";
const DEVELOPER_PASSWORD = "devpass";

const API_BASE_URL = 'http://localhost:3000/api';
const SUPABASE_URL = 'https://duuebhwxgqnklfwqrnon.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_r5Ifong7uapdREynXDoWfQ_MFwoF6YG';
const SUPABASE_STORAGE_BUCKET = 'sheet-music';
let supabaseClient = null;

function initSupabaseClient() {
    if (typeof supabase !== 'undefined' && supabase?.createClient) {
        supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    }
}

async function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const base64 = reader.result.split(',')[1];
            resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

async function uploadPdfToStorage(file) {
    const fileName = `${currentUserData?.id || currentUserData?.username || 'guest'}-${Date.now()}-${file.name}`;
    const fileBase64 = await fileToBase64(file);

    const response = await fetch(`${API_BASE_URL}/storage/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            fileName,
            fileBase64,
            contentType: file.type
        })
    });

    const result = await response.json();
    if (!response.ok || result?.error) {
        throw new Error(result?.error || 'Failed to upload PDF');
    }
    return result.publicUrl;
}

// API helper functions for frontend-backend integration
async function getSheets(userId = null) {
    const url = userId ? `${API_BASE_URL}/sheets?userId=${encodeURIComponent(userId)}` : `${API_BASE_URL}/sheets`;
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
    }
    const data = await response.json();
    if (data?.error) {
        throw new Error(data.error);
    }
    return Array.isArray(data) ? data : [];
}

async function uploadSheet(userId, title, content, fileUrl) {
    const requestBody = {
        user_id: userId,
        title,
        content: typeof content === 'object' ? JSON.stringify(content) : content,
        file_url: fileUrl
    };

    const response = await fetch(`${API_BASE_URL}/sheets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
    });
    if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
    }
    const data = await response.json();
    if (data?.error) {
        throw new Error(data.error);
    }
    return data;
}

async function getSheetDetails(sheetId) {
    const response = await fetch(`${API_BASE_URL}/sheets/${sheetId}`);
    if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
    }
    const data = await response.json();
    if (data?.error) {
        throw new Error(data.error);
    }
    return data;
}

async function getComments(sheetId) {
    const response = await fetch(`${API_BASE_URL}/sheets/${sheetId}/comments`);
    if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
    }
    const data = await response.json();
    if (data?.error) {
        throw new Error(data.error);
    }
    return data;
}

async function addComment(sheetId, userId, content) {
    const response = await fetch(`${API_BASE_URL}/sheets/${sheetId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            user_id: userId,
            content
        })
    });
    if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
    }
    const data = await response.json();
    if (data?.error) {
        throw new Error(data.error);
    }
    return data;
}

async function getRatings(sheetId) {
    const response = await fetch(`${API_BASE_URL}/sheets/${sheetId}/ratings`);
    if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
    }
    const data = await response.json();
    if (data?.error) {
        throw new Error(data.error);
    }
    return Array.isArray(data) ? data : [];
}

async function addRating(sheetId, userId, ratingValue, comment = '') {
    const response = await fetch(`${API_BASE_URL}/sheets/${sheetId}/ratings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            user_id: userId,
            rating_value: ratingValue,
            comment
        })
    });
    if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
    }
    const data = await response.json();
    if (data?.error) {
        throw new Error(data.error);
    }
    return data;
}

async function getUserStats(userId) {
    const response = await fetch(`${API_BASE_URL}/users/${userId}/stats`);
    if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
    }
    const data = await response.json();
    if (data?.error) {
        throw new Error(data.error);
    }
    return data;
}

async function updateUserStats(userId, stats) {
    const response = await fetch(`${API_BASE_URL}/users/${userId}/stats`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(stats)
    });
    if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
    }
    const data = await response.json();
    if (data?.error) {
        throw new Error(data.error);
    }
    return data;
}

// Supabase authentication helper functions
async function signUp(email, password) {
    if (!supabaseClient) {
        throw new Error('Supabase client is not initialized');
    }
    const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
    });
    return { data, error };
}

async function signIn(email, password) {
    if (!supabaseClient) {
        throw new Error('Supabase client is not initialized');
    }
    const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password,
    });
    return { data, error };
}

async function signOut() {
    if (!supabaseClient) {
        throw new Error('Supabase client is not initialized');
    }
    await supabaseClient.auth.signOut();
}

async function getCurrentUser() {
    if (!supabaseClient) {
        throw new Error('Supabase client is not initialized');
    }
    const { data } = await supabaseClient.auth.getUser();
    return data?.user || null;
}

function onAuthStateChange(callback) {
    if (!supabaseClient) {
        throw new Error('Supabase client is not initialized');
    }
    return supabaseClient.auth.onAuthStateChange(callback);
}

function parseSheetContent(content) {
    if (!content) {
        return {};
    }

    try {
        if (typeof content === 'string') {
            return JSON.parse(content);
        }
        return content;
    } catch (error) {
        return { description: content };
    }
}

function normalizeSheetItem(rawItem) {
    // If the item already has composer, subtitle, genre, description as direct properties
    // (from enriched backend response), use them directly
    if (rawItem.composer !== undefined || rawItem.subtitle !== undefined || 
        rawItem.genre !== undefined || rawItem.description !== undefined) {
        return {
            id: rawItem.id,
            title: rawItem.title || '',
            composer: rawItem.composer || '',
            subtitle: rawItem.subtitle || '',
            genre: rawItem.genre || '',
            description: rawItem.description || '',
            uploadedBy: rawItem.user_id || rawItem.uploadedBy || 'Unknown',
            ownerId: rawItem.user_id || rawItem.ownerId || null,
            uploadDate: rawItem.created_at || rawItem.uploadDate || new Date().toISOString(),
            pdfData: rawItem.download_url || rawItem.file_url || rawItem.pdfData || '',
            comments: rawItem.comments || [],
            ratings: rawItem.ratings || [],
            average_rating: rawItem.average_rating || 0,
            rating_count: rawItem.rating_count || (rawItem.ratings?.length || 0),
            isStorageOnly: rawItem.isStorageOnly || false
        };
    }

    // Otherwise, parse from content
    const metadata = parseSheetContent(rawItem.content);
    return {
        id: rawItem.id,
        title: rawItem.title || '',
        composer: metadata.composer || '',
        subtitle: metadata.subtitle || '',
        genre: metadata.genre || '',
        description: metadata.description || '',
        uploadedBy: rawItem.user_id || rawItem.uploadedBy || 'Unknown',
        ownerId: rawItem.user_id || rawItem.ownerId || null,
        uploadDate: rawItem.created_at || rawItem.uploadDate || new Date().toISOString(),
        pdfData: rawItem.download_url || rawItem.file_url || rawItem.pdfData || '',
        comments: rawItem.comments || [],
        ratings: rawItem.ratings || [],
        average_rating: rawItem.average_rating || 0,
        rating_count: rawItem.rating_count || (rawItem.ratings?.length || 0),
        isStorageOnly: rawItem.isStorageOnly || false
    };
}

async function fetchSheetWithDetails(sheetId) {
    try {
        const sheet = await getSheetDetails(sheetId);
        if (!sheet) {
            throw new Error('Sheet data empty');
        }
        const item = normalizeSheetItem(sheet);
        // Skip comment/rating API calls for storage-only items (no database rows)
        if (item.isStorageOnly) {
            item.comments = [];
            item.ratings = [];
            return item;
        }
        const comments = await getComments(sheetId);
        const ratings = await getRatings(sheetId);
        item.comments = Array.isArray(comments)
            ? comments.map(comment => ({
                user: comment.user_id || comment.user || 'Unknown',
                text: comment.content || comment.text || '',
                date: comment.created_at || comment.date || new Date().toISOString()
            }))
            : [];
        item.ratings = Array.isArray(ratings)
            ? ratings.map(rating => ({
                user: rating.user_id || rating.user || 'Unknown',
                value: rating.rating_value || rating.value || 0,
                date: rating.created_at || rating.date || new Date().toISOString()
            }))
            : [];
        return item;
    } catch (error) {
        console.warn('Backend sheet load failed:', error);
        const fallbackItem = getSheetMusicLibrary().find(entry => entry.id === sheetId) || null;
        if (fallbackItem) {
            fallbackItem.isLocalFallback = true;
        }
        return fallbackItem;
    }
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
        renderHome();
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
    const stats = getProfileStats(currentUserData.username);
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
    renderCommunityUsers();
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
        saveUserCredentials(currentUserData);
        saveSession();
        updateProfileNav();
        document.getElementById("ProfileAvatarPreview").src = dataUrl;
        status.innerText = "Avatar updated successfully.";
    };
    reader.readAsDataURL(file);
}

function renderCommunityUsers() {
    if (!isUserLoggedIn) {
        return;
    }
    const communityList = document.getElementById("CommunityList");
    if (!communityList) {
        return;
    }
    const users = getSavedUsers().filter(user => user.username !== currentUserData.username);
    if (users.length === 0) {
        communityList.innerHTML = "<p>No other community members found yet.</p>";
        return;
    }
    const rows = users.map(user => {
        const uploads = getSheetMusicLibrary().filter(item => item.uploadedBy === user.username).length;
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
    renderUserProfilePanel(username, target, fromCatalog);
    target.classList.remove("hidden-panel");
    target.classList.add("active-panel");
}

function renderUserProfilePanel(username, container, isCatalog) {
    const user = findUser(username);
    if (!user) {
        alert("User not found.");
        return;
    }
    const uploads = getSheetMusicLibrary().filter(item => item.uploadedBy === user.username);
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

function sendUserMessage(recipientUsername) {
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
    const recipient = findUser(recipientUsername);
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
    saveUserCredentials(recipient);
    textArea.value = "";
    alert(`Message sent to ${recipient.username}.`);
}

function markMessagesRead() {
    if (!currentUserData?.messages) {
        return;
    }
    currentUserData.messages = currentUserData.messages.map(message => ({ ...message, read: true }));
    saveUserCredentials(currentUserData);
}

function clearUserMessages() {
    if (!isUserLoggedIn) {
        return;
    }
    currentUserData.messages = [];
    saveUserCredentials(currentUserData);
    renderInbox();
}

function saveProfileChanges() {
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

    saveUserCredentials(savedUser);
    currentUserData = savedUser;
    saveSession();
    renderProfile();
    status.innerText = "Profile updated successfully.";
}

function getProfileStats(username) {
    const items = getSheetMusicLibrary();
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

function renderHome() {
    const message = isUserLoggedIn
        ? `Welcome back, ${currentUserData.username}! Browse the catalog or upload new sheet music.`
        : "Browse the catalog, upload sheet music, and enjoy the score library. Register to save your uploads and personalize your profile.";
    document.getElementById("HomeMessage").innerText = message;
    const highlights = document.getElementById("HomeHighlights");
    const items = getSheetMusicLibrary();
    if (!highlights) return;

    if (isUserLoggedIn) {
        const stats = getProfileStats(currentUserData.username);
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

async function restoreSupabaseSession() {
    if (!supabaseClient) {
        return null;
    }
    try {
        const user = await getCurrentUser();
        return user;
    } catch (error) {
        console.warn("Could not restore Supabase session:", error);
        return null;
    }
}

async function SiteLoaded() {
    ensureDeveloperAccount();
    initSupabaseClient();
    const supabaseUser = await restoreSupabaseSession();
    if (supabaseUser) {
        let savedUser = findUser(supabaseUser.email);
        if (!savedUser) {
            savedUser = {
                username: supabaseUser.email,
                email: supabaseUser.email,
                ip: await retrieveIP(),
                lastLogin: new Date().toISOString(),
                banned: false,
                notifications: [],
                messages: [],
                avatar: "Reference/profiledefault.png",
            };
        } else {
            savedUser.ip = await retrieveIP();
            savedUser.lastLogin = new Date().toISOString();
        }
        saveUserCredentials(savedUser);
        UserLoggedIn(savedUser);
    } else {
        loadUserSession();
    }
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
    renderHome();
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
            updateProfileNav();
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
    if (!isUserLoggedIn || !currentUserData) {
        return false;
    }
    if (item.ownerId) {
        return item.ownerId === currentUserData.id;
    }
    return item.uploadedBy === currentUserData.username;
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

async function renderCatalog() {
    const catalogList = document.getElementById("CatalogList");
    const status = document.getElementById("UploadStatus");
    catalogList.style.display = "block";
    document.getElementById("SheetMusicViewer").style.display = "none";
    catalogList.innerHTML = "";
    status.innerText = "";

    let items = await fetchCatalogItems();
    if (!Array.isArray(items) || items.length === 0) {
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
        const rating = item.ratings?.length > 0
            ? (item.ratings.reduce((sum, r) => sum + r.value, 0) / item.ratings.length).toFixed(1)
            : item.average_rating ? parseFloat(item.average_rating).toFixed(1) : "--";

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

    const subtitle = document.getElementById("sheetSubtitle").value.trim();
    const genre = document.getElementById("sheetGenre").value.trim();
    if (!genre) {
        status.innerText = "Please add a genre.";
        return;
    }
    const description = document.getElementById("sheetDescription").value.trim();
    const file = fileInput.files[0];
    if (file.type !== "application/pdf") {
        status.innerText = "Only PDF files are supported.";
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        status.innerText = "PDF too large; max 5 MB.";
        return;
    }

    try {
        status.innerText = "Uploading PDF to storage...";
        const fileUrl = await uploadPdfToStorage(file);
        const metadata = {
            composer,
            subtitle,
            genre,
            description
        };
        const response = await uploadSheet(currentUserData?.id || currentUserData?.username, title, metadata, fileUrl);
        if (response?.error) {
            throw new Error(response.error);
        }
        status.innerText = "Sheet music uploaded successfully.";
        fileInput.value = "";
        document.getElementById("sheetTitle").value = "";
        document.getElementById("sheetComposer").value = "";
        document.getElementById("sheetSubtitle").value = "";
        document.getElementById("sheetGenre").value = "";
        document.getElementById("sheetDescription").value = "";
        renderCatalog();
    } catch (error) {
        console.error('Upload failed:', error);
        status.innerText = `Upload failed: ${error.message}`;
    }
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
    let item = await fetchSheetWithDetails(id);
    if (!item) {
        alert("Sheet music not found.");
        return;
    }
    currentSheetMusicId = id;
    currentSheetMusicItem = item;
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
    currentSheetMusicItem = null;
    document.getElementById("SheetMusicViewer").style.display = "none";
    document.getElementById("CatalogList").style.display = "block";
    renderCatalog();
}

function renderSheetMusicViewer(item) {
    document.getElementById("ViewerTitle").innerText = item.title;
    const subtitleText = item.subtitle ? ` — ${escapeHtml(item.subtitle)}` : "";
    const uploaderButton = `<button type="button" class="uploader-link" onclick="showOtherUserProfile('${encodeURIComponent(item.uploadedBy)}', true)">${escapeHtml(item.uploadedBy)}</button>`;
    document.getElementById("ViewerMeta").innerHTML = `${escapeHtml(item.composer)}${subtitleText} | Genre: ${escapeHtml(item.genre || "Unknown")} | Uploaded by: ${uploaderButton} | Uploaded: ${new Date(item.uploadDate).toLocaleString()}`;
    document.getElementById("ViewerPdf").src = item.pdfData;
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
    if (item.isLocalFallback || item.isStorageOnly) {
        const note = document.createElement("p");
        note.style.color = "#a00";
        note.innerText = "This entry is local sample data only. Comments and ratings are not available for local fallback items.";
        commentsHtml.appendChild(note);
    } else if (isUserLoggedIn) {
        const commentBox = document.createElement("div");
        commentBox.innerHTML = `<textarea id="CommentText" rows="3" placeholder="Write your comment..."></textarea><br><button type="button" onclick="submitComment()">Add Comment</button>`;
        commentsHtml.appendChild(commentBox);
    }
    commentsSection.innerHTML = "";
    commentsSection.appendChild(commentsHtml);
    commentsSection.appendChild(commentsHtml);

    const ratingSection = document.getElementById("ViewerRating");
    const averageRating = item.ratings.length > 0
        ? (item.ratings.reduce((sum, r) => sum + r.value, 0) / item.ratings.length).toFixed(1)
        : item.average_rating ? parseFloat(item.average_rating).toFixed(1) : "Not rated yet";
        let ratingHtml = `<h3>Rating</h3><p>Average: ${averageRating}</p>`;
    if (item.isLocalFallback || item.isStorageOnly) {
        ratingHtml += `<p style="color:#a00">This entry is local sample data only. Ratings are not available for local fallback items.</p>`;
    } else if (isUserLoggedIn) {
        ratingHtml += `<label for="RatingValue">Your rating:</label> <select id="RatingValue"><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option></select> <button type="button" onclick="submitRating()">Rate</button>`;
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

function saveSheetMusicChanges() {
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

    const items = getSheetMusicLibrary();
    const item = items.find(entry => entry.id === currentSheetMusicId);
    if (!item) {
        alert("Sheet music not found.");
        return;
    }
    if (!isItemOwner(item)) {
        alert("Only the owner can edit this upload.");
        return;
    }

    item.title = title;
    item.subtitle = subtitle;
    item.composer = composer;
    item.genre = genre;
    item.description = description;
    saveSheetMusicLibrary(items);
    renderSheetMusicViewer(item);
    renderCatalog();
    alert("Your upload details have been updated.");
}

function deleteSheetMusic() {
    if (!isUserLoggedIn || !currentSheetMusicId) {
        alert("Please log in and select your sheet music to delete.");
        return;
    }
    const items = getSheetMusicLibrary();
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
    const remaining = items.filter(entry => entry.id !== currentSheetMusicId);
    saveSheetMusicLibrary(remaining);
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
    try {
        if (currentSheetMusicItem?.isLocalFallback) {
            throw new Error('Comments are not available for local fallback items.');
        }
        const result = await addComment(currentSheetMusicId, currentUserData.id, commentText);
        if (result?.error) {
            throw new Error(result.error);
        }
        const item = await fetchSheetWithDetails(currentSheetMusicId);
        if (item) {
            renderSheetMusicViewer(item);
        }
    } catch (error) {
        console.error('Comment failed:', error);
        alert(`Could not submit comment: ${error.message}`);
    }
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
    try {
        if (currentSheetMusicItem?.isLocalFallback) {
            throw new Error('Ratings are not available for local fallback items.');
        }
        const result = await addRating(currentSheetMusicId, currentUserData.id, ratingValue);
        if (result?.error) {
            throw new Error(result.error);
        }
        const item = await fetchSheetWithDetails(currentSheetMusicId);
        if (item) {
            renderSheetMusicViewer(item);
        }
    } catch (error) {
        console.error('Rating failed:', error);
        alert(`Could not submit rating: ${error.message}`);
    }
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

function refreshCurrentUserData() {
    if (!currentUserData?.username) {
        return;
    }
    const latest = findUser(currentUserData.username);
    if (latest) {
        currentUserData = latest;
        saveSession();
    }
}

function getSavedUsers() {
    const saved = localStorage.getItem("savedUsers");
    if (!saved) {
        return [];
    }

    try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
            return parsed;
        }
        if (parsed && parsed.username) {
            return [parsed];
        }
    } catch (error) {
        console.warn("Failed to parse saved user data:", error);
    }
    return [];
}

function setSavedUsers(users) {
    localStorage.setItem("savedUsers", JSON.stringify(users));
}


function setLoginStatus(message) {
    const status = document.getElementById("LoginStatus");
    if (status) {
        status.innerText = message;
    }
}

function ensureDeveloperAccount() {
    const developer = findUser(DEVELOPER_USERNAME);
    if (!developer) {
        saveUserCredentials({
            username: DEVELOPER_USERNAME,
            password: DEVELOPER_PASSWORD,
            ip: "developer",
            lastLogin: null,
            banned: false,
            notifications: [],
            messages: [],
        });
    }
}

function findUser(username) {
    return getSavedUsers().find(user => user.username === username) || null;
}

function getSavedUser() {
    const users = getSavedUsers();
    return users.length > 0 ? users[0] : null;
}

function saveUserCredentials(userData) {
    if (!userData.avatar) {
        userData.avatar = "Reference/profiledefault.png";
    }
    if (!Array.isArray(userData.messages)) {
        userData.messages = userData.messages || [];
    }
    const users = getSavedUsers();
    const existingIndex = users.findIndex(user => user.username === userData.username);
    if (existingIndex >= 0) {
        users[existingIndex] = userData;
    } else {
        users.push(userData);
    }
    setSavedUsers(users);
}

function clearAllUsers() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    localStorage.removeItem("savedUsers");
    document.getElementById("DevOutput").innerText = "All registered users have been cleared.";
    alert("All user registrations removed.");
}

function showDevUserStats() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    const users = getSavedUsers();
    let output = `Total registered users: ${users.length}`;
    if (users.length > 0) {
        output += "\n\nUsers:\n" + users.map(u => `${u.username} (last login: ${u.lastLogin}, ip: ${u.ip}, banned: ${u.banned ? "yes" : "no"}, notifications: ${u.notifications?.length || 0})`).join("\n");
    }
    document.getElementById("DevOutput").innerText = output;
}

function banUser() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    const username = document.getElementById("DevUsername").value.trim();
    if (!username) {
        alert("Enter a username to ban.");
        return;
    }
    const user = findUser(username);
    if (!user) {
        alert("User not found.");
        return;
    }
    if (user.banned) {
        alert("User is already banned.");
        return;
    }
    user.banned = true;
    saveUserCredentials(user);
    document.getElementById("DevOutput").innerText = `User ${username} has been banned.`;
}

function unbanUser() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    const username = document.getElementById("DevUsername").value.trim();
    if (!username) {
        alert("Enter a username to unban.");
        return;
    }
    const user = findUser(username);
    if (!user) {
        alert("User not found.");
        return;
    }
    if (!user.banned) {
        alert("User is not banned.");
        return;
    }
    user.banned = false;
    saveUserCredentials(user);
    document.getElementById("DevOutput").innerText = `User ${username} has been unbanned.`;
}

function showBannedUsers() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    const users = getSavedUsers().filter(user => user.banned);
    if (users.length === 0) {
        document.getElementById("DevOutput").innerText = "No banned users.";
        return;
    }
    document.getElementById("DevOutput").innerText = `Banned users:\n${users.map(user => user.username).join("\n")}`;
}

function notifyUsers() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    const message = document.getElementById("DevMessage").value.trim();
    if (!message) {
        alert("Enter a notification message.");
        return;
    }
    const users = getSavedUsers();
    if (users.length === 0) {
        document.getElementById("DevOutput").innerText = "No users to notify.";
        return;
    }
    users.forEach(user => {
        if (!Array.isArray(user.notifications)) {
            user.notifications = [];
        }
        user.notifications.push({ text: message, date: new Date().toISOString() });
    });
    setSavedUsers(users);
    document.getElementById("DevOutput").innerText = `Notified ${users.length} users.`;
}

function clearNotifications() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    const users = getSavedUsers();
    if (users.length === 0) {
        document.getElementById("DevOutput").innerText = "No users to clear notifications for.";
        return;
    }
    users.forEach(user => {
        user.notifications = [];
    });
    setSavedUsers(users);
    document.getElementById("DevOutput").innerText = "Cleared notifications for all users.";
}

function saveSession() {
    const sessionData = {
        isUserLoggedIn: isUserLoggedIn,
        userData: currentUserData,
    };
    localStorage.setItem("sessionData", JSON.stringify(sessionData));
}

function clearSession() {
    localStorage.removeItem("sessionData");
}

function UserLoggedIn(userData) {
    isUserLoggedIn = true;
    currentUserData = userData || currentUserData || getSavedUser() || { username: "Guest", ip: "unknown", lastLogin: new Date().toISOString(), avatar: "Reference/profiledefault.png" };
    isDeveloper = currentUserData?.username === DEVELOPER_USERNAME;
    setProfileVisibility(true);
    updateAuthNav();
    updateDevNav();
    updateProfileNav();
    saveSession();
    Home();
}

function UserLoggedOut() {
    isUserLoggedIn = false;
    currentUserData = null;
    setProfileVisibility(false);
    updateAuthNav();
    clearSession();
    resetProfileNav();
    Home();
}

async function Logout() {
    if (supabaseClient) {
        try {
            await signOut();
        } catch (error) {
            console.warn("Supabase sign out failed:", error);
        }
    }
    UserLoggedOut();
}

const loginFormHTML = document.getElementById("LoginForm");
const registerFormHTML = document.getElementById("RegisterForm");

function showLoginForm() {
    document.getElementById("DeveloperContent").style.display = "none";
    document.getElementById("NotificationsContent").style.display = "none";
    document.getElementById("SheetMusicViewer").style.display = "none";
    document.getElementById("ProfileContent").style.display = "none";
    document.getElementById("LoginForm").style.display = "block";
    document.getElementById("RegisterForm").style.display = "none";
    // Clear status messages
    document.getElementById("LoginStatus").innerText = "";
    document.getElementById("RegisterStatus").innerText = "";
}

function showRegisterForm() {
    document.getElementById("DeveloperContent").style.display = "none";
    document.getElementById("NotificationsContent").style.display = "none";
    document.getElementById("SheetMusicViewer").style.display = "none";
    document.getElementById("ProfileContent").style.display = "none";
    document.getElementById("RegisterForm").style.display = "block";
    document.getElementById("LoginForm").style.display = "none";
    // Clear status messages
    document.getElementById("LoginStatus").innerText = "";
    document.getElementById("RegisterStatus").innerText = "";
}

async function submitLog() {
    const username = document.getElementById("loginUsername").value.trim();
    const email = document.getElementById("email").value.trim().toLowerCase();
    const password = document.getElementById("password").value;
    
    if (!username || !email || !password) {
        alert("Please enter username, email and password.");
        return;
    }

    try {
        // First, try to sign in with Supabase using email
        const { data, error } = await signIn(email, password);
        if (error) {
            alert(error.message || "Login failed. Please check your credentials.");
            return;
        }

        const user = data?.user;
        if (!user) {
            alert("Login failed: no user returned.");
            return;
        }

        // Check if username exists in our local user database
        let savedUser = findUser(username);
        if (!savedUser) {
            // If username doesn't exist, check if email exists
            const users = getSavedUsers();
            const existingUser = users.find(u => u.email === email);
            if (existingUser) {
                savedUser = existingUser;
                // Update username if different
                if (savedUser.username !== username) {
                    // Remove old username entry and save with new one
                    const updatedUsers = users.filter(u => u.username !== savedUser.username);
                    savedUser.username = username;
                    updatedUsers.push(savedUser);
                    setSavedUsers(updatedUsers);
                }
            } else {
                // Create new user entry
                savedUser = {
                    id: user.id,
                    username: username,
                    email: email,
                    ip: await retrieveIP(),
                    lastLogin: new Date().toISOString(),
                    banned: false,
                    notifications: [],
                    messages: [],
                    avatar: "Reference/profiledefault.png",
                };
                saveUserCredentials(savedUser);
            }
        } else {
            // Update existing user
            savedUser.id = user.id;
            savedUser.email = email;
            savedUser.ip = await retrieveIP();
            savedUser.lastLogin = new Date().toISOString();
            saveUserCredentials(savedUser);
        }

        alert("Logged in successfully!");
        UserLoggedIn(savedUser);
        loginFormHTML.style.display = "none";
        registerFormHTML.style.display = "none";
        setLoginStatus("");
        
        // Clear form fields
        document.getElementById("loginUsername").value = "";
        document.getElementById("email").value = "";
        document.getElementById("password").value = "";
        
    } catch (error) {
        alert(error.message || "Login failed.");
    }
}

async function submitReg() {
    const username = document.getElementById("newUsername").value.trim();
    const newEmail = document.getElementById("newEmail").value.trim().toLowerCase();
    const newPassword = document.getElementById("newPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const status = document.getElementById("RegisterStatus");

    if (!username || !newEmail || !newPassword || !confirmPassword) {
        status.innerText = "Please complete all registration fields.";
        return;
    }

    if (username.length < 3) {
        status.innerText = "Username must be at least 3 characters.";
        return;
    }

    if (newPassword !== confirmPassword) {
        status.innerText = "Passwords do not match!";
        return;
    }

    if (newPassword.length < 4) {
        status.innerText = "Password must be at least 4 characters.";
        return;
    }

    // Check if username already exists
    const existingUser = findUser(username);
    if (existingUser) {
        status.innerText = "Username already taken. Please choose another.";
        return;
    }

    // Check if email already exists
    const users = getSavedUsers();
    const existingEmail = users.find(u => u.email === newEmail);
    if (existingEmail) {
        status.innerText = "Email already registered. Please login or use another email.";
        return;
    }

    try {
        const { data, error } = await signUp(newEmail, newPassword);
        if (error) {
            status.innerText = error.message || "Registration failed.";
            return;
        }

        const user = data?.user;
        if (!user) {
            status.innerText = "Registration successful! Please check your email to verify your account.";
            registerFormHTML.style.display = "none";
            loginFormHTML.style.display = "block";
            return;
        }

        const savedUser = {
            id: user.id,
            username: username,
            email: newEmail,
            ip: await retrieveIP(),
            lastLogin: new Date().toISOString(),
            banned: false,
            notifications: [],
            messages: [],
            avatar: "Reference/profiledefault.png",
        };
        saveUserCredentials(savedUser);

        status.innerText = "Registration successful! You are now logged in.";
        alert("Registration successful! Welcome, " + username + "!");
        
        UserLoggedIn(savedUser);
        loginFormHTML.style.display = "none";
        registerFormHTML.style.display = "none";
        
        // Clear form fields
        document.getElementById("newUsername").value = "";
        document.getElementById("newEmail").value = "";
        document.getElementById("newPassword").value = "";
        document.getElementById("confirmPassword").value = "";
        
    } catch (error) {
        status.innerText = error.message || "Registration failed.";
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

// after login/registration, site saves user data, ip and login status, so next time user opens the site, they are already logged in.
