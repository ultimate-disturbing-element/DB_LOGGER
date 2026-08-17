export function renderRightDock() {
  return `
    <aside class="dock-sidebar right">
      <div class="dock-tabs">
        <button type="button" class="dock-tab active" id="dockTabAi" data-dock="ai">
          <span class="ai-sparkle">✨</span> Ask Gemini
        </button>
        <button type="button" class="dock-tab" id="dockTabQuery" data-dock="query">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
            <polygon points="5 3 19 12 5 21 5 3" />
          </svg> Query Console
        </button>
      </div>

      <!-- DOCK PANE 1: ASK GEMINI CONTROLLER -->
      <div id="dockPaneAi" class="dock-pane active">
        <div class="dock-pane-header">
          <h4>Gemini AI Assistant</h4>
          <p class="dock-pane-subtitle">Generate queries, optimizations, or analyze tables. Results display in the center canvas.</p>
        </div>

        <div class="dock-ai-body">
          <div class="ai-chips-label">Quick Prompts:</div>
          <div class="ai-chips-grid">
            <button type="button" class="ai-chip"
              data-prompt="Suggest optimal indexes for these tables to improve read/write performance.">⚡
              Indexes</button>
            <button type="button" class="ai-chip"
              data-prompt="Explain relationships, foreign keys, and entity hierarchy across these tables.">🔗
              Relations</button>
            <button type="button" class="ai-chip"
              data-prompt="Generate common JOIN queries and analytical SQL for these tables.">📝 Sample SQL</button>
            <button type="button" class="ai-chip"
              data-prompt="Review schema for normalization, missing constraints, or naming inconsistencies.">🔍
              Review</button>
          </div>

          <div class="ai-prompt-box">
            <label for="promptInput">Your Prompt</label>
            <textarea id="promptInput" rows="4"
              placeholder="Ask Gemini about selected tables (e.g. 'Generate an index optimization script', 'Write a complex migration query')..."
              autocomplete="off"></textarea>
            <button type="button" id="askGeminiBtn" class="btn-ask-gemini-full" title="Send Prompt (Enter)">
              <span>✨ Ask Gemini AI</span>
              <kbd class="shortcut-kbd">↵</kbd>
            </button>
          </div>
          <div id="geminiError" class="alert-banner error" hidden></div>
        </div>
      </div>

      <!-- DOCK PANE 2: QUERY CONSOLE CONTROLLER -->
      <div id="dockPaneQuery" class="dock-pane" hidden>
        <div class="dock-pane-header">
          <h4>Query Console</h4>
          <p class="dock-pane-subtitle">Write SQL or MongoDB JSON queries. Results render in the center canvas table.</p>
        </div>

        <div class="dock-query-body">
          <div class="query-editor-label-row">
            <span class="dock-sub-title">Query Editor</span>
            <span class="query-shortcut-tip">⌘↵ to Run</span>
          </div>
          <textarea id="queryInput" rows="6"
            placeholder="SELECT * FROM users LIMIT 25;&#10;&#10;-- Or MongoDB query format:&#10;-- { &quot;collection&quot;: &quot;users&quot;, &quot;filter&quot;: {}, &quot;limit&quot;: 25 }"></textarea>
          <button type="button" id="runQueryBtn" class="btn-run-query-full">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Execute Query <kbd>⌘↵</kbd>
          </button>
          <div id="queryError" class="alert-banner error" hidden></div>
        </div>
      </div>
    </aside>
  `;
}
