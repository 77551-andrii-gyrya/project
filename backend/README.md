# Backend API

A Node.js + Supabase backend for managing user stats, sheet uploads, ratings, and comments.

## Quick Start

### 1. Setup
```bash
cp .env.example .env
# Edit .env with your Supabase credentials
npm install
```

### 2. Database
Follow the SQL schema in `DATABASE_SCHEMA.md` to create tables in Supabase.

### 3. Run
```bash
npm run dev          # Development
npm start            # Production
```

Server runs at `http://localhost:3000`

## Project Structure

```
backend/
├── server.js                    # Main Express server
├── package.json                 # Dependencies
├── .env.example                 # Environment variables template
├── .gitignore                   # Git ignore file
│
├── utils/
│   ├── supabase.js             # Supabase client initialization
│   └── helpers.js              # Database helper functions
│
├── DATABASE_SCHEMA.md           # SQL schema and table definitions
├── SETUP.md                     # Detailed setup instructions
└── FRONTEND_INTEGRATION.md      # Frontend integration guide
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Health check |
| `GET` | `/api/sheets` | List all sheets |
| `POST` | `/api/sheets` | Create new sheet |
| `GET` | `/api/sheets/:sheetId` | Get sheet details |
| `GET` | `/api/sheets/:sheetId/ratings` | Get sheet ratings |
| `POST` | `/api/sheets/:sheetId/ratings` | Add rating |
| `GET` | `/api/sheets/:sheetId/comments` | Get sheet comments |
| `POST` | `/api/sheets/:sheetId/comments` | Add comment |
| `GET` | `/api/users/:userId/stats` | Get user stats |
| `POST` | `/api/users/:userId/stats` | Create/update user stats |

## Features

✅ User authentication via Supabase Auth  
✅ Sheet upload and management  
✅ Rating system (1-5 stars)  
✅ Comments with timestamps  
✅ User statistics tracking  
✅ Real-time capability (Supabase)  
✅ CORS enabled for frontend  
✅ Error handling and validation  

## Environment Variables

```
SUPABASE_URL=           # Your Supabase project URL
SUPABASE_ANON_KEY=      # Public anonymous key
SUPABASE_SERVICE_KEY=   # Service role key (for admin operations)
PORT=3000               # Server port
NODE_ENV=development    # Environment
JWT_SECRET=             # Optional JWT secret
```

## Database Tables

- **user_stats** - User statistics (sheets count, ratings, comments)
- **sheets** - Uploaded sheets with metadata
- **ratings** - Ratings for sheets (1-5)
- **comments** - Comments on sheets

See `DATABASE_SCHEMA.md` for detailed schema.

## Documentation

- **SETUP.md** - Step-by-step setup and deployment guide
- **DATABASE_SCHEMA.md** - Complete database schema and SQL
- **FRONTEND_INTEGRATION.md** - How to connect your frontend

## Dependencies

- **express** - Web server framework
- **@supabase/supabase-js** - Supabase client
- **cors** - Cross-origin request handling
- **dotenv** - Environment variables
- **jsonwebtoken** - JWT handling (optional)

## Development

Start development server with auto-reload:
```bash
npm run dev
```

## Deployment

### Easy Options:
- [Vercel](https://vercel.com) - Serverless
- [Railway](https://railway.app) - Simple hosting
- [Render](https://render.com) - Free tier available
- [Heroku](https://www.heroku.com) - Classic option

See `SETUP.md` for deployment instructions.

## Support

For issues:
1. Check `SETUP.md` troubleshooting section
2. Verify `.env` variables are correct
3. Ensure Supabase tables are created
4. Check browser console for errors
5. Review server logs for issues

## Next Steps

1. ✅ Install dependencies: `npm install`
2. ✅ Create `.env` file with credentials
3. ✅ Create database tables in Supabase
4. ✅ Run `npm run dev`
5. ✅ Integrate with frontend
6. ✅ Deploy to production
