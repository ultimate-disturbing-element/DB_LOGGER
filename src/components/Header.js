export function renderHeader() {
  return `
    <header class="studio-header">
      <div class="header-left">
        <div class="brand-badge">
          <img src="/logo.png" alt="DB Logger" class="brand-logo" />
        </div>
        <nav class="nav-tabs">
          <button type="button" class="nav-tab active" data-view="schema" id="navTabSchema">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 6h16M4 12h16M4 18h7" />
            </svg>
            Studio & Schema
          </button>
          <button type="button" class="nav-tab" data-view="compare" id="navTabCompare">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
            </svg>
            Compare & Diff
          </button>
        </nav>
      </div>

      <div class="header-right">
        <button type="button" class="status-pill-btn" id="activeConnStatusBtn" title="Database Connection Status">
          <span class="status-dot disconnected" id="connStatusDot"></span>
          <span class="status-text" id="connStatusText">Not Connected</span>
        </button>

        <button type="button" class="ai-settings-btn" id="openAiSettingsBtn" title="Configure Gemini AI Settings">
          <span class="ai-sparkle">✨</span>
          <span class="ai-btn-label" id="headerAiLabel">Set Gemini Key</span>
          <span class="ai-model-tag" id="headerAiModelTag"></span>
        </button>
      </div>
    </header>
  `;
}
