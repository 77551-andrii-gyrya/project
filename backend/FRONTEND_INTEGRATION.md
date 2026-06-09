# Frontend Integration Guide

This guide shows how to integrate your frontend with the Supabase backend.

## 1. Install Supabase JS Client

In your frontend project directory:

```bash
npm install @supabase/supabase-js
```

## 2. Initialize Supabase Client

Create a file `supabase-client.js` in your project:

```javascript
import { createClient } from '@supabase/supabase-js';

// Replace with your Supabase project URL and anon key
const SUPABASE_URL = 'https://your-project.supabase.co';
const SUPABASE_ANON_KEY = 'your-anon-key';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
```

## 3. API Helper Functions

Create `api.js` with wrapper functions:

```javascript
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
```

## 4. Authentication Example

Using Supabase Auth:

```javascript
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
```

## 5. Usage in Your Components

### Example: Listing Sheets

```javascript
import { getSheets } from './api.js';
import { getCurrentUser } from './api.js';

async function loadSheets() {
  const user = await getCurrentUser();
  const sheets = await getSheets(user?.id);
  
  // Display sheets in your HTML
  sheets.forEach(sheet => {
    console.log(sheet.title, sheet.average_rating);
  });
}

loadSheets();
```

### Example: Adding a Comment

```javascript
import { addComment, getCurrentUser } from './api.js';

async function handleComment(sheetId, content) {
  const user = await getCurrentUser();
  const comment = await addComment(sheetId, user.id, content);
  
  if (comment.error) {
    console.error('Error adding comment:', comment.error);
  } else {
    console.log('Comment added:', comment);
  }
}
```

### Example: Rating a Sheet

```javascript
import { addRating, getCurrentUser } from './api.js';

async function handleRating(sheetId, rating) {
  const user = await getCurrentUser();
  const result = await addRating(sheetId, user.id, rating);
  
  if (result.error) {
    console.error('Error rating sheet:', result.error);
  } else {
    console.log('Rating added:', result);
  }
}
```

## 6. Environment Variables for Frontend

Create a `.env` file in your frontend project:

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_API_BASE_URL=http://localhost:3000/api
```

Then update your client initialization:

```javascript
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
```

## 7. CORS Configuration

Make sure your backend `server.js` has proper CORS settings:

```javascript
app.use(cors({
  origin: [
    'http://localhost:5173',  // Vite dev server
    'http://localhost:3000',  // Local backend
    'https://yourdomain.com'  // Production domain
  ]
}));
```

## 8. Error Handling

Always wrap API calls in try-catch or check for errors:

```javascript
async function safeApiCall(apiFunction) {
  try {
    const result = await apiFunction();
    if (result.error) {
      console.error('API Error:', result.error);
      return null;
    }
    return result;
  } catch (error) {
    console.error('Network Error:', error);
    return null;
  }
}
```

## 9. File Upload with Supabase Storage

Upload files to Supabase Storage:

```javascript
import { supabase } from './supabase-client.js';

export async function uploadFile(bucket, filePath, file) {
  const { data, error } = await supabase
    .storage
    .from(bucket)
    .upload(filePath, file);
  
  if (error) {
    console.error('Upload error:', error);
    return null;
  }
  
  // Get public URL
  const { data: { publicUrl } } = supabase
    .storage
    .from(bucket)
    .getPublicUrl(filePath);
  
  return publicUrl;
}
```

## 10. Real-time Subscriptions

Subscribe to real-time changes:

```javascript
import { supabase } from './supabase-client.js';

export function subscribeToComments(sheetId, callback) {
  return supabase
    .from(`comments:sheet_id=eq.${sheetId}`)
    .on('*', payload => {
      callback(payload);
    })
    .subscribe();
}
```

## Next Steps

1. Set up Supabase authentication in your frontend
2. Create environment variables for your frontend
3. Update API endpoints to use your backend URL
4. Test each endpoint with sample data
5. Implement error handling and loading states
6. Add real-time subscriptions for live updates
