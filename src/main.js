const API = import.meta.env.VITE_API_URL || '';

// Global state
let currentDdl = '';
let currentDiagram = '';
let currentIndexes = '';
let lastAiResponse = '';
let activeStage = 'ddl'; // 'ddl' | 'indexes' | 'diagram' | 'ai' | 'query'

let compare1Type = 'db'; // 'db' | 'file'
let compare2Type = 'db'; // 'db' | 'file'
let compare1FileData = null;
let compare2FileData = null;

// ================= TOP NAVIGATION (STUDIO vs COMPARE) =================
const navTabSchema = document.getElementById('navTabSchema');
const navTabCompare = document.getElementById('navTabCompare');
const viewSchema = document.getElementById('viewSchema');
const viewCompare = document.getElementById('viewCompare');

function switchMainView(viewName) {
  if (navTabSchema) navTabSchema.classList.toggle('active', viewName === 'schema');
  if (navTabCompare) navTabCompare.classList.toggle('active', viewName === 'compare');

  if (viewSchema) {
    viewSchema.classList.toggle('active', viewName === 'schema');
    if (viewName === 'schema') viewSchema.removeAttribute('hidden');
    else viewSchema.setAttribute('hidden', '');
  }
  if (viewCompare) {
    viewCompare.classList.toggle('active', viewName === 'compare');
    if (viewName === 'compare') viewCompare.removeAttribute('hidden');
    else viewCompare.setAttribute('hidden', '');
  }
}

if (navTabSchema) navTabSchema.addEventListener('click', () => switchMainView('schema'));
if (navTabCompare) navTabCompare.addEventListener('click', () => switchMainView('compare'));

// ================= RIGHT DOCK (ASK GEMINI vs QUERY CONSOLE) =================
const dockTabAi = document.getElementById('dockTabAi');
const dockTabQuery = document.getElementById('dockTabQuery');
const dockPaneAi = document.getElementById('dockPaneAi');
const dockPaneQuery = document.getElementById('dockPaneQuery');

function switchDockTab(tabName) {
  if (dockTabAi) dockTabAi.classList.toggle('active', tabName === 'ai');
  if (dockTabQuery) dockTabQuery.classList.toggle('active', tabName === 'query');

  if (dockPaneAi) {
    dockPaneAi.classList.toggle('active', tabName === 'ai');
    if (tabName === 'ai') dockPaneAi.removeAttribute('hidden');
    else dockPaneAi.setAttribute('hidden', '');
  }
  if (dockPaneQuery) {
    dockPaneQuery.classList.toggle('active', tabName === 'query');
    if (tabName === 'query') dockPaneQuery.removeAttribute('hidden');
    else dockPaneQuery.setAttribute('hidden', '');
  }
}

if (dockTabAi) dockTabAi.addEventListener('click', () => switchDockTab('ai'));
if (dockTabQuery) dockTabQuery.addEventListener('click', () => switchDockTab('query'));

// ================= AI SETTINGS & MODAL =================
const aiModal = document.getElementById('aiSettingsModal');
const openAiBtn = document.getElementById('openAiSettingsBtn');
const closeAiBtn = document.getElementById('closeAiModalBtn');
const saveAiBtn = document.getElementById('saveAiModalBtn');
const geminiApiKeyInput = document.getElementById('geminiApiKey');
const geminiModelInput = document.getElementById('geminiModel');
const geminiUseEnv = document.getElementById('geminiUseEnv');
const toggleApiKeyBtn = document.getElementById('toggleApiKeyBtn');
const headerAiModelTag = document.getElementById('headerAiModelTag');

const GEMINI_MASK = '***';
let savedGeminiKey = null;

function loadGeminiSettings() {
  const savedKey = localStorage.getItem('gemini_custom_api_key') || '';
  const savedModel = localStorage.getItem('gemini_custom_model') || '';
  const savedUseEnv = localStorage.getItem('gemini_use_env') === 'true';

  if (geminiApiKeyInput) geminiApiKeyInput.value = savedKey;
  if (geminiModelInput) geminiModelInput.value = savedModel;
  if (geminiUseEnv) geminiUseEnv.checked = savedUseEnv;

  updateGeminiSettingsUi();
}

