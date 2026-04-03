require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

const downloadRoute = require('./routes/download');
const analyzeRoute = require('./routes/analyze');
const healthRoute = require('./routes/health');

const app = express();
const PORT = process.env.PORT || 3001;

// Ensure tmp directory exists
const tmpDir = path.join(__dirname, 'tmp');
if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });

// Security middleware
app.use(helmet());
app.use(cors({
  origin: '*', // In production, restrict to your app's domain
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'x-claude-api-key', 'x-openai-api-key', 'x-ai-provider'],
}));

// Rate limiting — protect against abuse
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30,
  message: { error: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/health', healthRoute);
app.use('/api/download', downloadRoute);
app.use('/api/analyze', analyzeRoute);

// Cleanup tmp files older than 1 hour
setInterval(() => {
  const now = Date.now();
  fs.readdir(tmpDir, (err, files) => {
    if (err) return;
    files.forEach((file) => {
      const filePath = path.join(tmpDir, file);
      fs.stat(filePath, (err, stat) => {
        if (err) return;
        if (now - stat.mtimeMs > 3600000) {
          fs.unlink(filePath, () => {});
        }
      });
    });
  });
}, 10 * 60 * 1000);

// Global error handler
app.use((err, req, res, next) => {
  console.error('[Error]', err.message);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

app.listen(PORT, () => {
  console.log(`✅ Content Analyzer API running on port ${PORT}`);
});

module.exports = app;
