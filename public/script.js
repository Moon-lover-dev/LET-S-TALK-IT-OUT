// ---------- THEME ----------
(function applyStoredTheme() {
    try {
        const stored = localStorage.getItem('ltio-theme');
        document.documentElement.setAttribute('data-theme', stored || 'light');
    } catch (e) {
        document.documentElement.setAttribute('data-theme', 'light');
    }
})();

// Cette fonction gere le bouton qui change le theme (clair, cafe, sombre)
// A chaque clic on passe au theme suivant et on le sauvegarde dans le navigateur
function initThemeToggle() {
    const toggleBtn = document.getElementById('themeToggle');
    if (!toggleBtn) return;
    const themes = ['light', 'cafe', 'dark'];
    toggleBtn.addEventListener('click', () => {
        const html = document.documentElement;
        const current = html.getAttribute('data-theme') || 'light';
        const next = themes[(themes.indexOf(current) + 1) % themes.length];
        html.setAttribute('data-theme', next);
        try { localStorage.setItem('ltio-theme', next); } catch (e) {}
        toggleBtn.style.transform = 'scale(0.9) rotate(180deg)';
        setTimeout(() => { toggleBtn.style.transform = ''; }, 200);
    });
}

// ---------- ETAT GLOBAL ----------
let currentUser = null;
let categoriesList = [];

// ---------- API HELPER ----------
// On a fait cette fonction pour eviter de repeter le code fetch partout
// Elle envoie une requete au serveur et renvoie la reponse en JSON
async function apiCall(url, options = {}) {
    const response = await fetch(url, {
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        ...options
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Erreur');
    return data;
}

// ---------- SESSION ----------
// Au chargement de la page, on verifie si l'utilisateur est deja connecte
// Si oui, on recupere ses infos (pseudo, avatar...) et on met a jour la barre du haut
async function checkSession() {
    try {
        const data = await apiCall('/api/me');
        if (data.loggedIn) {
            currentUser = {
                id: data.userId, username: data.username, email: data.email,
                avatar: data.avatar, language: data.language, isAdmin: data.isAdmin
            };
            if (data.language) { try { localStorage.setItem('ltio-lang', data.language); } catch(e) {} }
            updateNavbarForLoggedUser();
        }
    } catch (err) { console.log('Pas connecté'); }
}

// Quand l'utilisateur est connecte, on change la barre de navigation
// on affiche son avatar, le bouton admin (si admin) et le bouton deconnexion
function updateNavbarForLoggedUser() {
    const authButtons = document.querySelector('.auth-buttons');
    if (!authButtons || !currentUser) return;
    const themeBtn = authButtons.querySelector('.theme-toggle');
    authButtons.innerHTML = '';
    if (themeBtn) authButtons.appendChild(themeBtn);

    if (currentUser.isAdmin) {
        const adminLink = document.createElement('a');
        adminLink.href = '/admin';
        adminLink.className = 'btn btn-outline';
        adminLink.textContent = '👑 Admin';
        authButtons.appendChild(adminLink);
    }

    const avatarLink = document.createElement('a');
    avatarLink.href = '/profile/' + currentUser.username;
    avatarLink.title = currentUser.username;
    avatarLink.className = 'navbar-avatar-link';
    if (currentUser.avatar) {
        const img = document.createElement('img');
        img.src = currentUser.avatar;
        img.className = 'navbar-avatar';
        img.alt = currentUser.username;
        avatarLink.appendChild(img);
    } else {
        const ph = document.createElement('span');
        ph.className = 'navbar-avatar-placeholder';
        ph.textContent = currentUser.username.charAt(0).toUpperCase();
        avatarLink.appendChild(ph);
    }
    authButtons.appendChild(avatarLink);

    const logoutBtn = document.createElement('button');
    logoutBtn.className = 'btn btn-outline';
    logoutBtn.textContent = t('logout');
    logoutBtn.addEventListener('click', logout);
    authButtons.appendChild(logoutBtn);
}

// Cette fonction deconnecte l'utilisateur puis le renvoie a l'accueil
async function logout() {
    try {
        await apiCall('/api/auth/logout', { method: 'POST' });
        currentUser = null;
        window.location.href = '/';
    } catch (err) { alert('Erreur lors de la déconnexion'); }
}

// ---------- LOGO ----------
// Quand on clique sur le logo, il alterne entre l'image et le texte
function initLogoAnimation() {
    const logoContainer = document.getElementById('logoContainer');
    const logoImg = document.getElementById('logoImg');
    const logoTitre = document.getElementById('logoTitle');
    if (!logoContainer || !logoImg || !logoTitre) return;
    let isLogo = true;
    logoContainer.addEventListener('click', (e) => {
        e.stopPropagation();
        if (isLogo) { logoImg.style.display = 'none'; logoTitre.style.display = 'block'; isLogo = false; }
        else { logoImg.style.display = 'block'; logoTitre.style.display = 'none'; isLogo = true; }
        logoContainer.style.transform = 'scale(0.97)';
        setTimeout(() => { logoContainer.style.transform = 'scale(1)'; }, 150);
    });
}

// ---------- CATEGORIES ----------
// on cherche la liste des categories depuis le serveur pour les afficher
async function loadCategories() {
    try {
        categoriesList = await apiCall('/api/categories');
        displayCategoriesSidebar();
    } catch (err) { console.error('Erreur catégories', err); }
}

// on affiche les categories dans la barre de gauche et on rend chaque categorie cliquable pour filtrer
function displayCategoriesSidebar() {
    const container = document.getElementById('categories-list');
    if (!container) return;
    container.innerHTML = categoriesList.map(cat =>
        '<li><a href="#" class="category-link" data-category="' + cat.name + '">' +
        cat.icon + ' ' + cat.name + '</a></li>'
    ).join('');
    container.querySelectorAll('.category-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            loadPosts({ category: link.dataset.category });
            container.querySelectorAll('.category-link').forEach(l => l.classList.remove('active'));
            link.classList.add('active');
        });
    });
}

