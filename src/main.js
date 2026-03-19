const API = ''; // Vite proxies /api to backend (see vite.config.js)

let connection = null; // { driver, useEnv, ...rest }
let lastDdl = '';

const connectForm = document.getElementById('connectForm');
const connectError = document.getElementById('connectError');
const connectSuccess = document.getElementById('connectSuccess');
const tablesPanel = document.getElementById('tablesPanel');
const tablesList = document.getElementById('tablesList');
const selectAllBtn = document.getElementById('selectAll');
const selectNoneBtn = document.getElementById('selectNone');
const fetchDdlBtn = document.getElementById('fetchDdlBtn');
const showIndexesBtn = document.getElementById('showIndexesBtn');
const showDiagramBtn = document.getElementById('showDiagramBtn');
const promptInput = document.getElementById('promptInput');
const askGeminiBtn = document.getElementById('askGeminiBtn');
const geminiError = document.getElementById('geminiError');
const geminiResult = document.getElementById('geminiResult');
const geminiResultContent = document.getElementById('geminiResultContent');
const driverSelect = document.getElementById('driver');
const useEnvCheck = document.getElementById('useEnv');
const connectionFormFields = document.getElementById('connectionFormFields');
const sqlFields = document.getElementById('sqlFields');
const mongoFields = document.getElementById('mongoFields');
const queryInput = document.getElementById('queryInput');
const runQueryBtn = document.getElementById('runQueryBtn');
const queryError = document.getElementById('queryError');

function getDriver() {
  return document.getElementById('driver').value;
}

function getConnection() {
  const driver = getDriver();
  const useEnv = document.getElementById('useEnv').checked;
  const payload = { driver, useEnv };
  if (useEnv) return payload;
  if (driver === 'mongo') {
    payload.uri = document.getElementById('mongoUri').value.trim();
    return payload;
  }
  const portDefault = driver === 'mysql' ? '3306' : '5432';
  payload.host = document.getElementById('host').value.trim() || '127.0.0.1';
  payload.port = document.getElementById('port').value.trim() || portDefault;
  payload.database = document.getElementById('database').value.trim();
  payload.user = document.getElementById('user').value.trim();
  payload.password = document.getElementById('password').value;
  return payload;
}

const portInput = document.getElementById('port');
const hostInput = document.getElementById('host');
const databaseInput = document.getElementById('database');
const userInput = document.getElementById('user');
const passwordInput = document.getElementById('password');
const mongoUriInput = document.getElementById('mongoUri');

const MASK = '***';
let savedFormValues = null;

function updateConnectionFormVisibility() {
  const driver = getDriver();
  const useEnv = useEnvCheck.checked;

  if (useEnv) {
    // Save current values before masking (only if not already masked)
    if (hostInput.value !== MASK) {
      savedFormValues = {
        host: hostInput.value,
        port: portInput.value,
        database: databaseInput.value,
        user: userInput.value,
        password: passwordInput.value,
        mongoUri: mongoUriInput.value,
      };
    }
    hostInput.value = MASK;
    portInput.value = MASK;
    databaseInput.value = MASK;
    userInput.value = MASK;
    passwordInput.value = MASK;
    mongoUriInput.value = MASK;
    hostInput.disabled = true;
    portInput.disabled = true;
    databaseInput.disabled = true;
    userInput.disabled = true;
    passwordInput.disabled = true;
    mongoUriInput.disabled = true;
  } else {
    hostInput.disabled = false;
    portInput.disabled = false;
    databaseInput.disabled = false;
    userInput.disabled = false;
    passwordInput.disabled = false;
    mongoUriInput.disabled = false;
    if (savedFormValues) {
      hostInput.value = savedFormValues.host;
      portInput.value = savedFormValues.port;
      databaseInput.value = savedFormValues.database;
      userInput.value = savedFormValues.user;
      passwordInput.value = savedFormValues.password;
      mongoUriInput.value = savedFormValues.mongoUri;
      savedFormValues = null;
    }
    if (driver === 'mysql') portInput.value = '3306';
    else if (driver === 'postgres') portInput.value = '5432';
  }

  connectionFormFields.hidden = false;
  sqlFields.hidden = driver === 'mongo';
  mongoFields.hidden = driver !== 'mongo';
}

