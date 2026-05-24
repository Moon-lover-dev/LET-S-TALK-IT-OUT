// Système de traductions FR / EN
const translations = {
    fr: {
        home: "Accueil", about: "À propos", help: "Aide",
        login: "Connexion", register: "Inscription", logout: "Déconnexion",
        categories: "Catégories", all_posts: "Tous les posts", my_posts: "Mes posts",
        liked_posts: "Posts aimés", create_post: "Créer un post",
        latest_posts: "Derniers posts", no_posts: "Aucun post trouvé",
        comments: "commentaires", comments_title: "Commentaires", views: "vues",
        profile: "Profil", settings: "Paramètres", users: "Utilisateurs",
        change_username: "Changer le pseudo", change_email: "Changer l'email",
        change_password: "Changer le mot de passe", change_avatar: "Photo de profil",
        language: "Langue", save: "Enregistrer", member_since: "Membre depuis",
        title: "Titre", content: "Contenu", publish: "Publier",
        choose_file: "Choisir une image", upload: "Uploader",
        reply: "Répondre", cancel: "Annuler", delete: "Supprimer",
        your_comment: "Ton commentaire...", your_reply: "Ta réponse...",
        login_to_comment: "Connectez-vous pour commenter",
        confirm_delete_post: "Supprimer ce post ? Action irréversible.",
        confirm_delete_comment: "Supprimer ce commentaire ?",
        confirm_delete_user: "Supprimer cet utilisateur ?",
        select_image: "Sélectionne une image",
        avatar_updated: "Avatar mis à jour", username_changed: "Pseudo modifié",
        email_changed: "Email modifié", password_changed: "Mot de passe modifié",
        access_denied: "Accès refusé",
        new_username_ph: "Nouveau pseudo", new_email_ph: "Nouvel email",
        current_password_ph: "Mot de passe actuel", old_password_ph: "Ancien mot de passe",
        new_password_ph: "Nouveau mot de passe",
        hero_welcome: "Bienvenue chez", hero_subtitle: "Une communauté chaleureuse pour échanger, partager et grandir autour d'une bonne tasse de café ☕",
        hero_join: "🚀 Rejoindre la communauté", hero_discover: "👀 Découvrir les posts",
        footer: "© 2026 Let's Talk It Out ! - Échangez, partagez, connectez-vous ☕",
        help_center: "Centre d'aide", help_intro: "Bienvenue ! Voici des réponses aux questions fréquentes.",
        faq_q1: "📝 Comment créer un post ?", faq_a1: "Connecte-toi, puis clique sur \"➕ Créer un post\" dans la sidebar. Ajoute un titre, du contenu, des images/vidéos, et choisis une ou plusieurs catégories.",
        faq_q2: "❤️ Comment liker un post ?", faq_a2: "Clique sur le bouton ❤️ sous le post. Recliquer annule le like. Tu peux aussi mettre 💔.",
        faq_q3: "💬 Comment répondre à un commentaire ?", faq_a3: "Sur la page d'un post, clique sur \"↩️ Répondre\" sous le commentaire. Discussions imbriquées à l'infini.",
        faq_q4: "🌐 Comment changer la langue ?", faq_a4: "Va dans tes paramètres (avatar puis \"Paramètres\") et choisis entre Français et English.",
        faq_q5: "🎨 Comment changer le thème ?", faq_a5: "Clique sur l'icône ☀️ / ☕ / 🌙 en haut à droite. 3 modes : clair, café confort, sombre.",
        faq_q6: "🖼️ Comment changer ma photo de profil ?", faq_a6: "Va dans Paramètres → \"Photo de profil\" → choisis une image → \"Uploader\".",
        faq_contact: "📧 Besoin d'aide ?",
        about_title: "À propos de Let's Talk It Out !",
        about_mission_title: "Notre mission",
        about_mission_text: "Let's Talk It Out ! est une plateforme d'échange moderne où les passionnés de tous horizons peuvent partager leurs idées, poser des questions et collaborer sur des projets.",
        about_values_title: "🎯 Nos valeurs",
        about_value1: "🔓 Liberté d'expression dans le respect",
        about_value2: "🤝 Entraide et bienveillance",
        about_value3: "💡 Innovation et partage de connaissances",
        about_value4: "🌍 Communauté internationale et diverse",
        about_cats_title: "📊 Catégories disponibles",
        about_cats1: "👥 12 catégories actives : Tech, Médecine, Éducation, Business, Gaming, Films, Musique, Sports, Voyage, Cuisine, Conseils vie, Projets",
        about_cats2: "💬 Communauté en pleine croissance",
        about_cats3: "🚀 Fonctionnalités : likes, filtres, catégories personnalisées, mode sombre"
    },
    en: {
        home: "Home", about: "About", help: "Help",
        login: "Login", register: "Sign up", logout: "Logout",
        categories: "Categories", all_posts: "All posts", my_posts: "My posts",
        liked_posts: "Liked posts", create_post: "Create post",
        latest_posts: "Latest posts", no_posts: "No posts found",
        comments: "comments", comments_title: "Comments", views: "views",
        profile: "Profile", settings: "Settings", users: "Users",
        change_username: "Change username", change_email: "Change email",
        change_password: "Change password", change_avatar: "Profile photo",
        language: "Language", save: "Save", member_since: "Member since",
        title: "Title", content: "Content", publish: "Publish",
        choose_file: "Choose image", upload: "Upload",
        reply: "Reply", cancel: "Cancel", delete: "Delete",
        your_comment: "Your comment...", your_reply: "Your reply...",
        login_to_comment: "Log in to comment",
        confirm_delete_post: "Delete this post? This cannot be undone.",
        confirm_delete_comment: "Delete this comment?",
        confirm_delete_user: "Delete this user?",
        select_image: "Select an image",
        avatar_updated: "Avatar updated", username_changed: "Username changed",
        email_changed: "Email changed", password_changed: "Password changed",
        access_denied: "Access denied",
        new_username_ph: "New username", new_email_ph: "New email",
        current_password_ph: "Current password", old_password_ph: "Old password",
        new_password_ph: "New password",
        hero_welcome: "Welcome to", hero_subtitle: "A warm community to share, connect and grow over a good cup of coffee ☕",
        hero_join: "🚀 Join the community", hero_discover: "👀 Discover posts",
        footer: "© 2026 Let's Talk It Out ! - Share, connect, grow ☕",
        help_center: "Help Center", help_intro: "Welcome! Here are answers to frequently asked questions.",
        faq_q1: "📝 How to create a post?", faq_a1: "Log in, then click \"➕ Create post\" in the sidebar. Add a title, content, images/videos, and pick one or more categories.",
        faq_q2: "❤️ How to like a post?", faq_a2: "Click the ❤️ button under the post. Clicking again removes the like. You can also use 💔.",
        faq_q3: "💬 How to reply to a comment?", faq_a3: "On a post page, click \"↩️ Reply\" under the comment. Nested discussions go infinitely deep.",
        faq_q4: "🌐 How to change the language?", faq_a4: "Go to your settings (avatar then \"Settings\") and choose between French and English.",
        faq_q5: "🎨 How to change the theme?", faq_a5: "Click the ☀️ / ☕ / 🌙 icon at the top right. 3 modes: light, café comfort, dark.",
        faq_q6: "🖼️ How to change my profile photo?", faq_a6: "Go to Settings → \"Profile photo\" → choose an image → \"Upload\".",
        faq_contact: "📧 Need help?",
        about_title: "About Let's Talk It Out !",
        about_mission_title: "Our mission",
        about_mission_text: "Let's Talk It Out ! is a modern community platform where enthusiasts from all backgrounds can share ideas, ask questions and collaborate on projects.",
        about_values_title: "🎯 Our values",
        about_value1: "🔓 Freedom of expression with respect",
        about_value2: "🤝 Mutual help and kindness",
        about_value3: "💡 Innovation and knowledge sharing",
        about_value4: "🌍 An international and diverse community",
        about_cats_title: "📊 Available categories",
        about_cats1: "👥 12 active categories: Tech, Medicine, Education, Business, Gaming, Movies, Music, Sports, Travel, Food, Life Advice, Projects",
        about_cats2: "💬 A growing community",
        about_cats3: "🚀 Features: likes, filters, custom categories, dark mode"
    }
};

function t(key) {
    const lang = localStorage.getItem('ltio-lang') || 'fr';
    return (translations[lang] && translations[lang][key]) || key;
}

function setLanguage(lang) {
    localStorage.setItem('ltio-lang', lang);
    applyTranslations();
    location.reload();
}

function applyTranslations() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
        el.textContent = t(el.getAttribute('data-i18n'));
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        el.placeholder = t(el.getAttribute('data-i18n-placeholder'));
    });
}

document.addEventListener('DOMContentLoaded', applyTranslations);
