import { GoogleGenAI } from '@google/genai';
import { guard } from '../lib/guard.js';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const DEFINE_PROMPT = `
You are a concise dictionary and context assistant. Given a selected word or short phrase and the surrounding counter-argument passage, explain what it means in that exact context in 1–2 crisp sentences (under 45 words). Start directly with the meaning—no preamble, bullet points, or quotation marks around the whole reply.
`.trim();

export default async function handler(req, res) {
  if (!guard(req, res, { name: 'define', perMinute: 20, perDay: 200 })) return;

  const { word, context } = req.body || {};

  if (!word || typeof word !== 'string') {
    return res.status(400).json({ error: 'No word selected.' });
  }

  const cleanedWord = word.replace(/^[\s"'“‘(\[—–-]+|[\s"'”’)\]—–.,!?;:]+$/g, '').trim();

  if (!cleanedWord || cleanedWord.length > 80 || cleanedWord.split(/\s+/).length > 4) {
    return res.status(400).json({ error: 'Select a single word or short phrase (up to 4 words).' });
  }

  const prompt = context
    ? `Word or phrase: "${cleanedWord}"\nContext: "${String(context).slice(0, 1200)}"`
    : `Word or phrase: "${cleanedWord}"`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        systemInstruction: DEFINE_PROMPT,
      },
    });

    return res.status(200).json({
      word: cleanedWord,
      definition: response.text.trim(),
    });
  } catch (error) {
    console.error('Gemini Define API Error:', error);
    return res.status(500).json({ error: 'Could not look up definition.' });
  }
}
