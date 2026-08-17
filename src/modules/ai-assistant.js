import { API } from './config.js';
import { state } from './state.js';
import { setStageMode, setStageText } from './stage.js';

let promptInput = null;
let askGeminiBtn = null;
let geminiError = null;

export async function askGemini(promptText) {
  if (!promptInput) promptInput = document.getElementById('promptInput');
  if (!askGeminiBtn) askGeminiBtn = document.getElementById('askGeminiBtn');
  if (!geminiError) geminiError = document.getElementById('geminiError');

  const prompt = (promptText || promptInput?.value || '').trim();
  if (!prompt) return;
  if (geminiError) geminiError.hidden = true;
  setStageMode('ai');
  setStageText('✨ Gemini AI is thinking…');
  if (askGeminiBtn) askGeminiBtn.disabled = true;

  try {
    const useEnv = localStorage.getItem('gemini_use_env') === 'true';
    const apiKey = localStorage.getItem('gemini_custom_api_key') || '';
    const model = localStorage.getItem('gemini_custom_model') || '';

    const res = await fetch(`${API}/api/gemini`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        ddl: state.currentDdl || '',
        apiKey,
        model,
        useEnv,
      }),
    });
    const data = await res.json();
    if (!data.ok) {
      const errMsg = data.error || 'Gemini request failed';
      if (geminiError) {
        geminiError.textContent = errMsg;
        geminiError.hidden = false;
      }
      setStageText(errMsg);
      return;
    }
    state.lastAiResponse = data.text || '(empty response)';
    setStageText(state.lastAiResponse);
  } catch (err) {
    const errMsg = err.message || 'Network error';
    if (geminiError) {
      geminiError.textContent = errMsg;
      geminiError.hidden = false;
    }
    setStageText(errMsg);
  } finally {
    if (askGeminiBtn) askGeminiBtn.disabled = false;
  }
}

export function initAiAssistant() {
  promptInput = document.getElementById('promptInput');
  askGeminiBtn = document.getElementById('askGeminiBtn');
  geminiError = document.getElementById('geminiError');

  if (askGeminiBtn) {
    askGeminiBtn.addEventListener('click', () => askGemini());
  }

  if (promptInput) {
    promptInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        askGemini();
      }
    });
  }

  document.querySelectorAll('.ai-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const prompt = chip.dataset.prompt;
      if (promptInput) promptInput.value = prompt;
      askGemini(prompt);
    });
  });
}
