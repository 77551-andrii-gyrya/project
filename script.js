var isHomeShown = true;
var isCatalogShown = false;
var isAboutUSShown = false;
var isContactShown = false;
var isLoginShown = false;

var isUserLoggedIn = false;
var currentUserData = null;
var isDeveloper = false;
var currentSheetMusicId = null;
var currentSheetMusicItem = null;

const API_BASE_URL = 'http://localhost:3000/api';
const SUPABASE_URL = 'https://duuebhwxgqnklfwqrnon.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_r5Ifong7uapdREynXDoWfQ_MFwoF6YG';
const SUPABASE_STORAGE_BUCKET = 'sheet-music';
let supabaseClient = null;

// ===== RATING UI FUNCTIONS =====
function updateRatingUI(item) {
    const avgDisplay = document.getElementById('AverageRatingDisplay');
    const countDisplay = document.getElementById('RatingCountDisplay');
    const starDisplay = document.getElementById('StarDisplay');
    const userRatingDisplay = document.getElementById('UserRatingDisplay');
    const ratingForm = document.getElementById('RatingForm');
    const ratingNote = document.getElementById('RatingNote');
    const removeBtn = document.getElementById('RemoveRatingBtn');
    const status = document.getElementById('RatingStatus');
    
    // Clear status
    if (status) status.innerText = '';
    
    // Check if local fallback
    if (item.isLocalFallback || item.isStorageOnly) {
        ratingNote.style.display = 'block';
        ratingForm.style.display = 'none';
        
        // Show local ratings if any
        if (item.ratings && item.ratings.length > 0) {
            const avg = item.ratings.reduce((sum, r) => sum + r.value, 0) / item.ratings.length;
            avgDisplay.innerText = avg.toFixed(1);
            countDisplay.innerText = `(${item.ratings.length} ratings - local)`;
            updateStarDisplay(starDisplay, avg);
        } else {
            avgDisplay.innerText = '--';
            countDisplay.innerText = '(0 ratings)';
            starDisplay.innerText = '☆☆☆☆☆';
        }
        return;
    }
    
    // Hide note for real items
    ratingNote.style.display = 'none';
    ratingForm.style.display = 'block';
    
    // Update average rating
    if (item.average_rating > 0) {
        avgDisplay.innerText = item.average_rating.toFixed(1);
        countDisplay.innerText = `(${item.rating_count || 0} ratings)`;
        updateStarDisplay(starDisplay, item.average_rating);
    } else {
        avgDisplay.innerText = '--';
        countDisplay.innerText = '(0 ratings)';
        starDisplay.innerText = '☆☆☆☆☆';
    }
    
    // Check if user already rated
    if (isUserLoggedIn && item.ratings) {
        const userRating = item.ratings.find(r => r.user_id === currentUserData.id || r.user === currentUserData.username);
        if (userRating) {
            userRatingDisplay.innerText = `Your rating: ${userRating.value} ⭐`;
            removeBtn.style.display = 'inline-block';
            // Preselect the user's rating in the dropdown
            const select = document.getElementById('RatingValue');
            if (select) select.value = userRating.value;
        } else {
            userRatingDisplay.innerText = '';
            removeBtn.style.display = 'none';
        }
    } else {
        userRatingDisplay.innerText = '';
        removeBtn.style.display = 'none';
    }
}

function updateStarDisplay(element, rating) {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    let stars = '';
    for (let i = 0; i < fullStars; i++) {
        stars += '★';
    }
    if (hasHalfStar) {
        stars += '★'; // Half star
    }
    const emptyStars = 5 - Math.ceil(rating);
    for (let i = 0; i < emptyStars; i++) {
        stars += '☆';
    }
    // Ensure we always show 5 stars
    while (stars.length < 5) {
        stars += '☆';
    }
    element.innerText = stars;
}

// ===== REMOVE RATING FUNCTION =====
async function removeRating() {
    if (!isUserLoggedIn) {
        alert("Please log in to remove your rating.");
        return;
    }
    
    if (currentSheetMusicItem?.isLocalFallback) {
        // Remove local rating
        const items = getSheetMusicLibrary();
        const item = items.find(i => i.id === currentSheetMusicId);
        if (item) {
            item.ratings = item.ratings.filter(r => r.user !== currentUserData.username);
            if (item.ratings.length > 0) {
                const sum = item.ratings.reduce((acc, r) => acc + r.value, 0);
                item.average_rating = sum / item.ratings.length;
                item.rating_count = item.ratings.length;
            } else {
                item.average_rating = 0;
                item.rating_count = 0;
            }
            saveSheetMusicLibrary(items);
            const updatedItem = items.find(i => i.id === currentSheetMusicId);
            renderSheetMusicViewer(updatedItem);
            alert("Rating removed locally!");
        }
        return;
    }
    
    // For real items, we need to find the rating ID and delete it
    try {
        // Get user's rating
        const ratingsData = await getRatings(currentSheetMusicId);
        const userRating = ratingsData?.ratings?.find(r => r.user_id === currentUserData.id);
        if (userRating && userRating.id) {
            await deleteRating(userRating.id);
            const item = await fetchSheetWithDetails(currentSheetMusicId);
            if (item) {
                renderSheetMusicViewer(item);
            }
            alert("Rating removed successfully!");
        } else {
            alert("No rating found to remove.");
        }
    } catch (error) {
        console.error('Remove rating failed:', error);
        alert(`Could not remove rating: ${error.message}`);
    }
}

// ===== UPDATE COMMENTS UI =====
function updateCommentsUI(item) {
    const commentsList = document.getElementById('CommentsList');
    const commentCount = document.getElementById('CommentCount');
    const commentForm = document.getElementById('CommentForm');
    const commentNote = document.getElementById('CommentNote');
    const status = document.getElementById('CommentStatus');
    
    // Clear status
    if (status) status.innerText = '';
    
    // Update count
    if (commentCount) {
        commentCount.innerText = item.comments?.length || 0;
    }
    
    // Check if local fallback
    if (item.isLocalFallback || item.isStorageOnly) {
        commentNote.style.display = 'block';
        commentForm.style.display = 'none';
    } else {
        commentNote.style.display = 'none';
        commentForm.style.display = isUserLoggedIn ? 'block' : 'none';
    }
    
    // Render comments
    if (commentsList) {
        if (!item.comments || item.comments.length === 0) {
            commentsList.innerHTML = '<p style="color:#666;padding:20px;text-align:center;background:white;border-radius:8px;">No comments yet. Be the first to comment!</p>';
            return;
        }
        
        commentsList.innerHTML = '';
        // Show newest comments first
        const sortedComments = [...item.comments].reverse();
        sortedComments.forEach(comment => {
            const div = document.createElement('div');
            div.className = 'comment-item';
            
            const header = document.createElement('div');
            header.className = 'comment-header';
            
            const userSpan = document.createElement('span');
            userSpan.className = 'comment-user';
            userSpan.innerText = comment.user || 'Unknown';
            
            const dateSpan = document.createElement('span');
            dateSpan.className = 'comment-date';
            dateSpan.innerText = new Date(comment.date).toLocaleString();
            
            header.appendChild(userSpan);
            
            // Add local badge
            if (comment.isLocal) {
                const badge = document.createElement('span');
                badge.className = 'comment-local-badge';
                badge.innerText = 'local';
                header.appendChild(badge);
            }
            
            header.appendChild(dateSpan);
            
            const textDiv = document.createElement('div');
            textDiv.className = 'comment-text';
            textDiv.innerText = comment.text;
            
            div.appendChild(header);
            div.appendChild(textDiv);
            
            // Add delete button for own comments
            if (isUserLoggedIn && 
                (comment.user_id === currentUserData.id || 
                 comment.user === currentUserData.username || 
                 comment.isLocal)) {
                const actions = document.createElement('div');
                actions.className = 'comment-actions';
                const deleteBtn = document.createElement('button');
                deleteBtn.type = 'button';
                deleteBtn.innerText = 'Delete';
                deleteBtn.onclick = () => deleteCommentHandler(comment.id, comment.isLocal);
                actions.appendChild(deleteBtn);
                div.appendChild(actions);
            }
            
            commentsList.appendChild(div);
        });
    }
}

// ===== UPDATED DELETE COMMENT HANDLER =====
async function deleteCommentHandler(commentId, isLocal = false) {
    if (!confirm("Delete this comment?")) return;
    
    if (isLocal) {
        // Delete local comment
        const items = getSheetMusicLibrary();
        const item = items.find(i => i.id === currentSheetMusicId);
        if (item) {
            item.comments = item.comments.filter(c => c.id !== commentId);
            saveSheetMusicLibrary(items);
            const updatedItem = items.find(i => i.id === currentSheetMusicId);
            renderSheetMusicViewer(updatedItem);
            alert("Comment deleted locally!");
        }
        return;
    }
    
    try {
        await deleteComment(commentId);
        const item = await fetchSheetWithDetails(currentSheetMusicId);
        if (item) {
            renderSheetMusicViewer(item);
        }
        alert("Comment deleted!");
    } catch (error) {
        console.error('Delete failed:', error);
        alert(`Could not delete comment: ${error.message}`);
    }
}

// ===== SUBMIT COMMENT =====
async function submitComment() {
    if (!isUserLoggedIn) {
        alert("Log in to comment.");
        return;
    }
    
    const commentText = document.getElementById("CommentText")?.value?.trim() || "";
    if (!commentText) {
        alert("Enter a comment.");
        return;
    }
    
    // For real items (not local fallback)
    if (!currentSheetMusicItem?.isLocalFallback) {
        try {
            // This sends to the backend API
            const result = await addComment(currentSheetMusicId, currentUserData.id, commentText);
            if (result?.error) {
                throw new Error(result.error);
            }
            // Refresh the sheet data
            const item = await fetchSheetWithDetails(currentSheetMusicId);
            if (item) {
                renderSheetMusicViewer(item);
            }
            document.getElementById("CommentText").value = "";
            alert("Comment added successfully!");
        } catch (error) {
            console.error('Comment failed:', error);
            alert(`Could not submit comment: ${error.message}`);
        }
    } else {
        // Save comment locally
        const items = getSheetMusicLibrary();
        const item = items.find(i => i.id === currentSheetMusicId);
        if (item) {
            if (!item.comments) item.comments = [];
            const newComment = {
                id: Date.now().toString(),
                user: currentUserData.username || 'You',
                text: commentText,
                date: new Date().toISOString(),
                isLocal: true,
                user_id: currentUserData.id
            };
            item.comments.push(newComment);
            saveSheetMusicLibrary(items);
            const updatedItem = items.find(i => i.id === currentSheetMusicId);
            renderSheetMusicViewer(updatedItem);
            document.getElementById("CommentText").value = "";
            if (status) {
                status.innerText = 'Comment saved locally!';
                status.style.color = '#28a745';
            }
            setTimeout(() => {
                if (status) status.innerText = '';
            }, 3000);
        }
        return;
    }
}

