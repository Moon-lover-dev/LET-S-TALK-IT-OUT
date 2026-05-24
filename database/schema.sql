DROP DATABASE IF EXISTS lets_talk_it_out;
CREATE DATABASE lets_talk_it_out CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE lets_talk_it_out;

-- ============ TABLE: users ============
CREATE TABLE users (
    id VARCHAR(36) PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    avatar VARCHAR(255) DEFAULT NULL,
    language ENUM('fr', 'en') DEFAULT 'fr',
    is_admin BOOLEAN DEFAULT FALSE,
    current_session_id VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============ TABLE: categories ============
CREATE TABLE categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    icon VARCHAR(10) DEFAULT '📌'
);

-- ============ TABLE: posts ============
CREATE TABLE posts (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    views INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ============ TABLE: post_categories  ============
CREATE TABLE post_categories (
    post_id VARCHAR(36) NOT NULL,
    category_id INT NOT NULL,
    PRIMARY KEY (post_id, category_id),
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
);

-- ============ TABLE: post_media (images / videos) ============
CREATE TABLE post_media (
    id INT AUTO_INCREMENT PRIMARY KEY,
    post_id VARCHAR(36) NOT NULL,
    media_type ENUM('image', 'video') NOT NULL,
    media_url VARCHAR(500) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
);

-- ============ TABLE: comments (avec reponses imbriquees) ============
CREATE TABLE comments (
    id VARCHAR(36) PRIMARY KEY,
    post_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    content TEXT NOT NULL,
    parent_comment_id VARCHAR(36) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (parent_comment_id) REFERENCES comments(id) ON DELETE CASCADE
);

-- ============ TABLE: post_reactions ============
CREATE TABLE post_reactions (
    user_id VARCHAR(36) NOT NULL,
    post_id VARCHAR(36) NOT NULL,
    reaction_type ENUM('like', 'dislike') NOT NULL,
    PRIMARY KEY (user_id, post_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
);

-- ============ TABLE: comment_reactions ============
CREATE TABLE comment_reactions (
    user_id VARCHAR(36) NOT NULL,
    comment_id VARCHAR(36) NOT NULL,
    reaction_type ENUM('like', 'dislike') NOT NULL,
    PRIMARY KEY (user_id, comment_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (comment_id) REFERENCES comments(id) ON DELETE CASCADE
);

-- ============ INSERT: categories par defaut ============
INSERT INTO categories (name, icon) VALUES
('Tech, Dev & IT', '💻'),
('Medecine & Biologie', '🧬'),
('Education & Studies', '📚'),
('Business & Finance', '💼'),
('Gaming', '🎮'),
('Movies & Series', '🎬'),
('Music', '🎵'),
('Sports', '⚽'),
('Travel & Culture', '🌍'),
('Food & Cooking', '🍔'),
('Life Advice', '💡'),
('Projects & Ideas', '🚀');

-- ============================================================
--  COMPTE ADMIN
-- ============================================================
USE lets_talk_it_out;
       UPDATE users SET is_admin = TRUE WHERE email = 'admin@forum.com';