function updateGeminiSettingsUi() {
  const useEnv = geminiUseEnv?.checked;
  if (useEnv) {
    if (geminiApiKeyInput && geminiApiKeyInput.value !== GEMINI_MASK) {
      savedGeminiKey = geminiApiKeyInput.value;
    }
    if (geminiApiKeyInput) {
      geminiApiKeyInput.disabled = true;
      geminiApiKeyInput.value = GEMINI_MASK;
      geminiApiKeyInput.type = 'text';
    }
    if (geminiModelInput) {
      geminiModelInput.disabled = true;
    }
    if (headerAiModelTag) headerAiModelTag.textContent = '.env model';
  } else {
    if (geminiApiKeyInput) {
      geminiApiKeyInput.disabled = false;
      geminiApiKeyInput.type = 'password';
      if (savedGeminiKey !== null) {
        geminiApiKeyInput.value = savedGeminiKey;
        savedGeminiKey = null;
      }
    }
    if (geminiModelInput) {
      geminiModelInput.disabled = false;
      const model = geminiModelInput.value.trim() || 'gemini-2.5-flash';
      if (headerAiModelTag) {
        headerAiModelTag.textContent = model.replace('gemini-', '').replace('models/', '');
      }
    }
  }
}

function saveGeminiSettings() {
  const useEnv = geminiUseEnv?.checked || false;
  localStorage.setItem('gemini_use_env', String(useEnv));
  if (!useEnv) {
    if (geminiApiKeyInput && geminiApiKeyInput.value !== GEMINI_MASK) {
      localStorage.setItem('gemini_custom_api_key', geminiApiKeyInput.value.trim());
    }
    if (geminiModelInput) {
      localStorage.setItem('gemini_custom_model', geminiModelInput.value.trim());
    }
  }
  updateGeminiSettingsUi();
}

if (openAiBtn && aiModal) {
  openAiBtn.addEventListener('click', () => {
    aiModal.hidden = false;
    aiModal.removeAttribute('hidden');
  });
}

function closeAiModal() {
  if (aiModal) {
    aiModal.hidden = true;
    aiModal.setAttribute('hidden', '');
  }
  saveGeminiSettings();
}

if (closeAiBtn) closeAiBtn.addEventListener('click', closeAiModal);
if (saveAiBtn) saveAiBtn.addEventListener('click', closeAiModal);
if (aiModal) {
  aiModal.addEventListener('click', (e) => {
    if (e.target === aiModal) closeAiModal();
  });
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && aiModal && !aiModal.hasAttribute('hidden')) {
    closeAiModal();
  }
});

if (geminiUseEnv) {
  geminiUseEnv.addEventListener('change', () => {
    saveGeminiSettings();
  });
}

if (toggleApiKeyBtn && geminiApiKeyInput) {
  toggleApiKeyBtn.addEventListener('click', () => {
    if (geminiUseEnv?.checked) return;
    geminiApiKeyInput.type = geminiApiKeyInput.type === 'password' ? 'text' : 'password';
  });
}

loadGeminiSettings();

// ================= STAGE VIEWPORT & ACTIONS (CENTER CANVAS) =================
const stageViewport = document.getElementById('geminiResultContent');
const geminiResultWrap = document.getElementById('geminiResult');
const stageQueryResultWrap = document.getElementById('stageQueryResultWrap');
const stageTabDdl = document.getElementById('stageTabDdl');
const stageTabIndexes = document.getElementById('showIndexesBtn');
const stageTabDiagram = document.getElementById('showDiagramBtn');
const stageTabAi = document.getElementById('stageTabAi');
const stageTabQuery = document.getElementById('stageTabQuery');
const copyStageBtn = document.getElementById('copyStageContentBtn');

function setStageMode(stage) {
  activeStage = stage;
  const tabs = [stageTabDdl, stageTabIndexes, stageTabDiagram, stageTabAi, stageTabQuery];
  tabs.forEach(tab => {
    if (tab) tab.classList.toggle('active', tab.dataset.stage === stage);
  });

  const isQuery = stage === 'query';
  if (stageQueryResultWrap) stageQueryResultWrap.hidden = !isQuery;
  if (geminiResultWrap) geminiResultWrap.hidden = isQuery;
}

function renderStageContent(content, isPlaceholder = false, isDiagram = false) {
  if (!stageViewport) return;
  stageViewport.className = 'gemini-result-content';
  if (isPlaceholder) stageViewport.classList.add('placeholder');
  if (isDiagram) stageViewport.classList.add('diagram-container');
  stageViewport.innerHTML = content;
}

function setStageText(text) {
  if (!stageViewport) return;
  stageViewport.className = 'gemini-result-content';
  stageViewport.textContent = text;
}

if (stageTabDdl) {
  stageTabDdl.addEventListener('click', () => {
    setStageMode('ddl');
    if (currentDdl) setStageText(currentDdl);
    else fetchDdl();
  });
}