// ===== UPDATED SUBMIT COMMENT =====

// ===== ADD COMMENT API CALL =====
async function addComment(sheetId, userId, content) {
    // This sends the comment to the backend
    const response = await fetch(`${API_BASE_URL}/sheets/${sheetId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            user_id: userId,
            content: content
        })
    });
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `API error: ${response.status}`);
    }
    const data = await response.json();
    if (data?.error) {
        throw new Error(data.error);
    }
    return data;
}

// ===== SUBMIT RATING =====
async function submitRating() {
    if (!isUserLoggedIn) {
        alert("Log in to rate.");
        return;
    }
    
    const ratingSelect = document.getElementById("RatingValue");
    const ratingValue = ratingSelect ? parseInt(ratingSelect.value, 10) : 0;
    if (!ratingValue || ratingValue < 1 || ratingValue > 5) {
        alert("Select a valid rating.");
        return;
    }
    
    // For real items (not local fallback)
    if (!currentSheetMusicItem?.isLocalFallback) {
        try {
            // This sends to the backend API
            const result = await addRating(currentSheetMusicId, currentUserData.id, ratingValue);
            if (result?.error) {
                throw new Error(result.error);
            }
            // Refresh the sheet data
            const item = await fetchSheetWithDetails(currentSheetMusicId);
            if (item) {
                renderSheetMusicViewer(item);
            }
            alert("Rating submitted successfully!");
        } catch (error) {
            console.error('Rating failed:', error);
            alert(`Could not submit rating: ${error.message}`);
        }
    } else {
         // Save rating locally
        const items = getSheetMusicLibrary();
        const item = items.find(i => i.id === currentSheetMusicId);
        if (item) {
            if (!item.ratings) item.ratings = [];
            // Check if user already rated
            const existingRating = item.ratings.find(r => r.user === currentUserData.username);
            if (existingRating) {
                existingRating.value = ratingValue;
                existingRating.date = new Date().toISOString();
            } else {
                item.ratings.push({
                    id: Date.now().toString(),
                    user: currentUserData.username || 'You',
                    value: ratingValue,
                    date: new Date().toISOString(),
                    isLocal: true,
                    user_id: currentUserData.id
                });
            }
            // Update average
            const sum = item.ratings.reduce((acc, r) => acc + r.value, 0);
            item.average_rating = sum / item.ratings.length;
            item.rating_count = item.ratings.length;
            
            saveSheetMusicLibrary(items);
            const updatedItem = items.find(i => i.id === currentSheetMusicId);
            renderSheetMusicViewer(updatedItem);
            if (status) {
                status.innerText = 'Rating saved locally!';
                status.style.color = '#28a745';
            }
            setTimeout(() => {
                if (status) status.innerText = '';
            }, 3000);
        }
        return;
    }
}

// ===== UPDATED SUBMIT RATING =====
// ===== ADD RATING API CALL =====
async function addRating(sheetId, userId, ratingValue) {
    // This sends the rating to the backend
    const response = await fetch(`${API_BASE_URL}/sheets/${sheetId}/ratings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            user_id: userId,
            rating_value: ratingValue
        })
    });
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `API error: ${response.status}`);
    }
    const data = await response.json();
    if (data?.error) {
        throw new Error(data.error);
    }
    return data;
}

function initSupabaseClient() {
    if (typeof supabase !== 'undefined' && supabase?.createClient) {
        supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        console.log('Supabase client initialized');
    } else {
        console.warn('Supabase library not loaded');
    }
}

// ===== DEVELOPER FUNCTIONS =====
function checkIsDeveloper(userData) {
    return userData?.isDev === true;
}

// ===== SUPABASE AUTH FUNCTIONS =====
// ===== REGISTRATION VIA BACKEND (bypasses rate limits) =====
// ===== REGISTRATION VIA BACKEND (bypasses rate limits) =====
async function signUpBackend(email, password, username) {
    try {
        console.log('Registering via backend for:', email);
        console.log('API URL:', `${API_BASE_URL}/auth/register`);
        
        const response = await fetch(`${API_BASE_URL}/auth/register`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                email: email,
                password: password,
                username: username
            })
        });
        
        console.log('Response status:', response.status);
        console.log('Response headers:', response.headers);
        
        // Check if response is JSON
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
            // If not JSON, get the text for debugging
            const text = await response.text();
            console.error('Non-JSON response:', text.substring(0, 200));
            throw new Error('Server returned non-JSON response. Make sure the backend is running.');
        }
        
        const data = await response.json();
        console.log('Backend registration response:', data);
        
        if (!response.ok) {
            if (data.error === 'ALREADY_REGISTERED') {
                const error = new Error('ALREADY_REGISTERED');
                error.message = data.message || 'Email already registered';
                throw error;
            }
            throw new Error(data.error || 'Registration failed');
        }
        
        return { data, error: null };
    } catch (error) {
        console.error('Backend registration error:', error);
        return { data: null, error: error };
    }
}

async function updateUserStatsIfEmpty(userId, email, username, password) {
    try {
        const response = await fetch(`${API_BASE_URL}/users/${userId}/stats`);
        if (response.ok) {
            const stats = await response.json();
            // Check if any fields are empty
            if (!stats.username || !stats.email || !stats.password) {
                console.log('Updating empty user_stats fields...');
                const updateResponse = await fetch(`${API_BASE_URL}/users/${userId}/stats`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        user_id: userId,
                        email: email || stats.email,
                        username: username || stats.username,
                        password: password || stats.password,
                        isDev: stats.isDev || false,
                        total_sheets: stats.total_sheets || 0,
                        total_ratings: stats.total_ratings || 0,
                        total_comments: stats.total_comments || 0
                    })
                });
                if (updateResponse.ok) {
                    console.log('User_stats updated successfully');
                }
            }
        }
    } catch (error) {
        console.warn('Could not update user_stats:', error);
    }
}

async function signIn(email, password) {
    if (!supabaseClient) {
        throw new Error('Supabase client is not initialized');
    }
    const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password,
    });
    
    console.log('SignIn response:', { data, error });
    
    // If login successful, ensure user_stats exists
    if (data?.user && !error) {
        try {
            // Check if user_stats exists
            const { data: statsData, error: statsError } = await supabaseClient
                .from('user_stats')
                .select('*')
                .eq('user_id', data.user.id)
                .maybeSingle();
            
            console.log('User stats on login:', statsData, statsError);
            
            if (!statsData && !statsError) {
                // Create user_stats if it doesn't exist
                const username = data.user.email.split('@')[0];
                console.log('Creating user_stats for user on login...');
                const { error: insertError } = await supabaseClient
                    .from('user_stats')
                    .insert([{
                        user_id: data.user.id,
                        email: data.user.email,
                        username: username,
                        isDev: false,
                        total_sheets: 0,
                        total_ratings: 0,
                        total_comments: 0,
                        updated_at: new Date().toISOString()
                    }]);
                
                if (insertError) {
                    console.error('Could not create user_stats on login:', insertError);
                } else {
                    console.log('User_stats created on login');
                }
            }
        } catch (error) {
            console.warn('Error checking user_stats:', error);
        }
    }
    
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

// ===== API HELPER FUNCTIONS =====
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
    const userId = currentUserData?.id || currentUserData?.username || 'guest';
    const fileName = `${userId}-${Date.now()}-${file.name}`;
    console.log('Uploading file:', fileName);
    
    const fileBase64 = await fileToBase64(file);

    const response = await fetch(`${API_BASE_URL}/storage/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            fileName: fileName,
            fileBase64: fileBase64,
            contentType: file.type
        })
    });

    if (!response.ok) {
        let errorText = '';
        try {
            const errorData = await response.json();
            errorText = JSON.stringify(errorData);
        } catch (e) {
            errorText = await response.text();
        }
        throw new Error(`Storage upload failed: ${response.status} - ${errorText}`);
    }

    const result = await response.json();
    if (result?.error) {
        throw new Error(result.error);
    }
    return result.publicUrl;
}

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
    const contentStr = typeof content === 'object' ? JSON.stringify(content) : content;
    
    const requestBody = {
        user_id: userId,
        title: title,
        content: contentStr,
        file_url: fileUrl
    };

    console.log('Sending to backend:', requestBody);

    try {
        const response = await fetch(`${API_BASE_URL}/sheets`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody)
        });
        
        console.log('Response status:', response.status);
        console.log('Response headers:', response.headers);
        
        // Check if response is JSON
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
            const text = await response.text();
            console.error('Non-JSON response:', text.substring(0, 200));
            throw new Error('Server returned non-JSON response. Make sure the backend is running.');
        }
        
        if (!response.ok) {
            const errorData = await response.json();
            console.error('Error response:', errorData);
            
            if (errorData.error && errorData.error.includes('foreign key constraint')) {
                throw new Error('User profile not found. Please log out and log in again.');
            }
            
            throw new Error(errorData.error || `API error: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('Upload success, data:', data);
        
        if (data?.error) {
            throw new Error(data.error);
        }
        
        return data;
    } catch (error) {
        console.error('Upload error:', error);
        throw error;
    }
}

