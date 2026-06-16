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

// Initialize Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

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

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'OK', message: 'Backend is running' });
});

// ===== HELPER FUNCTIONS =====
function parseSheetContent(content) {
    if (!content) return {};
    try {
        return typeof content === 'string' ? JSON.parse(content) : content;
    } catch {
        return { description: content };
    }
}

function enrichSheet(sheet) {
    const metadata = parseSheetContent(sheet.content);
    return {
        ...sheet,
        composer: metadata.composer || '',
        subtitle: metadata.subtitle || '',
        genre: metadata.genre || '',
        description: metadata.description || '',
    };
}

function parseStoragePath(fileUrl) {
    if (!fileUrl) return null;
    const match = fileUrl.match(/storage\/v1\/object\/public\/([^\/]+)\/(.+)$/);
    if (!match) return null;
    return {
        bucket: match[1],
        path: match[2]
    };
}

async function getSignedUrl(fileUrl) {
    if (!fileUrl) return null;
    const storagePath = parseStoragePath(fileUrl);
    if (!storagePath) return fileUrl;
    
    const bucket = storagePath.bucket || storageBucket;
    const { data, error } = await supabaseAdmin.storage
        .from(bucket)
        .createSignedUrl(storagePath.path, 60 * 60);
    
    if (error || !data?.signedUrl) return fileUrl;
    return data.signedUrl;
}


