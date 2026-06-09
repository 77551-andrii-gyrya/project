# Database Schema

This document outlines the Supabase PostgreSQL schema for the application.

## Tables

### 1. `user_stats`
Stores aggregated statistics for each user.

```sql
CREATE TABLE user_stats (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  total_sheets INTEGER DEFAULT 0,
  total_ratings INTEGER DEFAULT 0,
  total_comments INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

**Fields:**
- `id`: Primary key
- `user_id`: Reference to Supabase auth user
- `total_sheets`: Count of sheets uploaded
- `total_ratings`: Count of ratings given
- `total_comments`: Count of comments made
- `created_at`: Record creation timestamp
- `updated_at`: Last update timestamp

---

### 2. `sheets`
Stores uploaded sheet files and metadata.

```sql
CREATE TABLE sheets (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  content TEXT,
  file_url VARCHAR(500),
  rating_count INTEGER DEFAULT 0,
  average_rating DECIMAL(3, 2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

**Fields:**
- `id`: Primary key
- `user_id`: Creator of the sheet
- `title`: Sheet title
- `content`: Sheet content/description
- `file_url`: URL to uploaded file (Supabase Storage)
- `rating_count`: Number of ratings received
- `average_rating`: Average rating score
- `created_at`: Upload timestamp
- `updated_at`: Last modification timestamp

**Indexes:**
```sql
CREATE INDEX idx_sheets_user_id ON sheets(user_id);
CREATE INDEX idx_sheets_created_at ON sheets(created_at);
```

---

### 3. `ratings`
Stores ratings for sheets.

```sql
CREATE TABLE ratings (
  id BIGSERIAL PRIMARY KEY,
  sheet_id BIGINT NOT NULL REFERENCES sheets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating_value INTEGER NOT NULL CHECK (rating_value >= 1 AND rating_value <= 5),
  comment TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

**Fields:**
- `id`: Primary key
- `sheet_id`: Reference to rated sheet
- `user_id`: User who gave the rating
- `rating_value`: Rating from 1-5
- `comment`: Optional comment with the rating
- `created_at`: Rating timestamp
- `updated_at`: Last modification timestamp

**Indexes:**
```sql
CREATE INDEX idx_ratings_sheet_id ON ratings(sheet_id);
CREATE INDEX idx_ratings_user_id ON ratings(user_id);
CREATE UNIQUE INDEX idx_ratings_unique ON ratings(sheet_id, user_id);
```

---

### 4. `comments`
Stores comments on sheets.

```sql
CREATE TABLE comments (
  id BIGSERIAL PRIMARY KEY,
  sheet_id BIGINT NOT NULL REFERENCES sheets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  likes INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

**Fields:**
- `id`: Primary key
- `sheet_id`: Reference to commented sheet
- `user_id`: Comment author
- `content`: Comment text
- `likes`: Like count for the comment
- `created_at`: Comment timestamp
- `updated_at`: Last edit timestamp

**Indexes:**
```sql
CREATE INDEX idx_comments_sheet_id ON comments(sheet_id);
CREATE INDEX idx_comments_user_id ON comments(user_id);
CREATE INDEX idx_comments_created_at ON comments(created_at);
```

---

## Setup Instructions

1. Go to [Supabase](https://supabase.com) and create a new project
2. In the SQL Editor, run all the `CREATE TABLE` statements above
3. Enable Row Level Security (RLS) on each table if needed:
   ```sql
   ALTER TABLE sheets ENABLE ROW LEVEL SECURITY;
   ALTER TABLE ratings ENABLE ROW LEVEL SECURITY;
   ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
   ALTER TABLE user_stats ENABLE ROW LEVEL SECURITY;
   ```
4. Create appropriate RLS policies for your use case
5. Copy your project URL and keys to the `.env` file

---

## API Endpoints

### User Stats
- `GET /api/users/:userId/stats` - Get user statistics
- `POST /api/users/:userId/stats` - Create/update user statistics

### Sheets
- `GET /api/sheets` - List all sheets (with optional `?userId=` filter)
- `POST /api/sheets` - Upload a new sheet
- `GET /api/sheets/:sheetId` - Get sheet details

### Ratings
- `GET /api/sheets/:sheetId/ratings` - Get all ratings for a sheet
- `POST /api/sheets/:sheetId/ratings` - Add a rating to a sheet

### Comments
- `GET /api/sheets/:sheetId/comments` - Get all comments for a sheet
- `POST /api/sheets/:sheetId/comments` - Add a comment to a sheet