// ---------- POSTS ----------
// Cette fonction recupere les posts et les affiche
async function loadPosts(params = {}) {
    try {
        const query = new URLSearchParams(params).toString();
        const posts = await apiCall('/api/posts' + (query ? '?' + query : ''));
        displayPosts(posts);
    } catch (err) {
        const container = document.getElementById('posts-container');
        if (container) container.innerHTML = '<p style="text-align:center; color: var(--danger);">' + err.message + '</p>';
    }
}

// Ici on construis le HTML de chaque post (titre, auteur, vues, like, image...) et on l'affiche
function displayPosts(posts) {
    const container = document.getElementById('posts-container');
    if (!container) return;
    if (!posts.length) {
        container.innerHTML = '<p style="text-align:center; color: var(--text-secondary); padding: 2rem;">' + t('no_posts') + ' 😢</p>';
        return;
    }
    container.innerHTML = posts.map(post => {
        const isOwner = currentUser && currentUser.id === post.author_id;
        const thumb = post.thumbnail
            ? (post.thumbnail.media_type === 'video'
                ? '<div class="post-thumb"><video src="' + post.thumbnail.media_url + '"></video><span class="thumb-badge">🎬</span></div>'
                : '<div class="post-thumb"><img src="' + post.thumbnail.media_url + '" alt="media"></div>')
            : '';
        return '<article class="post-card">' +
            '<div class="post-header">' +
                '<a href="/post/' + post.id + '" class="post-title">' + escapeHtml(post.title) + '</a>' +
                '<span class="post-meta">👤 ' + escapeHtml(post.author) + ' · ' + formatDate(post.created_at) + ' · 👁️ ' + (post.views || 0) + '</span>' +
            '</div>' +
            thumb +
            '<p>' + escapeHtml(post.content.substring(0, 150)) + (post.content.length > 150 ? '...' : '') + '</p>' +
            '<div class="post-categories">' +
                post.categories.map(c => '<span class="category-badge">' + c.icon + ' ' + escapeHtml(c.name) + '</span>').join('') +
            '</div>' +
            '<div class="post-footer">' +
                '<button class="like-btn" data-id="' + post.id + '" data-type="like">❤️ ' + post.likes + '</button>' +
                '<button class="dislike-btn" data-id="' + post.id + '" data-type="dislike">💔 ' + post.dislikes + '</button>' +
                '<span>💬 ' + post.comment_count + ' ' + t('comments') + '</span>' +
                (isOwner ? '<button class="delete-btn" data-id="' + post.id + '" title="Supprimer">🗑️</button>' : '') +
            '</div>' +
        '</article>';
    }).join('');

    container.querySelectorAll('.like-btn, .dislike-btn').forEach(btn => {
        btn.addEventListener('click', () => reactToPost(btn.dataset.id, btn.dataset.type));
    });
    container.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', (e) => { e.stopPropagation(); deletePost(btn.dataset.id); });
    });
}

