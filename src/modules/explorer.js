import { API } from './config.js';
import { state } from './state.js';
import { setStageMode, setStageText, renderStageContent, getStageViewport } from './stage.js';

let connectForm = null;
let driverSelect = null;
let useEnvCheckbox = null;
let connectError = null;
let connectSuccess = null;
let tablesList = null;
let tablesCountBadge = null;
let tableFilterInput = null;
let connStatusDot = null;
let connStatusText = null;
let stageTabDdl = null;
let stageTabIndexes = null;
let stageTabDiagram = null;

const MASK = '***';
let savedFields = null;

export function updateDriverFields() {
  if (!driverSelect) driverSelect = document.getElementById('driver');
  if (!driverSelect) return;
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

export function updateUseEnvVisibility() {
  if (!useEnvCheckbox) useEnvCheckbox = document.getElementById('useEnv');
  const useEnv = useEnvCheckbox?.checked;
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

export function getActiveConnection() {
  if (!driverSelect) driverSelect = document.getElementById('driver');
  if (!useEnvCheckbox) useEnvCheckbox = document.getElementById('useEnv');
  const driver = driverSelect?.value || 'postgres';
  const useEnv = useEnvCheckbox?.checked;
  if (useEnv) return { driver, useEnv: true };
  if (driver === 'mongo') {
    return { driver, uri: document.getElementById('mongoUri')?.value.trim() };
  }
  return {
    driver,
    host: document.getElementById('host')?.value.trim() || '127.0.0.1',
    port: document.getElementById('port')?.value.trim() || (driver === 'postgres' ? '5432' : '3306'),
    database: document.getElementById('database')?.value.trim(),
    user: document.getElementById('user')?.value.trim(),
    password: document.getElementById('password')?.value,
  };
}

export function getSelectedTables() {
  if (!tablesList) tablesList = document.getElementById('tablesList');
  const checks = tablesList?.querySelectorAll('input[type="checkbox"]:checked');
  return Array.from(checks || []).map((c) => c.value);
}

export function renderTables(tables) {
  state.allTableNames = (tables || []).map((t) => {
    if (typeof t === 'string') return { name: t, fullName: t };
    return {
      name: t.name || t.fullName || String(t),
      fullName: t.fullName || t.name || String(t),
      schema: t.schema || '',
    };
  });

  if (tablesCountBadge) tablesCountBadge.textContent = String(state.allTableNames.length);
  if (!tablesList) return;
  tablesList.innerHTML = '';
  const filter = (tableFilterInput?.value || '').toLowerCase().trim();

  const filtered = state.allTableNames.filter(
    (t) => !filter || t.name.toLowerCase().includes(filter) || t.fullName.toLowerCase().includes(filter)
  );

  if (filtered.length === 0) {
    tablesList.innerHTML = '<div class="tables-empty-hint">No matching tables found</div>';
    return;
  }

  filtered.forEach((tableObj, idx) => {
    const displayName = tableObj.name;
    const tableValue = tableObj.fullName || tableObj.name;

    const row = document.createElement('div');
    row.className = 'table-item-row';
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.value = tableValue;
    // Default to only selecting the first table when connecting
    check.checked = idx === 0;
    if (check.checked) {
      row.classList.add('active');
    }

    check.addEventListener('change', () => {
      row.classList.toggle('active', check.checked);
      refreshActiveStage();
    });

    const span = document.createElement('span');
    span.className = 'table-item-name';
    span.textContent = displayName;
    if (tableObj.schema && tableObj.schema !== displayName) {
      span.title = `${tableObj.schema}.${displayName}`;
    }

    row.appendChild(check);
    row.appendChild(span);

    // Clicking row (outside checkbox): single-select ONLY this table
    row.addEventListener('click', (e) => {
      if (e.target !== check) {
        tablesList.querySelectorAll('.table-item-row').forEach((r) => {
          r.classList.remove('active');
          const c = r.querySelector('input[type="checkbox"]');
          if (c) c.checked = false;
        });
        row.classList.add('active');
        check.checked = true;
        refreshActiveStage();
      }
    });

    tablesList.appendChild(row);
  });
}

export function refreshActiveStage() {
  if (state.activeStage === 'indexes') {
    fetchIndexes();
  } else if (state.activeStage === 'diagram') {
    fetchDiagram();
  } else if (state.activeStage === 'ddl' || state.activeStage === 'ai') {
    fetchDdl();
  }
}

export async function fetchDdl() {
  const tables = getSelectedTables();
  setStageMode('ddl');
  if (tables.length === 0) {
    state.currentDdl = '';
    renderStageContent('Select one or more tables on the left to view their DDL schema.', true);
    return;
  }
  setStageText(`Loading DDL for ${tables.length} selected ${tables.length === 1 ? 'table' : 'tables'}…`);
  try {
    const conn = getActiveConnection();
    const res = await fetch(`${API}/api/ddl`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...conn, tableNames: tables, tables }),
    });
    const data = await res.json();
    if (!data.ok) {
      setStageText(data.error || 'Failed to fetch DDL');
      return;
    }
    state.currentDdl = data.ddl || '-- No DDL returned';
    setStageText(state.currentDdl);
  } catch (err) {
    setStageText(err.message || 'Network error');
  }
}

