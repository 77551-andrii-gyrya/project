import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, '.env');
dotenv.config({ path: envPath });

const app = express();
const PORT = process.env.PORT || 3000;

// Supabase Configuration
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;
const storageBucket = process.env.SUPABASE_STORAGE_BUCKET || 'sheet-music';

if (!supabaseUrl || !supabaseKey || !supabaseServiceKey) {
    console.warn('Missing Supabase environment variables:');
    console.warn('SUPABASE_URL:', !!supabaseUrl);
    console.warn('SUPABASE_ANON_KEY:', !!supabaseKey);
    console.warn('SUPABASE_SERVICE_KEY:', !!supabaseServiceKey);
}

const supabase = createClient(supabaseUrl, supabaseKey);
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey || supabaseKey);

// Middleware
app.use(cors());
app.use(express.json({ limit: '15mb' }));

console.log('Server starting...');
console.log('Supabase URL:', supabaseUrl);

// ===== HEALTH CHECK ENDPOINTS =====
app.get('/health', (req, res) => {
    res.json({ status: 'OK', message: 'Backend is running' });
});

app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', message: 'Backend API is running' });
});

// ===== AUTH REGISTRATION ENDPOINT =====
app.post('/api/auth/register', async (req, res) => {
    try {
        const { email, password, username } = req.body;
        
        console.log('Registration request for:', email);
        
        if (!email || !password || !username) {
            return res.status(400).json({ error: 'Email, password, and username are required' });
        }
        
        // Use admin client to create user (bypasses rate limits)
        const { data: userData, error: userError } = await supabaseAdmin.auth.admin.createUser({
            email: email,
            password: password,
            email_confirm: true,
            user_metadata: {
                username: username
            }
        });
        
        if (userError) {
            console.error('Admin create user error:', userError);
            
            if (userError.message && userError.message.includes('already registered')) {
                return res.status(400).json({ error: 'ALREADY_REGISTERED', message: 'Email already registered' });
            }
            
            return res.status(400).json({ error: userError.message });
        }
        
        const user = userData?.user;
        if (!user) {
            return res.status(400).json({ error: 'User creation failed' });
        }
        
        console.log('User created via admin:', user.id);
        
        // Create user_stats entry
        try {
            const { error: statsError } = await supabaseAdmin
                .from('user_stats')
                .upsert({
                    user_id: user.id,
                    email: user.email,
                    username: username,
                    password: password,
                    isDev: false,
                    total_sheets: 0,
                    total_ratings: 0,
                    total_comments: 0,
                    updated_at: new Date().toISOString()
                }, { onConflict: 'user_id' });
            
            if (statsError) {
                console.warn('Could not create user_stats:', statsError);
            } else {
                console.log('User_stats created for:', user.id);
            }
        } catch (statsError) {
            console.warn('Stats creation error:', statsError);
        }
        
        // Try to sign in the user to get a session
        let session = null;
        try {
            const { data: signInData, error: signInError } = await supabaseAdmin.auth.signInWithPassword({
                email: email,
                password: password
            });
            
            if (!signInError) {
                session = signInData.session;
            }
        } catch (signInError) {
            console.warn('Auto-login failed:', signInError);
        }
        
        res.json({ 
            user: user,
            session: session,
            message: 'Registration successful!'
        });
        
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ error: error.message });
    }
});