// Quand on clique sur like/dislike d'un post, on envoie la reaction au serveur
async function reactToPost(postId, type) {
    if (!currentUser) { alert('🔒 Connectez-vous pour réagir'); return; }
    try {
        await apiCall('/api/reactions/post', { method: 'POST', body: JSON.stringify({ postId, type }) });
        loadPosts();
    } catch (err) { alert('Erreur : ' + err.message); }
}

// ---------- FILTRES ----------
// on gere les boutons de filtre (tous / mes posts / posts aimes)
function initFilterButtons() {
    document.querySelectorAll('.filter-btn').forEach(btn => {
        if (btn.classList.contains('create-post-link')) return;
        btn.addEventListener('click', () => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const filter = btn.dataset.filter;
            if (filter === 'all') {
                loadPosts();
            } else if (!currentUser) {
                alert('🔒 Connectez-vous pour utiliser ce filtre');
                btn.classList.remove('active');
                document.querySelector('[data-filter="all"]').classList.add('active');
            } else {
                loadPosts({ filter });
            }
        });
    });
}

// ---------- AUTH (flip card) ----------
// Cette fonction gere la carte qui se retourne entre Connexion et Inscription
// Elle envoie aussi les formulaires de login et register au serveur
function initFlipCard() {
    const flipCard = document.getElementById('flipCard');
    if (!flipCard) return;
    const flipTriggers = document.querySelectorAll('.flip-trigger');
    const mode = new URLSearchParams(window.location.search).get('mode');
    if (mode === 'register') flipCard.classList.add('flipped');
    else flipCard.classList.remove('flipped');

    flipTriggers.forEach(trigger => {
        trigger.addEventListener('click', (e) => {
            e.preventDefault();
            const target = trigger.dataset.flip;
            if (target === 'register') { flipCard.classList.add('flipped'); history.pushState(null, '', '?mode=register'); }
            else if (target === 'login') { flipCard.classList.remove('flipped'); history.pushState(null, '', '?mode=login'); }
        });
    });

    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('loginEmail').value;
            const password = document.getElementById('loginPassword').value;
            try {
                await apiCall('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
                window.location.href = '/';
            } catch (err) { showError('loginError', err.message); }
        });
    }
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('registerUsername').value;
            const email = document.getElementById('registerEmail').value;
            const password = document.getElementById('registerPassword').value;
            try {
                await apiCall('/api/auth/register', { method: 'POST', body: JSON.stringify({ username, email, password }) });
                window.location.href = '/';
            } catch (err) { showError('registerError', err.message); }
        });
    }
}

// fonction pour afficher un message d'erreur dans un formulaire
function showError(elementId, message) {
    const el = document.getElementById(elementId);
    if (el) { el.textContent = '⚠️ ' + message; el.style.display = 'block'; }
}