driverSelect.addEventListener('change', updateConnectionFormVisibility);
useEnvCheck.addEventListener('change', updateConnectionFormVisibility);
// Set port when page loads (e.g. 5432 for Postgres) and sync env mask
updateConnectionFormVisibility();

document.querySelectorAll('.sidebar.left .sidebar-tabs .tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    const name = tab.dataset.tab;
    document.querySelectorAll('.sidebar.left .sidebar-tabs .tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.sidebar.left .tab-content').forEach((c) => c.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(name === 'normal' ? 'tabNormal' : 'tabCompare').classList.add('active');
    if (name === 'compare') {
      updateCompareFormVisibility();
      updateCompareUseEnvVisibility();
    }
  });
});

document.querySelectorAll('.sidebar.right .tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    const name = tab.dataset.rightTab;
    document.querySelectorAll('.sidebar.right .tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.sidebar.right .tab-content').forEach((c) => c.classList.remove('active'));
    tab.classList.add('active');
    const contentId = name === 'prompt' ? 'rightTabPrompt' : 'rightTabQuery';
    document.getElementById(contentId).classList.add('active');
  });
});

if (window.mermaid) {
  window.mermaid.initialize({
    startOnLoad: false,
    theme: 'dark',
    er: { useMaxWidth: true },
  });
}

function show(el, show = true) {
  el.hidden = !show;
}
function setText(el, text) {
  el.textContent = text;
}

function setCenterPlaceholder(text) {
  geminiResultContent.textContent = text;
  geminiResultContent.classList.add('placeholder');
  geminiResultContent.classList.remove('diagram-container');
}
function setCenterResponse(text) {
  geminiResultContent.textContent = text;
  geminiResultContent.classList.remove('placeholder');
  geminiResultContent.classList.remove('diagram-container');
}
function setCenterHtml(html) {
  geminiResultContent.innerHTML = html;
  geminiResultContent.classList.remove('placeholder');
}

connectForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  show(connectError, false);
  show(connectSuccess, false);
  connection = getConnection();
  if (!connection.useEnv) {
    if (connection.driver === 'mongo' && !connection.uri) {
      setText(connectError, 'Enter MongoDB URI or check "Use connection from .env"');
      show(connectError, true);
      return;
    }
    if (connection.driver !== 'mongo' && (!connection.database || !connection.user)) {
      setText(connectError, 'Database and User are required');
      show(connectError, true);
      return;
    }
  }
  try {
    const res = await fetch(`${API}/api/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(connection),
    });
    const data = await res.json();
    if (!data.ok) {
      setText(connectError, data.error || 'Connection failed');
      show(connectError, true);
      return;
    }
    show(connectSuccess, true);
    setText(connectSuccess, `Found ${data.tables.length} table(s).`);
    renderTables(data.tables);
    show(tablesPanel, true);
    lastDdl = '';
    setCenterPlaceholder('Select tables, view DDL, then ask Gemini. Response appears here.');
  } catch (err) {
    setText(connectError, err.message || 'Network error');
    show(connectError, true);
  }
});

function renderTables(tables) {
  tablesList.innerHTML = '';
  tables.forEach((t) => {
    const label = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.dataset.fullName = t.fullName;
    label.appendChild(cb);
    label.appendChild(document.createTextNode(t.fullName));
    tablesList.appendChild(label);
  });
}

function getSelectedTableNames() {
  return Array.from(document.querySelectorAll('#tablesList input:checked'))
    .map((el) => el.dataset.fullName)
    .filter(Boolean);
}

selectAllBtn.addEventListener('click', () => {
  tablesList.querySelectorAll('input[type="checkbox"]').forEach((cb) => (cb.checked = true));
});

selectNoneBtn.addEventListener('click', () => {
  tablesList.querySelectorAll('input[type="checkbox"]').forEach((cb) => (cb.checked = false));
});

showIndexesBtn.addEventListener('click', async () => {
  const selected = getSelectedTableNames();
  if (!selected.length) {
    alert('Select at least one table.');
    return;
  }
  if (!connection) {
    alert('Connect to the database first.');
    return;
  }
  showIndexesBtn.disabled = true;
  setCenterResponse('Loading…');
  try {
    const res = await fetch(`${API}/api/indexes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...connection, tableNames: selected }),
    });
    const data = await res.json();
    if (!data.ok) {
      setCenterResponse(data.error || 'Failed to fetch indexes');
      return;
    }
    const lines = [];
    for (const t of data.indexes) {
      lines.push(`\n=== ${t.table} ===`);
      if (t.indexes.length === 0) lines.push('  (no indexes)');
      else t.indexes.forEach((idx) => lines.push(`  • ${idx.name}: ${idx.definition}`));
    }
    setCenterResponse(lines.join('\n').trim() || '(no indexes)');
  } catch (err) {
    setCenterResponse(err.message || 'Network error');
  } finally {
    showIndexesBtn.disabled = false;
  }
});

