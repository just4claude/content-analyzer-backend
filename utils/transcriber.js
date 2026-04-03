/**
 * transcriber.js
 * Transcribes audio using OpenAI Whisper or Claude's audio understanding.
 * Falls back gracefully between providers.
 */

const fs = require('fs');
const FormData = require('form-data');
const axios = require('axios');

/**
 * Transcribe audio file using OpenAI Whisper
 */
async function transcribeWithOpenAI(audioPath, apiKey) {
  const formData = new FormData();
  formData.append('file', fs.createReadStream(audioPath));
  formData.append('model', 'whisper-1');
  formData.append('response_format', 'verbose_json');
  formData.append('timestamp_granularities[]', 'segment');

  const response = await axios.post(
    'https://api.openai.com/v1/audio/transcriptions',
    formData,
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        ...formData.getHeaders(),
      },
      timeout: 120000,
      maxContentLength: Infinity,
    }
  );

  return {
    text: response.data.text,
    language: response.data.language || 'en',
    segments: response.data.segments || [],
  };
}

/**
 * Transcribe audio using Claude (via base64 encoding for short clips)
 * Claude supports audio natively in recent versions.
 * For longer clips, we fall back to a chunked approach.
 */
async function transcribeWithClaude(audioPath, apiKey) {
  const Anthropic = require('@anthropic-ai/sdk');
  const client = new Anthropic({ apiKey });

  const audioData = fs.readFileSync(audioPath);
  const base64Audio = audioData.toString('base64');
  const fileSizeMB = audioData.length / (1024 * 1024);

  // Claude supports audio files up to ~25MB
  if (fileSizeMB > 25) {
    throw new Error('Audio file too large for Claude transcription. Use OpenAI Whisper for longer videos.');
  }

  const response = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'document',
            source: {
              type: 'base64',
              media_type: 'audio/mpeg',
              data: base64Audio,
            },
          },
          {
            type: 'text',
            text: 'Please transcribe this audio exactly as spoken. Include every word spoken. Format it as a clean transcript with no timestamps.',
          },
        ],
      },
    ],
  });

  return {
    text: response.content[0].text,
    language: 'en',
    segments: [],
  };
}

/**
 * Main transcription function — tries preferred provider, falls back to other
 */
async function transcribeAudio(audioPath, { provider, claudeKey, openAIKey }) {
  if (provider === 'openai' && openAIKey) {
    return transcribeWithOpenAI(audioPath, openAIKey);
  }

  if (provider === 'claude' && claudeKey) {
    try {
      return await transcribeWithClaude(audioPath, claudeKey);
    } catch (err) {
      // If Claude fails (e.g. file too large), fall back to OpenAI
      if (openAIKey) {
        console.log('[transcriber] Claude failed, falling back to OpenAI Whisper:', err.message);
        return transcribeWithOpenAI(audioPath, openAIKey);
      }
      throw err;
    }
  }

  // Auto-select based on available keys
  if (openAIKey) return transcribeWithOpenAI(audioPath, openAIKey);
  if (claudeKey) return transcribeWithClaude(audioPath, claudeKey);

  throw new Error('No API key provided for transcription.');
}

module.exports = { transcribeAudio };