if (stageTabAi) {
  stageTabAi.addEventListener('click', () => {
    setStageMode('ai');
    if (lastAiResponse) setStageText(lastAiResponse);
    else renderStageContent('No AI analysis generated yet. Use Ask Gemini on the right to analyze schema.', true);
  });
}

if (stageTabQuery) {
  stageTabQuery.addEventListener('click', () => {
    setStageMode('query');
  });
}

if (copyStageBtn) {
  copyStageBtn.addEventListener('click', async () => {
    let textToCopy = '';
    if (activeStage === 'query') {
      const table = document.querySelector('.query-result-table');
      textToCopy = table ? table.innerText : '';
    } else {
      textToCopy = stageViewport?.textContent || '';
    }
    if (!textToCopy.trim()) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      const originalHtml = copyStageBtn.innerHTML;
      copyStageBtn.textContent = '✓ Copied!';
      setTimeout(() => { copyStageBtn.innerHTML = originalHtml; }, 2000);
    } catch (e) {
      console.error('Failed to copy', e);
    }
  });
}

// ================= DATABASE CONNECTION & TABLES =================
const connectForm = document.getElementById('connectForm');
const driverSelect = document.getElementById('driver');
const useEnvCheckbox = document.getElementById('useEnv');
const connectError = document.getElementById('connectError');
const connectSuccess = document.getElementById('connectSuccess');
const tablesPanel = document.getElementById('tablesPanel');
const tablesList = document.getElementById('tablesList');
const tablesCountBadge = document.getElementById('tablesCountBadge');
const tableFilterInput = document.getElementById('tableFilterInput');
const connStatusDot = document.getElementById('connStatusDot');
const connStatusText = document.getElementById('connStatusText');

const MASK = '***';
let savedFields = null;

function updateDriverFields() {
  const driver = driverSelect.value;
  const isMongo = driver === 'mongo';
  const sqlFields = document.getElementById('sqlFields');
  const mongoFields = document.getElementById('mongoFields');
  if (sqlFields) sqlFields.hidden = isMongo;
  if (mongoFields) mongoFields.hidden = !isMongo;
  const portEl = document.getElementById('port');
  if (portEl && !portEl.value) {
    portEl.placeholder = isMongo ? '27017' : driver === 'postgres' ? '5432' : '3306';
  }
}

function getFormInputs() {
  return {
    host: document.getElementById('host'),
    port: document.getElementById('port'),
    database: document.getElementById('database'),
    user: document.getElementById('user'),
    password: document.getElementById('password'),
    mongoUri: document.getElementById('mongoUri'),
  };
}

function updateUseEnvVisibility() {
  const useEnv = useEnvCheckbox.checked;
  const inputs = getFormInputs();
  const list = [inputs.host, inputs.port, inputs.database, inputs.user, inputs.password, inputs.mongoUri].filter(Boolean);
  if (useEnv) {
    if (inputs.host && inputs.host.value !== MASK) {
      savedFields = {
        host: inputs.host.value,
        port: inputs.port?.value,
        database: inputs.database?.value,
        user: inputs.user?.value,
        password: inputs.password?.value,
        mongoUri: inputs.mongoUri?.value,
      };
    }
    list.forEach((el) => {
      el.disabled = true;
      el.value = MASK;
      if (el.type === 'password') el.type = 'text';
    });
  } else {
    list.forEach((el) => {
      el.disabled = false;
      if (el.id === 'password') el.type = 'password';
    });
    if (savedFields) {
      if (inputs.host) inputs.host.value = savedFields.host;
      if (inputs.port) inputs.port.value = savedFields.port;
      if (inputs.database) inputs.database.value = savedFields.database;
      if (inputs.user) inputs.user.value = savedFields.user;
      if (inputs.password) inputs.password.value = savedFields.password;
      if (inputs.mongoUri) inputs.mongoUri.value = savedFields.mongoUri || '';
      savedFields = null;
    }
  }
}

driverSelect.addEventListener('change', updateDriverFields);
useEnvCheckbox.addEventListener('change', updateUseEnvVisibility);
updateDriverFields();
updateUseEnvVisibility();

function getActiveConnection() {
  const driver = driverSelect.value;
  const useEnv = useEnvCheckbox.checked;
  if (useEnv) return { driver, useEnv: true };
  if (driver === 'mongo') {
    return { driver, uri: document.getElementById('mongoUri')?.value.trim() };
  }
  return {
    driver,
    host: document.getElementById('host').value.trim() || '127.0.0.1',
    port: document.getElementById('port').value.trim() || (driver === 'postgres' ? '5432' : '3306'),
    database: document.getElementById('database').value.trim(),
    user: document.getElementById('user').value.trim(),
    password: document.getElementById('password').value,
  };
}

