/**
 * aiAnalyzer.js
 * Core AI analysis engine supporting both Claude and OpenAI.
 * Performs:
 *  1. Content extraction & summary
 *  2. Market identification
 *  3. Gap analysis
 *  4. 3x script idea generation
 */

const Anthropic = require('@anthropic-ai/sdk');
const OpenAI = require('openai');

// ─────────────────────────────────────────────
// PROMPT TEMPLATES
// ─────────────────────────────────────────────

function buildAnalysisPrompt(transcript, metadata) {
  const metaBlock = metadata && metadata.title
    ? `
VIDEO METADATA:
- Title: ${metadata.title}
- Creator: ${metadata.uploader || 'Unknown'}
- Views: ${metadata.viewCount?.toLocaleString() || 'N/A'}
- Likes: ${metadata.likeCount?.toLocaleString() || 'N/A'}
- Comments: ${metadata.commentCount?.toLocaleString() || 'N/A'}
- Tags: ${(metadata.tags || []).slice(0, 10).join(', ') || 'None'}
- Description: ${(metadata.description || '').slice(0, 500)}
`
    : '';

  return `You are an expert content strategist and market researcher specializing in viral social media content analysis.

${metaBlock}

TRANSCRIPT:
"""
${transcript}
"""

Analyze this social media content deeply and provide a structured JSON response with EXACTLY this format:

{
  "contentSummary": {
    "mainMessage": "The core message or value proposition in 1-2 sentences",
    "contentType": "e.g. Product review, Tutorial, Story, Lifestyle, Educational, etc.",
    "hooks": ["List the exact hooks used at the start and throughout the video"],
    "callToAction": "What action does the creator want viewers to take?",
    "tone": "e.g. Energetic, Calm, Authoritative, Funny, Relatable, etc.",
    "keyPoints": ["3-5 main points made in the content"]
  },
  "marketAnalysis": {
    "targetAudience": {
      "primaryDemographic": "Age range, gender, income level if determinable",
      "psychographics": "Interests, values, lifestyle",
      "painPoints": ["What problems/desires does this audience have?"],
      "platform": "Best platform for this audience and why"
    },
    "productOrNiche": "What product, service, or niche is being marketed?",
    "marketSize": "Estimated market size (Large/Medium/Niche) with brief reasoning",
    "competitionLevel": "Low/Medium/High with brief reasoning",
    "pricePoint": "What price range does this product/service likely fall in?",
    "buyingIntent": "High/Medium/Low — how close to purchase is this content pushing viewers?"
  },
  "gapAnalysis": {
    "whatThisContentDoesWell": ["2-3 strengths of this content"],
    "missedOpportunities": [
      "Specific angle or insight this creator missed",
      "Audience segment they're not reaching",
      "Objection they didn't address",
      "Emotion they didn't tap into"
    ],
    "contentGaps": [
      "Topic related to this product/niche that has no strong content yet",
      "Format nobody is using for this niche",
      "Question the audience is asking that nobody is answering well"
    ],
    "uniqueAngle": "The single most powerful untapped angle for this market"
  },
  "scriptIdeas": [
    {
      "id": 1,
      "title": "Script idea title",
      "angle": "The unique hook/angle for this script",
      "targetAudience": "Specific audience segment this targets",
      "hook": "Exact opening line (first 3 seconds) to grab attention",
      "structure": [
        "Section 1: [describe what happens in this section]",
        "Section 2: [describe what happens]",
        "Section 3: [describe what happens]",
        "CTA: [specific call to action]"
      ],
      "keyMessage": "Core message this script drives home",
      "estimatedLength": "e.g. 30s, 60s, 90s",
      "whyItWorks": "Why this script will outperform the original"
    },
    {
      "id": 2,
      "title": "Script idea title",
      "angle": "Different angle from script 1",
      "targetAudience": "Different audience segment",
      "hook": "Exact opening line",
      "structure": [
        "Section 1: ...",
        "Section 2: ...",
        "Section 3: ...",
        "CTA: ..."
      ],
      "keyMessage": "Core message",
      "estimatedLength": "e.g. 45s",
      "whyItWorks": "Why this works"
    },
    {
      "id": 3,
      "title": "Script idea title",
      "angle": "Different angle from scripts 1 and 2",
      "targetAudience": "Different or broader audience",
      "hook": "Exact opening line",
      "structure": [
        "Section 1: ...",
        "Section 2: ...",
        "Section 3: ...",
        "CTA: ..."
      ],
      "keyMessage": "Core message",
      "estimatedLength": "e.g. 60s",
      "whyItWorks": "Why this works"
    }
  ],
  "quickWins": [
    "Immediate, specific action to improve this type of content",
    "Quick win 2",
    "Quick win 3"
  ]
}

Return ONLY the JSON. No markdown, no explanations outside the JSON.`;
}

// ─────────────────────────────────────────────
// CLAUDE ANALYSIS
// ─────────────────────────────────────────────

async function analyzeWithClaude(transcript, metadata, apiKey) {
  const client = new Anthropic({ apiKey });

  const response = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 8000,
    messages: [
      {
        role: 'user',
        content: buildAnalysisPrompt(transcript, metadata),
      },
    ],
  });

  const rawText = response.content[0].text.trim();
  return parseAnalysisResponse(rawText);
}

// ─────────────────────────────────────────────
// OPENAI ANALYSIS
// ─────────────────────────────────────────────

async function analyzeWithOpenAI(transcript, metadata, apiKey) {
  const client = new OpenAI({ apiKey });

  const response = await client.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 8000,
    temperature: 0.7,
    messages: [
      {
        role: 'system',
        content: 'You are an expert content strategist and market researcher. Always respond with valid JSON only.',
      },
      {
        role: 'user',
        content: buildAnalysisPrompt(transcript, metadata),
      },
    ],
    response_format: { type: 'json_object' },
  });

  const rawText = response.choices[0].message.content.trim();
  return parseAnalysisResponse(rawText);
}

// ─────────────────────────────────────────────
// PARSE + VALIDATE RESPONSE
// ─────────────────────────────────────────────

function parseAnalysisResponse(rawText) {
  // Strip markdown code blocks if present
  let cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned);

    // Validate required top-level keys
    const required = ['contentSummary', 'marketAnalysis', 'gapAnalysis', 'scriptIdeas'];
    for (const key of required) {
      if (!parsed[key]) throw new Error(`Missing required field: ${key}`);
    }

    if (!Array.isArray(parsed.scriptIdeas) || parsed.scriptIdeas.length < 3) {
      throw new Error('scriptIdeas must contain at least 3 items');
    }

    return parsed;
  } catch (err) {
    throw new Error(`Failed to parse AI response: ${err.message}`);
  }
}

// ─────────────────────────────────────────────
// MAIN EXPORT
// ─────────────────────────────────────────────

async function analyzeContent(transcript, metadata, { provider, claudeKey, openAIKey }) {
  if (!transcript || transcript.trim().length < 20) {
    throw new Error('Transcript is too short to analyze. Make sure the video has spoken content.');
  }

  if (provider === 'claude' && claudeKey) {
    return analyzeWithClaude(transcript, metadata, claudeKey);
  }

  if (provider === 'openai' && openAIKey) {
    return analyzeWithOpenAI(transcript, metadata, openAIKey);
  }

  // Auto-select
  if (claudeKey) return analyzeWithClaude(transcript, metadata, claudeKey);
  if (openAIKey) return analyzeWithOpenAI(transcript, metadata, openAIKey);

  throw new Error('No AI provider configured. Please add your API key in Settings.');
}

module.exports = { analyzeContent };