showDiagramBtn.addEventListener('click', async () => {
  const selected = getSelectedTableNames();
  if (!selected.length) {
    alert('Select at least one table.');
    return;
  }
  if (!connection) {
    alert('Connect to the database first.');
    return;
  }
  showDiagramBtn.disabled = true;
  setCenterResponse('Loading…');
  try {
    const res = await fetch(`${API}/api/relationships`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...connection, tableNames: selected }),
    });
    const data = await res.json();
    if (!data.ok) {
      setCenterResponse(data.error || 'Failed to fetch relationships');
      return;
    }
    const rels = data.relationships || [];
    if (rels.length === 0) {
      const msg = connection.driver === 'mongo'
        ? 'No foreign key relationships found.\n(MongoDB does not enforce FKs.)'
        : 'No foreign key relationships found between the selected tables.';
      setCenterResponse(msg);
      return;
    }
    const safe = (s) => String(s).replace(/[."\s]/g, '_').replace(/^$/, 'table');
    let mermaidCode = 'erDiagram\n';
    for (const r of rels) {
      const from = safe(r.fromTable);
      const to = safe(r.toTable);
      const label = `${r.fromColumn} -> ${r.toColumn}`;
      mermaidCode += `  ${from} }o--|| ${to} : "${label}"\n`;
    }
    geminiResultContent.classList.add('diagram-container');
    geminiResultContent.innerHTML = '<div class="mermaid">' + mermaidCode + '</div>';
    if (window.mermaid) {
      try {
        await window.mermaid.run({ querySelector: '.mermaid', suppressErrors: true });
      } catch (e) {
        setCenterResponse('Diagram error: ' + e.message + '\n\n' + mermaidCode);
      }
    } else {
      setCenterResponse('Mermaid not loaded. Raw:\n\n' + mermaidCode);
    }
  } catch (err) {
    setCenterResponse(err.message || 'Network error');
  } finally {
    showDiagramBtn.disabled = false;
  }
});

fetchDdlBtn.addEventListener('click', async () => {
  const selected = getSelectedTableNames();
  if (!selected.length) {
    alert('Select at least one table.');
    return;
  }
  if (!connection) {
    alert('Connect to the database first.');
    return;
  }
  fetchDdlBtn.disabled = true;
  try {
    const res = await fetch(`${API}/api/ddl`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...connection,
        tableNames: selected,
      }),
    });
    const data = await res.json();
    if (!data.ok) {
      alert(data.error || 'Failed to fetch DDL');
      return;
    }
    lastDdl = data.ddl;
    const ddlText = data.ddl || '(empty)';
    setCenterResponse(ddlText);
  } catch (err) {
    alert(err.message || 'Network error');
  } finally {
    fetchDdlBtn.disabled = false;
  }
});