let allTableNames = [];

function renderTables(tables) {
  allTableNames = tables || [];
  if (tablesCountBadge) tablesCountBadge.textContent = String(allTableNames.length);
  if (!tablesList) return;
  tablesList.innerHTML = '';
  const filter = (tableFilterInput?.value || '').toLowerCase().trim();

  const filtered = allTableNames.filter(name => !filter || name.toLowerCase().includes(filter));

  if (filtered.length === 0) {
    tablesList.innerHTML = '<div class="tables-empty-hint">No matching tables found</div>';
    return;
  }

  filtered.forEach((name) => {
    const row = document.createElement('div');
    row.className = 'table-item-row';
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.value = name;
    check.checked = true;
    check.addEventListener('change', () => {
      fetchDdl();
    });

    const span = document.createElement('span');
    span.className = 'table-item-name';
    span.textContent = name;

    row.appendChild(check);
    row.appendChild(span);

    // Clicking row directly selects and inspects table
    row.addEventListener('click', (e) => {
      if (e.target !== check) {
        document.querySelectorAll('.table-item-row').forEach(r => r.classList.remove('active'));
        row.classList.add('active');
        check.checked = true;
        fetchDdl();
      }
    });

    tablesList.appendChild(row);
  });
}

if (tableFilterInput) {
  tableFilterInput.addEventListener('input', () => renderTables(allTableNames));
}

function getSelectedTables() {
  const checks = tablesList?.querySelectorAll('input[type="checkbox"]:checked');
  return Array.from(checks || []).map((c) => c.value);
}

connectForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  connectError.hidden = true;
  connectSuccess.hidden = true;
  const btn = document.getElementById('connectBtn');
  btn.disabled = true;
  btn.textContent = 'Connecting…';

  try {
    const conn = getActiveConnection();
    const res = await fetch(`${API}/api/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(conn),
    });
    const data = await res.json();
    if (!data.ok) {
      connectError.textContent = data.error || 'Connection failed';
      connectError.hidden = false;
      if (connStatusDot) {
        connStatusDot.className = 'status-dot disconnected';
      }
      if (connStatusText) connStatusText.textContent = 'Disconnected';
      return;
    }
    connectSuccess.textContent = `Connected: ${data.tables.length} tables`;
    connectSuccess.hidden = false;
    renderTables(data.tables);

    if (connStatusDot) connStatusDot.className = 'status-dot connected';
    if (connStatusText) {
      const dbName = conn.useEnv ? '.env' : (conn.database || 'mongo');
      connStatusText.textContent = `${conn.driver}@${dbName}`;
    }

    fetchDdl();
  } catch (err) {
    connectError.textContent = err.message || 'Network error';
    connectError.hidden = false;
    if (connStatusDot) connStatusDot.className = 'status-dot disconnected';
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg> Connect`;
  }
});

document.getElementById('selectAll')?.addEventListener('click', () => {
  tablesList?.querySelectorAll('input[type="checkbox"]').forEach((c) => (c.checked = true));
  fetchDdl();
});

document.getElementById('selectNone')?.addEventListener('click', () => {
  tablesList?.querySelectorAll('input[type="checkbox"]').forEach((c) => (c.checked = false));
  fetchDdl();
});

async function fetchDdl() {
  const tables = getSelectedTables();
  setStageMode('ddl');
  if (tables.length === 0) {
    currentDdl = '';
    renderStageContent('Select one or more tables on the left to view their DDL schema.', true);
    return;
  }
  setStageText('Loading DDL…');
  try {
    const conn = getActiveConnection();
    const res = await fetch(`${API}/api/ddl`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...conn, tables }),
    });
    const data = await res.json();
    if (!data.ok) {
      setStageText(data.error || 'Failed to fetch DDL');
      return;
    }
    currentDdl = data.ddl || '-- No DDL returned';
    setStageText(currentDdl);
  } catch (err) {
    setStageText(err.message || 'Network error');
  }
}

document.getElementById('fetchDdlBtn')?.addEventListener('click', fetchDdl);

