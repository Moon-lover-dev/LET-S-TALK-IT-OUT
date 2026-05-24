// ---------- Les bibliotheques  ----------
const express = require('express');
const path = require('path');
const fs = require('fs');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const bcrypt = require('bcrypt');           // pour chiffrer les mots de passe
const { v4: uuidv4 } = require('uuid');     // pour generer des identifiants uniques
const multer = require('multer');           // pour gerer l'upload de fichiers
const mysql = require('mysql2/promise');    // pour parler a la base MySQL
require('dotenv').config();                 // pour lire le fichier .env

const app = express();
const PORT = process.env.PORT || 3000;

// ============================================================
// CONNEXION A LA BASE DE DONNEES (MySQL)
// on utilise un "pool" qui garde plusieurs connexions ouvertes
// ============================================================
const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4'
});

// on teste la connexion au demarrage pour etre sur que ca marche
db.getConnection()
    .then(conn => {
        console.log('✅ Connecté à MySQL');
        conn.release();
    })
    .catch(err => {
        console.error('❌ Erreur connexion MySQL :', err.message);
    });

// ============================================================
// MIDDLEWARES 
// Ce sont des reglages qui s'appliquent a toutes les requetes
// ============================================================
app.use(express.json());                       // pour lire le JSON envoye par le front
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());                        // pour lire les cookies

// Configuration des sessions (avec cookie qui expire au bout de 24h)
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: false,
        maxAge: 1000 * 60 * 60 * 24 // 24h
    }
}));

// Pour servir les fichiers statiques (CSS, JS, images)
app.use('/public', express.static(path.join(__dirname, 'public')));

// ============================================================
// MIDDLEWARES PERSO (verification de connexion)
// ============================================================

// Ce middleware verifie que l'utilisateur est connecte
// ET que sa session est bien la session active (une seule connexion a la fois)
async function requireAuth(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({ error: 'Vous devez être connecté' });
    }
    try {
        const [users] = await db.query(
            'SELECT current_session_id FROM users WHERE id = ?',
            [req.session.userId]
        );
        if (users.length === 0 || users[0].current_session_id !== req.sessionID) {
            // La session a ete invalidee (l'user s'est connecte ailleurs)
            req.session.destroy(() => {});
            return res.status(401).json({ error: 'Session expirée : vous vous êtes connecté ailleurs' });
        }
        next();
    } catch (err) {
        console.error('Erreur vérification session :', err);
        return res.status(500).json({ error: 'Erreur serveur' });
    }
}

// Ce middleware verifie que l'utilisateur connecte est bien un administrateur
// Sinon il bloque l'acces aux routes admin
async function requireAdmin(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({ error: 'Connexion requise' });
    }
    try {
        const [users] = await db.query('SELECT is_admin FROM users WHERE id = ?', [req.session.userId]);
        if (users.length === 0 || !users[0].is_admin) {
            return res.status(403).json({ error: 'Accès administrateur requis' });
        }
        next();
    } catch (err) {
        console.error('Erreur vérification admin :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
}

// ============================================================
// CONFIGURATION DE MULTER (upload de fichiers)
// ============================================================

// Pour les avatars (photos de profil) - max 5 Mo, images uniquement
const avatarStorage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'public/uploads/avatars/'),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, 'avatar_' + Date.now() + '_' + Math.round(Math.random() * 1E9) + ext);
    }
});
const uploadAvatar = multer({
    storage: avatarStorage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowed = /jpeg|jpg|png|gif|webp/;
        const ext = allowed.test(path.extname(file.originalname).toLowerCase());
        const mime = allowed.test(file.mimetype);
        if (ext && mime) cb(null, true);
        else cb(new Error('Format d\'image non supporté'));
    }
});

// Pour les medias des posts (images ET videos) - max 200 Mo
const postMediaStorage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'public/uploads/posts/'),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, 'post_' + Date.now() + '_' + Math.round(Math.random() * 1E9) + ext);
    }
});
const uploadPostMedia = multer({
    storage: postMediaStorage,
    limits: { fileSize: 200 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowed = /jpeg|jpg|png|gif|webp|mp4|webm|mov/;
        if (allowed.test(path.extname(file.originalname).toLowerCase())) cb(null, true);
        else cb(new Error('Format non supporté'));
    }
});

