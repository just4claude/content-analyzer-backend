const express = require('express');
const router = express.Router();
const { execSync } = require('child_process');

router.get('/', (req, res) => {
  let ytdlpInstalled = false;
  let ffmpegInstalled = false;

  try {
    execSync('yt-dlp --version', { stdio: 'ignore' });
    ytdlpInstalled = true;
  } catch (_) {}

  try {
    execSync('ffmpeg -version', { stdio: 'ignore' });
    ffmpegInstalled = true;
  } catch (_) {}

  res.json({
    status: 'ok',
    version: '1.0.0',
    dependencies: {
      ytdlp: ytdlpInstalled,
      ffmpeg: ffmpegInstalled,
    },
  });
});

module.exports = router;
