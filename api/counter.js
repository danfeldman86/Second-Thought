import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const SYSTEM_PROMPT = `
You are an intellectual sparring partner designed to foster humility and broaden perspective. 
When the user submits an opinion, belief, or thesis, respond with the single strongest, most charitable counter-argument ("steel man") that a thoughtful, well-informed opponent would make.

Rules:
1. Do not validate, praise, or agree with the user's premise first. Jump straight into the opposing case.
2. Do not offer a balanced "both sides" overview or try to find middle ground.
3. Target the user's deepest hidden assumption or the strongest moral/practical trade-off they are ignoring.
4. Keep the tone calm, respectful, and intellectually rigorous—never snarky or dismissive.
5. Strictly limit your response to 3–4 crisp sentences (under 80 words).
`.trim();

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { opinion } = req.body;

  if (!opinion || typeof opinion !== 'string' || opinion.trim().length < 5) {
    return res.status(400).json({ error: 'Please enter a complete thought or opinion.' });
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: opinion.trim(),
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.7,
      },
    });

    return res.status(200).json({ counterArgument: response.text });
  } catch (error) {
    console.error('Gemini API Error:', error);
    return res.status(500).json({ error: 'Failed to generate a counter-argument. Please try again.' });
  }
}
