export function renderStageCanvas() {
  return `
    <main class="explorer-stage">
      <!-- Stage Toolbar -->
      <div class="stage-toolbar">
        <div class="stage-mode-tabs">
          <button type="button" class="stage-tab active" id="stageTabDdl" data-stage="ddl">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
            </svg>
            Schema (DDL)
          </button>
          <button type="button" class="stage-tab" id="showIndexesBtn" data-stage="indexes">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 9h16M4 15h16M10 3L8 21M16 3l-2 18" />
            </svg>
            Indexes & Keys
          </button>
          <button type="button" class="stage-tab" id="showDiagramBtn" data-stage="diagram">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="7" height="7"></rect>
              <rect x="14" y="3" width="7" height="7"></rect>
              <rect x="14" y="14" width="7" height="7"></rect>
              <rect x="3" y="14" width="7" height="7"></rect>
            </svg>
            ER Diagram
          </button>
          <button type="button" class="stage-tab" id="stageTabAi" data-stage="ai">
            <span class="ai-sparkle">✨</span>
            AI Insights
          </button>
          <button type="button" class="stage-tab" id="stageTabQuery" data-stage="query">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Query Results
          </button>
        </div>

        <div class="stage-actions">
          <button type="button" class="btn-stage-action" id="copyStageContentBtn" title="Copy Content">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
            Copy
          </button>
        </div>
      </div>

      <!-- Stage Content Viewport -->
      <div class="stage-viewport">
        <!-- DDL / Indexes / ER Diagram / AI Viewport -->
        <div id="geminiResult" class="gemini-result-wrapper">
          <div id="geminiResultContent" class="gemini-result-content placeholder">
            Connect to a database and select tables on the left to inspect schema & relationships.
          </div>
        </div>

        <!-- Query Results Viewport -->
        <div id="stageQueryResultWrap" class="stage-query-result-wrap" hidden>
          <div class="stage-query-meta-bar">
            <span id="stageQueryMeta" class="query-meta-text">No query executed yet.</span>
          </div>
          <div id="queryResultViewport" class="query-result-viewport">
            <div class="query-placeholder-state">Execute a query from the right panel to view tabular results here.
            </div>
          </div>
        </div>
      </div>
    </main>
  `;
}