// ---------- CREATION DE POST ----------
// Page de creation de post : on charge les categories en cases a cocher
// et on envoie le post au serveur
async function initCreatePostPage() {
    const form = document.getElementById('createPostForm');
    if (!form) return;
    const categoriesContainer = document.getElementById('categoriesCheckboxes');
    if (categoriesContainer) {
        const cats = await apiCall('/api/categories');
        categoriesContainer.innerHTML = cats.map(c =>
            '<label class="cat-checkbox"><input type="checkbox" value="' + c.id + '"><span>' + c.icon + ' ' + c.name + '</span></label>'
        ).join('');
    }
    const mediaInput = document.getElementById('postMedia');
    if (mediaInput) {
        mediaInput.addEventListener('change', () => {
            const preview = document.getElementById('mediaPreview');
            preview.innerHTML = '';
            Array.from(mediaInput.files).forEach(file => {
                const div = document.createElement('div');
                div.className = 'media-chip';
                div.textContent = (file.type.startsWith('video') ? '🎬 ' : '🖼️ ') + file.name;
                preview.appendChild(div);
            });
        });
    }
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = document.getElementById('postTitle').value;
        const content = document.getElementById('postContent').value;
        const categoryIds = Array.from(form.querySelectorAll('input[type="checkbox"]:checked')).map(cb => parseInt(cb.value));
        if (categoryIds.length === 0) { alert('⚠️ Sélectionne au moins une catégorie'); return; }
        const formData = new FormData();
        formData.append('title', title);
        formData.append('content', content);
        formData.append('categoryIds', JSON.stringify(categoryIds));
        const files = document.getElementById('postMedia') ? document.getElementById('postMedia').files : [];
        for (const file of files) formData.append('media', file);
        try {
            const res = await fetch('/api/posts', { method: 'POST', credentials: 'include', body: formData });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            window.location.href = '/post/' + data.postId;
        } catch (err) { alert('Erreur : ' + err.message); }
    });
}

// ---------- DETAIL POST ----------
// Cette fonction recupere un post precis (avec ses commentaires) et l'affiche en detail
async function initPostDetailPage() {
    const container = document.getElementById('post-detail');
    if (!container) return;
    const parts = window.location.pathname.split('/');
    const postId = parts[parts.length - 1];
    try {
        const post = await apiCall('/api/posts/' + postId);
        renderPostDetail(post);
    } catch (err) {
        container.innerHTML = '<p style="color: var(--danger);">' + err.message + '</p>';
    }
}

// Fonction qui affiche un commentaire et ses reponses imbriquees

function renderComment(c, isPostOwner, depth) {
    const canDelete = currentUser && (currentUser.username === c.author || isPostOwner);
    const indent = depth > 0 ? 'margin-left:' + Math.min(depth * 1.5, 7.5) + 'rem; border-left:2px solid var(--brown); padding-left:1rem;' : '';
    let html = '<article class="post-card comment-card" style="margin-top:1rem;' + indent + '">' +
        '<p class="post-meta">👤 ' + escapeHtml(c.author) + ' · ' + formatDate(c.created_at) + '</p>' +
        '<p style="margin:0.5rem 0;">' + escapeHtml(c.content) + '</p>' +
        '<div class="post-footer">' +
            '<button class="like-btn comment-react" data-id="' + c.id + '" data-type="like">❤️ ' + c.likes + '</button>' +
            '<button class="dislike-btn comment-react" data-id="' + c.id + '" data-type="dislike">💔 ' + c.dislikes + '</button>' +
            (currentUser ? '<button class="reply-btn" data-id="' + c.id + '">↩️ ' + t('reply') + '</button>' : '') +
            (canDelete ? '<button class="delete-btn delete-comment-btn" data-id="' + c.id + '">🗑️</button>' : '') +
        '</div>' +
        '<div class="reply-form-container" id="reply-form-' + c.id + '"></div>';
    if (c.replies && c.replies.length) {
        html += '<div class="replies-container">' + c.replies.map(r => renderComment(r, isPostOwner, depth + 1)).join('') + '</div>';
    }
    html += '</article>';
    return html;
}

