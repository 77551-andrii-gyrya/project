# Backend Setup Guide

## Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- A Supabase account

## Step-by-Step Setup

### 1. Create Supabase Project

1. Go to [supabase.com](https://supabase.com)
2. Sign in or create an account
3. Create a new project
4. Wait for the project to initialize
5. Go to **Settings > API** to find:
   - Project URL
   - Anon Public Key
   - Service Role Key

### 2. Set Up Environment Variables

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

2. Fill in your Supabase credentials:
   ```
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_KEY=your-service-key
   PORT=3000
   NODE_ENV=development
   JWT_SECRET=your-secret-key
   ```

### 3. Create Database Tables

1. In your Supabase project, go to **SQL Editor**
2. Copy and paste the SQL from `DATABASE_SCHEMA.md`
3. Execute each CREATE TABLE statement
4. Verify tables are created in the **Table Editor**

### 4. Install Dependencies

```bash
npm install
```

### 5. Run the Server

**Development (with auto-reload):**
```bash
npm run dev
```

**Production:**
```bash
npm start
```

The server will be available at `http://localhost:3000`

### 6. Test the Backend

```bash
# Health check
curl http://localhost:3000/health

# Create user stats
curl -X POST http://localhost:3000/api/users/user-123/stats \
  -H "Content-Type: application/json" \
  -d '{"total_sheets": 0, "total_ratings": 0, "total_comments": 0}'
```

## Frontend Integration

### JavaScript/Fetch Example

```javascript
// Initialize Supabase in your frontend
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://your-project.supabase.co',
  'your-anon-key'
);

// Get sheets
async function getSheets() {
  const { data, error } = await supabase
    .from('sheets')
    .select('*');
  
  return data;
}

// Add a rating
async function rateSheet(sheetId, userId, rating) {
  const response = await fetch(
    `http://localhost:3000/api/sheets/${sheetId}/ratings`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: userId,
        rating_value: rating
      })
    }
  );
  
  return response.json();
}

// Add a comment
async function commentOnSheet(sheetId, userId, content) {
  const response = await fetch(
    `http://localhost:3000/api/sheets/${sheetId}/comments`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: userId,
        content: content
      })
    }
  );
  
  return response.json();
}
```

## Enabling Row Level Security (RLS)

For production, enable RLS policies:

```sql
-- Example: Allow users to see their own stats
CREATE POLICY "Users can view their own stats"
ON user_stats FOR SELECT
USING (auth.uid() = user_id);

-- Example: Allow anyone to view sheets
CREATE POLICY "Anyone can view sheets"
ON sheets FOR SELECT
USING (true);

-- Example: Only sheet owner can update their sheet
CREATE POLICY "Users can update own sheets"
ON sheets FOR UPDATE
USING (auth.uid() = user_id);
```

## Deployment Options

### Vercel/Railway/Render
1. Push your code to GitHub
2. Connect your repository to the platform
3. Set environment variables
4. Deploy!

### Docker
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

## Troubleshooting

**Issue: "Cannot find module '@supabase/supabase-js'"**
- Run `npm install` again
- Verify your Node.js version is v16+

**Issue: "SUPABASE_URL is undefined"**
- Check your `.env` file exists
- Verify environment variables are set correctly
- Restart your server after changing `.env`

**Issue: "403 Forbidden" errors**
- Check Supabase RLS policies
- Verify your anon key has correct permissions
- Check CORS settings in your frontend

## Next Steps

1. Set up Supabase Authentication for user management
2. Configure file upload storage in Supabase
3. Add input validation and error handling
4. Set up logging and monitoring
5. Configure CORS properly for your frontend domain
