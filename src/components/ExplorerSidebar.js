export function renderExplorerSidebar() {
  return `
    <aside class="explorer-sidebar">
      <!-- Top: Connection Config Section -->
      <div class="sidebar-conn-section">
        <div class="box-header">
          <span class="box-title">Connection</span>
          <label class="env-toggle-label" title="Use configuration from .env file">
            <input type="checkbox" id="useEnv" />
            <span>Use .env</span>
          </label>
        </div>

        <form id="connectForm" class="connection-form">
          <div class="form-row-driver">
            <select id="driver" class="select-driver">
              <option value="postgres">PostgreSQL</option>
              <option value="mysql">MySQL</option>
              <option value="mongo">MongoDB</option>
            </select>
          </div>

          <div id="connectionFormFields" class="connection-fields-grid">
            <div id="sqlFields" class="sql-fields-wrap">
              <div class="field-item">
                <label>Host</label>
                <input type="text" id="host" placeholder="127.0.0.1" />
              </div>
              <div class="field-item">
                <label>Port</label>
                <input type="text" id="port" placeholder="5432" inputmode="numeric" />
              </div>
              <div class="field-item full">
                <label>Database</label>
                <input type="text" id="database" placeholder="e.g. mydb" />
              </div>
              <div class="field-item">
                <label>User</label>
                <input type="text" id="user" placeholder="user" />
              </div>
              <div class="field-item">
                <label>Password</label>
                <input type="password" id="password" placeholder="••••••••" />
              </div>
            </div>

            <div id="mongoFields" class="mongo-fields-wrap" hidden>
              <div class="field-item full">
                <label>MongoDB URI</label>
                <input type="text" id="mongoUri" placeholder="mongodb://localhost:27017/mydb" />
              </div>
            </div>
          </div>

          <button type="submit" id="connectBtn" class="btn-connect">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
            Connect
          </button>
        </form>
        <div id="connectError" class="alert-banner error" hidden></div>
        <div id="connectSuccess" class="alert-banner success" hidden></div>
      </div>

      <!-- Divider Line -->
      <div class="sidebar-divider"></div>

      <!-- Bottom: Tables Section (Only this part is scrollable) -->
      <div class="sidebar-tables-section" id="tablesPanel">
        <div class="tables-box-header">
          <div class="tables-title-row">
            <span class="box-title">Tables</span>
            <span class="tables-count-badge" id="tablesCountBadge">0</span>
          </div>
          <div class="table-quick-actions">
            <button type="button" class="btn-pill-action" id="selectAll">All</button>
            <button type="button" class="btn-pill-action" id="selectNone">None</button>
            <button type="button" id="fetchDdlBtn" class="btn-pill-action accent"
              title="Reload Selected DDL">Refresh</button>
          </div>
        </div>

        <div class="table-search-wrap">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"
            class="search-icon">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="text" id="tableFilterInput" placeholder="Filter tables..." autocomplete="off" />
        </div>

        <div id="tablesList" class="tables-scroll-list">
          <div class="tables-empty-hint" id="tablesEmptyHint">Connect to database to list tables</div>
        </div>
      </div>
    </aside>
  `;
}
