/**
 * downloader.js
 * Uses yt-dlp to download video/audio from TikTok, Instagram, YouTube, Twitter/X.
 * Extracts audio as MP3 for transcription.
 */

const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const TMP_DIR = path.join(__dirname, '..', 'tmp');

/**
 * Detect platform from URL
 */
function detectPlatform(url) {
  if (url.includes('tiktok.com')) return 'tiktok';
  if (url.includes('instagram.com')) return 'instagram';
  if (url.includes('youtube.com') || url.includes('youtu.be')) return 'youtube';
  if (url.includes('twitter.com') || url.includes('x.com')) return 'twitter';
  return 'unknown';
}

/**
 * Download audio from a social media URL using yt-dlp.
 * Returns path to the extracted MP3 file.
 */
function downloadAudio(url) {
  return new Promise((resolve, reject) => {
    const platform = detectPlatform(url);
    if (platform === 'unknown') {
      return reject(new Error('Unsupported platform. Use TikTok, Instagram, YouTube, or Twitter/X.'));
    }

    const jobId = uuidv4();
    const outputTemplate = path.join(TMP_DIR, `${jobId}.%(ext)s`);
    const finalAudioPath = path.join(TMP_DIR, `${jobId}.mp3`);

    // yt-dlp command: extract best audio, convert to mp3
    // --no-playlist ensures single video downloads
    // --cookies-from-browser can be added if auth is needed
    const cmd = [
      'yt-dlp',
      '--no-playlist',
      '--extract-audio',
      '--audio-format mp3',
      '--audio-quality 0',
      '--max-filesize 50m',
      '--no-check-certificate',
      `--output "${outputTemplate}"`,
      `"${url}"`,
    ].join(' ');

    exec(cmd, { timeout: 120000 }, (error, stdout, stderr) => {
      if (error) {
        console.error('[downloader] yt-dlp error:', stderr || error.message);
        return reject(new Error(`Download failed: ${stderr || error.message}`));
      }

      // Check if output file exists
      if (fs.existsSync(finalAudioPath)) {
        return resolve({ jobId, audioPath: finalAudioPath, platform });
      }

      // Fallback: find any file with our jobId prefix
      const files = fs.readdirSync(TMP_DIR).filter(f => f.startsWith(jobId));
      if (files.length === 0) {
        return reject(new Error('Download completed but no audio file found.'));
      }

      const foundFile = path.join(TMP_DIR, files[0]);
      resolve({ jobId, audioPath: foundFile, platform });
    });
  });
}

/**
 * Also extract video metadata (title, description, etc.)
 */
function getVideoMetadata(url) {
  return new Promise((resolve, reject) => {
    const cmd = `yt-dlp --dump-json --no-playlist --no-check-certificate "${url}"`;
    exec(cmd, { timeout: 30000 }, (error, stdout) => {
      if (error) return resolve({}); // metadata is optional, don't fail
      try {
        const data = JSON.parse(stdout);
        resolve({
          title: data.title || '',
          description: data.description || '',
          uploader: data.uploader || data.channel || '',
          viewCount: data.view_count || 0,
          likeCount: data.like_count || 0,
          commentCount: data.comment_count || 0,
          duration: data.duration || 0,
          thumbnail: data.thumbnail || '',
          tags: data.tags || [],
        });
      } catch (_) {
        resolve({});
      }
    });
  });
}

/**
 * Cleanup a temporary file
 */
function cleanupFile(filePath) {
  if (filePath && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

module.exports = { downloadAudio, getVideoMetadata, detectPlatform, cleanupFile };