// ===== USER STATS ENDPOINTS =====
app.get('/api/users/:userId/stats', async (req, res) => {
    try {
        const { userId } = req.params;
        console.log('Getting stats for user:', userId);
        
        const { data, error } = await supabase
            .from('user_stats')
            .select('*')
            .eq('user_id', userId)
            .maybeSingle();

        if (error) {
            console.error('Error fetching stats:', error);
            return res.status(400).json({ error: error.message });
        }
        
        if (!data) {
            console.log('No stats found for user:', userId);
            return res.status(404).json({ error: 'User stats not found' });
        }
        
        console.log('Stats found:', data);
        res.json(data);
    } catch (error) {
        console.error('Server error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/users/:userId/stats', async (req, res) => {
    try {
        const { userId } = req.params;
        const { email, username, password, isDev, total_sheets, total_ratings, total_comments } = req.body;
        
        console.log('Creating/updating stats for user:', userId);
        console.log('Stats data:', { email, username, password: password ? '***' : 'not provided', isDev });

        const { data, error } = await supabaseAdmin
            .from('user_stats')
            .upsert(
                {
                    user_id: userId,
                    email: email || '',
                    username: username || '',
                    password: password || '',
                    isDev: isDev || false,
                    total_sheets: total_sheets || 0,
                    total_ratings: total_ratings || 0,
                    total_comments: total_comments || 0,
                    updated_at: new Date().toISOString()
                },
                { onConflict: 'user_id' }
            )
            .select();

        if (error) {
            console.error('Error upserting stats:', error);
            return res.status(400).json({ error: error.message });
        }
        
        console.log('Stats upserted:', data);
        res.json(data[0]);
    } catch (error) {
        console.error('Server error:', error);
        res.status(500).json({ error: error.message });
    }
});

// ===== SHEETS ENDPOINTS =====
app.get('/api/sheets/:sheetId', async (req, res) => {
    try {
        const { sheetId } = req.params;
        console.log('Fetching sheet with ID:', sheetId);
        
        // First, try to find it in the database
        const { data, error } = await supabase
            .from('sheets')
            .select('*')
            .eq('id', sheetId)
            .maybeSingle();

        if (error) {
            console.error('Database error:', error);
            return res.status(400).json({ error: error.message });
        }
        
        if (!data) {
            // If not found in database, check if it's a local ID
            console.log('Sheet not found in database, checking local storage...');
            
            // Try to parse as number for local IDs
            const localId = parseInt(sheetId);
            if (!isNaN(localId)) {
                // Check if it's a demo sheet
                const demoSheets = getDemoSheets();
                const demoSheet = demoSheets.find(s => s.id === sheetId);
                if (demoSheet) {
                    console.log('Found demo sheet:', demoSheet.title);
                    return res.json(demoSheet);
                }
            }
            
            return res.status(404).json({ error: 'Sheet not found' });
        }
        
        // Add signed URL if file_url exists
        let download_url = data.file_url;
        if (data.file_url) {
            try {
                const { data: signedData } = await supabase.storage
                    .from('sheet-music')
                    .createSignedUrl(data.file_url.split('/').pop(), 3600);
                if (signedData?.signedUrl) {
                    download_url = signedData.signedUrl;
                }
            } catch (e) {
                console.warn('Could not generate signed URL:', e);
            }
        }
        
        const sheet = {
            ...data,
            download_url: download_url,
            composer: data.content ? JSON.parse(data.content)?.composer || '' : '',
            subtitle: data.content ? JSON.parse(data.content)?.subtitle || '' : '',
            genre: data.content ? JSON.parse(data.content)?.genre || '' : '',
            description: data.content ? JSON.parse(data.content)?.description || '' : ''
        };
        
        res.json(sheet);
    } catch (error) {
        console.error('Server error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Helper function for demo sheets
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
            pdfData: 'https://duuebhwxgqnklfwqrnon.supabase.co/storage/v1/object/public/sheet-music/sample.pdf',
            comments: [
                { user: 'User1', text: 'Great piece!', date: new Date().toISOString() },
                { user: 'User2', text: 'Love this!', date: new Date().toISOString() }
            ],
            ratings: [
                { user: 'User1', value: 5, date: new Date().toISOString() },
                { user: 'User2', value: 4, date: new Date().toISOString() }
            ],
            average_rating: 4.5,
            rating_count: 2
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
            rating_count: 0
        }
    ];
}

// ===== STORAGE UPLOAD ENDPOINT =====
app.post('/api/storage/upload', async (req, res) => {
    try {
        const { fileName, fileBase64, contentType } = req.body;
        if (!fileName || !fileBase64 || !contentType) {
            return res.status(400).json({ error: 'Missing file upload data' });
        }

        const filePath = `sheets/${fileName}`;
        const buffer = Buffer.from(fileBase64, 'base64');

        const { error } = await supabaseAdmin.storage
            .from(storageBucket)
            .upload(filePath, buffer, {
                contentType,
                cacheControl: '3600',
                upsert: true
            });

        if (error) throw error;

        const { data: publicData, error: publicError } = await supabaseAdmin.storage
            .from(storageBucket)
            .getPublicUrl(filePath);

        if (publicError) throw publicError;
        res.json({ publicUrl: publicData.publicUrl });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// ===== START SERVER =====
const server = app.listen(PORT, () => {
    console.log(`✅ Server running on http://localhost:${PORT}`);
    console.log(`✅ Health check: http://localhost:${PORT}/health`);
    console.log(`✅ API health check: http://localhost:${PORT}/api/health`);
});

server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
        console.error(`❌ Port ${PORT} is already in use.`);
        console.log(`Try: lsof -ti :${PORT} | xargs kill -9`);
        console.log(`Or: PORT=3001 node server.js`);
    } else {
        console.error('Server error:', error);
    }
});