async function getSheetDetails(sheetId) {
    console.log('Getting sheet details for ID:', sheetId, 'Type:', typeof sheetId);
    
    // If it's a local ID (like '1', '2'), return demo data
    if (typeof sheetId === 'string' && /^\d+$/.test(sheetId)) {
        const demoSheets = getDemoSheets();
        const demoSheet = demoSheets.find(s => s.id === sheetId);
        if (demoSheet) {
            console.log('Using demo sheet:', demoSheet.title);
            return demoSheet;
        }
    }
    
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

// ===== COMMENTS FUNCTIONS =====
async function getComments(sheetId) {
    try {
        const response = await fetch(`${API_BASE_URL}/sheets/${sheetId}/comments`);
        if (!response.ok) {
            throw new Error(`API error: ${response.status}`);
        }
        const data = await response.json();
        if (data?.error) {
            throw new Error(data.error);
        }
        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.error('Error fetching comments:', error);
        return [];
    }
}

async function addComment(sheetId, userId, content) {
    const response = await fetch(`${API_BASE_URL}/sheets/${sheetId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            user_id: userId,
            content: content
        })
    });
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `API error: ${response.status}`);
    }
    const data = await response.json();
    if (data?.error) {
        throw new Error(data.error);
    }
    return data;
}

async function deleteComment(commentId) {
    const response = await fetch(`${API_BASE_URL}/comments/${commentId}`, {
        method: 'DELETE'
    });
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `API error: ${response.status}`);
    }
    const data = await response.json();
    if (data?.error) {
        throw new Error(data.error);
    }
    return data;
}

// ===== RATINGS FUNCTIONS =====
async function getRatings(sheetId) {
    try {
        const response = await fetch(`${API_BASE_URL}/sheets/${sheetId}/ratings`);
        if (!response.ok) {
            throw new Error(`API error: ${response.status}`);
        }
        const data = await response.json();
        if (data?.error) {
            throw new Error(data.error);
        }
        return data;
    } catch (error) {
        console.error('Error fetching ratings:', error);
        return { ratings: [], average_rating: 0, rating_count: 0 };
    }
}

async function addRating(sheetId, userId, ratingValue) {
    const response = await fetch(`${API_BASE_URL}/sheets/${sheetId}/ratings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            user_id: userId,
            rating_value: ratingValue
        })
    });
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `API error: ${response.status}`);
    }
    const data = await response.json();
    if (data?.error) {
        throw new Error(data.error);
    }
    return data;
}

async function deleteRating(ratingId) {
    const response = await fetch(`${API_BASE_URL}/ratings/${ratingId}`, {
        method: 'DELETE'
    });
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `API error: ${response.status}`);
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

// ===== PARSE FUNCTIONS =====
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
    console.log('Normalizing item:', rawItem);
    
    // If the item already has composer, subtitle, genre, description as direct properties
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
            isStorageOnly: rawItem.isStorageOnly || false,
            file_url: rawItem.file_url || ''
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
        isStorageOnly: rawItem.isStorageOnly || false,
        file_url: rawItem.file_url || ''
    };
}

// ===== NAVIGATION FUNCTIONS =====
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
        document.getElementById("LoginForm").style.display = "none";
        document.getElementById("RegisterForm").style.display = "none";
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

// ===== USER MANAGEMENT FUNCTIONS =====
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

function findUser(username) {
    return getSavedUsers().find(user => user.username === username) || null;
}

function saveUserCredentials(userData) {
    if (!userData.avatar) {
        userData.avatar = "Reference/profiledefault.png";
    }
    if (!Array.isArray(userData.messages)) {
        userData.messages = userData.messages || [];
    }
    if (!Array.isArray(userData.notifications)) {
        userData.notifications = userData.notifications || [];
    }
    if (userData.isDev === undefined) {
        userData.isDev = false;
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

function ensureDeveloperAccount() {
    // Check if any user has isDev = true
    const users = getSavedUsers();
    const hasDev = users.some(u => u.isDev === true);
    
    if (!hasDev && users.length > 0) {
        // Make the first user a developer if no one is
        const firstUser = users[0];
        firstUser.isDev = true;
        saveUserCredentials(firstUser);
        console.log(`Made ${firstUser.username} a developer`);
    }
}

// ===== LOGIN/REGISTER FUNCTIONS =====
const loginFormHTML = document.getElementById("LoginForm");
const registerFormHTML = document.getElementById("RegisterForm");

function showLoginForm() {
    document.getElementById("DeveloperContent").style.display = "none";
    document.getElementById("NotificationsContent").style.display = "none";
    document.getElementById("SheetMusicViewer").style.display = "none";
    document.getElementById("ProfileContent").style.display = "none";
    if (loginFormHTML) loginFormHTML.style.display = "block";
    if (registerFormHTML) registerFormHTML.style.display = "none";
    const loginStatus = document.getElementById("LoginStatus");
    if (loginStatus) loginStatus.innerText = "";
    const registerStatus = document.getElementById("RegisterStatus");
    if (registerStatus) registerStatus.innerText = "";
}

function showRegisterForm() {
    document.getElementById("DeveloperContent").style.display = "none";
    document.getElementById("NotificationsContent").style.display = "none";
    document.getElementById("SheetMusicViewer").style.display = "none";
    document.getElementById("ProfileContent").style.display = "none";
    if (registerFormHTML) registerFormHTML.style.display = "block";
    if (loginFormHTML) loginFormHTML.style.display = "none";
    const loginStatus = document.getElementById("LoginStatus");
    if (loginStatus) loginStatus.innerText = "";
    const registerStatus = document.getElementById("RegisterStatus");
    if (registerStatus) registerStatus.innerText = "";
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
        console.log('Attempting login for:', email);
        const { data, error } = await signIn(email, password);
        console.log('Login response:', { data, error });
        
        if (error) {
            alert(error.message || "Login failed. Please check your credentials.");
            return;
        }

        const user = data?.user;
        if (!user) {
            alert("Login failed: no user returned.");
            return;
        }

        console.log('User logged in:', user.id);

        // Get user_stats from backend API
        let isDev = false;
        try {
            console.log('Fetching user stats from backend...');
            const statsResponse = await fetch(`${API_BASE_URL}/users/${user.id}/stats`);
            console.log('Stats response status:', statsResponse.status);
            
            if (statsResponse.ok) {
                const statsData = await statsResponse.json();
                console.log('Stats data:', statsData);
                isDev = statsData.isDev || false;
            } else {
                // Try to create user_stats via backend
                console.log('Creating user_stats via backend...');
                const createResponse = await fetch(`${API_BASE_URL}/users/${user.id}/stats`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        user_id: user.id,
                        email: user.email,
                        username: username,
                        isDev: false,
                        total_sheets: 0,
                        total_ratings: 0,
                        total_comments: 0
                    })
                });
                
                console.log('Create stats response:', createResponse.status);
                if (createResponse.ok) {
                    const statsData = await createResponse.json();
                    console.log('Created stats:', statsData);
                    isDev = statsData.isDev || false;
                } else {
                    console.warn('Could not create user_stats. Status:', createResponse.status);
                }
            }
        } catch (statsError) {
            console.warn('Error with user_stats:', statsError);
        }

        // Check if user exists in localStorage
        let savedUser = findUser(username);
        if (!savedUser) {
            console.log('Creating new local user:', username);
            savedUser = {
                id: user.id,
                username: username,
                email: email,
                password: password,
                ip: await retrieveIP(),
                lastLogin: new Date().toISOString(),
                banned: false,
                notifications: [],
                messages: [],
                avatar: "Reference/profiledefault.png",
                isDev: isDev
            };
            saveUserCredentials(savedUser);
        } else {
            console.log('Updating existing local user:', username);
            savedUser.id = user.id;
            savedUser.email = email;
            savedUser.ip = await retrieveIP();
            savedUser.lastLogin = new Date().toISOString();
            savedUser.isDev = isDev;
            saveUserCredentials(savedUser);
        }

        console.log('Login successful, user data:', savedUser);
        alert("Logged in successfully!");
        UserLoggedIn(savedUser);
        
        // Hide forms
        if (loginFormHTML) loginFormHTML.style.display = "none";
        if (registerFormHTML) registerFormHTML.style.display = "none";
        setLoginStatus("");
        
        // Clear form fields
        document.getElementById("loginUsername").value = "";
        document.getElementById("email").value = "";
        document.getElementById("password").value = "";
        
    } catch (error) {
        console.error('Login error:', error);
        alert(error.message || "Login failed.");
    }
}