// Indexes
stageTabIndexes?.addEventListener('click', async () => {
  setStageMode('indexes');
  const tables = getSelectedTables();
  if (tables.length === 0) {
    renderStageContent('Select tables on the left to view indexes and constraints.', true);
    return;
  }
  setStageText('Loading indexes…');
  try {
    const conn = getActiveConnection();
    const res = await fetch(`${API}/api/indexes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...conn, tables }),
    });
    const data = await res.json();
    if (!data.ok) {
      setStageText(data.error || 'Failed to fetch indexes');
      return;
    }
    const idx = data.indexes || {};
    const lines = [];
    for (const [tbl, list] of Object.entries(idx)) {
      lines.push(`-- Table: ${tbl}`);
      if (!list || list.length === 0) {
        lines.push('  (no indexes found)');
      } else {
        list.forEach((i) => {
          const type = i.isPrimary ? 'PRIMARY' : i.isUnique ? 'UNIQUE' : 'INDEX';
          lines.push(`  ${i.name} (${type}) on [${(i.columns || []).join(', ')}]`);
        });
      }
      lines.push('');
    }
    currentIndexes = lines.join('\n');
    setStageText(currentIndexes);
  } catch (err) {
    setStageText(err.message || 'Network error');
  }
});

// ER Diagram
stageTabDiagram?.addEventListener('click', async () => {
  setStageMode('diagram');
  const tables = getSelectedTables();
  if (tables.length === 0) {
    renderStageContent('Select tables on the left to generate ER diagram.', true);
    return;
  }
  setStageText('Generating ER diagram…');
  try {
    const conn = getActiveConnection();
    const res = await fetch(`${API}/api/relationships`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...conn, tables }),
    });
    const data = await res.json();
    if (!data.ok) {
      setStageText(data.error || 'Failed to generate diagram');
      return;
    }
    currentDiagram = data.mermaid || '';
    if (!window.mermaid || !currentDiagram) {
      setStageText(currentDiagram || 'No relationships found.');
      return;
    }
    renderStageContent('<div class="mermaid">' + currentDiagram + '</div>', false, true);
    await window.mermaid.run({ nodes: stageViewport.querySelectorAll('.mermaid') });
  } catch (err) {
    setStageText(err.message || 'Network error');
  }
});

// ================= ASK GEMINI (OUTPUT IN CENTER CANVAS) =================
const promptInput = document.getElementById('promptInput');
const askGeminiBtn = document.getElementById('askGeminiBtn');
const geminiError = document.getElementById('geminiError');

async function askGemini(promptText) {
  const prompt = (promptText || promptInput?.value || '').trim();
  if (!prompt) return;
  geminiError.hidden = true;
  setStageMode('ai');
  setStageText('✨ Gemini AI is thinking…');
  askGeminiBtn.disabled = true;

  try {
    const useEnv = localStorage.getItem('gemini_use_env') === 'true';
    const apiKey = localStorage.getItem('gemini_custom_api_key') || '';
    const model = localStorage.getItem('gemini_custom_model') || '';

    const res = await fetch(`${API}/api/gemini`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        ddl: currentDdl || '',
        apiKey,
        model,
        useEnv,
      }),
    });
    const data = await res.json();
    if (!data.ok) {
      geminiError.textContent = data.error || 'Gemini request failed';
      geminiError.hidden = false;
      setStageText(data.error || 'Gemini request failed');
      return;
    }
    lastAiResponse = data.text || '(empty response)';
    setStageText(lastAiResponse);
  } catch (err) {
    geminiError.textContent = err.message || 'Network error';
    geminiError.hidden = false;
    setStageText(err.message || 'Network error');
  } finally {
    askGeminiBtn.disabled = false;
  }
}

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

document.querySelectorAll('.ai-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    const prompt = chip.dataset.prompt;
    if (promptInput) promptInput.value = prompt;
    askGemini(prompt);
  });
});

// ================= QUERY CONSOLE (OUTPUT IN CENTER CANVAS) =================
const queryInput = document.getElementById('queryInput');
const runQueryBtn = document.getElementById('runQueryBtn');
const queryError = document.getElementById('queryError');
const stageQueryMeta = document.getElementById('stageQueryMeta');
const queryResultViewport = document.getElementById('queryResultViewport');

async function executeQuery() {
  const query = queryInput?.value.trim();
  if (!query) return;
  queryError.hidden = true;
  setStageMode('query');
  runQueryBtn.disabled = true;
  runQueryBtn.textContent = 'Running…';
  if (stageQueryMeta) stageQueryMeta.textContent = 'Executing query…';
  if (queryResultViewport) queryResultViewport.innerHTML = '<div class="query-placeholder-state">Executing query on database…</div>';

  try {
    const conn = getActiveConnection();
    const res = await fetch(`${API}/api/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...conn, query }),
    });
    const data = await res.json();
    if (!data.ok) {
      queryError.textContent = data.error || 'Query failed';
      queryError.hidden = false;
      if (stageQueryMeta) stageQueryMeta.textContent = 'Error executing query';
      if (queryResultViewport) {
        queryResultViewport.innerHTML = `<div class="query-placeholder-state" style="color: var(--error);">${data.error || 'Query execution failed'}</div>`;
      }
      return;
    }

    const rows = data.rows || [];
    if (stageQueryMeta) stageQueryMeta.textContent = `Returned ${rows.length} ${rows.length === 1 ? 'row' : 'rows'}`;

    if (rows.length === 0) {
      if (queryResultViewport) {
        queryResultViewport.innerHTML = '<div class="query-placeholder-state">Query executed successfully. 0 rows returned.</div>';
      }
      return;
    }

    // Build tabular grid
    const cols = Object.keys(rows[0]);
    let tableHtml = '<table class="query-result-table"><thead><tr>';
    cols.forEach(c => {
      tableHtml += `<th>${c}</th>`;
    });
    tableHtml += '</tr></thead><tbody>';

    rows.forEach(r => {
      tableHtml += '<tr>';
      cols.forEach(c => {
        const val = r[c];
        const valStr = typeof val === 'object' && val !== null ? JSON.stringify(val) : String(val ?? '');
        tableHtml += `<td>${valStr}</td>`;
      });
      tableHtml += '</tr>';
    });
    tableHtml += '</tbody></table>';

    if (queryResultViewport) queryResultViewport.innerHTML = tableHtml;
  } catch (err) {
    queryError.textContent = err.message || 'Network error';
    queryError.hidden = false;
    if (stageQueryMeta) stageQueryMeta.textContent = 'Query failed';
  } finally {
    runQueryBtn.disabled = false;
    runQueryBtn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg> Execute Query <kbd>⌘↵</kbd>`;
  }
}

if (runQueryBtn) runQueryBtn.addEventListener('click', executeQuery);
if (queryInput) {
  queryInput.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      executeQuery();
    }
  });
}

// ================= COMPARE & DIFF =================
function setCompareSourceType(side, type) {
  const n = side === 1 ? '1' : '2';
  if (side === 1) compare1Type = type;
  else compare2Type = type;

  const btnDb = document.getElementById(`compare${n}TypeDb`);
  const btnFile = document.getElementById(`compare${n}TypeFile`);
  const dbContainer = document.getElementById(`compare${n}DbContainer`);
  const fileContainer = document.getElementById(`compare${n}FileContainer`);

  if (btnDb) btnDb.classList.toggle('active', type === 'db');
  if (btnFile) btnFile.classList.toggle('active', type === 'file');
  if (dbContainer) dbContainer.hidden = type !== 'db';
  if (fileContainer) fileContainer.hidden = type !== 'file';
}

function handleSqlFileUpload(side, file) {
  if (!file) return;
  const n = side === 1 ? '1' : '2';
  const reader = new FileReader();
  reader.onload = (e) => {
    const text = e.target.result;
    const matches = text.match(/CREATE\s+(?:OR\s+REPLACE\s+)?(?:TEMPORARY\s+)?TABLE/gi) || [];
    const tablesCount = matches.length;
    const sizeStr = file.size > 1024 * 1024
      ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.round(file.size / 1024)} KB`;

    const fileData = {
      name: file.name,
      size: file.size,
      sql: text,
      tablesCount,
    };
    if (side === 1) compare1FileData = fileData;
    else compare2FileData = fileData;

    const dropArea = document.getElementById(`compare${n}DropArea`);
    const badge = document.getElementById(`compare${n}FileBadge`);
    const nameEl = document.getElementById(`compare${n}FileName`);
    const metaEl = document.getElementById(`compare${n}FileMeta`);

    if (dropArea) dropArea.hidden = true;
    if (badge) badge.hidden = false;
    if (nameEl) nameEl.textContent = file.name;
    if (metaEl) metaEl.textContent = `${tablesCount} ${tablesCount === 1 ? 'table' : 'tables'} (${sizeStr})`;
  };
  reader.readAsText(file);
}

