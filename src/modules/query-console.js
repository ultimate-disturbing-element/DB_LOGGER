import { API } from './config.js';
import { setStageMode } from './stage.js';
import { getActiveConnection } from './explorer.js';

let queryInput = null;
let runQueryBtn = null;
let queryError = null;
let stageQueryMeta = null;
let queryResultViewport = null;

export async function executeQuery() {
  if (!queryInput) queryInput = document.getElementById('queryInput');
  if (!runQueryBtn) runQueryBtn = document.getElementById('runQueryBtn');
  if (!queryError) queryError = document.getElementById('queryError');
  if (!stageQueryMeta) stageQueryMeta = document.getElementById('stageQueryMeta');
  if (!queryResultViewport) queryResultViewport = document.getElementById('queryResultViewport');

  const query = queryInput?.value.trim();
  if (!query) return;
  if (queryError) queryError.hidden = true;
  setStageMode('query');
  if (runQueryBtn) {
    runQueryBtn.disabled = true;
    runQueryBtn.textContent = 'Running…';
  }
  if (stageQueryMeta) stageQueryMeta.textContent = 'Executing query…';
  if (queryResultViewport) {
    queryResultViewport.innerHTML = '<div class="query-placeholder-state">Executing query on database…</div>';
  }

  try {
    const conn = getActiveConnection();
    const res = await fetch(`${API}/api/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...conn, sql: query, query }),
    });
    const data = await res.json();
    if (!data.ok) {
      const errMsg = data.error || 'Query failed';
      if (queryError) {
        queryError.textContent = errMsg;
        queryError.hidden = false;
      }
      if (stageQueryMeta) stageQueryMeta.textContent = 'Error executing query';
      if (queryResultViewport) {
        queryResultViewport.innerHTML = `<div class="query-placeholder-state" style="color: var(--error);">${errMsg}</div>`;
      }
      return;
    }

    const rows = data.rows || [];
    if (stageQueryMeta) {
      stageQueryMeta.textContent = `Returned ${rows.length} ${rows.length === 1 ? 'row' : 'rows'}`;
    }

    if (rows.length === 0) {
      if (queryResultViewport) {
        queryResultViewport.innerHTML =
          '<div class="query-placeholder-state">Query executed successfully. 0 rows returned.</div>';
      }
      return;
    }

    // Build tabular grid
    const cols = Object.keys(rows[0]);
    let tableHtml = '<table class="query-result-table"><thead><tr>';
    cols.forEach((c) => {
      tableHtml += `<th>${c}</th>`;
    });
    tableHtml += '</tr></thead><tbody>';

    rows.forEach((r) => {
      tableHtml += '<tr>';
      cols.forEach((c) => {
        const val = r[c];
        const valStr =
          typeof val === 'object' && val !== null ? JSON.stringify(val) : String(val ?? '');
        tableHtml += `<td>${valStr}</td>`;
      });
      tableHtml += '</tr>';
    });
    tableHtml += '</tbody></table>';

    if (queryResultViewport) queryResultViewport.innerHTML = tableHtml;
  } catch (err) {
    const errMsg = err.message || 'Network error';
    if (queryError) {
      queryError.textContent = errMsg;
      queryError.hidden = false;
    }
    if (stageQueryMeta) stageQueryMeta.textContent = 'Query failed';
  } finally {
    if (runQueryBtn) {
      runQueryBtn.disabled = false;
      runQueryBtn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg> Execute Query <kbd>⌘↵</kbd>`;
    }
  }
}

export function initQueryConsole() {
  queryInput = document.getElementById('queryInput');
  runQueryBtn = document.getElementById('runQueryBtn');
  queryError = document.getElementById('queryError');
  stageQueryMeta = document.getElementById('stageQueryMeta');
  queryResultViewport = document.getElementById('queryResultViewport');

  if (runQueryBtn) runQueryBtn.addEventListener('click', executeQuery);
  if (queryInput) {
    queryInput.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        executeQuery();
      }
    });
  }
}