askGeminiBtn.addEventListener('click', async () => {
  const prompt = promptInput.value.trim();
  if (!prompt) {
    alert('Enter a prompt.');
    return;
  }
  if (!lastDdl) {
    alert('Select tables and click "View DDL for selected" first. Gemini only receives the DDL (no data).');
    return;
  }
  show(geminiError, false);
  setCenterResponse('Loading…');
  askGeminiBtn.disabled = true;
  try {
    const res = await fetch(`${API}/api/gemini`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, ddl: lastDdl }),
    });
    const data = await res.json();
    if (!data.ok) {
      setCenterPlaceholder('');
      setText(geminiError, data.error || 'Gemini request failed');
      show(geminiError, true);
      return;
    }
    setCenterResponse(data.result);
    show(geminiError, false);
  } catch (err) {
    setCenterPlaceholder('');
    setText(geminiError, err.message || 'Network error');
    show(geminiError, true);
  } finally {
    askGeminiBtn.disabled = false;
  }
});

function renderQueryTable(columns, rows) {
  if (!columns.length) return '<p class="query-meta">No columns returned.</p>';
  let html = '<div class="query-result-wrap"><table class="query-result-table"><thead><tr>';
  columns.forEach((col) => {
    html += `<th>${escapeHtml(String(col))}</th>`;
  });
  html += '</tr></thead><tbody>';
  rows.forEach((row) => {
    html += '<tr>';
    columns.forEach((col) => {
      const val = row[col] != null ? String(row[col]) : '';
      html += `<td>${escapeHtml(val)}</td>`;
    });
    html += '</tr>';
  });
  html += '</tbody></table></div>';
  html += `<p class="query-meta">${rows.length} row(s)</p>`;
  return html;
}

function renderQueryDocuments(documents) {
  if (!documents.length) return '<p class="query-meta">No documents returned.</p>';
  let html = '<div class="query-doc-list">';
  documents.forEach((doc, i) => {
    const str = JSON.stringify(doc, null, 2);
    html += `<details class="query-doc-item"><summary>Document ${i + 1}</summary><pre class="query-doc-json">${escapeHtml(str)}</pre></details>`;
  });
  html += '</div>';
  html += `<p class="query-meta">${documents.length} document(s)</p>`;
  return html;
}

function escapeHtml(s) {
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}

function getQueryText() {
  const ta = queryInput;
  const start = ta.selectionStart;
  const end = ta.selectionEnd;
  if (start !== end) {
    const selected = ta.value.slice(start, end).trim();
    if (selected) return selected;
  }
  return queryInput.value.trim();
}