// on affiche tout le detail d'un post : contenu, medias, categories, et les commentaires
function renderPostDetail(post) {
    const container = document.getElementById('post-detail');
    const isPostOwner = currentUser && currentUser.id === post.author_id;
    const mediaHtml = (post.media || []).map(m =>
        m.media_type === 'video'
            ? '<video controls class="post-media"><source src="' + m.media_url + '"></video>'
            : '<img src="' + m.media_url + '" class="post-media" alt="media">'
    ).join('');

    container.innerHTML =
        '<article class="post-card">' +
            '<div class="post-header"><h1 class="post-title">' + escapeHtml(post.title) + '</h1></div>' +
            '<p class="post-meta">👤 ' + escapeHtml(post.author) + ' · ' + formatDate(post.created_at) + ' · 👁️ ' + (post.views || 0) + ' ' + t('views') + '</p>' +
            '<p style="margin:1rem 0; line-height:1.7;">' + escapeHtml(post.content) + '</p>' +
            (mediaHtml ? '<div class="post-media-grid">' + mediaHtml + '</div>' : '') +
            '<div class="post-categories">' +
                post.categories.map(c => '<span class="category-badge">' + c.icon + ' ' + escapeHtml(c.name) + '</span>').join('') +
            '</div>' +
            '<div class="post-footer">' +
                '<button class="like-btn post-react" data-id="' + post.id + '" data-type="like">❤️ ' + post.likes + '</button>' +
                '<button class="dislike-btn post-react" data-id="' + post.id + '" data-type="dislike">💔 ' + post.dislikes + '</button>' +
                (isPostOwner ? '<button class="delete-btn delete-post-btn" data-id="' + post.id + '">🗑️ ' + t('delete') + '</button>' : '') +
            '</div>' +
        '</article>' +
        '<h2 style="margin:2rem 0 1rem; color:var(--brown);">💬 ' + t('comments_title') + ' (' + post.comment_count + ')</h2>' +
        (currentUser ?
            '<form id="commentForm" class="post-card">' +
                '<textarea id="commentContent" class="form-input" placeholder="' + t('your_comment') + '" required></textarea>' +
                '<button type="submit" class="btn btn-primary" style="margin-top:0.8rem;">' + t('publish') + '</button>' +
            '</form>'
            : '<p style="color:var(--text-light);">🔒 ' + t('login_to_comment') + '</p>') +
        '<div id="comments-list">' +
            post.comments.map(c => renderComment(c, isPostOwner, 0)).join('') +
        '</div>';

    container.querySelectorAll('.post-react').forEach(btn => {
        btn.addEventListener('click', () => reactToPostDetail(btn.dataset.id, btn.dataset.type));
    });
    container.querySelectorAll('.comment-react').forEach(btn => {
        btn.addEventListener('click', () => reactToComment(btn.dataset.id, btn.dataset.type));
    });
    container.querySelectorAll('.delete-post-btn').forEach(btn => {
        btn.addEventListener('click', () => deletePost(btn.dataset.id));
    });
    container.querySelectorAll('.delete-comment-btn').forEach(btn => {
        btn.addEventListener('click', () => deleteComment(btn.dataset.id));
    });
    container.querySelectorAll('.reply-btn').forEach(btn => {
        btn.addEventListener('click', () => showReplyForm(btn.dataset.id, post.id));
    });

    const commentForm = document.getElementById('commentForm');
    if (commentForm) {
        commentForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const content = document.getElementById('commentContent').value;
            try {
                await apiCall('/api/comments', { method: 'POST', body: JSON.stringify({ postId: post.id, content }) });
                initPostDetailPage();
            } catch (err) { alert('Erreur : ' + err.message); }
        });
    }
}