// ===== REGISTRATION ENDPOINT (bypasses rate limits using service role) =====
// ===== AUTH ENDPOINTS =====
app.post('/api/auth/register', async (req, res) => {
    try {
        const { email, password, username } = req.body;
        
        console.log('Registration request for:', email);
        
        if (!email || !password || !username) {
            return res.status(400).json({ error: 'Email, password, and username are required' });
        }
        
        // Check if user already exists
        try {
            const { data: existingUser } = await supabaseAdmin.auth.admin.listUsers();
            const userExists = existingUser?.users?.some(u => u.email === email);
            if (userExists) {
                return res.status(400).json({ error: 'ALREADY_REGISTERED', message: 'Email already registered' });
            }
        } catch (checkError) {
            console.warn('Could not check existing users:', checkError);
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
// User stats endpoints should use UUID
app.post('/api/users/:userId/stats', async (req, res) => {
    try {
        const { userId } = req.params;
        const { email, username, password, isDev, total_sheets, total_ratings, total_comments } = req.body;
        
        console.log('Creating/updating stats for user:', userId);
        console.log('Stats data:', { email, username, password: password ? '***' : 'not provided', isDev });

        // Use supabaseAdmin with service role key to bypass RLS
        const { data, error } = await supabaseAdmin
            .from('user_stats')
            .upsert(
                {
                    user_id: userId,
                    email: email || '',
                    username: username || '',
                    password: password || '', // Store password (in production, this should be hashed)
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
app.post('/api/sheets', async (req, res) => {
    try {
        const { user_id, title, content, file_url } = req.body;
        
        console.log('Received sheet data:', { user_id, title, content, file_url });
        
        // Validate required fields
        if (!user_id) {
            return res.status(400).json({ error: 'user_id is required' });
        }
        if (!title) {
            return res.status(400).json({ error: 'title is required' });
        }
        if (!file_url) {
            return res.status(400).json({ error: 'file_url is required' });
        }

        // Ensure content is a string
        const contentStr = typeof content === 'string' ? content : JSON.stringify(content || {});
        
        console.log('Inserting into sheets:', { user_id, title, content: contentStr, file_url });

        const { data, error } = await supabaseAdmin
            .from('sheets')
            .insert([{
                user_id: user_id,
                title: title,
                content: contentStr,
                file_url: file_url,
                created_at: new Date()
            }])
            .select();

        if (error) {
            console.error('Supabase error:', error);
            return res.status(400).json({ error: error.message });
        }
        
        console.log('Sheet created:', data);
        res.json(data[0]);
    } catch (error) {
        console.error('Server error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/sheets', async (req, res) => {
    try {
        const { user_id, title, content, file_url } = req.body;
        const contentStr = typeof content === 'string' ? content : JSON.stringify(content || {});

        const { data, error } = await supabaseAdmin
            .from('sheets')
            .insert([{
                user_id,
                title,
                content: contentStr,
                file_url,
                created_at: new Date()
            }])
            .select();

        if (error) throw error;
        res.json(data[0]);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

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

app.get('/api/sheets/:sheetId', async (req, res) => {
    try {
        const { sheetId } = req.params;
        
        // Handle storage-only items
        if (typeof sheetId === 'string' && sheetId.startsWith('storage-')) {
            const key = sheetId.slice('storage-'.length);
            try {
                const listPrefix = 'sheets';
                const { data: objects, error: listError } = await supabaseAdmin.storage
                    .from(storageBucket)
                    .list(listPrefix, { limit: 1000 });
                    
                if (!listError && Array.isArray(objects)) {
                    const found = objects.find(o => (o.id && String(o.id) === key) || o.name === key);
                    if (found) {
                        const filePath = `${listPrefix}/${found.name}`;
                        let signed = null;
                        try {
                            const { data: signedData } = await supabaseAdmin.storage
                                .from(storageBucket)
                                .createSignedUrl(filePath, 60 * 60);
                            if (signedData?.signedUrl) signed = signedData.signedUrl;
                        } catch (e) { signed = null; }
                        
                        let publicUrl = null;
                        try {
                            const { data: pubData } = await supabaseAdmin.storage
                                .from(storageBucket)
                                .getPublicUrl(filePath);
                            publicUrl = pubData?.publicUrl || null;
                        } catch (e) { publicUrl = null; }

                        const nameWithoutExt = found.name.replace(/\.[^/.]+$/, '');
                        const parts = nameWithoutExt.split(' - ');

                        return res.json({
                            id: sheetId,
                            user_id: null,
                            title: parts[0] || found.name,
                            composer: parts[1] || '',
                            subtitle: '',
                            genre: '',
                            description: '',
                            content: '',
                            file_url: publicUrl || `storage://${storageBucket}/${filePath}`,
                            download_url: signed || publicUrl || `storage://${storageBucket}/${filePath}`,
                            rating_count: 0,
                            average_rating: 0,
                            created_at: found.created_at || found.updated_at || null,
                            isStorageOnly: true
                        });
                    }
                }
            } catch (err) {
                console.warn('Storage lookup failed:', err?.message || err);
            }
            return res.status(404).json({ error: 'Sheet not found' });
        }

        // Handle database items
        const { data, error } = await supabase
            .from('sheets')
            .select('*')
            .eq('id', sheetId)
            .maybeSingle();

        if (error) throw error;
        if (!data) {
            return res.status(404).json({ error: 'Sheet not found' });
        }

        const sheet = enrichSheet({
            ...data,
            download_url: await getSignedUrl(data.file_url)
        });
        res.json(sheet);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// ===== RATINGS ENDPOINTS =====
app.get('/api/sheets/:sheetId/ratings', async (req, res) => {
    try {
        const { sheetId } = req.params;
        if (typeof sheetId === 'string' && sheetId.startsWith('storage-')) {
            return res.json([]);
        }
        const { data, error } = await supabase
            .from('ratings')
            .select('*')
            .eq('sheet_id', sheetId);

        if (error) throw error;
        res.json(data);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.post('/api/sheets/:sheetId/ratings', async (req, res) => {
    try {
        const { sheetId } = req.params;
        const { user_id, rating_value, comment } = req.body;

        if (typeof sheetId === 'string' && sheetId.startsWith('storage-')) {
            return res.status(400).json({ error: 'Cannot rate storage-only items' });
        }

        const { data, error } = await supabaseAdmin
            .from('ratings')
            .insert([{
                sheet_id: sheetId,
                user_id,
                rating_value,
                comment,
                created_at: new Date()
            }])
            .select();

        if (error) throw error;
        res.json(data[0]);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// ===== COMMENTS ENDPOINTS =====
app.get('/api/sheets/:sheetId/comments', async (req, res) => {
    try {
        const { sheetId } = req.params;
        if (typeof sheetId === 'string' && sheetId.startsWith('storage-')) {
            return res.json([]);
        }
        const { data, error } = await supabase
            .from('comments')
            .select('*')
            .eq('sheet_id', sheetId)
            .order('created_at', { ascending: false });

        if (error) throw error;
        res.json(data);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.post('/api/sheets/:sheetId/comments', async (req, res) => {
    try {
        const { sheetId } = req.params;
        const { user_id, content } = req.body;

        if (typeof sheetId === 'string' && sheetId.startsWith('storage-')) {
            return res.status(400).json({ error: 'Cannot comment on storage-only items' });
        }

        const { data, error } = await supabaseAdmin
            .from('comments')
            .insert([{
                sheet_id: sheetId,
                user_id,
                content,
                created_at: new Date()
            }])
            .select();

        if (error) throw error;
        res.json(data[0]);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// ===== ERROR HANDLING =====
app.use((err, req, res, next) => {
    console.error('Server error:', err.stack);
    res.status(500).json({ error: 'Internal server error' });
});

// ===== START SERVER =====
// Handle port already in use
const server = app.listen(PORT, () => {
    console.log(`✅ Server running on http://localhost:${PORT}`);
});

server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
        console.error(`❌ Port ${PORT} is already in use.`);
        console.log(`Try using a different port: PORT=3001 node server.js`);
        console.log(`Or kill the process: lsof -ti :${PORT} | xargs kill -9`);
    } else {
        console.error('Server error:', error);
    }
});