export async function fetchIndexes() {
  setStageMode('indexes');
  const tables = getSelectedTables();
  if (tables.length === 0) {
    state.currentIndexes = '';
    renderStageContent('Select one or more tables on the left to view indexes and constraints.', true);
    return;
  }
  setStageText(`Loading indexes for ${tables.length} selected ${tables.length === 1 ? 'table' : 'tables'}…`);
  try {
    const conn = getActiveConnection();
    const res = await fetch(`${API}/api/indexes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...conn, tableNames: tables, tables }),
    });
    const data = await res.json();
    if (!data.ok) {
      setStageText(data.error || 'Failed to fetch indexes');
      return;
    }
    const lines = [];
    const rawIndexes = data.indexes;

    if (Array.isArray(rawIndexes)) {
      rawIndexes.forEach((item) => {
        const tbl = item.table || item.name || 'Table';
        lines.push(`-- Table: ${tbl}`);
        const idxList = Array.isArray(item.indexes) ? item.indexes : [];
        if (idxList.length === 0) {
          lines.push('  (no indexes found)');
        } else {
          idxList.forEach((i) => {
            const def = i.definition || (i.columns ? i.columns.join(', ') : '');
            lines.push(`  • ${i.name || 'INDEX'}: ${def}`);
          });
        }
        lines.push('');
      });
    } else if (rawIndexes && typeof rawIndexes === 'object') {
      for (const [tbl, list] of Object.entries(rawIndexes)) {
        lines.push(`-- Table: ${tbl}`);
        const idxList = Array.isArray(list) ? list : (list?.indexes || []);
        if (idxList.length === 0) {
          lines.push('  (no indexes found)');
        } else {
          idxList.forEach((i) => {
            const def = i.definition || (i.columns ? i.columns.join(', ') : '');
            lines.push(`  • ${i.name || 'INDEX'}: ${def}`);
          });
        }
        lines.push('');
      }
    }

    state.currentIndexes = lines.join('\n').trim();
    setStageText(state.currentIndexes || '-- No indexes found for selected tables.');
  } catch (err) {
    setStageText(err.message || 'Network error');
  }
}

export async function fetchDiagram() {
  const stageViewport = getStageViewport();
  setStageMode('diagram');
  const tables = getSelectedTables();
  if (tables.length === 0) {
    state.currentDiagram = '';
    renderStageContent('Select one or more tables on the left to generate ER diagram.', true);
    return;
  }
  setStageText(`Generating ER diagram for ${tables.length} selected ${tables.length === 1 ? 'table' : 'tables'}…`);
  try {
    const conn = getActiveConnection();
    const res = await fetch(`${API}/api/relationships`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...conn, tableNames: tables, tables }),
    });
    const data = await res.json();
    if (!data.ok) {
      setStageText(data.error || 'Failed to generate diagram');
      return;
    }

    let mermaidCode = data.mermaid;
    if (!mermaidCode) {
      const rels = Array.isArray(data.relationships) ? data.relationships : [];
      const cleanName = (n) => String(n).replace(/[^a-zA-Z0-9_]/g, '_');
      const lines = ['erDiagram'];
      tables.forEach((t) => {
        lines.push(`  ${cleanName(t)} {`);
        lines.push(`  }`);
      });
      rels.forEach((rel) => {
        const from = cleanName(rel.fromTable);
        const to = cleanName(rel.toTable);
        lines.push(`  ${from} }|--|| ${to} : "${rel.fromColumn} -> ${rel.toColumn}"`);
      });
      mermaidCode = lines.join('\n');
    }

    state.currentDiagram = mermaidCode || '';
    if (!window.mermaid || !state.currentDiagram) {
      setStageText(state.currentDiagram || 'No relationships found for selected tables.');
      return;
    }
    renderStageContent('<div class="mermaid">' + state.currentDiagram + '</div>', false, true);
    if (stageViewport) {
      await window.mermaid.run({ nodes: stageViewport.querySelectorAll('.mermaid') });
    }
  } catch (err) {
    setStageText(err.message || 'Network error');
  }
}

export function initExplorer() {
  connectForm = document.getElementById('connectForm');
  driverSelect = document.getElementById('driver');
  useEnvCheckbox = document.getElementById('useEnv');
  connectError = document.getElementById('connectError');
  connectSuccess = document.getElementById('connectSuccess');
  tablesList = document.getElementById('tablesList');
  tablesCountBadge = document.getElementById('tablesCountBadge');
  tableFilterInput = document.getElementById('tableFilterInput');
  connStatusDot = document.getElementById('connStatusDot');
  connStatusText = document.getElementById('connStatusText');
  stageTabDdl = document.getElementById('stageTabDdl');
  stageTabIndexes = document.getElementById('showIndexesBtn');
  stageTabDiagram = document.getElementById('showDiagramBtn');

  driverSelect?.addEventListener('change', updateDriverFields);
  useEnvCheckbox?.addEventListener('change', updateUseEnvVisibility);
  updateDriverFields();
  updateUseEnvVisibility();

  if (tableFilterInput) {
    tableFilterInput.addEventListener('input', () => renderTables(state.allTableNames));
  }

  connectForm?.addEventListener('submit', async (e) => {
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
    tablesList?.querySelectorAll('.table-item-row').forEach((r) => r.classList.add('active'));
    refreshActiveStage();
  });

  document.getElementById('selectNone')?.addEventListener('click', () => {
    tablesList?.querySelectorAll('input[type="checkbox"]').forEach((c) => (c.checked = false));
    tablesList?.querySelectorAll('.table-item-row').forEach((r) => r.classList.remove('active'));
    refreshActiveStage();
  });

  document.getElementById('fetchDdlBtn')?.addEventListener('click', fetchDdl);
  stageTabDdl?.addEventListener('click', fetchDdl);
  stageTabIndexes?.addEventListener('click', fetchIndexes);
  stageTabDiagram?.addEventListener('click', fetchDiagram);
}