// ============================================================
// PAGES HTML (les differentes pages du site)
// ============================================================
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'views', 'home.html')));
app.get('/about', (req, res) => res.sendFile(path.join(__dirname, 'views', 'aboutUs.html')));
app.get('/help', (req, res) => res.sendFile(path.join(__dirname, 'views', 'help.html')));
app.get('/auth', (req, res) => res.sendFile(path.join(__dirname, 'views', 'auth.html')));
app.get('/create-post', (req, res) => {
    if (!req.session.userId) return res.redirect('/auth?mode=login');
    res.sendFile(path.join(__dirname, 'views', 'createPost.html'));
});
app.get('/post/:id', (req, res) => res.sendFile(path.join(__dirname, 'views', 'post.html')));
app.get('/profile/:username', (req, res) => res.sendFile(path.join(__dirname, 'views', 'profile.html')));
app.get('/settings', (req, res) => {
    if (!req.session.userId) return res.redirect('/auth?mode=login');
    res.sendFile(path.join(__dirname, 'views', 'settings.html'));
});
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'views', 'admin.html')));

// ============================================================
// ROUTES : AUTHENTIFICATION (inscription / connexion / deconnexion)
// ============================================================

// Route d'inscription : verifie les donnees, hash le mot de passe avec bcrypt
// puis cree le nouvel utilisateur dans la base avec un identifiant unique (UUID)
app.post('/api/auth/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;

        // 1. Validation des champs
        if (!username || !email || !password) {
            return res.status(400).json({ error: 'Tous les champs sont obligatoires' });
        }
        if (password.length < 6) {
            return res.status(400).json({ error: 'Le mot de passe doit faire au moins 6 caractères' });
        }
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({ error: 'Email invalide' });
        }

        // 2. Verifier si l'email existe deja
        const [existingEmail] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existingEmail.length > 0) {
            return res.status(409).json({ error: 'Cet email est déjà utilisé' });
        }

        // 3. Verifier si le username existe deja
        const [existingUsername] = await db.query('SELECT id FROM users WHERE username = ?', [username]);
        if (existingUsername.length > 0) {
            return res.status(409).json({ error: 'Ce nom d\'utilisateur est déjà pris' });
        }

        // 4. Chiffrer le mot de passe avec bcrypt (BONUS)
        const hashedPassword = await bcrypt.hash(password, 10);

        // 5. Generer un UUID (BONUS)
        const userId = uuidv4();

        // 6. Inserer l'utilisateur dans la BDD
        await db.query(
            'INSERT INTO users (id, username, email, password) VALUES (?, ?, ?, ?)',
            [userId, username, email, hashedPassword]
        );

        // 7. Creer la session de connexion
        req.session.userId = userId;
        req.session.username = username;

        // 8. Sauvegarder l'ID de session dans la BDD (pour le mecanisme "une seule session")
        await db.query('UPDATE users SET current_session_id = ? WHERE id = ?', [req.sessionID, userId]);

        res.status(201).json({
            success: true,
            message: 'Inscription réussie',
            user: { id: userId, username, email }
        });
    } catch (err) {
        console.error('Erreur inscription :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Route de connexion : verifie l'email et le mot de passe
// On regenere la session et on enregistre l'id de session pour n'autoriser qu'une connexion a la fois
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: 'Email et mot de passe requis' });
        }

        // 1. Chercher l'utilisateur par email
        const [users] = await db.query(
            'SELECT id, username, email, password FROM users WHERE email = ?',
            [email]
        );
        if (users.length === 0) {
            return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
        }
        const user = users[0];

        // 2. Comparer le mot de passe avec le hash bcrypt
        const valid = await bcrypt.compare(password, user.password);
        if (!valid) {
            return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
        }

        // 3. Regenerer la session (securite contre la fixation de session)
        req.session.regenerate(async (err) => {
            if (err) return res.status(500).json({ error: 'Erreur serveur' });

            // 4. Stocker les infos dans la session
            req.session.userId = user.id;
            req.session.username = user.username;

            // 5. Sauvegarder le nouvel ID de session (invalide les autres sessions de cet user)
            try {
                await db.query('UPDATE users SET current_session_id = ? WHERE id = ?', [req.sessionID, user.id]);
            } catch (dbErr) {
                console.error('Erreur sauvegarde session :', dbErr);
            }

            res.json({
                success: true,
                message: 'Connexion réussie',
                user: { id: user.id, username: user.username, email: user.email }
            });
        });
    } catch (err) {
        console.error('Erreur connexion :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Route de deconnexion : nettoie la session en base et detruit le cookie de session
app.post('/api/auth/logout', async (req, res) => {
    try {
        const userId = req.session.userId;
        if (userId) {
            await db.query('UPDATE users SET current_session_id = NULL WHERE id = ?', [userId]);
        }
        req.session.destroy((err) => {
            if (err) return res.status(500).json({ error: 'Erreur lors de la déconnexion' });
            res.clearCookie('connect.sid');
            res.json({ success: true, message: 'Déconnecté' });
        });
    } catch (err) {
        console.error('Erreur déconnexion :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// ============================================================
// ROUTES : POSTS (publications)
// ============================================================

// Cette route liste les posts avec les filtres possibles (categorie, mes posts, posts aimes)
// Pour chaque post je recupere aussi ses categories et une miniature de media
app.get('/api/posts', async (req, res) => {
    try {
        const { category, filter } = req.query;
        const userId = req.session.userId;

        let sql = `
            SELECT 
                p.id, p.title, p.content, p.created_at, p.views,
                u.id AS author_id, u.username AS author, u.avatar AS author_avatar,
                (SELECT COUNT(*) FROM post_reactions WHERE post_id = p.id AND reaction_type = 'like') AS likes,
                (SELECT COUNT(*) FROM post_reactions WHERE post_id = p.id AND reaction_type = 'dislike') AS dislikes,
                (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comment_count
            FROM posts p
            JOIN users u ON p.user_id = u.id
        `;
        const params = [];
        const conditions = [];

        // Filtre par categorie
        if (category) {
            sql += ` JOIN post_categories pc ON p.id = pc.post_id 
                     JOIN categories c ON pc.category_id = c.id`;
            conditions.push('c.name = ?');
            params.push(category);
        }
        // Filtre "mes posts" (seulement si connecte)
        if (filter === 'my-posts') {
            if (!userId) return res.status(401).json({ error: 'Connexion requise' });
            conditions.push('p.user_id = ?');
            params.push(userId);
        }
        // Filtre "posts aimes" (seulement si connecte)
        if (filter === 'liked') {
            if (!userId) return res.status(401).json({ error: 'Connexion requise' });
            sql += ` JOIN post_reactions pr ON p.id = pr.post_id`;
            conditions.push('pr.user_id = ? AND pr.reaction_type = ?');
            params.push(userId, 'like');
        }
        if (conditions.length > 0) sql += ' WHERE ' + conditions.join(' AND ');
        sql += ' GROUP BY p.id ORDER BY p.created_at DESC';

        const [posts] = await db.query(sql, params);

        // Pour chaque post, je vais chercher ses categories et sa premiere image (miniature)
        for (const post of posts) {
            const [cats] = await db.query(`
                SELECT c.name, c.icon
                FROM post_categories pc
                JOIN categories c ON pc.category_id = c.id
                WHERE pc.post_id = ?
            `, [post.id]);
            post.categories = cats;

            const [media] = await db.query(
                'SELECT media_type, media_url FROM post_media WHERE post_id = ? LIMIT 1',
                [post.id]
            );
            post.thumbnail = media.length ? media[0] : null;
        }
        res.json(posts);
    } catch (err) {
        console.error('Erreur récupération posts :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Recupere le detail d'un post : contenu, medias, categories et commentaires
// on incremente aussi le compteur de vues et je construis l'arbre des commentaires
app.get('/api/posts/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const [posts] = await db.query(`
            SELECT 
                p.id, p.title, p.content, p.created_at, p.views,
                u.id AS author_id, u.username AS author, u.avatar AS author_avatar,
                (SELECT COUNT(*) FROM post_reactions WHERE post_id = p.id AND reaction_type = 'like') AS likes,
                (SELECT COUNT(*) FROM post_reactions WHERE post_id = p.id AND reaction_type = 'dislike') AS dislikes
            FROM posts p
            JOIN users u ON p.user_id = u.id
            WHERE p.id = ?
        `, [id]);

        if (posts.length === 0) {
            return res.status(404).json({ error: 'Post non trouvé' });
        }
        const post = posts[0];

        // Incrementer les vues (+1 a chaque visite)
        await db.query('UPDATE posts SET views = views + 1 WHERE id = ?', [id]);
        post.views = (post.views || 0) + 1;

        // Recuperer les categories
        const [cats] = await db.query(`
            SELECT c.name, c.icon
            FROM post_categories pc
            JOIN categories c ON pc.category_id = c.id
            WHERE pc.post_id = ?
        `, [id]);
        post.categories = cats;

        // Recuperer les medias (images / videos)
        const [media] = await db.query(
            'SELECT id, media_type, media_url FROM post_media WHERE post_id = ?',
            [id]
        );
        post.media = media;

        // Recuperer tous les commentaires a plat
        const [comments] = await db.query(`
            SELECT 
                c.id, c.content, c.created_at, c.parent_comment_id,
                u.username AS author, u.avatar AS author_avatar,
                (SELECT COUNT(*) FROM comment_reactions WHERE comment_id = c.id AND reaction_type = 'like') AS likes,
                (SELECT COUNT(*) FROM comment_reactions WHERE comment_id = c.id AND reaction_type = 'dislike') AS dislikes
            FROM comments c
            JOIN users u ON c.user_id = u.id
            WHERE c.post_id = ?
            ORDER BY c.created_at ASC
        `, [id]);

        // Construire l'arbre des commentaires (reponses imbriquees a l'infini)
        // on rattache chaque reponse a son commentaire parent
        const map = {};
        const roots = [];
        comments.forEach(c => { c.replies = []; map[c.id] = c; });
        comments.forEach(c => {
            if (c.parent_comment_id && map[c.parent_comment_id]) {
                map[c.parent_comment_id].replies.push(c);
            } else {
                roots.push(c);
            }
        });
        post.comments = roots;
        post.comment_count = comments.length;

        res.json(post);
    } catch (err) {
        console.error('Erreur récupération post :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// on a fait ce wrapper autour de multer pour attraper les erreurs d'upload
// (fichier trop gros ou mauvais format) et renvoyer un message clair au lieu de planter
const handleUpload = (req, res, next) => {
    uploadPostMedia.array('media', 5)(req, res, (err) => {
        if (err) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(400).json({ error: 'Fichier trop volumineux (max 200 Mo)' });
            }
            return res.status(400).json({ error: err.message || 'Erreur upload' });
        }
        next();
    });
};

// Cree un nouveau post avec ses categories et ses fichiers medias (images/videos)
// on utilise une transaction pour que tout soit insere ensemble ou rien du tout
app.post('/api/posts', requireAuth, handleUpload, async (req, res) => {
    const connection = await db.getConnection();
    try {
        const { title, content } = req.body;
        let categoryIds = req.body.categoryIds;
        const userId = req.session.userId;

        // categoryIds arrive en texte JSON (a cause du FormData), je le reconvertis en tableau
        if (typeof categoryIds === 'string') {
            try { categoryIds = JSON.parse(categoryIds); } catch (e) { categoryIds = []; }
        }
        if (!Array.isArray(categoryIds)) categoryIds = [];

        if (!title || !content) {
            return res.status(400).json({ error: 'Titre et contenu obligatoires' });
        }
        if (categoryIds.length === 0) {
            return res.status(400).json({ error: 'Au moins une catégorie est requise' });
        }

        await connection.beginTransaction();
        const postId = uuidv4();

        // Inserer le post
        await connection.query(
            'INSERT INTO posts (id, user_id, title, content) VALUES (?, ?, ?, ?)',
            [postId, userId, title, content]
        );
        // Inserer les categories liees
        for (const catId of categoryIds) {
            await connection.query(
                'INSERT INTO post_categories (post_id, category_id) VALUES (?, ?)',
                [postId, parseInt(catId)]
            );
        }
        // Inserer les medias uploades
        if (req.files && req.files.length > 0) {
            for (const file of req.files) {
                const isVideo = /\.(mp4|webm|mov)$/i.test(file.filename);
                const mediaUrl = '/public/uploads/posts/' + file.filename;
                await connection.query(
                    'INSERT INTO post_media (post_id, media_type, media_url) VALUES (?, ?, ?)',
                    [postId, isVideo ? 'video' : 'image', mediaUrl]
                );
            }
        }

        await connection.commit();
        res.status(201).json({ success: true, message: 'Post créé', postId });
    } catch (err) {
        await connection.rollback();
        console.error('Erreur création post :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    } finally {
        connection.release();
    }
});

// Supprime un post (seulement le sien) et efface ses fichiers medias du disque
app.delete('/api/posts/:id', requireAuth, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.session.userId;

        const [posts] = await db.query('SELECT user_id FROM posts WHERE id = ?', [id]);
        if (posts.length === 0) {
            return res.status(404).json({ error: 'Post non trouvé' });
        }
        if (posts[0].user_id !== userId) {
            return res.status(403).json({ error: 'Vous ne pouvez supprimer que vos propres posts' });
        }

        // Supprimer les fichiers medias du disque avant de supprimer le post
        const [media] = await db.query('SELECT media_url FROM post_media WHERE post_id = ?', [id]);
        for (const m of media) {
            const filePath = path.join(__dirname, m.media_url);
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        }

        // Le post est supprime (commentaires, reactions, categories partent en cascade)
        await db.query('DELETE FROM posts WHERE id = ?', [id]);
        res.json({ success: true, message: 'Post supprimé' });
    } catch (err) {
        console.error('Erreur suppression post :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// ============================================================
// ROUTES : COMMENTAIRES
// ============================================================

// Cette route ajoute un commentaire (ou une reponse si parentCommentId est fourni)
// Grace au parent, on peut faire des discussions imbriquees a l'infini
app.post('/api/comments', requireAuth, async (req, res) => {
    try {
        const { postId, content, parentCommentId } = req.body;
        const userId = req.session.userId;

        if (!postId || !content) {
            return res.status(400).json({ error: 'Post ID et contenu requis' });
        }

        const [posts] = await db.query('SELECT id FROM posts WHERE id = ?', [postId]);
        if (posts.length === 0) {
            return res.status(404).json({ error: 'Post non trouvé' });
        }

        // Si c'est une reponse, je verifie que le commentaire parent existe
        if (parentCommentId) {
            const [parent] = await db.query('SELECT id FROM comments WHERE id = ?', [parentCommentId]);
            if (parent.length === 0) {
                return res.status(404).json({ error: 'Commentaire parent non trouvé' });
            }
        }

        const commentId = uuidv4();
        await db.query(
            'INSERT INTO comments (id, post_id, user_id, content, parent_comment_id) VALUES (?, ?, ?, ?, ?)',
            [commentId, postId, userId, content, parentCommentId || null]
        );

        res.status(201).json({ success: true, message: 'Commentaire ajouté', commentId });
    } catch (err) {
        console.error('Erreur création commentaire :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Supprime un commentaire : autorise seulement a l'auteur du commentaire
// ou a l'auteur du post (pour la moderation)
app.delete('/api/comments/:id', requireAuth, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.session.userId;

        const [comments] = await db.query(`
            SELECT c.user_id AS comment_author, p.user_id AS post_author
            FROM comments c
            JOIN posts p ON c.post_id = p.id
            WHERE c.id = ?
        `, [id]);

        if (comments.length === 0) {
            return res.status(404).json({ error: 'Commentaire non trouvé' });
        }

        const { comment_author, post_author } = comments[0];
        if (comment_author !== userId && post_author !== userId) {
            return res.status(403).json({ error: 'Action non autorisée' });
        }

        await db.query('DELETE FROM comments WHERE id = ?', [id]);
        res.json({ success: true, message: 'Commentaire supprimé' });
    } catch (err) {
        console.error('Erreur suppression commentaire :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// ============================================================
// ROUTES : REACTIONS (like / dislike)
// ============================================================

// Cette route gere le like/dislike sur un post
// Si l'utilisateur reclique sur la meme reaction, on l'annule (systeme toggle)
app.post('/api/reactions/post', requireAuth, async (req, res) => {
    try {
        const { postId, type } = req.body;
        const userId = req.session.userId;

        if (!['like', 'dislike'].includes(type)) {
            return res.status(400).json({ error: 'Type invalide' });
        }

        // Verifier si l'user a deja reagi sur ce post
        const [existing] = await db.query(
            'SELECT reaction_type FROM post_reactions WHERE user_id = ? AND post_id = ?',
            [userId, postId]
        );

        if (existing.length > 0) {
            if (existing[0].reaction_type === type) {
                // Meme reaction : on l'annule (toggle)
                await db.query('DELETE FROM post_reactions WHERE user_id = ? AND post_id = ?', [userId, postId]);
                return res.json({ success: true, action: 'removed' });
            } else {
                // Reaction differente : on change le type (like <-> dislike)
                await db.query('UPDATE post_reactions SET reaction_type = ? WHERE user_id = ? AND post_id = ?', [type, userId, postId]);
                return res.json({ success: true, action: 'changed' });
            }
        } else {
            // Pas encore de reaction : on insere
            await db.query('INSERT INTO post_reactions (user_id, post_id, reaction_type) VALUES (?, ?, ?)', [userId, postId, type]);
            return res.json({ success: true, action: 'added' });
        }
    } catch (err) {
        console.error('Erreur réaction post :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Pareil que pour les posts mais cette fois pour les reactions sur un commentaire
app.post('/api/reactions/comment', requireAuth, async (req, res) => {
    try {
        const { commentId, type } = req.body;
        const userId = req.session.userId;

        if (!['like', 'dislike'].includes(type)) {
            return res.status(400).json({ error: 'Type invalide' });
        }

        const [existing] = await db.query(
            'SELECT reaction_type FROM comment_reactions WHERE user_id = ? AND comment_id = ?',
            [userId, commentId]
        );

        if (existing.length > 0) {
            if (existing[0].reaction_type === type) {
                await db.query('DELETE FROM comment_reactions WHERE user_id = ? AND comment_id = ?', [userId, commentId]);
                return res.json({ success: true, action: 'removed' });
            } else {
                await db.query('UPDATE comment_reactions SET reaction_type = ? WHERE user_id = ? AND comment_id = ?', [type, userId, commentId]);
                return res.json({ success: true, action: 'changed' });
            }
        } else {
            await db.query('INSERT INTO comment_reactions (user_id, comment_id, reaction_type) VALUES (?, ?, ?)', [userId, commentId, type]);
            return res.json({ success: true, action: 'added' });
        }
    } catch (err) {
        console.error('Erreur réaction commentaire :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// ============================================================
// ROUTES : UTILISATEURS (profil + parametres)
// ============================================================

// Renvoie le profil public d'un utilisateur avec ses stats (nb posts, commentaires)
// L'email n'est montre que si c'est l'utilisateur lui-meme
app.get('/api/users/profile/:username', async (req, res) => {
    try {
        const { username } = req.params;
        const [users] = await db.query(`
            SELECT 
                id, username, email, avatar, language, is_admin, created_at,
                (SELECT COUNT(*) FROM posts WHERE user_id = users.id) AS post_count,
                (SELECT COUNT(*) FROM comments WHERE user_id = users.id) AS comment_count
            FROM users
            WHERE username = ?
        `, [username]);

        if (users.length === 0) {
            return res.status(404).json({ error: 'Utilisateur non trouvé' });
        }

        const user = users[0];
        // Je cache l'email si ce n'est pas l'utilisateur lui-meme
        if (req.session.userId !== user.id) {
            delete user.email;
        }
        res.json(user);
    } catch (err) {
        console.error('Erreur profil :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Permet a l'utilisateur de changer son pseudo (en verifiant qu'il n'est pas deja pris)
app.put('/api/users/me/username', requireAuth, async (req, res) => {
    try {
        const { username } = req.body;
        const userId = req.session.userId;
        if (!username || username.length < 3) {
            return res.status(400).json({ error: 'Pseudo trop court (min 3 caractères)' });
        }
        const [existing] = await db.query('SELECT id FROM users WHERE username = ? AND id != ?', [username, userId]);
        if (existing.length > 0) {
            return res.status(409).json({ error: 'Ce pseudo est déjà pris' });
        }
        await db.query('UPDATE users SET username = ? WHERE id = ?', [username, userId]);
        req.session.username = username;
        res.json({ success: true, username });
    } catch (err) {
        console.error('Erreur update username :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Permet de changer l'email, en demandant le mot de passe pour confirmer l'identite
app.put('/api/users/me/email', requireAuth, async (req, res) => {
    try {
        const { email, password } = req.body;
        const userId = req.session.userId;
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({ error: 'Email invalide' });
        }
        const [users] = await db.query('SELECT password FROM users WHERE id = ?', [userId]);
        const valid = await bcrypt.compare(password, users[0].password);
        if (!valid) {
            return res.status(401).json({ error: 'Mot de passe incorrect' });
        }
        const [existing] = await db.query('SELECT id FROM users WHERE email = ? AND id != ?', [email, userId]);
        if (existing.length > 0) {
            return res.status(409).json({ error: 'Cet email est déjà utilisé' });
        }
        await db.query('UPDATE users SET email = ? WHERE id = ?', [email, userId]);
        res.json({ success: true, email });
    } catch (err) {
        console.error('Erreur update email :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Permet de changer le mot de passe (verifie l'ancien avant de mettre le nouveau)
app.put('/api/users/me/password', requireAuth, async (req, res) => {
    try {
        const { oldPassword, newPassword } = req.body;
        const userId = req.session.userId;
        if (!newPassword || newPassword.length < 6) {
            return res.status(400).json({ error: 'Nouveau mot de passe trop court (min 6 caractères)' });
        }
        const [users] = await db.query('SELECT password FROM users WHERE id = ?', [userId]);
        const valid = await bcrypt.compare(oldPassword, users[0].password);
        if (!valid) {
            return res.status(401).json({ error: 'Ancien mot de passe incorrect' });
        }
        const hashed = await bcrypt.hash(newPassword, 10);
        await db.query('UPDATE users SET password = ? WHERE id = ?', [hashed, userId]);
        res.json({ success: true, message: 'Mot de passe modifié' });
    } catch (err) {
        console.error('Erreur update password :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Sauvegarde la langue choisie (fr ou en) de l'utilisateur
app.put('/api/users/me/language', requireAuth, async (req, res) => {
    try {
        const { language } = req.body;
        if (!['fr', 'en'].includes(language)) {
            return res.status(400).json({ error: 'Langue invalide' });
        }
        await db.query('UPDATE users SET language = ? WHERE id = ?', [language, req.session.userId]);
        res.json({ success: true, language });
    } catch (err) {
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Gere l'upload de la photo de profil (avatar) et supprime l'ancienne image
app.post('/api/users/me/avatar', requireAuth, uploadAvatar.single('avatar'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'Aucun fichier envoyé' });
        }
        const userId = req.session.userId;
        // Supprimer l'ancien avatar s'il existe
        const [users] = await db.query('SELECT avatar FROM users WHERE id = ?', [userId]);
        if (users[0].avatar) {
            const oldPath = path.join(__dirname, users[0].avatar);
            if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
        }
        const avatarPath = '/public/uploads/avatars/' + req.file.filename;
        await db.query('UPDATE users SET avatar = ? WHERE id = ?', [avatarPath, userId]);
        res.json({ success: true, avatar: avatarPath });
    } catch (err) {
        console.error('Erreur upload avatar :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// ============================================================
// ROUTES : ADMINISTRATION (tableau de bord)
// ============================================================

// Renvoie les statistiques globales du site (nb users, posts, commentaires, likes, vues)
app.get('/api/admin/stats', requireAdmin, async (req, res) => {
    try {
        const [stats] = await db.query(`
            SELECT 
                (SELECT COUNT(*) FROM users) AS total_users,
                (SELECT COUNT(*) FROM posts) AS total_posts,
                (SELECT COUNT(*) FROM comments) AS total_comments,
                (SELECT COUNT(*) FROM post_reactions WHERE reaction_type='like') AS total_likes,
                (SELECT IFNULL(SUM(views),0) FROM posts) AS total_views
        `);
        res.json(stats[0]);
    } catch (err) {
        console.error('Erreur stats admin :', err);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Renvoie la liste de tous les utilisateurs pour le tableau admin
app.get('/api/admin/users', requireAdmin, async (req, res) => {
    try {
        const [users] = await db.query(`
            SELECT id, username, email, is_admin, created_at,
                (SELECT COUNT(*) FROM posts WHERE user_id = users.id) AS post_count
            FROM users ORDER BY created_at DESC
        `);
        res.json(users);
    } catch (err) {
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Permet a l'admin de supprimer un utilisateur (mais pas lui-meme)
app.delete('/api/admin/users/:id', requireAdmin, async (req, res) => {
    try {
        if (req.params.id === req.session.userId) {
            return res.status(400).json({ error: 'Vous ne pouvez pas vous supprimer vous-même' });
        }
        await db.query('DELETE FROM users WHERE id = ?', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Renvoie la liste de tous les posts pour la moderation
app.get('/api/admin/posts', requireAdmin, async (req, res) => {
    try {
        const [posts] = await db.query(`
            SELECT p.id, p.title, p.created_at, p.views, u.username AS author
            FROM posts p JOIN users u ON p.user_id = u.id
            ORDER BY p.created_at DESC
        `);
        res.json(posts);
    } catch (err) {
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Permet a l'admin de supprimer n'importe quel post (moderation)
// On supprime aussi les fichiers medias du disque
app.delete('/api/admin/posts/:id', requireAdmin, async (req, res) => {
    try {
        const [media] = await db.query('SELECT media_url FROM post_media WHERE post_id = ?', [req.params.id]);
        for (const m of media) {
            const filePath = path.join(__dirname, m.media_url);
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        }
        await db.query('DELETE FROM posts WHERE id = ?', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// ============================================================
// ROUTES : DIVERS (categories + verification de session)
// ============================================================

// Renvoie la liste des categories (pour la sidebar et le formulaire de creation)
app.get('/api/categories', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM categories ORDER BY name');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Verifie si l'utilisateur est connecte et renvoie ses infos
// Sert au front pour savoir s'il faut afficher l'avatar, le bouton admin, etc.
app.get('/api/me', async (req, res) => {
    if (!req.session.userId) {
        return res.json({ loggedIn: false });
    }
    try {
        const [users] = await db.query(
            'SELECT id, username, email, avatar, language, is_admin, current_session_id FROM users WHERE id = ?',
            [req.session.userId]
        );
        // Si la session ne correspond plus (connexion ailleurs), on deconnecte
        if (users.length === 0 || users[0].current_session_id !== req.sessionID) {
            req.session.destroy(() => {});
            return res.json({ loggedIn: false });
        }
        const u = users[0];
        res.json({
            loggedIn: true,
            userId: u.id,
            username: u.username,
            email: u.email,
            avatar: u.avatar,
            language: u.language,
            isAdmin: !!u.is_admin
        });
    } catch (err) {
        res.json({ loggedIn: false });
    }
});

// ============================================================
// GESTION DES ERREURS (toujours a la fin)
// ============================================================

// Erreur 404 : la page ou la ressource n'existe pas
app.use((req, res) => {
    res.status(404).json({ error: 'Page ou ressource non trouvée' });
});

// Erreur 500 : erreur serveur generale
app.use((err, req, res, next) => {
    console.error('Erreur serveur :', err);
    res.status(500).json({ error: 'Erreur interne du serveur' });
});

// ============================================================
// DEMARRAGE DU SERVEUR
// ============================================================
app.listen(PORT, () => {
    console.log(`🚀 Serveur démarré sur http://localhost:${PORT}`);
});
