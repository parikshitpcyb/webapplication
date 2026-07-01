const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const port = process.env.PORT || 3000;
const uploadDir = path.join(__dirname, 'public', 'uploads');

fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname.replace(/\s+/g, '-')}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed.'));
    }
  }
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: 'photo-album-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax' }
}));

const db = new sqlite3.Database(path.join(__dirname, 'database.sqlite'));

function requireAuth(req, res, next) {
  if (req.session.user) {
    return next();
  }
  return res.status(401).json({ message: 'Please log in to continue.' });
}

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      originalname TEXT NOT NULL,
      path TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/auth/status', (req, res) => {
  if (req.session.user) {
    return res.json({ authenticated: true, user: req.session.user });
  }
  return res.json({ authenticated: false, user: null });
});

app.post('/register', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required.' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    db.run('INSERT INTO users (username, password) VALUES (?, ?)', [username, hashedPassword], function (err) {
      if (err) {
        return res.status(400).json({ message: 'User already exists.' });
      }

      req.session.user = { id: this.lastID, username };
      return res.json({ message: 'Registration successful.', user: { id: this.lastID, username } });
    });
  } catch (error) {
    return res.status(500).json({ message: 'Registration failed.' });
  }
});

app.post('/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required.' });
  }

  db.get('SELECT * FROM users WHERE username = ?', [username], async (err, user) => {
    if (err || !user) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    req.session.user = { id: user.id, username: user.username };
    return res.json({ message: 'Login successful.', user: { id: user.id, username: user.username } });
  });
});

app.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ message: 'Logged out.' });
  });
});

app.post('/upload', requireAuth, upload.single('photo'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Please choose an image file to upload.' });
  }

  const photoPath = `/uploads/${req.file.filename}`;

  db.run(
    'INSERT INTO photos (filename, originalname, path) VALUES (?, ?, ?)',
    [req.file.filename, req.file.originalname, photoPath],
    function (err) {
      if (err) {
        return res.status(500).json({ message: 'Upload failed.' });
      }

      res.json({
        message: 'Photo uploaded successfully.',
        photo: {
          id: this.lastID,
          filename: req.file.filename,
          originalname: req.file.originalname,
          path: photoPath
        }
      });
    }
  );
});

app.get('/photos', requireAuth, (req, res) => {
  db.all('SELECT * FROM photos ORDER BY id DESC', (err, rows) => {
    if (err) {
      return res.status(500).json({ message: 'Unable to load photos.' });
    }

    res.json({ photos: rows });
  });
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