function clearSqlFile(side) {
  const n = side === 1 ? '1' : '2';
  if (side === 1) compare1FileData = null;
  else compare2FileData = null;

  const input = document.getElementById(`compare${n}FileInput`);
  if (input) input.value = '';
  const dropArea = document.getElementById(`compare${n}DropArea`);
  const badge = document.getElementById(`compare${n}FileBadge`);
  if (dropArea) dropArea.hidden = false;
  if (badge) badge.hidden = true;
}

[1, 2].forEach((side) => {
  const n = String(side);
  const btnDb = document.getElementById(`compare${n}TypeDb`);
  const btnFile = document.getElementById(`compare${n}TypeFile`);
  const browseBtn = document.getElementById(`compare${n}BrowseBtn`);
  const fileInput = document.getElementById(`compare${n}FileInput`);
  const clearBtn = document.getElementById(`compare${n}ClearFileBtn`);
  const dropArea = document.getElementById(`compare${n}DropArea`);

  if (btnDb) btnDb.addEventListener('click', () => setCompareSourceType(side, 'db'));
  if (btnFile) btnFile.addEventListener('click', () => setCompareSourceType(side, 'file'));

  if (browseBtn && fileInput) {
    browseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      fileInput.click();
    });
  }
  if (dropArea && fileInput) {
    dropArea.addEventListener('click', () => fileInput.click());
    dropArea.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropArea.classList.add('drag-over');
    });
    dropArea.addEventListener('dragleave', () => {
      dropArea.classList.remove('drag-over');
    });
    dropArea.addEventListener('drop', (e) => {
      e.preventDefault();
      dropArea.classList.remove('drag-over');
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handleSqlFileUpload(side, e.dataTransfer.files[0]);
      }
    });
  }
  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) {
        handleSqlFileUpload(side, e.target.files[0]);
      }
    });
  }
  if (clearBtn) {
    clearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      clearSqlFile(side);
    });
  }
});

