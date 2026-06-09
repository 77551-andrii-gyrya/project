const API_BASE_URL = 'http://localhost:3000/api';

// Fetch sheets
export async function getSheets(userId = null) {
  const url = userId 
    ? `${API_BASE_URL}/sheets?userId=${userId}`
    : `${API_BASE_URL}/sheets`;
  
  const response = await fetch(url);
  return response.json();
}

// Upload a sheet
export async function uploadSheet(userId, title, content, fileUrl) {
  const response = await fetch(`${API_BASE_URL}/sheets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      user_id: userId,
      title,
      content,
      file_url: fileUrl
    })
  });
  return response.json();
}

// Get sheet with comments and ratings
export async function getSheetDetails(sheetId) {
  const response = await fetch(`${API_BASE_URL}/sheets/${sheetId}`);
  return response.json();
}

// Get comments for a sheet
export async function getComments(sheetId) {
  const response = await fetch(`${API_BASE_URL}/sheets/${sheetId}/comments`);
  return response.json();
}

// Add a comment
export async function addComment(sheetId, userId, content) {
  const response = await fetch(`${API_BASE_URL}/sheets/${sheetId}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      user_id: userId,
      content
    })
  });
  return response.json();
}

// Get ratings for a sheet
export async function getRatings(sheetId) {
  const response = await fetch(`${API_BASE_URL}/sheets/${sheetId}/ratings`);
  return response.json();
}

// Add a rating
export async function addRating(sheetId, userId, ratingValue, comment = '') {
  const response = await fetch(`${API_BASE_URL}/sheets/${sheetId}/ratings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      user_id: userId,
      rating_value: ratingValue,
      comment
    })
  });
  return response.json();
}

// Get user stats
export async function getUserStats(userId) {
  const response = await fetch(`${API_BASE_URL}/users/${userId}/stats`);
  return response.json();
}

// Update user stats
export async function updateUserStats(userId, stats) {
  const response = await fetch(`${API_BASE_URL}/users/${userId}/stats`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(stats)
  });
  return response.json();
}

// Sign up
export async function signUp(email, password) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  });
  return { data, error };
}

// Sign in
export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  return { data, error };
}

// Sign out
export async function signOut() {
  await supabase.auth.signOut();
}

// Get current user
export async function getCurrentUser() {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

// Listen to auth changes
export function onAuthStateChange(callback) {
  return supabase.auth.onAuthStateChange(callback);
}