async function runQueryWithText(raw) {
  if (!connection) {
    alert('Connect to the database first.');
    return;
  }
  const driver = connection.driver;
  if (!raw) {
    alert('Enter a query (or select text and use Cmd+Enter).');
    return;
  }
  show(queryError, false);
  runQueryBtn.disabled = true;
  setCenterPlaceholder('Running…');
  geminiResultContent.classList.remove('placeholder');
  try {
    let payload = { ...connection };
    if (driver === 'mongo') {
      let query;
      try {
        query = JSON.parse(raw);
      } catch (e) {
        setText(queryError, 'Invalid JSON. Use e.g. {"collection":"users","filter":{},"limit":50}');
        show(queryError, true);
        return;
      }
      payload.query = query;
    } else {
      payload.sql = raw;
    }
    const res = await fetch(`${API}/api/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!data.ok) {
      setText(queryError, data.error || 'Query failed');
      show(queryError, true);
      setCenterPlaceholder(data.error || 'Query failed');
      return;
    }
    if (data.columns != null && data.rows) {
      geminiResultContent.innerHTML = `<h2 class="center-title">Query result</h2>${renderQueryTable(data.columns, data.rows)}`;
    } else if (data.documents) {
      geminiResultContent.innerHTML = `<h2 class="center-title">Query result</h2>${renderQueryDocuments(data.documents)}`;
    } else {
      setCenterResponse('No data returned.');
    }
  } catch (err) {
    setText(queryError, err.message || 'Network error');
    show(queryError, true);
    setCenterPlaceholder(err.message || 'Network error');
  } finally {
    runQueryBtn.disabled = false;
  }
}

runQueryBtn.addEventListener('click', () => runQueryWithText(getQueryText()));

promptInput.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
    e.preventDefault();
    askGeminiBtn.click();
  }
});

queryInput.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
    e.preventDefault();
    runQueryWithText(getQueryText());
  }
});

function getCompareConn(side) {
  const n = side === 1 ? '1' : '2';
  const useEnv = document.getElementById(`compare${n}UseEnv`).checked;
  const driver = document.getElementById('compareDriver').value;
  const conn = { useEnv };
  if (useEnv) return conn;
  if (driver === 'mongo') {
    const uriEl = document.getElementById(`compare${n}MongoUri`);
    conn.uri = (uriEl && uriEl.value.trim()) || '';
    return conn;
  }
  const portDefault = driver === 'mysql' ? '3306' : '5432';
  conn.host = document.getElementById(`compare${n}Host`).value.trim() || '127.0.0.1';
  conn.port = document.getElementById(`compare${n}Port`).value.trim() || portDefault;
  conn.database = document.getElementById(`compare${n}Database`).value.trim();
  conn.user = document.getElementById(`compare${n}User`).value.trim();
  conn.password = document.getElementById(`compare${n}Password`).value;
  return conn;
}

const compareDriverSelect = document.getElementById('compareDriver');
const compare1UseEnv = document.getElementById('compare1UseEnv');
const compare2UseEnv = document.getElementById('compare2UseEnv');

const COMPARE_MASK = '***';
let savedCompare1 = null;
let savedCompare2 = null;

function setCompareFieldVisibility(el, visible) {
  if (el) {
    if (visible) el.removeAttribute('hidden');
    else el.setAttribute('hidden', '');
  }
}

function updateCompareFormVisibility() {
  const driver = compareDriverSelect.value;
  const isMongo = driver === 'mongo';
  const form = document.getElementById('compareForm');
  if (form) form.setAttribute('data-driver', driver);
  setCompareFieldVisibility(document.getElementById('compare1Fields'), !isMongo);
  setCompareFieldVisibility(document.getElementById('compare2Fields'), !isMongo);
  const mongo1 = document.getElementById('compare1MongoLabel');
  const mongo2 = document.getElementById('compare2MongoLabel');
  setCompareFieldVisibility(mongo1, isMongo);
  setCompareFieldVisibility(mongo2, isMongo);
  if (mongo1) mongo1.style.display = isMongo ? '' : 'none';
  if (mongo2) mongo2.style.display = isMongo ? '' : 'none';
  const port = isMongo ? '27017' : '3306';
  const p1 = document.getElementById('compare1Port');
  const p2 = document.getElementById('compare2Port');
  if (p1 && !p1.value) p1.value = port;
  if (p2 && !p2.value) p2.value = port;
}

function getCompareInputs(side) {
  const n = side === 1 ? '1' : '2';
  return {
    host: document.getElementById(`compare${n}Host`),
    port: document.getElementById(`compare${n}Port`),
    database: document.getElementById(`compare${n}Database`),
    user: document.getElementById(`compare${n}User`),
    password: document.getElementById(`compare${n}Password`),
    mongoUri: document.getElementById(`compare${n}MongoUri`),
  };
}

function updateCompareUseEnvVisibility() {
  [1, 2].forEach((side) => {
    const useEnv = side === 1 ? compare1UseEnv.checked : compare2UseEnv.checked;
    const inputs = getCompareInputs(side);
    const inputsList = [inputs.host, inputs.port, inputs.database, inputs.user, inputs.password, inputs.mongoUri].filter(Boolean);
    if (useEnv) {
      if (side === 1 && inputs.host && inputs.host.value !== COMPARE_MASK) {
        savedCompare1 = {
          host: inputs.host.value,
          port: inputs.port?.value,
          database: inputs.database?.value,
          user: inputs.user?.value,
          password: inputs.password?.value,
          mongoUri: inputs.mongoUri?.value,
        };
      }
      if (side === 2 && inputs.host && inputs.host.value !== COMPARE_MASK) {
        savedCompare2 = {
          host: inputs.host.value,
          port: inputs.port?.value,
          database: inputs.database?.value,
          user: inputs.user?.value,
          password: inputs.password?.value,
          mongoUri: inputs.mongoUri?.value,
        };
      }
      inputsList.forEach((el) => {
        el.disabled = true;
        el.value = COMPARE_MASK;
        if (el.type === 'password') el.type = 'text';
      });
    } else {
      inputsList.forEach((el) => {
        el.disabled = false;
        if (el.id && el.id.includes('Password')) el.type = 'password';
      });
      if (side === 1 && savedCompare1) {
        if (inputs.host) inputs.host.value = savedCompare1.host;
        if (inputs.port) inputs.port.value = savedCompare1.port;
        if (inputs.database) inputs.database.value = savedCompare1.database;
        if (inputs.user) inputs.user.value = savedCompare1.user;
        if (inputs.password) inputs.password.value = savedCompare1.password;
        if (inputs.mongoUri) inputs.mongoUri.value = savedCompare1.mongoUri || '';
        savedCompare1 = null;
      }
      if (side === 2 && savedCompare2) {
        if (inputs.host) inputs.host.value = savedCompare2.host;
        if (inputs.port) inputs.port.value = savedCompare2.port;
        if (inputs.database) inputs.database.value = savedCompare2.database;
        if (inputs.user) inputs.user.value = savedCompare2.user;
        if (inputs.password) inputs.password.value = savedCompare2.password;
        if (inputs.mongoUri) inputs.mongoUri.value = savedCompare2.mongoUri || '';
        savedCompare2 = null;
      }
    }
  });
}

compareDriverSelect.addEventListener('change', () => {
  updateCompareFormVisibility();
  updateCompareUseEnvVisibility();
});
compare1UseEnv.addEventListener('change', updateCompareUseEnvVisibility);
compare2UseEnv.addEventListener('change', updateCompareUseEnvVisibility);
updateCompareFormVisibility();
updateCompareUseEnvVisibility();

document.getElementById('compareBtn').addEventListener('click', async () => {
  const driver = document.getElementById('compareDriver').value;
  const conn1 = getCompareConn(1);
  const conn2 = getCompareConn(2);
  const needDb = driver !== 'mongo';
  if (!conn1.useEnv && (needDb ? !conn1.database : !conn1.uri)) {
    alert(needDb ? 'First: set Database (or Use .env).' : 'First: set MongoDB URI (or Use .env).');
    return;
  }
  if (!conn2.useEnv && (needDb ? !conn2.database : !conn2.uri)) {
    alert(needDb ? 'Second: set Database (or Use .env).' : 'Second: set MongoDB URI (or Use .env).');
    return;
  }
  const insertRowLimit = parseInt(document.getElementById('compareRowLimit').value, 10) || 1000;
  const btn = document.getElementById('compareBtn');
  btn.disabled = true;
  setCenterResponse('Comparing…');
  geminiResultContent.classList.remove('placeholder');
  try {
    const res = await fetch(`${API}/api/compare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ driver, conn1, conn2, insertRowLimit }),
    });
    const data = await res.json();
    if (!data.ok) {
      setCenterResponse(data.error || 'Compare failed');
      return;
    }
    geminiResultContent.classList.remove('placeholder', 'diagram-container');
    geminiResultContent.classList.add('compare-result-view');
    geminiResultContent.innerHTML = '';

    // Keep for Run to DB and SQL preview
    window.__lastCompareResult = { data, conn1, conn2, driver };

    const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const selectedTables = new Map();
    function getSelectedDetails() {
      const out = [];
      selectedTables.forEach((v) => out.push(v));
      return out;
    }
    function ddlWithAutoIncrementOne(ddl) {
      if (!ddl || driver !== 'mysql') return ddl;
      return ddl.replace(/\bAUTO_INCREMENT\s*=\s*\d+/gi, 'AUTO_INCREMENT=1');
    }
    function buildPreviewSql(mode) {
      const details = getSelectedDetails();
      if (details.length === 0) return '';
      const parts = [];
      for (const { ddl, inserts } of details) {
        if (mode === 'structure') {
          parts.push(ddlWithAutoIncrementOne(ddl) || '-- (empty)');
        } else {
          parts.push(ddlWithAutoIncrementOne(ddl) || '-- (empty)');
          if (Array.isArray(inserts) && inserts.length) parts.push(inserts.join('\n'));
        }
      }
      return parts.join('\n\n');
    }

    const runBar = document.createElement('div');
    runBar.className = 'compare-run-bar';
    const runBarTitle = document.createElement('h3');
    runBarTitle.className = 'compare-run-bar-title';
    runBarTitle.textContent = 'Run to database';
    const outputOptionsWrap = document.createElement('div');
    outputOptionsWrap.className = 'compare-run-options';
    const modeStructureLabelEl = document.createElement('label');
    modeStructureLabelEl.className = 'compare-run-option';
    const modeStructure = document.createElement('input');
    modeStructure.type = 'radio';
    modeStructure.name = 'compareOutputMode';
    modeStructure.value = 'structure';
    modeStructure.checked = true;
    modeStructureLabelEl.appendChild(modeStructure);
    modeStructureLabelEl.appendChild(document.createTextNode(' Create table structure only'));
    const modeFullLabelEl = document.createElement('label');
    modeFullLabelEl.className = 'compare-run-option';
    const modeFull = document.createElement('input');
    modeFull.type = 'radio';
    modeFull.name = 'compareOutputMode';
    modeFull.value = 'full';
    modeFullLabelEl.appendChild(modeFull);
    modeFullLabelEl.appendChild(document.createTextNode(' Create + Insert'));
    outputOptionsWrap.appendChild(modeStructureLabelEl);
    outputOptionsWrap.appendChild(modeFullLabelEl);
    const previewWrap = document.createElement('div');
    previewWrap.className = 'compare-preview-wrap';
    const previewLabel = document.createElement('span');
    previewLabel.className = 'compare-run-label';
    previewLabel.textContent = 'Generated SQL';
    const previewPre = document.createElement('pre');
    previewPre.className = 'compare-preview-sql';
    previewPre.textContent = '';
    const targetWrap = document.createElement('div');
    targetWrap.className = 'compare-target-wrap';
    const targetLabel = document.createElement('span');
    targetLabel.className = 'compare-run-label';
    targetLabel.textContent = 'Target';
    const targetSelect = document.createElement('select');
    targetSelect.id = 'compareRunTarget';
    targetSelect.className = 'compare-run-select';
    targetSelect.innerHTML = '<option value="1">Connection 1</option><option value="2">Connection 2</option>';
    const runBtn = document.createElement('button');
    runBtn.type = 'button';
    runBtn.className = 'compare-run-btn';
    runBtn.textContent = 'Run to DB';
    const runError = document.createElement('div');
    runError.className = 'compare-run-error';
    runError.hidden = true;

    function updatePreview() {
      const mode = document.querySelector('input[name="compareOutputMode"]:checked')?.value || 'structure';
      previewPre.textContent = buildPreviewSql(mode);
      runBtn.disabled = selectedTables.size === 0;
    }

    modeStructure.addEventListener('change', updatePreview);
    modeFull.addEventListener('change', updatePreview);
    runBtn.addEventListener('click', async () => {
      if (selectedTables.size === 0) return;
      if (driver === 'mongo') {
        runError.textContent = 'Run to DB is only supported for MySQL and PostgreSQL.';
        runError.hidden = false;
        return;
      }
      const target = targetSelect.value === '2' ? window.__lastCompareResult.conn2 : window.__lastCompareResult.conn1;
      const mode = document.querySelector('input[name="compareOutputMode"]:checked')?.value || 'structure';
      const sql = buildPreviewSql(mode);
      runError.hidden = true;
      runBtn.disabled = true;
      try {
        const res = await fetch(`${API}/api/execute`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ driver, ...target, sql }),
        });
        const result = await res.json();
        if (!result.ok) {
          runError.textContent = result.error || 'Execution failed';
          runError.hidden = false;
        } else {
          runError.textContent = 'Executed successfully.';
          runError.classList.add('success');
          runError.hidden = false;
          setTimeout(() => { runError.hidden = true; runError.classList.remove('success'); }, 3000);
        }
      } catch (e) {
        runError.textContent = e.message || 'Network error';
        runError.hidden = false;
      } finally {
        runBtn.disabled = false;
      }
    });

    runBar.appendChild(runBarTitle);
    runBar.appendChild(outputOptionsWrap);
    runBar.appendChild(previewWrap);
    previewWrap.appendChild(previewLabel);
    previewWrap.appendChild(previewPre);
    runBar.appendChild(targetWrap);
    targetWrap.appendChild(targetLabel);
    targetWrap.appendChild(targetSelect);
    targetWrap.appendChild(runBtn);
    runBar.appendChild(runError);
    if (driver === 'mongo') {
      runBar.classList.add('compare-run-bar-mongo');
      targetWrap.hidden = true;
    }
    geminiResultContent.appendChild(runBar);

    function makeTableSection(title, details, emptyLabel, sectionKey) {
      const section = document.createElement('section');
      section.className = 'compare-section';
      const h3 = document.createElement('h3');
      h3.className = 'compare-section-title';
      h3.textContent = title;
      section.appendChild(h3);
      if (!details || details.length === 0) {
        const p = document.createElement('p');
        p.className = 'compare-none';
        p.textContent = emptyLabel;
        section.appendChild(p);
        return section;
      }
      const list = document.createElement('div');
      list.className = 'compare-table-list';
      details.forEach(({ table, ddl, inserts, rowCount }) => {
        const key = `${sectionKey}:${table}`;
        const item = document.createElement('div');
        item.className = 'compare-table-item';
        const checkWrap = document.createElement('label');
        checkWrap.className = 'compare-table-check';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.dataset.key = key;
        checkWrap.appendChild(checkbox);
        checkWrap.appendChild(document.createTextNode(' '));
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'compare-table-btn';
        btn.innerHTML = `<span class="compare-table-name">${esc(table)}</span> <span class="compare-table-meta">(${rowCount} rows)</span>`;
        const detail = document.createElement('div');
        detail.className = 'compare-table-detail';
        detail.hidden = true;
        const h4a = document.createElement('h4');
        h4a.textContent = 'CREATE (DDL)';
        const preDdl = document.createElement('pre');
        preDdl.className = 'compare-ddl';
        preDdl.textContent = ddl || '-- (empty)';
        const h4b = document.createElement('h4');
        h4b.textContent = 'INSERT statements';
        const preIns = document.createElement('pre');
        preIns.className = 'compare-inserts';
        preIns.textContent = Array.isArray(inserts) && inserts.length ? inserts.join('\n') : '-- (none)';
        detail.appendChild(h4a);
        detail.appendChild(preDdl);
        detail.appendChild(h4b);
        detail.appendChild(preIns);
        checkbox.addEventListener('change', () => {
          if (checkbox.checked) selectedTables.set(key, { table, ddl, inserts });
          else selectedTables.delete(key);
          updatePreview();
        });
        btn.addEventListener('click', () => {
          const isOpen = !detail.hidden;
          detail.hidden = isOpen;
          btn.classList.toggle('is-open', !isOpen);
        });
        item.appendChild(checkWrap);
        item.appendChild(btn);
        item.appendChild(detail);
        list.appendChild(item);
      });
      section.appendChild(list);
      return section;
    }

    const env1 = document.getElementById('compare1Env')?.value?.trim() || 'First';
    const env2 = document.getElementById('compare2Env')?.value?.trim() || 'Second';
    const db1 = conn1.database ? ` (${conn1.database})` : '';
    const db2 = conn2.database ? ` (${conn2.database})` : '';
    const label1 = `${env1}${db1}`;
    const label2 = `${env2}${db2}`;

    const s1 = makeTableSection(
      `Tables only in ${label1} — absent in ${env2}`,
      data.firstOnlyDetails,
      '(none)',
      'first'
    );
    const s2 = makeTableSection(
      `Tables only in ${label2} — absent in ${env1}`,
      data.secondOnlyDetails,
      '(none)',
      'second'
    );
    const s3 = document.createElement('section');
    s3.className = 'compare-section compare-both';
    const h3both = document.createElement('h3');
    h3both.className = 'compare-section-title';
    h3both.textContent = `Tables in both: ${data.inBoth.length} (${env1} & ${env2})`;
    s3.appendChild(h3both);

    geminiResultContent.appendChild(s1);
    geminiResultContent.appendChild(s2);
    geminiResultContent.appendChild(s3);
    updatePreview();
  } catch (err) {
    setCenterResponse(err.message || 'Network error');
  } finally {
    btn.disabled = false;
  }
});