async function submitReg() {
    console.log('Registration started');
    
    const username = document.getElementById("newUsername").value.trim();
    const newEmail = document.getElementById("newEmail").value.trim().toLowerCase();
    const newPassword = document.getElementById("newPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const status = document.getElementById("RegisterStatus");

    console.log('Username:', username);
    console.log('Email:', newEmail);

    // Validation
    if (!username || !newEmail || !newPassword || !confirmPassword) {
        if (status) {
            status.innerText = "Please complete all registration fields.";
            status.style.color = "red";
        }
        return;
    }

    if (username.length < 3) {
        if (status) {
            status.innerText = "Username must be at least 3 characters.";
            status.style.color = "red";
        }
        return;
    }

    if (newPassword !== confirmPassword) {
        if (status) {
            status.innerText = "Passwords do not match!";
            status.style.color = "red";
        }
        return;
    }

    if (newPassword.length < 4) {
        if (status) {
            status.innerText = "Password must be at least 4 characters.";
            status.style.color = "red";
        }
        return;
    }

    // Check if username already exists in localStorage
    const existingUser = findUser(username);
    if (existingUser) {
        if (status) {
            status.innerText = "Username already taken. Please choose another.";
            status.style.color = "red";
        }
        return;
    }

    // Check if email already exists in localStorage
    const users = getSavedUsers();
    const existingEmail = users.find(u => u.email === newEmail);
    if (existingEmail) {
        if (status) {
            status.innerText = "Email already registered. Please login or use another email.";
            status.style.color = "red";
        }
        return;
    }

    // Disable the register button
    const registerBtn = document.querySelector('#RegisterForm button[type="button"]');
    if (registerBtn) {
        registerBtn.disabled = true;
        registerBtn.innerText = "Registering...";
    }

    try {
        console.log('Attempting to register via backend...');
        console.log('API URL:', `${API_BASE_URL}/auth/register`);
        
        const response = await fetch(`${API_BASE_URL}/auth/register`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                email: newEmail,
                password: newPassword,
                username: username
            })
        });
        
        console.log('Response status:', response.status);
        
        // Check if response is JSON
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
            const text = await response.text();
            console.error('Non-JSON response:', text.substring(0, 200));
            throw new Error('Server returned non-JSON response. Make sure the backend is running with: node server.js');
        }
        
        const data = await response.json();
        console.log('Backend registration response:', data);
        
        // Re-enable the button
        if (registerBtn) {
            registerBtn.disabled = false;
            registerBtn.innerText = "Register";
        }
        
        if (!response.ok) {
            if (data.error === 'ALREADY_REGISTERED') {
                if (status) {
                    status.innerHTML = `
                        📧 <strong>Email Already Registered</strong><br>
                        ${data.message || 'Please login instead.'}<br>
                        <br>
                        <button onclick="showLoginForm()" style="margin-top:10px;">Go to Login</button>
                    `;
                    status.style.color = "orange";
                }
                return;
            }
            
            if (status) {
                status.innerText = data.error || "Registration failed. Please try again.";
                status.style.color = "red";
            }
            return;
        }

        const user = data?.user;
        if (!user) {
            if (status) {
                status.innerHTML = `
                    ✅ <strong>Registration Successful!</strong><br>
                    ${data?.message || 'Please check your email to verify your account.'}<br>
                    <br>
                    <button onclick="showLoginForm()" style="margin-top:10px;">Go to Login</button>
                `;
                status.style.color = "green";
            }
            return;
        }

        console.log('User registered successfully:', user);

        // Create user object for localStorage
        const savedUser = {
            id: user.id,
            username: username,
            email: newEmail,
            password: newPassword,
            ip: await retrieveIP(),
            lastLogin: new Date().toISOString(),
            banned: false,
            notifications: [],
            messages: [],
            avatar: "Reference/profiledefault.png",
            isDev: false
        };
        
        saveUserCredentials(savedUser);
        console.log('User saved to localStorage:', savedUser);

        if (status) {
            status.innerHTML = `
                ✅ <strong>Registration Successful!</strong><br>
                Welcome, ${username}! You are now logged in.
            `;
            status.style.color = "green";
        }
        
        alert("🎉 Registration successful! Welcome, " + username + "!");
        
        // If we have a session, log the user in
        if (data?.session) {
            // Set the session in Supabase client
            supabaseClient.auth.setSession(data.session);
            UserLoggedIn(savedUser);
        } else {
            UserLoggedIn(savedUser);
        }
        
        if (loginFormHTML) loginFormHTML.style.display = "none";
        if (registerFormHTML) registerFormHTML.style.display = "none";
        
        document.getElementById("newUsername").value = "";
        document.getElementById("newEmail").value = "";
        document.getElementById("newPassword").value = "";
        document.getElementById("confirmPassword").value = "";
        
        renderHome();
        updateAuthNav();
        updateDevNav();
        
        console.log('Registration completed successfully!');
        
    } catch (error) {
        console.error('Registration error:', error);
        
        // Re-enable the button
        if (registerBtn) {
            registerBtn.disabled = false;
            registerBtn.innerText = "Register";
        }
        
        if (status) {
            status.innerHTML = `
                ❌ <strong>Registration Failed</strong><br>
                ${error.message}<br>
                <br>
                <strong>Make sure the backend is running:</strong><br>
                <code style="background:#f4f4f4;padding:5px;display:block;border-radius:4px;font-size:12px;">
                cd /Users/andriigyrya/Downloads/project-backup-main/backend<br>
                lsof -ti :3000 | xargs kill -9 2&gt;/dev/null || true<br>
                node server.js
                </code>
            `;
            status.style.color = "red";
        }
    }
}

function setLoginStatus(message) {
    const status = document.getElementById("LoginStatus");
    if (status) {
        status.innerText = message;
    }
}

// ===== SESSION FUNCTIONS =====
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
            isDeveloper = checkIsDeveloper(currentUserData);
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