// Quand on clique sur Repondre, on affiche un petit formulaire sous le commentaire
function showReplyForm(parentCommentId, postId) {
    const container = document.getElementById('reply-form-' + parentCommentId);
    if (container.innerHTML) { container.innerHTML = ''; return; }
    container.innerHTML =
        '<form class="reply-form" style="margin-top:0.8rem;">' +
            '<textarea class="form-input reply-content" placeholder="' + t('your_reply') + '" required></textarea>' +
            '<button type="submit" class="btn btn-primary" style="margin-top:0.5rem;">' + t('reply') + '</button>' +
            '<button type="button" class="btn btn-outline cancel-reply" style="margin-top:0.5rem;margin-left:0.5rem;">' + t('cancel') + '</button>' +
        '</form>';
    container.querySelector('.cancel-reply').addEventListener('click', () => { container.innerHTML = ''; });
    container.querySelector('.reply-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const content = container.querySelector('.reply-content').value;
        try {
            await apiCall('/api/comments', { method: 'POST', body: JSON.stringify({ postId, content, parentCommentId }) });
            initPostDetailPage();
        } catch (err) { alert('Erreur : ' + err.message); }
    });
}

// Like/dislike d'un post 
async function reactToPostDetail(postId, type) {
    if (!currentUser) { alert('🔒 Connectez-vous pour réagir'); return; }
    try {
        await apiCall('/api/reactions/post', { method: 'POST', body: JSON.stringify({ postId, type }) });
        initPostDetailPage();
    } catch (err) { alert('Erreur : ' + err.message); }
}

// Like/dislike d'un commentaire
async function reactToComment(commentId, type) {
    if (!currentUser) { alert('🔒 Connectez-vous pour réagir'); return; }
    try {
        await apiCall('/api/reactions/comment', { method: 'POST', body: JSON.stringify({ commentId, type }) });
        initPostDetailPage();
    } catch (err) { alert('Erreur : ' + err.message); }
}

// Supprime un post apres confirmation (seulement le sien)
async function deletePost(postId) {
    if (!confirm('⚠️ ' + t('confirm_delete_post'))) return;
    try {
        await apiCall('/api/posts/' + postId, { method: 'DELETE' });
        window.location.href = '/';
    } catch (err) { alert('Erreur : ' + err.message); }
}

// Supprime un commentaire apres confirmation
async function deleteComment(commentId) {
    if (!confirm('⚠️ ' + t('confirm_delete_comment'))) return;
    try {
        await apiCall('/api/comments/' + commentId, { method: 'DELETE' });
        initPostDetailPage();
    } catch (err) { alert('Erreur : ' + err.message); }
}

// ---------- PROFIL ----------
// Page profil : on recupere les infos d'un utilisateur et ses statistiques (nb posts, commentaires)
async function initProfilePage() {
    const container = document.getElementById('profile-content');
    if (!container) return;
    const parts = window.location.pathname.split('/');
    const username = parts[parts.length - 1];
    try {
        const user = await apiCall('/api/users/profile/' + username);
        const isOwner = currentUser && currentUser.username === username;
        const avatarHtml = user.avatar
            ? '<img src="' + user.avatar + '" class="profile-avatar" alt="avatar">'
            : '<div class="profile-avatar-placeholder">' + user.username.charAt(0).toUpperCase() + '</div>';
        container.innerHTML =
            '<div class="profile-header">' +
                avatarHtml +
                '<div class="profile-info">' +
                    '<h1>' + escapeHtml(user.username) + (user.is_admin ? ' 👑' : '') + '</h1>' +
                    (user.email ? '<p class="profile-email">📧 ' + escapeHtml(user.email) + '</p>' : '') +
                    '<p class="profile-since">' + t('member_since') + ' ' + formatDate(user.created_at) + '</p>' +
                    (isOwner ? '<a href="/settings" class="btn btn-primary">⚙️ ' + t('settings') + '</a>' : '') +
                '</div>' +
            '</div>' +
            '<div class="profile-stats">' +
                '<div class="stat-card"><div class="stat-num">' + user.post_count + '</div><div>Posts</div></div>' +
                '<div class="stat-card"><div class="stat-num">' + user.comment_count + '</div><div>' + t('comments_title') + '</div></div>' +
            '</div>';
    } catch (err) {
        container.innerHTML = '<p style="color: var(--danger);">' + err.message + '</p>';
    }
}

