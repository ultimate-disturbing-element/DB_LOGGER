import { GoogleGenAI } from '@google/genai';

export async function askGemini(prompt, ddl, options = {}) {
  const { apiKey: customKey, model: customModel, useEnv } = options;

  let apiKey = '';
  if (!useEnv && customKey && typeof customKey === 'string' && customKey.trim()) {
    apiKey = customKey.trim();
  } else {
    apiKey = process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.trim() : '';
  }

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Please enter your API key in the UI or set GEMINI_API_KEY in your .env file.');
  }

  const model = (!useEnv && customModel && typeof customModel === 'string' && customModel.trim())
    ? customModel.trim()
    : (process.env.GEMINI_MODEL || 'gemini-2.5-flash');

  const ai = new GoogleGenAI({ apiKey });
  const systemInstruction = `You are a database expert. You will be given only the DDL (schema) of one or more database tables. No row data is provided. Answer the user's question based solely on the table structure.`;
  const userContent = `Here is the DDL of the selected tables:\n\n${ddl}\n\n---\n\nUser question: ${prompt}`;
  const response = await ai.models.generateContent({
    model,
    contents: userContent,
    config: {
      systemInstruction: [systemInstruction],
    },
  });
  const text = response?.text ?? (response.candidates?.[0]?.content?.parts?.[0]?.text);
  if (text == null) {
    throw new Error('Gemini returned no text');
  }
  return text;
}

