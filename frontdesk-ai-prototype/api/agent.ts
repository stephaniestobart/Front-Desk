import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(200).json({ fallback: true, reason: 'GEMINI_API_KEY not configured' });
  }

  try {
    const { channel, message, systemInstruction, customRules = [] } = req.body as {
      channel: string;
      message: string;
      systemInstruction: string;
      customRules?: string[];
    };

    const rulesBlock =
      customRules.length > 0
        ? `\n\nADDITIONAL OWNER-ADDED RULES (HIGHEST PRIORITY):\n${customRules
            .map((r, i) => `${i + 1}. ${r}`)
            .join('\n')}`
        : '';

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: `${systemInstruction}${rulesBlock}` }],
        },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Inbound Channel: ${channel.toUpperCase()}\nCustomer Message: "${message}"\n\nEvaluate against the operating rules and return ONLY valid JSON.`,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return res.status(502).json({ error: 'Gemini API error', detail: errText });
    }

    const data = await geminiRes.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return res.status(502).json({ error: 'Empty response from Gemini' });
    }

    const parsed = JSON.parse(rawText);
    return res.status(200).json({
      ...parsed,
      source: 'gemini',
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ error: msg });
  }
}