// ---------- SETTINGS ----------
// Page parametres : gere l'upload d'avatar, le changement de langue, pseudo, email et mot de passe
function initSettingsPage() {
    if (!document.getElementById('avatarInput')) return;
    const preview = document.getElementById('avatar-preview');
    if (currentUser && preview) {
        preview.innerHTML = currentUser.avatar
            ? '<img src="' + currentUser.avatar + '" class="profile-avatar" style="width:120px;height:120px;">'
            : '<div class="profile-avatar-placeholder" style="width:120px;height:120px;font-size:3rem;">' + currentUser.username.charAt(0).toUpperCase() + '</div>';
    }
    const chooseFileBtn = document.getElementById('chooseFileBtn');
    const avatarInput = document.getElementById('avatarInput');
    const fileName = document.getElementById('fileName');
    if (chooseFileBtn) {
        chooseFileBtn.addEventListener('click', () => avatarInput.click());
        avatarInput.addEventListener('change', () => {
            fileName.textContent = avatarInput.files[0] ? avatarInput.files[0].name : '';
        });
    }
    document.getElementById('uploadAvatarBtn').addEventListener('click', async () => {
        const file = avatarInput.files[0];
        if (!file) { alert(t('select_image')); return; }
        const formData = new FormData();
        formData.append('avatar', file);
        try {
            const res = await fetch('/api/users/me/avatar', { method: 'POST', credentials: 'include', body: formData });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            alert('✅ ' + t('avatar_updated'));
            location.reload();
        } catch (err) { alert('Erreur : ' + err.message); }
    });
    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const lang = btn.dataset.lang;
            try { await apiCall('/api/users/me/language', { method: 'PUT', body: JSON.stringify({ language: lang }) }); } catch (err) {}
            setLanguage(lang);
        });
    });
    document.getElementById('usernameForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('newUsername').value;
        try { await apiCall('/api/users/me/username', { method: 'PUT', body: JSON.stringify({ username }) }); alert('✅ ' + t('username_changed')); location.reload(); } catch (err) { alert('Erreur : ' + err.message); }
    });
    document.getElementById('emailForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('newEmail').value;
        const password = document.getElementById('emailPassword').value;
        try { await apiCall('/api/users/me/email', { method: 'PUT', body: JSON.stringify({ email, password }) }); alert('✅ ' + t('email_changed')); location.reload(); } catch (err) { alert('Erreur : ' + err.message); }
    });
    document.getElementById('passwordForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const oldPassword = document.getElementById('oldPassword').value;
        const newPassword = document.getElementById('newPassword').value;
        try { await apiCall('/api/users/me/password', { method: 'PUT', body: JSON.stringify({ oldPassword, newPassword }) }); alert('✅ ' + t('password_changed')); } catch (err) { alert('Erreur : ' + err.message); }
    });
}

