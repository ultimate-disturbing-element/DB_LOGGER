export function renderAiSettingsModal() {
  return `
    <div id="aiSettingsModal" class="modal-backdrop" hidden>
      <div class="modal-dialog">
        <div class="modal-header">
          <div class="modal-title-group">
            <span class="ai-sparkle">✨</span>
            <h3>Gemini AI Configuration</h3>
          </div>
          <button type="button" class="modal-close-btn" id="closeAiModalBtn">×</button>
        </div>
        <div class="modal-body">
          <div class="modal-env-row">
            <label class="env-toggle-label">
              <input type="checkbox" id="geminiUseEnv" />
              <span>Use <code>GEMINI_API_KEY</code> & <code>GEMINI_MODEL</code> from .env</span>
            </label>
          </div>

          <div class="modal-form-group">
            <label for="geminiApiKey">Gemini API Key</label>
            <div class="api-key-input-box">
              <input type="password" id="geminiApiKey" placeholder="Enter Gemini API key (AIzaSy...)" autocomplete="off"
                spellcheck="false" />
              <button type="button" id="toggleApiKeyBtn" class="btn-toggle-eye" title="Show / Hide Key">
                <svg class="eye-icon" viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2"
                  fill="none" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
              </button>
            </div>
          </div>

          <div class="modal-form-group">
            <div class="label-with-link">
              <label for="geminiModel">AI Model</label>
              <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer"
                class="ai-studio-link">Get Free Key at Google AI Studio ↗</a>
            </div>
            <input type="text" id="geminiModel" placeholder="gemini-2.5-flash" autocomplete="off" spellcheck="false" />
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn-modal-done" id="saveAiModalBtn">Save & Close</button>
        </div>
      </div>
    </div>
  `;
}
