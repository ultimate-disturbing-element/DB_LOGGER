export function renderCompareView() {
  return `
    <section id="viewCompare" class="studio-view" hidden>
      <div class="compare-studio-wrap">
        <div class="compare-control-bar">
          <div class="compare-control-left">
            <span class="compare-page-title">Schema & Data Diff</span>
            <span class="compare-page-subtitle">Compare two live databases, two SQL dump files, or database against SQL file.</span>
          </div>
          <div class="compare-control-right">
            <div class="driver-select-wrap" id="compareDriverRow">
              <label>Driver:</label>
              <select id="compareDriver" class="select-compare-driver">
                <option value="mysql">MySQL</option>
                <option value="postgres">PostgreSQL</option>
                <option value="mongo">MongoDB</option>
              </select>
            </div>
            <div class="limit-select-wrap">
              <label>Row limit:</label>
              <input type="number" id="compareRowLimit" value="1000" min="0" max="5000" />
            </div>
            <button type="button" id="compareBtn" class="btn-primary-compare">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
              </svg>
              Run Comparison
            </button>
          </div>
        </div>

        <div class="compare-cards-grid" id="compareForm" data-driver="mysql">
          <!-- Source 1 Card -->
          <div class="compare-source-card" id="compareBlock1">
            <div class="card-top-header">
              <span class="card-title">Source 1</span>
              <div class="segmented-pill">
                <button type="button" class="seg-btn active" id="compare1TypeDb">Database</button>
                <button type="button" class="seg-btn" id="compare1TypeFile">SQL File</button>
              </div>
            </div>

            <!-- Source 1 DB Mode -->
            <div id="compare1DbContainer" class="source-db-wrap">
              <div class="env-row">
                <select id="compare1Env" class="select-env">
                  <option value="Local">Local</option>
                  <option value="Staging" selected>Staging</option>
                  <option value="UAT">UAT</option>
                  <option value="Prod">Prod</option>
                </select>
                <label class="env-toggle-label"><input type="checkbox" id="compare1UseEnv" /> Use .env</label>
              </div>
              <div id="compare1Fields" class="connection-fields-grid">
                <div class="field-item">
                  <label>Host</label>
                  <input type="text" id="compare1Host" placeholder="127.0.0.1" />
                </div>
                <div class="field-item">
                  <label>Port</label>
                  <input type="text" id="compare1Port" placeholder="3306" />
                </div>
                <div class="field-item full">
                  <label>Database</label>
                  <input type="text" id="compare1Database" placeholder="db_name" />
                </div>
                <div class="field-item">
                  <label>User</label>
                  <input type="text" id="compare1User" />
                </div>
                <div class="field-item">
                  <label>Password</label>
                  <input type="password" id="compare1Password" />
                </div>
              </div>
              <label id="compare1MongoLabel" class="fullwidth compare-mongo-uri-field" hidden>
                MongoDB URI <input type="text" id="compare1MongoUri" placeholder="mongodb://..." />
              </label>
            </div>

            <!-- Source 1 File Mode -->
            <div id="compare1FileContainer" class="source-file-wrap" hidden>
              <input type="file" id="compare1FileInput" class="visually-hidden" accept=".sql,.txt,.dump,.dmp,.psql,text/*,application/sql,*" />
              <div class="file-drop-card" id="compare1DropArea">
                <div class="file-drop-icon">
                  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                    <line x1="12" y1="18" x2="12" y2="12"></line>
                    <line x1="9" y1="15" x2="12" y2="12"></line>
                    <line x1="15" y1="15" x2="12" y2="12"></line>
                  </svg>
                </div>
                <div class="file-drop-meta">
                  <span class="file-main-text">Drag & drop .sql file or <label for="compare1FileInput" class="btn-inline-browse" id="compare1BrowseBtn">Browse</label></span>
                  <span class="file-sub-text">Extracts tables, DDL & INSERT statements</span>
                </div>
              </div>
              <div id="compare1FileBadge" class="file-loaded-badge" hidden>
                <div class="badge-icon">📄</div>
                <div class="badge-text">
                  <span class="badge-filename" id="compare1FileName">schema.sql</span>
                  <span class="badge-meta" id="compare1FileMeta">0 KB</span>
                </div>
                <button type="button" class="btn-badge-remove" id="compare1ClearFileBtn" title="Remove file">×</button>
              </div>
              <div id="compare1FileSummary" class="file-tables-summary" hidden>
                <div class="file-summary-header">
                  <span class="file-summary-title">Detected Tables & Records</span>
                </div>
                <div class="file-tables-chips" id="compare1TableChips"></div>
              </div>
            </div>
          </div>

          <!-- Source 2 Card -->
          <div class="compare-source-card" id="compareBlock2">
            <div class="card-top-header">
              <span class="card-title">Source 2</span>
              <div class="segmented-pill">
                <button type="button" class="seg-btn active" id="compare2TypeDb">Database</button>
                <button type="button" class="seg-btn" id="compare2TypeFile">SQL File</button>
              </div>
            </div>

            <!-- Source 2 DB Mode -->
            <div id="compare2DbContainer" class="source-db-wrap">
              <div class="env-row">
                <select id="compare2Env" class="select-env">
                  <option value="Local">Local</option>
                  <option value="Staging">Staging</option>
                  <option value="UAT">UAT</option>
                  <option value="Prod" selected>Prod</option>
                </select>
                <label class="env-toggle-label"><input type="checkbox" id="compare2UseEnv" /> Use .env</label>
              </div>
              <div id="compare2Fields" class="connection-fields-grid">
                <div class="field-item">
                  <label>Host</label>
                  <input type="text" id="compare2Host" placeholder="127.0.0.1" />
                </div>
                <div class="field-item">
                  <label>Port</label>
                  <input type="text" id="compare2Port" placeholder="3306" />
                </div>
                <div class="field-item full">
                  <label>Database</label>
                  <input type="text" id="compare2Database" placeholder="db_name" />
                </div>
                <div class="field-item">
                  <label>User</label>
                  <input type="text" id="compare2User" />
                </div>
                <div class="field-item">
                  <label>Password</label>
                  <input type="password" id="compare2Password" />
                </div>
              </div>
              <label id="compare2MongoLabel" class="fullwidth compare-mongo-uri-field" hidden>
                MongoDB URI <input type="text" id="compare2MongoUri" placeholder="mongodb://..." />
              </label>
            </div>

            <!-- Source 2 File Mode -->
            <div id="compare2FileContainer" class="source-file-wrap" hidden>
              <input type="file" id="compare2FileInput" class="visually-hidden" accept=".sql,.txt,.dump,.dmp,.psql,text/*,application/sql,*" />
              <div class="file-drop-card" id="compare2DropArea">
                <div class="file-drop-icon">
                  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                    <line x1="12" y1="18" x2="12" y2="12"></line>
                    <line x1="9" y1="15" x2="12" y2="12"></line>
                    <line x1="15" y1="15" x2="12" y2="12"></line>
                  </svg>
                </div>
                <div class="file-drop-meta">
                  <span class="file-main-text">Drag & drop .sql file or <label for="compare2FileInput" class="btn-inline-browse" id="compare2BrowseBtn">Browse</label></span>
                  <span class="file-sub-text">Extracts tables, DDL & INSERT statements</span>
                </div>
              </div>
              <div id="compare2FileBadge" class="file-loaded-badge" hidden>
                <div class="badge-icon">📄</div>
                <div class="badge-text">
                  <span class="badge-filename" id="compare2FileName">schema.sql</span>
                  <span class="badge-meta" id="compare2FileMeta">0 KB</span>
                </div>
                <button type="button" class="btn-badge-remove" id="compare2ClearFileBtn" title="Remove file">×</button>
              </div>
              <div id="compare2FileSummary" class="file-tables-summary" hidden>
                <div class="file-summary-header">
                  <span class="file-summary-title">Detected Tables & Records</span>
                </div>
                <div class="file-tables-chips" id="compare2TableChips"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Compare Result Area -->
        <div id="compareResultStage" class="compare-result-stage" hidden>
          <div id="compareResultContainer"></div>
        </div>
      </div>
    </section>
  `;
}
