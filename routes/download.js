/**
 * routes/download.js
 * POST /api/download
 * Downloads a video/post from a social media URL and returns metadata.
 */

const express = require('express');
const router = express.Router();
const { downloadAudio, getVideoMetadata, detectPlatform, cleanupFile } = require('../utils/downloader');
const { transcribeAudio } = require('../utils/transcriber');

router.post('/', async (req, res) => {
  const { url, provider } = req.body;
  const claudeKey = req.headers['x-claude-api-key'];
  const openAIKey = req.headers['x-openai-api-key'];

  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'A valid URL is required.' });
  }

  // Quick URL validation
  try {
    new URL(url);
  } catch (_) {
    return res.status(400).json({ error: 'Invalid URL format.' });
  }

  const platform = detectPlatform(url);
  if (platform === 'unknown') {
    return res.status(400).json({
      error: 'Unsupported platform. Please use a TikTok, Instagram, YouTube, or Twitter/X URL.',
    });
  }

  let audioPath = null;

  try {
    console.log(`[download] Fetching ${platform} content: ${url}`);

    // Fetch metadata and download audio in parallel
    const [metadata, downloadResult] = await Promise.all([
      getVideoMetadata(url),
      downloadAudio(url),
    ]);

    audioPath = downloadResult.audioPath;
    console.log(`[download] Audio downloaded: ${audioPath}`);

    // Transcribe the audio
    console.log('[download] Transcribing audio...');
    const transcription = await transcribeAudio(audioPath, {
      provider: provider || 'auto',
      claudeKey,
      openAIKey,
    });

    res.json({
      success: true,
      jobId: downloadResult.jobId,
      platform,
      metadata,
      transcript: transcription.text,
      language: transcription.language,
    });
  } catch (error) {
    console.error('[download] Error:', error.message);
    res.status(500).json({ error: error.message });
  } finally {
    // Always clean up the temp audio file
    if (audioPath) cleanupFile(audioPath);
  }
});

module.exports = router;