function UserLoggedIn(userData) {
    isUserLoggedIn = true;
    currentUserData = userData || currentUserData || getSavedUser() || { 
        username: "Guest", 
        ip: "unknown", 
        lastLogin: new Date().toISOString(), 
        avatar: "Reference/profiledefault.png",
        isDev: false
    };
    isDeveloper = checkIsDeveloper(currentUserData);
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

// ===== UI UPDATE FUNCTIONS =====
function setProfileVisibility(visible) {
    const profileElement = document.getElementById("Profile");
    if (profileElement) {
        if (visible) {
            profileElement.style.display = "table-cell";
        } else {
            profileElement.style.display = "none";
        }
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
    if (loginNav && logoutNav) {
        if (isUserLoggedIn) {
            loginNav.style.display = "none";
            logoutNav.style.display = "table-cell";
        } else {
            loginNav.style.display = "table-cell";
            logoutNav.style.display = "none";
        }
    }
}

function updateDevNav() {
    const devNav = document.getElementById("DevPanel");
    if (!devNav) return;
    devNav.style.display = isDeveloper ? "table-cell" : "none";
}

// ===== PROFILE FUNCTIONS =====
function renderProfile() {
    const profileUsername = document.getElementById("ProfileUsername");
    const profileIP = document.getElementById("ProfileIP");
    const profileLastLogin = document.getElementById("ProfileLastLogin");
    const profileStatus = document.getElementById("ProfileStatus");

    if (profileUsername) profileUsername.innerText = currentUserData?.username || "Unknown";
    if (profileIP) profileIP.innerText = currentUserData?.ip || "Unknown";
    if (profileLastLogin) profileLastLogin.innerText = currentUserData?.lastLogin ? new Date(currentUserData.lastLogin).toLocaleString() : "Never";
    
    const isDev = currentUserData?.isDev === true;
    if (profileStatus) {
        profileStatus.innerHTML = isDev ? 
            "✅ <strong>Developer status active.</strong> You have access to developer features." : 
            "Update your password below.";
    }
    
    const currentPass = document.getElementById("profileCurrentPassword");
    const newPass = document.getElementById("profileNewPassword");
    const confirmPass = document.getElementById("profileConfirmNewPassword");
    if (currentPass) currentPass.value = "";
    if (newPass) newPass.value = "";
    if (confirmPass) confirmPass.value = "";
    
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
                <p><strong>Developer:</strong> ${isDev ? "✅ Yes" : "❌ No"}</p>
                <p><strong>Uploads:</strong> ${stats.totalUploads}</p>
                <p><strong>Comments:</strong> ${stats.totalComments}</p>
                <p><strong>Ratings given:</strong> ${stats.totalRatings}</p>
                <p><strong>Average rating given:</strong> ${stats.averageGiven}</p>
            </div>
        `;
    }
    const avatarFile = document.getElementById("profileAvatarFile");
    if (avatarFile) avatarFile.value = "";
    renderCommunityUsers();
    renderInbox();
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

function saveProfileChanges() {
    if (!isUserLoggedIn) {
        alert("Please log in to edit your profile.");
        return;
    }

    const currentPassword = document.getElementById("profileCurrentPassword")?.value || "";
    const newPassword = document.getElementById("profileNewPassword")?.value || "";
    const confirmNewPassword = document.getElementById("profileConfirmNewPassword")?.value || "";
    const status = document.getElementById("ProfileStatus");

    if (!currentPassword) {
        if (status) status.innerText = "Enter your current password to save changes.";
        return;
    }

    const savedUser = findUser(currentUserData.username);
    if (!savedUser || savedUser.password !== currentPassword) {
        if (status) status.innerText = "Current password is incorrect.";
        return;
    }

    if (newPassword || confirmNewPassword) {
        if (newPassword !== confirmNewPassword) {
            if (status) status.innerText = "New passwords do not match.";
            return;
        }
        if (newPassword.length < 4) {
            if (status) status.innerText = "New password must be at least 4 characters.";
            return;
        }
        savedUser.password = newPassword;
    }

    saveUserCredentials(savedUser);
    currentUserData = savedUser;
    saveSession();
    renderProfile();
    if (status) status.innerText = "Profile updated successfully.";
}

function saveProfileAvatar() {
    const fileInput = document.getElementById("profileAvatarFile");
    const status = document.getElementById("ProfileAvatarStatus");
    if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
        if (status) status.innerText = "Choose an image before saving.";
        return;
    }
    const file = fileInput.files[0];
    if (!file.type.startsWith("image/")) {
        if (status) status.innerText = "Only image files are allowed.";
        return;
    }
    const reader = new FileReader();
    reader.onload = function () {
        const dataUrl = reader.result;
        currentUserData.avatar = dataUrl;
        saveUserCredentials(currentUserData);
        saveSession();
        updateProfileNav();
        const preview = document.getElementById("ProfileAvatarPreview");
        if (preview) preview.src = dataUrl;
        if (status) status.innerText = "Avatar updated successfully.";
    };
    reader.readAsDataURL(file);
}

function previewProfileAvatar(event) {
    const fileInput = event.target;
    const preview = document.getElementById("ProfileAvatarPreview");
    if (!fileInput.files || fileInput.files.length === 0 || !preview) {
        return;
    }
    const file = fileInput.files[0];
    if (!file.type.startsWith("image/")) {
        const status = document.getElementById("ProfileAvatarStatus");
        if (status) status.innerText = "Please select an image file.";
        return;
    }
    const reader = new FileReader();
    reader.onload = function () {
        preview.src = reader.result;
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

// ===== CATALOG FUNCTIONS =====
async function fetchCatalogItems() {
    try {
        console.log('Fetching catalog from backend...');
        const backendItems = await getSheets();
        console.log('Backend items:', backendItems);
        
        if (Array.isArray(backendItems) && backendItems.length > 0) {
            const normalized = backendItems.map(normalizeSheetItem);
            console.log('Normalized items:', normalized);
            return normalized;
        }
    } catch (error) {
        console.warn('Backend catalog load failed:', error);
    }

    // Fallback to localStorage
    const localItems = getSheetMusicLibrary();
    if (localItems.length > 0) {
        console.log('Using localStorage items:', localItems);
        return localItems;
    }
    
    // Return demo data
    console.log('Using demo data');
    return getDemoSheets();
}

async function fetchSheetWithDetails(sheetId) {
    console.log('Fetching sheet with details for ID:', sheetId);
    
    // First, check if it's a UUID
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sheetId);
    
    // Try to fetch from backend if it's a UUID
    if (isUUID) {
        try {
            const sheet = await getSheetDetails(sheetId);
            if (sheet) {
                console.log('Sheet found in backend:', sheet);
                const item = normalizeSheetItem(sheet);
                
                // Fetch comments and ratings
                try {
                    const commentsData = await getComments(sheetId);
                    const ratingsData = await getRatings(sheetId);
                    
                    item.comments = Array.isArray(commentsData) 
                        ? commentsData.map(comment => ({
                            id: comment.id,
                            user: comment.username || comment.user_id || 'Unknown',
                            text: comment.content || '',
                            date: comment.created_at || new Date().toISOString(),
                            user_id: comment.user_id
                        }))
                        : [];
                    
                    item.ratings = ratingsData?.ratings 
                        ? ratingsData.ratings.map(rating => ({
                            id: rating.id,
                            user: rating.username || rating.user_id || 'Unknown',
                            value: rating.rating_value || 0,
                            date: rating.created_at || new Date().toISOString(),
                            user_id: rating.user_id
                        }))
                        : [];
                    
                    item.average_rating = ratingsData?.average_rating || 0;
                    item.rating_count = ratingsData?.rating_count || 0;
                } catch (error) {
                    console.warn('Could not fetch comments/ratings:', error);
                    item.comments = [];
                    item.ratings = [];
                }
                
                return item;
            }
        } catch (error) {
            console.warn('Backend sheet load failed:', error);
        }
    }
    
    // Try to find in localStorage
    const localItems = getSheetMusicLibrary();
    const localItem = localItems.find(item => item.id === sheetId);
    if (localItem) {
        console.log('Found in localStorage:', localItem);
        return { ...localItem, isLocalFallback: true };
    }
    
    // Try demo data
    const demoItems = getDemoSheets();
    const demoItem = demoItems.find(item => item.id === sheetId);
    if (demoItem) {
        console.log('Found in demo data:', demoItem);
        return { ...demoItem, isLocalFallback: true };
    }
    
    return null;
}

// Add demo sheets function
function getDemoSheets() {
    return [
        {
            id: '1',
            title: 'Für Elise',
            composer: 'Ludwig van Beethoven',
            subtitle: 'Bagatelle No. 25',
            genre: 'Classical',
            description: 'One of Beethoven\'s most popular compositions',
            uploadedBy: 'Demo User',
            uploadDate: new Date().toISOString(),
            pdfData: '',
            comments: [
                { user: 'Demo User 1', text: 'Great piece!', date: new Date().toISOString() },
                { user: 'Demo User 2', text: 'Love this!', date: new Date().toISOString() }
            ],
            ratings: [
                { user: 'Demo User 1', value: 5, date: new Date().toISOString() },
                { user: 'Demo User 2', value: 4, date: new Date().toISOString() }
            ],
            average_rating: 4.5,
            rating_count: 2,
            isLocalFallback: true
        },
        {
            id: '2',
            title: 'Clair de Lune',
            composer: 'Claude Debussy',
            subtitle: 'Suite bergamasque, L. 75, No. 3',
            genre: 'Classical',
            description: 'One of Debussy\'s most famous piano pieces',
            uploadedBy: 'Demo User',
            uploadDate: new Date().toISOString(),
            pdfData: '',
            comments: [],
            ratings: [],
            average_rating: 0,
            rating_count: 0,
            isLocalFallback: true
        }
    ];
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

function getCatalogFilters() {
    return {
        title: document.getElementById("filterTitle")?.value?.trim().toLowerCase() || "",
        composer: document.getElementById("filterComposer")?.value?.trim().toLowerCase() || "",
        genre: document.getElementById("filterGenre")?.value?.trim().toLowerCase() || "",
    };
}

function clearCatalogFilters() {
    const title = document.getElementById("filterTitle");
    const composer = document.getElementById("filterComposer");
    const genre = document.getElementById("filterGenre");
    if (title) title.value = "";
    if (composer) composer.value = "";
    if (genre) genre.value = "";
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

async function renderCatalog() {
    const catalogList = document.getElementById("CatalogList");
    const status = document.getElementById("UploadStatus");
    if (catalogList) catalogList.style.display = "block";
    const viewer = document.getElementById("SheetMusicViewer");
    if (viewer) viewer.style.display = "none";
    if (catalogList) catalogList.innerHTML = "";
    if (status) status.innerText = "";

    let items = await fetchCatalogItems();
    
    // If no items, add some demo items
    if (!Array.isArray(items) || items.length === 0) {
        console.log('No items found, adding demo items...');
        const demoItems = getDemoSheets();
        items = demoItems;
    }

    // Log items to see what we have
    console.log('Catalog items:', items.map(item => ({ id: item.id, title: item.title })));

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

    if (!items || items.length === 0) {
        if (catalogList) catalogList.innerHTML = "<p>No sheet music matches the selected filters.</p>";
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
        console.log('Rendering item:', item.id, item.title);
        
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
                uploader.innerText = item.uploadedBy || 'Unknown';
                uploader.onclick = () => showOtherUserProfile(encodeURIComponent(item.uploadedBy || 'Unknown'));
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
        viewButton.onclick = () => {
            console.log('Opening sheet with ID:', item.id);
            showSheetMusicViewer(item.id);
        };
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

    if (catalogList) catalogList.appendChild(table);
}

async function addSheetMusic() {
    if (!isUserLoggedIn) {
        alert("Please log in to upload sheet music.");
        return;
    }

    const title = document.getElementById("sheetTitle")?.value?.trim() || "";
    const composer = document.getElementById("sheetComposer")?.value?.trim() || "";
    const fileInput = document.getElementById("sheetFile");
    const status = document.getElementById("UploadStatus");

    if (!title || !composer) {
        if (status) status.innerText = "Enter title and composer.";
        return;
    }
    if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
        if (status) status.innerText = "Please select a PDF file.";
        return;
    }

    const subtitle = document.getElementById("sheetSubtitle")?.value?.trim() || "";
    const genre = document.getElementById("sheetGenre")?.value?.trim() || "";
    if (!genre) {
        if (status) status.innerText = "Please add a genre.";
        return;
    }
    const description = document.getElementById("sheetDescription")?.value?.trim() || "";
    const file = fileInput.files[0];
    if (file.type !== "application/pdf") {
        if (status) status.innerText = "Only PDF files are supported.";
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        if (status) status.innerText = "PDF too large; max 5 MB.";
        return;
    }

    try {
        if (status) status.innerText = "Uploading PDF to storage...";
        
        const fileUrl = await uploadPdfToStorage(file);
        console.log('File uploaded, URL:', fileUrl);
        
        const metadata = {
            composer: composer,
            subtitle: subtitle,
            genre: genre,
            description: description
        };
        
        const userId = currentUserData?.id;
        if (!userId) {
            throw new Error('User ID not found. Please log in again.');
        }
        
        console.log('Uploading with user_id:', userId);
        
        // Try to upload to backend
        let response = null;
        let uploadSuccess = false;
        
        try {
            response = await uploadSheet(userId, title, metadata, fileUrl);
            console.log('Upload response:', response);
            
            // Check if we got a valid response with an ID
            if (response && response.id) {
                uploadSuccess = true;
                console.log('Upload successful! ID:', response.id);
            } else {
                console.warn('Upload response missing ID:', response);
            }
        } catch (uploadError) {
            console.warn('Backend upload failed:', uploadError);
        }
        
        // Create the sheet item
        const newItem = {
            id: response?.id || Date.now().toString(),
            title: title,
            composer: composer,
            subtitle: subtitle,
            genre: genre,
            description: description,
            uploadedBy: currentUserData?.username || 'Unknown',
            ownerId: userId,
            uploadDate: new Date().toISOString(),
            pdfData: fileUrl || '',
            file_url: fileUrl || '',
            comments: [],
            ratings: [],
            average_rating: 0,
            rating_count: 0,
            isLocalFallback: !uploadSuccess, // Only mark as fallback if upload failed
            isStorageOnly: false
        };
        
        console.log('Saving item:', newItem);
        
        // Save to localStorage
        const items = getSheetMusicLibrary();
        const filteredItems = items.filter(item => item.id !== newItem.id);
        filteredItems.push(newItem);
        saveSheetMusicLibrary(filteredItems);
        console.log('Saved to localStorage');
        
        // Also save to backend if we have a response with ID
        if (uploadSuccess && response) {
            console.log('Item saved to backend successfully');
        }
        
        if (status) status.innerText = "Sheet music uploaded successfully!";
        
        // Clear form
        if (fileInput) fileInput.value = "";
        document.getElementById("sheetTitle").value = "";
        document.getElementById("sheetComposer").value = "";
        document.getElementById("sheetSubtitle").value = "";
        document.getElementById("sheetGenre").value = "";
        document.getElementById("sheetDescription").value = "";
        
        // Refresh the catalog
        await renderCatalog();
        
        // Open the uploaded sheet
        const sheetId = newItem.id;
        console.log('Opening uploaded sheet with ID:', sheetId);
        setTimeout(() => {
            showSheetMusicViewer(sheetId);
        }, 500);
        
    } catch (error) {
        console.error('Upload failed:', error);
        if (status) status.innerText = `Upload failed: ${error.message}`;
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

// ===== SHEET MUSIC VIEWER FUNCTIONS =====
async function showSheetMusicViewer(id) {
    console.log('Showing sheet viewer for ID:', id, 'Type:', typeof id);
    
    if (!id) {
        alert("Invalid sheet ID.");
        return;
    }
    
    let item = await fetchSheetWithDetails(id);
    
    if (!item) {
        alert("Sheet music not found. It may have been deleted or moved.");
        return;
    }
    
    console.log('Displaying item:', item);
    
    currentSheetMusicId = id;
    currentSheetMusicItem = item;
    
    document.getElementById("HomeContent").style.display = "none";
    document.getElementById("CatalogContent").style.display = "block";
    const catalogList = document.getElementById("CatalogList");
    if (catalogList) catalogList.style.display = "none";
    const viewer = document.getElementById("SheetMusicViewer");
    if (viewer) viewer.style.display = "block";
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
    const viewer = document.getElementById("SheetMusicViewer");
    if (viewer) viewer.style.display = "none";
    const catalogList = document.getElementById("CatalogList");
    if (catalogList) catalogList.style.display = "block";
    renderCatalog();
}

function updateRatingUI(item) {
    const avgDisplay = document.getElementById('AverageRatingDisplay');
    const countDisplay = document.getElementById('RatingCountDisplay');
    const starDisplay = document.getElementById('StarDisplay');
    const userRatingDisplay = document.getElementById('UserRatingDisplay');
    const ratingForm = document.getElementById('RatingForm');
    const ratingNote = document.getElementById('RatingNote');
    const removeBtn = document.getElementById('RemoveRatingBtn');
    const status = document.getElementById('RatingStatus');
    
    // Clear status
    if (status) status.innerText = '';
    
    // Check if elements exist
    if (!avgDisplay || !countDisplay || !starDisplay) {
        console.warn('Rating UI elements not found');
        return;
    }
    
    // Check if local fallback
    if (item.isLocalFallback || item.isStorageOnly) {
        if (ratingNote) ratingNote.style.display = 'block';
        if (ratingForm) ratingForm.style.display = 'none';
        
        // Show local ratings if any
        if (item.ratings && item.ratings.length > 0) {
            const avg = item.ratings.reduce((sum, r) => sum + r.value, 0) / item.ratings.length;
            avgDisplay.innerText = avg.toFixed(1);
            countDisplay.innerText = `(${item.ratings.length} ratings - local)`;
            updateStarDisplay(starDisplay, avg);
        } else {
            avgDisplay.innerText = '--';
            countDisplay.innerText = '(0 ratings)';
            starDisplay.innerText = '☆☆☆☆☆';
        }
        return;
    }
    
    // Hide note for real items
    if (ratingNote) ratingNote.style.display = 'none';
    if (ratingForm) ratingForm.style.display = 'block';
    
    // Update average rating
    if (item.average_rating > 0) {
        avgDisplay.innerText = parseFloat(item.average_rating).toFixed(1);
        countDisplay.innerText = `(${item.rating_count || 0} ratings)`;
        updateStarDisplay(starDisplay, item.average_rating);
    } else {
        avgDisplay.innerText = '--';
        countDisplay.innerText = '(0 ratings)';
        starDisplay.innerText = '☆☆☆☆☆';
    }
    
    // Check if user already rated
    if (isUserLoggedIn && item.ratings && userRatingDisplay) {
        const userRating = item.ratings.find(r => r.user_id === currentUserData.id || r.user === currentUserData.username);
        if (userRating) {
            userRatingDisplay.innerText = `Your rating: ${userRating.value} ⭐`;
            if (removeBtn) removeBtn.style.display = 'inline-block';
            // Preselect the user's rating in the dropdown
            const select = document.getElementById('RatingValue');
            if (select) select.value = userRating.value;
        } else {
            userRatingDisplay.innerText = '';
            if (removeBtn) removeBtn.style.display = 'none';
        }
    } else if (userRatingDisplay) {
        userRatingDisplay.innerText = '';
        if (removeBtn) removeBtn.style.display = 'none';
    }
}

function updateStarDisplay(element, rating) {
    if (!element) return;
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    let stars = '';
    for (let i = 0; i < fullStars; i++) {
        stars += '★';
    }
    if (hasHalfStar) {
        stars += '☆';
    }
    const emptyStars = 5 - Math.ceil(rating);
    for (let i = 0; i < emptyStars; i++) {
        stars += '☆';
    }
    // Ensure we always show 5 stars
    while (stars.length < 5) {
        stars += '☆';
    }
    element.innerText = stars;
}

function updateCommentsUI(item) {
    const commentsList = document.getElementById('CommentsList');
    const commentCount = document.getElementById('CommentCount');
    const commentForm = document.getElementById('CommentForm');
    const commentNote = document.getElementById('CommentNote');
    const status = document.getElementById('CommentStatus');
    
    // Clear status
    if (status) status.innerText = '';
    
    // Check if elements exist
    if (!commentsList) {
        console.warn('Comments list element not found');
        return;
    }
    
    // Update count
    if (commentCount) {
        commentCount.innerText = item.comments?.length || 0;
    }
    
    // Check if local fallback
    if (item.isLocalFallback || item.isStorageOnly) {
        if (commentNote) commentNote.style.display = 'block';
        if (commentForm) commentForm.style.display = 'none';
    } else {
        if (commentNote) commentNote.style.display = 'none';
        if (commentForm) commentForm.style.display = isUserLoggedIn ? 'block' : 'none';
    }
    
    // Render comments
    if (!item.comments || item.comments.length === 0) {
        commentsList.innerHTML = '<p style="color:#666;padding:20px;text-align:center;background:white;border-radius:8px;">No comments yet. Be the first to comment!</p>';
        return;
    }
    
    commentsList.innerHTML = '';
    // Show newest comments first
    const sortedComments = [...item.comments].reverse();
    sortedComments.forEach(comment => {
        const div = document.createElement('div');
        div.className = 'comment-item';
        
        const header = document.createElement('div');
        header.className = 'comment-header';
        
        const userSpan = document.createElement('span');
        userSpan.className = 'comment-user';
        userSpan.innerText = comment.user || 'Unknown';
        
        const dateSpan = document.createElement('span');
        dateSpan.className = 'comment-date';
        dateSpan.innerText = comment.date ? new Date(comment.date).toLocaleString() : 'Unknown';
        
        header.appendChild(userSpan);
        
        // Add local badge
        if (comment.isLocal) {
            const badge = document.createElement('span');
            badge.className = 'comment-local-badge';
            badge.innerText = 'local';
            header.appendChild(badge);
        }
        
        header.appendChild(dateSpan);
        
        const textDiv = document.createElement('div');
        textDiv.className = 'comment-text';
        textDiv.innerText = comment.text || '';
        
        div.appendChild(header);
        div.appendChild(textDiv);
        
        // Add delete button for own comments
        if (isUserLoggedIn && 
            (comment.user_id === currentUserData?.id || 
             comment.user === currentUserData?.username || 
             comment.isLocal)) {
            const actions = document.createElement('div');
            actions.className = 'comment-actions';
            const deleteBtn = document.createElement('button');
            deleteBtn.type = 'button';
            deleteBtn.innerText = 'Delete';
            deleteBtn.onclick = () => deleteCommentHandler(comment.id, comment.isLocal);
            actions.appendChild(deleteBtn);
            div.appendChild(actions);
        }
        
        commentsList.appendChild(div);
    });
}

function renderSheetMusicViewer(item) {
    console.log('Rendering sheet viewer for item:', item);
    
    // Title
    const titleEl = document.getElementById("ViewerTitle");
    if (titleEl) titleEl.innerText = item.title || 'Untitled';
    
    // Meta info
    const subtitleText = item.subtitle ? ` — ${escapeHtml(item.subtitle)}` : "";
    const uploaderButton = `<button type="button" class="uploader-link" onclick="showOtherUserProfile('${encodeURIComponent(item.uploadedBy || '')}', true)">${escapeHtml(item.uploadedBy || 'Unknown')}</button>`;
    const metaEl = document.getElementById("ViewerMeta");
    if (metaEl) {
        metaEl.innerHTML = `${escapeHtml(item.composer || 'Unknown Composer')}${subtitleText} | Genre: ${escapeHtml(item.genre || "Unknown")} | Uploaded by: ${uploaderButton} | Uploaded: ${item.uploadDate ? new Date(item.uploadDate).toLocaleString() : 'Unknown'}`;
    }
    
    // PDF Viewer
    const pdfEl = document.getElementById("ViewerPdf");
    if (pdfEl) {
        const pdfSrc = item.file_url || item.pdfData || '';
        console.log('PDF source:', pdfSrc);
        pdfEl.src = pdfSrc;
    }
    
    // Description
    const descriptionHtml = item.description ? `<p><strong>Description:</strong> ${escapeHtml(item.description)}</p>` : "";
    const descContainer = document.getElementById("ViewerDescription");
    if (descContainer) {
        descContainer.innerHTML = descriptionHtml;
    }
    
    // Show/Hide rating form based on login status
    const ratingForm = document.getElementById('RatingForm');
    const ratingLoginPrompt = document.getElementById('RatingLoginPrompt');
    const commentForm = document.getElementById('CommentForm');
    const commentLoginPrompt = document.getElementById('CommentLoginPrompt');
    const ratingNote = document.getElementById('RatingNote');
    const commentNote = document.getElementById('CommentNote');
    
    // Check if user is logged in
    if (isUserLoggedIn) {
        if (ratingForm) ratingForm.style.display = 'block';
        if (ratingLoginPrompt) ratingLoginPrompt.style.display = 'none';
        if (commentForm) commentForm.style.display = 'block';
        if (commentLoginPrompt) commentLoginPrompt.style.display = 'none';
    } else {
        if (ratingForm) ratingForm.style.display = 'none';
        if (ratingLoginPrompt) ratingLoginPrompt.style.display = 'block';
        if (commentForm) commentForm.style.display = 'none';
        if (commentLoginPrompt) commentLoginPrompt.style.display = 'block';
    }
    
    // Check if local fallback
    if (item.isLocalFallback || item.isStorageOnly) {
        if (ratingNote) ratingNote.style.display = 'block';
        if (commentNote) commentNote.style.display = 'block';
        if (ratingForm) ratingForm.style.display = 'none';
        if (commentForm) commentForm.style.display = 'none';
    } else {
        if (ratingNote) ratingNote.style.display = 'none';
        if (commentNote) commentNote.style.display = 'none';
    }
    
    // ===== UPDATE RATING UI =====
    updateRatingUI(item);
    
    // ===== UPDATE COMMENTS UI =====
    updateCommentsUI(item);
    
    // ===== EDIT SECTION =====
    const editSection = document.getElementById("ViewerEdit");
    const editButton = document.getElementById("ViewerEditToggle");
    if (isItemOwner(item) && !item.isLocalFallback && !item.isStorageOnly) {
        if (editButton) {
            editButton.style.display = "inline-block";
            editButton.innerText = "Show edit panel";
        }
        if (editSection) {
            editSection.innerHTML = `
                <h3>Edit your upload</h3>
                <div>
                    <label for="EditTitle">Title:</label>
                    <input type="text" id="EditTitle" value="${escapeHtml(item.title || '')}">
                </div>
                <div>
                    <label for="EditSubtitle">Subtitle:</label>
                    <input type="text" id="EditSubtitle" value="${escapeHtml(item.subtitle || '')}">
                </div>
                <div>
                    <label for="EditComposer">Composer:</label>
                    <input type="text" id="EditComposer" value="${escapeHtml(item.composer || '')}">
                </div>
                <div>
                    <label for="EditGenre">Genre:</label>
                    <input type="text" id="EditGenre" value="${escapeHtml(item.genre || '')}">
                </div>
                <div>
                    <label for="EditDescription">Description / notes:</label>
                    <textarea id="EditDescription" rows="3">${escapeHtml(item.description || '')}</textarea>
                </div>
                <button type="button" onclick="saveSheetMusicChanges()">Save Changes</button>
                <button type="button" onclick="deleteSheetMusic()" style="background:#dc3545;">Delete Sheet</button>
            `;
            editSection.classList.add("hidden-panel");
        }
    } else {
        if (editButton) editButton.style.display = "none";
        if (editSection) {
            if (item.isLocalFallback || item.isStorageOnly) {
                editSection.innerHTML = `
                    <p style="color:#666;padding:10px;background:#e9ecef;border-radius:8px;">
                        ℹ️ This is a ${item.isLocalFallback ? 'local copy' : 'storage-only'} item. Edit features are disabled.
                    </p>
                `;
            } else {
                editSection.innerHTML = '';
            }
        }
    }

     // CHECK IF SECTIONS EXIST, IF NOT CREATE THEM
    let ratingSection = document.getElementById('ViewerRating');
    let commentsSection = document.getElementById('ViewerComments');
    
    if (!ratingSection) {
        console.log('Rating section missing, creating it...');
        createRatingSection();
        ratingSection = document.getElementById('ViewerRating');
    }
    
    if (!commentsSection) {
        console.log('Comments section missing, creating it...');
        createCommentsSection();
        commentsSection = document.getElementById('ViewerComments');
    }
    
    // FORCE SHOW SECTIONS
    const sheetViewer = document.getElementById('SheetMusicViewer');
    if (sheetViewer) {
        sheetViewer.style.display = 'block';
    }
    
    if (ratingSection) {
        ratingSection.style.display = 'block !important';
        ratingSection.style.visibility = 'visible !important';
        ratingSection.style.opacity = '1 !important';
        ratingSection.style.height = 'auto !important';
        ratingSection.style.overflow = 'visible !important';
        ratingSection.style.margin = '20px 0 !important';
        ratingSection.style.padding = '20px !important';
        ratingSection.style.background = '#f8f9fa !important';
        ratingSection.style.border = '3px solid #28a745 !important';
        ratingSection.style.borderRadius = '12px !important';
        
        // Make sure the content is visible
        const ratingDisplay = document.getElementById('RatingDisplay');
        if (ratingDisplay) ratingDisplay.style.display = 'block';
        
        const ratingForm = document.getElementById('RatingForm');
        if (ratingForm) ratingForm.style.display = 'block';
        
        console.log('Rating section forced visible with !important');
    }
    
    if (commentsSection) {
        commentsSection.style.display = 'block !important';
        commentsSection.style.visibility = 'visible !important';
        commentsSection.style.opacity = '1 !important';
        commentsSection.style.height = 'auto !important';
        commentsSection.style.overflow = 'visible !important';
        commentsSection.style.margin = '20px 0 !important';
        commentsSection.style.padding = '20px !important';
        commentsSection.style.background = '#f8f9fa !important';
        commentsSection.style.border = '3px solid #007bff !important';
        commentsSection.style.borderRadius = '12px !important';
        
        // Make sure the content is visible
        const commentsList = document.getElementById('CommentsList');
        if (commentsList) commentsList.style.display = 'block';
        
        const commentForm = document.getElementById('CommentForm');
        if (commentForm) commentForm.style.display = 'block';
        
        console.log('Comments section forced visible with !important');
    }
    
    
}

// Helper functions to create sections if missing
function createRatingSection() {
    const container = document.getElementById('SheetMusicViewer');
    if (!container) {
        console.error('SheetMusicViewer not found!');
        return;
    }
    
    const html = `
        <section id="ViewerRating" style="background:#f8f9fa;padding:20px;border-radius:12px;margin-top:20px;border:3px solid #28a745;">
            <h3 style="margin-top:0;color:#203547;">⭐ Rating</h3>
            <div id="RatingDisplay" style="padding:10px 0;">
                <div style="display:flex;align-items:center;gap:15px;flex-wrap:wrap;">
                    <span style="font-size:2rem;font-weight:bold;color:#203547;" id="AverageRatingDisplay">--</span>
                    <span style="color:#666;" id="RatingCountDisplay">(0 ratings)</span>
                    <div id="StarDisplay" style="font-size:1.8rem;color:#ffc107;">☆☆☆☆☆</div>
                </div>
            </div>
            <div id="UserRatingDisplay" style="margin-top:10px;color:#666;font-size:0.95rem;"></div>
            <div id="RatingForm" style="margin-top:15px;padding-top:15px;border-top:1px solid #dee2e6;">
                <label for="RatingValue" style="display:block;margin-bottom:8px;font-weight:500;">Your rating:</label>
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                    <select id="RatingValue" style="padding:10px 15px;border-radius:8px;border:1px solid #ddd;font-size:1rem;min-width:200px;">
                        <option value="1">⭐ 1 - Poor</option>
                        <option value="2">⭐⭐ 2 - Fair</option>
                        <option value="3">⭐⭐⭐ 3 - Good</option>
                        <option value="4">⭐⭐⭐⭐ 4 - Very Good</option>
                        <option value="5">⭐⭐⭐⭐⭐ 5 - Excellent</option>
                    </select>
                    <button onclick="submitRating()" style="padding:10px 25px;background:#28a745;color:white;border:none;border-radius:8px;cursor:pointer;">Submit Rating</button>
                    <button onclick="removeRating()" id="RemoveRatingBtn" style="padding:10px 25px;background:#dc3545;color:white;border:none;border-radius:8px;cursor:pointer;display:none;">Remove My Rating</button>
                </div>
                <p id="RatingStatus" style="margin-top:10px;font-size:0.9rem;color:#28a745;"></p>
            </div>
            <div id="RatingLoginPrompt" style="margin-top:15px;padding:15px;background:#e9ecef;border-radius:8px;text-align:center;display:none;">
                <p style="margin:0;color:#666;">Please <a href="#" onclick="Login(); return false;">login</a> to rate this sheet music.</p>
            </div>
            <div id="RatingNote" style="margin-top:10px;padding:10px 15px;background:#fff3cd;border-radius:8px;border:1px solid #ffc107;display:none;">
                <span style="color:#856404;">ℹ️ This is a local copy. Ratings are saved locally.</span>
            </div>
        </section>
    `;
    container.insertAdjacentHTML('beforeend', html);
    console.log('Rating section created dynamically');
}

function createCommentsSection() {
    const container = document.getElementById('SheetMusicViewer');
    if (!container) {
        console.error('SheetMusicViewer not found!');
        return;
    }
    
    const html = `
        <section id="ViewerComments" style="background:#f8f9fa;padding:20px;border-radius:12px;margin-top:20px;border:3px solid #007bff;">
            <h3 style="margin-top:0;color:#203547;">💬 Comments (<span id="CommentCount">0</span>)</h3>
            <div id="CommentsList" style="margin-top:15px;max-height:400px;overflow-y:auto;">
                <p style="color:#666;padding:20px;text-align:center;background:white;border-radius:8px;">No comments yet. Be the first to comment!</p>
            </div>
            <div id="CommentForm" style="margin-top:20px;padding-top:20px;border-top:1px solid #dee2e6;">
                <label for="CommentText" style="display:block;margin-bottom:8px;font-weight:500;">Write a comment:</label>
                <textarea id="CommentText" rows="3" placeholder="Share your thoughts about this sheet music..." style="width:100%;padding:12px;border-radius:8px;border:1px solid #ddd;font-family:inherit;resize:vertical;font-size:1rem;"></textarea>
                <div style="display:flex;align-items:center;gap:10px;margin-top:10px;flex-wrap:wrap;">
                    <button onclick="submitComment()" style="padding:10px 25px;background:#007bff;color:white;border:none;border-radius:8px;cursor:pointer;">Post Comment</button>
                    <span style="font-size:0.85rem;color:#999;">Be respectful and constructive</span>
                </div>
                <p id="CommentStatus" style="margin-top:10px;font-size:0.9rem;color:#28a745;"></p>
            </div>
            <div id="CommentLoginPrompt" style="margin-top:15px;padding:15px;background:#e9ecef;border-radius:8px;text-align:center;display:none;">
                <p style="margin:0;color:#666;">Please <a href="#" onclick="Login(); return false;">login</a> to comment on this sheet music.</p>
            </div>
            <div id="CommentNote" style="margin-top:10px;padding:10px 15px;background:#fff3cd;border-radius:8px;border:1px solid #ffc107;display:none;">
                <span style="color:#856404;">ℹ️ This is a local copy. Comments are saved locally.</span>
            </div>
        </section>
    `;
    container.insertAdjacentHTML('beforeend', html);
    console.log('Comments section created dynamically');
}

// Delete comment handler
async function deleteCommentHandler(commentId) {
    if (!confirm("Delete this comment?")) return;
    try {
        await deleteComment(commentId);
        // Refresh the sheet
        const item = await fetchSheetWithDetails(currentSheetMusicId);
        if (item) {
            renderSheetMusicViewer(item);
        }
        alert("Comment deleted!");
    } catch (error) {
        console.error('Delete failed:', error);
        alert(`Could not delete comment: ${error.message}`);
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

function saveSheetMusicChanges() {
    if (!isUserLoggedIn || !currentSheetMusicId) {
        alert("Please log in and select your sheet music to edit.");
        return;
    }

    const title = document.getElementById("EditTitle")?.value?.trim() || "";
    const subtitle = document.getElementById("EditSubtitle")?.value?.trim() || "";
    const composer = document.getElementById("EditComposer")?.value?.trim() || "";
    const genre = document.getElementById("EditGenre")?.value?.trim() || "";
    const description = document.getElementById("EditDescription")?.value?.trim() || "";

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
    
    const commentText = document.getElementById("CommentText")?.value?.trim() || "";
    if (!commentText) {
        alert("Enter a comment.");
        return;
    }
    
    // Check if it's a local fallback item
    if (currentSheetMusicItem?.isLocalFallback) {
        // Save comment locally
        const items = getSheetMusicLibrary();
        const item = items.find(i => i.id === currentSheetMusicId);
        if (item) {
            if (!item.comments) item.comments = [];
            item.comments.push({
                user: currentUserData.username || 'You',
                text: commentText,
                date: new Date().toISOString(),
                isLocal: true
            });
            saveSheetMusicLibrary(items);
            // Refresh the viewer
            const updatedItem = items.find(i => i.id === currentSheetMusicId);
            renderSheetMusicViewer(updatedItem);
            document.getElementById("CommentText").value = "";
            alert("Comment saved locally!");
        }
        return;
    }
    
    try {
        const result = await addComment(currentSheetMusicId, currentUserData.id, commentText);
        if (result?.error) {
            throw new Error(result.error);
        }
        // Refresh the sheet data
        const item = await fetchSheetWithDetails(currentSheetMusicId);
        if (item) {
            renderSheetMusicViewer(item);
        }
        document.getElementById("CommentText").value = "";
        alert("Comment added successfully!");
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
    
    const ratingSelect = document.getElementById("RatingValue");
    const ratingValue = ratingSelect ? parseInt(ratingSelect.value, 10) : 0;
    if (!ratingValue || ratingValue < 1 || ratingValue > 5) {
        alert("Select a valid rating.");
        return;
    }
    
    // Check if it's a local fallback item
    if (currentSheetMusicItem?.isLocalFallback) {
        // Save rating locally
        const items = getSheetMusicLibrary();
        const item = items.find(i => i.id === currentSheetMusicId);
        if (item) {
            if (!item.ratings) item.ratings = [];
            // Check if user already rated
            const existingRating = item.ratings.find(r => r.user === currentUserData.username);
            if (existingRating) {
                existingRating.value = ratingValue;
                existingRating.date = new Date().toISOString();
            } else {
                item.ratings.push({
                    user: currentUserData.username || 'You',
                    value: ratingValue,
                    date: new Date().toISOString(),
                    isLocal: true
                });
            }
            // Update average
            const sum = item.ratings.reduce((acc, r) => acc + r.value, 0);
            item.average_rating = sum / item.ratings.length;
            item.rating_count = item.ratings.length;
            
            saveSheetMusicLibrary(items);
            // Refresh the viewer
            const updatedItem = items.find(i => i.id === currentSheetMusicId);
            renderSheetMusicViewer(updatedItem);
            alert("Rating saved locally!");
        }
        return;
    }
    
    try {
        const result = await addRating(currentSheetMusicId, currentUserData.id, ratingValue);
        if (result?.error) {
            throw new Error(result.error);
        }
        // Refresh the sheet data
        const item = await fetchSheetWithDetails(currentSheetMusicId);
        if (item) {
            renderSheetMusicViewer(item);
        }
        alert("Rating submitted successfully!");
    } catch (error) {
        console.error('Rating failed:', error);
        alert(`Could not submit rating: ${error.message}`);
    }
}

// ===== NOTIFICATIONS =====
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

// ===== HOME =====
function renderHome() {
    const message = isUserLoggedIn
        ? `Welcome back, ${currentUserData.username}! Browse the catalog or upload new sheet music.`
        : "Browse the catalog, upload sheet music, and enjoy the score library. Register to save your uploads and personalize your profile.";
    const messageEl = document.getElementById("HomeMessage");
    if (messageEl) messageEl.innerText = message;
    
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

// ===== CONTACT =====
function submitContact() {
    const name = document.getElementById("contactName")?.value?.trim() || "";
    const email = document.getElementById("contactEmail")?.value?.trim() || "";
    const message = document.getElementById("contactMessage")?.value?.trim() || "";
    const status = document.getElementById("ContactStatus");
    if (!name || !email || !message) {
        if (status) status.innerText = "Please fill in all contact fields.";
        return;
    }
    if (status) status.innerText = `Thank you, ${name}. Your message has been received.`;
    const nameEl = document.getElementById("contactName");
    const emailEl = document.getElementById("contactEmail");
    const msgEl = document.getElementById("contactMessage");
    if (nameEl) nameEl.value = "";
    if (emailEl) emailEl.value = "";
    if (msgEl) msgEl.value = "";
}

// ===== DEVELOPER PANEL FUNCTIONS =====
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

function showDevUserStats() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    const users = getSavedUsers();
    let output = `Total registered users: ${users.length}`;
    if (users.length > 0) {
        output += "\n\nUsers:\n" + users.map(u => `${u.username} (last login: ${u.lastLogin}, ip: ${u.ip}, banned: ${u.banned ? "yes" : "no"}, dev: ${u.isDev ? "yes" : "no"}, notifications: ${u.notifications?.length || 0})`).join("\n");
    }
    document.getElementById("DevOutput").innerText = output;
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

function toggleUserDevStatus() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    
    const username = document.getElementById("DevUsername").value.trim();
    if (!username) {
        alert("Enter a username to toggle developer status.");
        return;
    }
    
    const user = findUser(username);
    if (!user) {
        alert("User not found.");
        return;
    }
    
    if (user.username === currentUserData?.username) {
        alert("You cannot change your own developer status.");
        return;
    }
    
    user.isDev = !user.isDev;
    saveUserCredentials(user);
    
    document.getElementById("DevOutput").innerText = `User ${username} is now ${user.isDev ? 'a Developer' : 'not a Developer'}.`;
}

// ===== UTILITY FUNCTIONS =====
function escapeHtml(value) {
    return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#39;");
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

// ===== SITE LOAD =====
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
    console.log('Site loading...');
    
    // Check if we need to reload
    if (localStorage.getItem('version') !== 'v2') {
        localStorage.setItem('version', 'v2');
        location.reload(true);
        return;
    }
    initSupabaseClient();
    ensureDeveloperAccount();
    
    const supabaseUser = await restoreSupabaseSession();
    if (supabaseUser) {
        console.log('Supabase user found:', supabaseUser.email);
        
        // Get user_stats from Supabase
        let isDev = false;
        try {
            const { data: statsData } = await supabaseClient
                .from('user_stats')
                .select('isDev')
                .eq('user_id', supabaseUser.id)
                .maybeSingle();
            
            if (statsData) {
                isDev = statsData.isDev || false;
            }
        } catch (statsError) {
            console.warn('Could not fetch user_stats:', statsError);
        }
        
        let savedUser = findUser(supabaseUser.email);
        if (!savedUser) {
            const allUsers = getSavedUsers();
            const existingDev = allUsers.find(u => u.isDev === true);
            savedUser = {
                id: supabaseUser.id,
                username: supabaseUser.email.split('@')[0],
                email: supabaseUser.email,
                ip: await retrieveIP(),
                lastLogin: new Date().toISOString(),
                banned: false,
                notifications: [],
                messages: [],
                avatar: "Reference/profiledefault.png",
                isDev: isDev || (!existingDev && allUsers.length === 0)
            };
        } else {
            savedUser.id = supabaseUser.id;
            savedUser.ip = await retrieveIP();
            savedUser.lastLogin = new Date().toISOString();
            savedUser.isDev = isDev || savedUser.isDev;
        }
        saveUserCredentials(savedUser);
        UserLoggedIn(savedUser);
    } else {
        console.log('No Supabase user found, loading local session...');
        loadUserSession();
    }
    
    const loginForm = document.getElementById("LoginForm");
    const registerForm = document.getElementById("RegisterForm");
    if (loginForm) loginForm.style.display = "none";
    if (registerForm) registerForm.style.display = "none";
    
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
    
    console.log('Site loaded successfully');
}

// ===== MAKE FUNCTIONS GLOBALLY ACCESSIBLE =====
window.SiteLoaded = SiteLoaded;
window.Home = Home;
window.Catalog = Catalog;
window.AboutUS = AboutUS;
window.Contact = Contact;
window.Login = Login;
window.Profile = Profile;
window.Logout = Logout;
window.showDeveloperPanel = showDeveloperPanel;
window.ShowNotifications = ShowNotifications;
window.addSheetMusic = addSheetMusic;
window.toggleUploadSection = toggleUploadSection;
window.clearCatalogFilters = clearCatalogFilters;
window.showSheetMusicViewer = showSheetMusicViewer;
window.closeSheetMusicViewer = closeSheetMusicViewer;
window.toggleViewerEditSection = toggleViewerEditSection;
window.submitComment = submitComment;
window.submitRating = submitRating;
window.submitContact = submitContact;
window.submitLog = submitLog;
window.submitReg = submitReg;
window.showLoginForm = showLoginForm;
window.showRegisterForm = showRegisterForm;
window.saveProfileChanges = saveProfileChanges;
window.saveProfileAvatar = saveProfileAvatar;
window.previewProfileAvatar = previewProfileAvatar;
window.sendUserMessage = sendUserMessage;
window.showOtherUserProfile = showOtherUserProfile;
window.hideCatalogUserProfile = hideCatalogUserProfile;
window.banUser = banUser;
window.unbanUser = unbanUser;
window.showBannedUsers = showBannedUsers;
window.notifyUsers = notifyUsers;
window.clearNotifications = clearNotifications;
window.showDevUserStats = showDevUserStats;
window.clearAllUsers = clearAllUsers;
window.toggleUserDevStatus = toggleUserDevStatus;
window.saveSheetMusicChanges = saveSheetMusicChanges;
window.deleteSheetMusic = deleteSheetMusic;