// ---------- ADMIN ----------
// Tableau de bord admin : affiche les stats, la liste des utilisateurs et des posts
// avec la possibilite de les supprimer 
async function initAdminPage() {
    if (!document.getElementById('admin-stats')) return;
    if (!currentUser || !currentUser.isAdmin) {
        document.querySelector('main').innerHTML = '<p style="color:var(--danger);padding:2rem;">🚫 ' + t('access_denied') + '</p>';
        return;
    }
    try {
        const stats = await apiCall('/api/admin/stats');
        document.getElementById('admin-stats').innerHTML =
            '<div class="stat-card"><div class="stat-num">' + stats.total_users + '</div>Users</div>' +
            '<div class="stat-card"><div class="stat-num">' + stats.total_posts + '</div>Posts</div>' +
            '<div class="stat-card"><div class="stat-num">' + stats.total_comments + '</div>' + t('comments_title') + '</div>' +
            '<div class="stat-card"><div class="stat-num">' + stats.total_likes + '</div>Likes</div>' +
            '<div class="stat-card"><div class="stat-num">' + (stats.total_views || 0) + '</div>' + t('views') + '</div>';

        const users = await apiCall('/api/admin/users');
        document.getElementById('admin-users').innerHTML = users.map(u =>
            '<div class="post-card admin-row">' +
                '<div><strong>' + escapeHtml(u.username) + (u.is_admin ? ' 👑' : '') + '</strong> · ' + escapeHtml(u.email) + ' · ' + u.post_count + ' posts</div>' +
                (u.is_admin ? '' : '<button class="btn btn-outline delete-user-btn" data-id="' + u.id + '">🗑️</button>') +
            '</div>'
        ).join('');
        document.querySelectorAll('.delete-user-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                if (!confirm(t('confirm_delete_user'))) return;
                try { await apiCall('/api/admin/users/' + btn.dataset.id, { method: 'DELETE' }); initAdminPage(); } catch (err) { alert('Erreur : ' + err.message); }
            });
        });

        const posts = await apiCall('/api/admin/posts');
        document.getElementById('admin-posts').innerHTML = posts.map(p =>
            '<div class="post-card admin-row">' +
                '<div><a href="/post/' + p.id + '" style="color:var(--brown);text-decoration:none;font-weight:600;">' + escapeHtml(p.title) + '</a> · ' + escapeHtml(p.author) + ' · 👁️ ' + (p.views || 0) + '</div>' +
                '<button class="btn btn-outline delete-admin-post-btn" data-id="' + p.id + '">🗑️</button>' +
            '</div>'
        ).join('');
        document.querySelectorAll('.delete-admin-post-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                if (!confirm(t('confirm_delete_post'))) return;
                try { await apiCall('/api/admin/posts/' + btn.dataset.id, { method: 'DELETE' }); initAdminPage(); } catch (err) { alert('Erreur : ' + err.message); }
            });
        });
    } catch (err) {
        document.querySelector('main').innerHTML = '<p style="color:var(--danger);padding:2rem;">🚫 ' + err.message + '</p>';
    }
}

// ---------- PASSWORD TOGGLES ----------
// Gere l'icone oeil pour afficher ou cacher le mot de passe
function initPasswordToggles() {
    document.querySelectorAll('.toggle-password').forEach(btn => {
        btn.addEventListener('click', () => {
            const input = document.getElementById(btn.dataset.target);
            if (!input) return;
            if (input.type === 'password') { input.type = 'text'; btn.textContent = '🙈'; }
            else { input.type = 'password'; btn.textContent = '👁️'; }
        });
    });
}

// ---------- UTILS ----------
// Securite : echappe les caracteres speciaux pour eviter les injections de code (XSS)
function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
// Met la date au bon format selon la langue choisie (francais ou anglais)
function formatDate(dateStr) {
    const date = new Date(dateStr);
    const lang = (localStorage.getItem('ltio-lang') || 'fr') === 'en' ? 'en-US' : 'fr-FR';
    return date.toLocaleDateString(lang, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// ---------- INIT ----------
document.addEventListener('DOMContentLoaded', async () => {
    initThemeToggle();
    initLogoAnimation();
    initPasswordToggles();
    await checkSession();

    if (document.getElementById('flipCard')) initFlipCard();
    if (document.getElementById('categories-list')) {
        await loadCategories();
        await loadPosts();
        initFilterButtons();
    }
    if (document.getElementById('createPostForm')) initCreatePostPage();
    if (document.getElementById('post-detail')) initPostDetailPage();
    if (document.getElementById('profile-content')) initProfilePage();
    if (document.getElementById('avatarInput')) initSettingsPage();
    if (document.getElementById('admin-stats')) initAdminPage();
});