function getCompareConn(side) {
  const n = side === 1 ? '1' : '2';
  const isFile = (side === 1 ? compare1Type : compare2Type) === 'file';
  if (isFile) {
    const data = side === 1 ? compare1FileData : compare2FileData;
    return {
      type: 'file',
      fileName: data?.name || `File ${n}`,
      sql: data?.sql || '',
    };
  }

  const useEnv = document.getElementById(`compare${n}UseEnv`).checked;
  const driver = document.getElementById('compareDriver').value;
  const conn = { type: 'db', useEnv };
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
const compareResultStage = document.getElementById('compareResultStage');
const compareResultContainer = document.getElementById('compareResultContainer');

function updateCompareFormVisibility() {
  const driver = compareDriverSelect.value;
  const isMongo = driver === 'mongo';
  const form = document.getElementById('compareForm');
  if (form) form.setAttribute('data-driver', driver);
  const m1 = document.getElementById('compare1MongoLabel');
  const m2 = document.getElementById('compare2MongoLabel');
  if (m1) m1.hidden = !isMongo;
  if (m2) m2.hidden = !isMongo;
  const f1 = document.getElementById('compare1Fields');
  const f2 = document.getElementById('compare2Fields');
  if (f1) f1.hidden = isMongo;
  if (f2) f2.hidden = isMongo;
}

compareDriverSelect.addEventListener('change', updateCompareFormVisibility);
updateCompareFormVisibility();

document.getElementById('compareBtn')?.addEventListener('click', async () => {
  const driver = compareDriverSelect.value;
  const conn1 = getCompareConn(1);
  const conn2 = getCompareConn(2);
  const needDb = driver !== 'mongo';

  if (compare1Type === 'file' && (!compare1FileData || !compare1FileData.sql)) {
    alert('Source 1: Please upload a .sql file.');
    return;
  }
  if (compare2Type === 'file' && (!compare2FileData || !compare2FileData.sql)) {
    alert('Source 2: Please upload a .sql file.');
    return;
  }
  if (compare1Type === 'db' && !conn1.useEnv && (needDb ? !conn1.database : !conn1.uri)) {
    alert(needDb ? 'Source 1: set Database (or Use .env).' : 'Source 1: set MongoDB URI (or Use .env).');
    return;
  }
  if (compare2Type === 'db' && !conn2.useEnv && (needDb ? !conn2.database : !conn2.uri)) {
    alert(needDb ? 'Source 2: set Database (or Use .env).' : 'Source 2: set MongoDB URI (or Use .env).');
    return;
  }

  const insertRowLimit = parseInt(document.getElementById('compareRowLimit').value, 10) || 1000;
  const btn = document.getElementById('compareBtn');
  btn.disabled = true;
  btn.textContent = 'Comparing…';
  compareResultStage.hidden = false;
  compareResultContainer.innerHTML = '<p class="compare-none">Running comparison diff…</p>';

  try {
    const res = await fetch(`${API}/api/compare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ driver, conn1, conn2, insertRowLimit }),
    });
    const data = await res.json();
    if (!data.ok) {
      compareResultContainer.innerHTML = `<p class="alert-banner error">${data.error || 'Compare failed'}</p>`;
      return;
    }

    compareResultContainer.innerHTML = '';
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
    runBarTitle.textContent = 'Generated SQL & Live DB Sync';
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
    modeFullLabelEl.appendChild(document.createTextNode(' Create + Insert data'));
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
    targetLabel.textContent = 'Target DB';
    const targetSelect = document.createElement('select');
    targetSelect.id = 'compareRunTarget';
    targetSelect.className = 'compare-run-select';

    const targetOptions = [];
    if (conn1.type === 'db') targetOptions.push({ val: '1', label: `Source 1 (${conn1.database || 'DB 1'})` });
    if (conn2.type === 'db') targetOptions.push({ val: '2', label: `Source 2 (${conn2.database || 'DB 2'})` });

    if (targetOptions.length > 0) {
      targetSelect.innerHTML = targetOptions.map(o => `<option value="${o.val}">${esc(o.label)}</option>`).join('');
    }

    const runBtn = document.createElement('button');
    runBtn.type = 'button';
    runBtn.className = 'compare-run-btn';
    runBtn.textContent = 'Run to Target DB';
    const runError = document.createElement('div');
    runError.className = 'alert-banner error';
    runError.hidden = true;

    function updatePreview() {
      const mode = document.querySelector('input[name="compareOutputMode"]:checked')?.value || 'structure';
      previewPre.textContent = buildPreviewSql(mode);
      runBtn.disabled = selectedTables.size === 0 || targetOptions.length === 0;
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
      if (target.type === 'file') {
        runError.textContent = 'Cannot run SQL to a file target. Please select a live database target.';
        runError.hidden = false;
        return;
      }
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
          runError.className = 'alert-banner error';
          runError.hidden = false;
        } else {
          runError.textContent = '✓ Executed successfully on target database.';
          runError.className = 'alert-banner success';
          runError.hidden = false;
          setTimeout(() => { runError.hidden = true; }, 4000);
        }
      } catch (e) {
        runError.textContent = e.message || 'Network error';
        runError.className = 'alert-banner error';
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

    if (targetOptions.length > 0) {
      runBar.appendChild(targetWrap);
      targetWrap.appendChild(targetLabel);
      targetWrap.appendChild(targetSelect);
      targetWrap.appendChild(runBtn);
    }

    runBar.appendChild(runError);
    compareResultContainer.appendChild(runBar);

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
        checkWrap.appendChild(document.createTextNode(` Include ${table} in sync SQL`));
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'compare-table-btn';
        btn.innerHTML = `<span class="compare-table-name">${esc(table)}</span> <span class="compare-table-meta">(${rowCount} rows) ▾</span>`;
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
          detail.hidden = !detail.hidden;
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
    const label1 = compare1Type === 'file' ? `${compare1FileData?.name || 'File 1'} (SQL File)` : `${env1}${db1}`;
    const label2 = compare2Type === 'file' ? `${compare2FileData?.name || 'File 2'} (SQL File)` : `${env2}${db2}`;
    const side1Name = compare1Type === 'file' ? (compare1FileData?.name || 'File 1') : env1;
    const side2Name = compare2Type === 'file' ? (compare2FileData?.name || 'File 2') : env2;

    const s1 = makeTableSection(
      `🔴 Tables only in ${label1} — absent in ${side2Name}`,
      data.firstOnlyDetails,
      '(none)',
      'first'
    );
    const s2 = makeTableSection(
      `🟢 Tables only in ${label2} — absent in ${side1Name}`,
      data.secondOnlyDetails,
      '(none)',
      'second'
    );
    const s3 = document.createElement('section');
    s3.className = 'compare-section';
    const h3both = document.createElement('h3');
    h3both.className = 'compare-section-title';
    h3both.textContent = `⚪ Tables in both: ${data.inBoth.length} (${side1Name} & ${side2Name})`;
    s3.appendChild(h3both);

    compareResultContainer.appendChild(s1);
    compareResultContainer.appendChild(s2);
    compareResultContainer.appendChild(s3);
    updatePreview();
  } catch (err) {
    compareResultContainer.innerHTML = `<p class="alert-banner error">${err.message || 'Network error'}</p>`;
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg> Run Comparison`;
  }
});
