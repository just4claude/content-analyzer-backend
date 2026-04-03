/**
 * routes/analyze.js
 * POST /api/analyze
 * Takes a transcript (and optional metadata) and runs full AI market analysis.
 */

const express = require('express');
const router = express.Router();
const { analyzeContent } = require('../utils/aiAnalyzer');

router.post('/', async (req, res) => {
  const { transcript, metadata, provider } = req.body;
  const claudeKey = req.headers['x-claude-api-key'];
  const openAIKey = req.headers['x-openai-api-key'];
  const aiProvider = req.headers['x-ai-provider'] || provider || 'auto';

  if (!transcript || typeof transcript !== 'string') {
    return res.status(400).json({ error: 'Transcript is required.' });
  }

  if (!claudeKey && !openAIKey) {
    return res.status(400).json({
      error: 'Please add your Claude or OpenAI API key in the app settings.',
    });
  }

  try {
    console.log(`[analyze] Running analysis with provider: ${aiProvider}`);
    const analysis = await analyzeContent(transcript, metadata || {}, {
      provider: aiProvider,
      claudeKey,
      openAIKey,
    });

    res.json({ success: true, analysis });
  } catch (error) {
    console.error('[analyze] Error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
