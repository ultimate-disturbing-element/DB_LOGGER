import { API } from './config.js';
import { state } from './state.js';

/**
 * Stream-parse multi-GB SQL dump files in chunks to avoid V8 FileReader memory limits.
 */
async function parseSqlFileStreaming(file, onProgress, sampleInsertLimit = 1000) {
  const tablesMap = new Map();
  const fileSize = file.size;

  let inSingleQuote = false;
  let inDoubleQuote = false;
  let inBacktick = false;
  let inBlockComment = false;
  let inLineComment = false;
  let currentStmt = '';

  const createTableRegex = /^CREATE\s+(?:OR\s+REPLACE\s+)?(?:TEMPORARY\s+|TEMP\s+|UNLOGGED\s+|GLOBAL\s+TEMPORARY\s+|LOCAL\s+TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[`"\[]?([a-zA-Z0-9_$-]+)[`"\]]?\.)?([`"\[]?([a-zA-Z0-9_$-]+)[`"\]]?)/i;
  const insertRegex = /^INSERT\s+(?:LOW_PRIORITY\s+|DELAYED\s+|HIGH_PRIORITY\s+|IGNORE\s+)?INTO\s+(?:[`"\[]?([a-zA-Z0-9_$-]+)[`"\]]?\.)?([`"\[]?([a-zA-Z0-9_$-]+)[`"\]]?)/i;

  function cleanIdentifier(str) {
    if (!str) return '';
    return str.replace(/^[`"\[]+|[`"\]]+$/g, '').trim();
  }

  function processStatement(stmt) {
    if (!stmt) return;
    const createMatch = stmt.match(createTableRegex);
    if (createMatch) {
      const rawSchema = createMatch[1] && createMatch[2] ? createMatch[1] : undefined;
      const rawName = createMatch[2] || createMatch[1];
      const tableName = cleanIdentifier(rawName);
      if (tableName) {
        const ddl = stmt.endsWith(';') ? stmt : `${stmt};`;
        if (tablesMap.has(tableName)) {
          tablesMap.get(tableName).ddl = ddl;
        } else {
          tablesMap.set(tableName, {
            table: tableName,
            name: tableName,
            fullName: tableName,
            schema: rawSchema ? cleanIdentifier(rawSchema) : undefined,
            ddl,
            inserts: [],
            rowCount: 0,
          });
        }
      }
      return;
    }

    const insertMatch = stmt.match(insertRegex);
    if (insertMatch) {
      const rawName = insertMatch[2] || insertMatch[1];
      const tableName = cleanIdentifier(rawName);
      if (tableName) {
        let count = 1;
        const valuesIndex = stmt.search(/\bVALUES\s*\(/i);
        if (valuesIndex !== -1) {
          const valsPart = stmt.slice(valuesIndex);
          const tuples = valsPart.match(/\)\s*,\s*\(/g);
          if (tuples) count = tuples.length + 1;
        }

        let tableObj = tablesMap.get(tableName);
        if (!tableObj) {
          tableObj = {
            table: tableName,
            name: tableName,
            fullName: tableName,
            ddl: `-- Table structure for ${tableName} not defined in SQL file`,
            inserts: [],
            rowCount: 0,
          };
          tablesMap.set(tableName, tableObj);
        }

        tableObj.rowCount += count;
        if (tableObj.inserts.length < 50 && tableObj.rowCount <= sampleInsertLimit * 2) {
          const insertSql = stmt.endsWith(';') ? stmt : `${stmt};`;
          tableObj.inserts.push(insertSql);
        }
      }
    }
  }

  // Stream reading using ReadableStream or chunked FileReader
  if (typeof file.stream === 'function') {
    const reader = file.stream().getReader();
    const decoder = new TextDecoder('utf-8', { fatal: false });
    let bytesRead = 0;
    let lastProgressTime = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytesRead += value.length;
      const chunk = decoder.decode(value, { stream: true });
      const len = chunk.length;

      for (let i = 0; i < len; i++) {
        const char = chunk[i];
        const nextChar = i + 1 < len ? chunk[i + 1] : '';

        if (!inSingleQuote && !inDoubleQuote && !inBacktick) {
          if (!inBlockComment && !inLineComment) {
            if (char === '/' && nextChar === '*') {
              inBlockComment = true;
              i++;
              continue;
            }
            if ((char === '-' && nextChar === '-') || char === '#') {
              inLineComment = true;
              i += (char === '-' ? 1 : 0);
              continue;
            }
          } else if (inBlockComment) {
            if (char === '*' && nextChar === '/') {
              inBlockComment = false;
              i++;
              continue;
            }
            continue;
          } else if (inLineComment) {
            if (char === '\n' || char === '\r') {
              inLineComment = false;
            }
            continue;
          }
        }

        if (!inBlockComment && !inLineComment) {
          if (char === "'" && !inDoubleQuote && !inBacktick) {
            if (inSingleQuote && chunk[i - 1] === '\\') {
            } else if (inSingleQuote && nextChar === "'") {
              currentStmt += "''";
              i++;
              continue;
            } else {
              inSingleQuote = !inSingleQuote;
            }
          } else if (char === '"' && !inSingleQuote && !inBacktick) {
            if (inDoubleQuote && chunk[i - 1] === '\\') {
            } else {
              inDoubleQuote = !inDoubleQuote;
            }
          } else if (char === '`' && !inSingleQuote && !inDoubleQuote) {
            inBacktick = !inBacktick;
          }

          if (char === ';' && !inSingleQuote && !inDoubleQuote && !inBacktick) {
            processStatement(currentStmt.trim());
            currentStmt = '';
            continue;
          }

          // Protect memory from unbounded statement text
          if (currentStmt.length < 500000) {
            currentStmt += char;
          }
        }
      }

      const now = performance.now();
      if (onProgress && now - lastProgressTime > 200) {
        lastProgressTime = now;
        onProgress(bytesRead, fileSize, tablesMap.size);
      }
    }
  } else {
    // Chunked slice fallback
    const chunkSize = 2 * 1024 * 1024;
    let offset = 0;
    const decoder = new TextDecoder('utf-8', { fatal: false });

    while (offset < fileSize) {
      const slice = file.slice(offset, offset + chunkSize);
      const buffer = await slice.arrayBuffer();
      offset += buffer.byteLength;
      const chunk = decoder.decode(buffer, { stream: offset < fileSize });
      const len = chunk.length;

      for (let i = 0; i < len; i++) {
        const char = chunk[i];
        const nextChar = i + 1 < len ? chunk[i + 1] : '';

        if (!inSingleQuote && !inDoubleQuote && !inBacktick) {
          if (!inBlockComment && !inLineComment) {
            if (char === '/' && nextChar === '*') {
              inBlockComment = true;
              i++;
              continue;
            }
            if ((char === '-' && nextChar === '-') || char === '#') {
              inLineComment = true;
              i += (char === '-' ? 1 : 0);
              continue;
            }
          } else if (inBlockComment) {
            if (char === '*' && nextChar === '/') {
              inBlockComment = false;
              i++;
              continue;
            }
            continue;
          } else if (inLineComment) {
            if (char === '\n' || char === '\r') {
              inLineComment = false;
            }
            continue;
          }
        }

        if (!inBlockComment && !inLineComment) {
          if (char === "'" && !inDoubleQuote && !inBacktick) {
            if (inSingleQuote && chunk[i - 1] === '\\') {
            } else if (inSingleQuote && nextChar === "'") {
              currentStmt += "''";
              i++;
              continue;
            } else {
              inSingleQuote = !inSingleQuote;
            }
          } else if (char === '"' && !inSingleQuote && !inBacktick) {
            if (inDoubleQuote && chunk[i - 1] === '\\') {
            } else {
              inDoubleQuote = !inDoubleQuote;
            }
          } else if (char === '`' && !inSingleQuote && !inDoubleQuote) {
            inBacktick = !inBacktick;
          }

          if (char === ';' && !inSingleQuote && !inDoubleQuote && !inBacktick) {
            processStatement(currentStmt.trim());
            currentStmt = '';
            continue;
          }

          if (currentStmt.length < 500000) {
            currentStmt += char;
          }
        }
      }

      if (onProgress) {
        onProgress(offset, fileSize, tablesMap.size);
      }
    }
  }

  if (currentStmt.trim()) {
    processStatement(currentStmt.trim());
  }

  const tables = Array.from(tablesMap.values()).map((t) => ({
    name: t.name,
    fullName: t.fullName,
    schema: t.schema,
    rowCount: t.rowCount,
  }));

  const detailsObj = {};
  tablesMap.forEach((v, k) => {
    detailsObj[k] = {
      table: v.table,
      name: v.name,
      fullName: v.fullName,
      schema: v.schema,
      ddl: v.ddl,
      inserts: v.inserts,
      rowCount: v.rowCount,
    };
  });

  return { tables, details: tablesMap, detailsObj };
}

export function initCompare() {
  function setCompareSourceType(side, type) {
    const n = side === 1 ? '1' : '2';
    if (side === 1) state.compare1Type = type;
    else state.compare2Type = type;

    const btnDb = document.getElementById(`compare${n}TypeDb`);
    const btnFile = document.getElementById(`compare${n}TypeFile`);
    const dbContainer = document.getElementById(`compare${n}DbContainer`);
    const fileContainer = document.getElementById(`compare${n}FileContainer`);

    if (btnDb) btnDb.classList.toggle('active', type === 'db');
    if (btnFile) btnFile.classList.toggle('active', type === 'file');
    if (dbContainer) {
      dbContainer.hidden = type !== 'db';
      if (type === 'db') dbContainer.removeAttribute('hidden');
      else dbContainer.setAttribute('hidden', '');
    }
    if (fileContainer) {
      fileContainer.hidden = type !== 'file';
      if (type === 'file') fileContainer.removeAttribute('hidden');
      else fileContainer.setAttribute('hidden', '');
    }
  }

  function renderTableChips(container, tables) {
    if (!container) return;
    container.innerHTML = '';
    if (!tables || tables.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'table-chip-empty';
      emptyEl.textContent = 'No CREATE TABLE statements detected in this file.';
      container.appendChild(emptyEl);
      return;
    }

    tables.forEach((t) => {
      const chip = document.createElement('span');
      chip.className = 'table-chip';
      const name = document.createElement('span');
      name.className = 'chip-name';
      name.textContent = t.name;
      const meta = document.createElement('span');
      meta.className = 'chip-meta';
      meta.textContent = t.rowCount > 0 ? `${t.rowCount} rows` : 'structure';
      chip.appendChild(name);
      chip.appendChild(meta);
      container.appendChild(chip);
    });
  }

  async function handleSqlFileUpload(side, file) {
    if (!file) return;
    const n = side === 1 ? '1' : '2';
    setCompareSourceType(side, 'file');

    const dropArea = document.getElementById(`compare${n}DropArea`);
    const badge = document.getElementById(`compare${n}FileBadge`);
    const nameEl = document.getElementById(`compare${n}FileName`);
    const metaEl = document.getElementById(`compare${n}FileMeta`);
    const summaryEl = document.getElementById(`compare${n}FileSummary`);
    const chipsEl = document.getElementById(`compare${n}TableChips`);

    if (dropArea) {
      dropArea.hidden = true;
      dropArea.setAttribute('hidden', '');
    }
    if (badge) {
      badge.hidden = false;
      badge.removeAttribute('hidden');
    }
    if (nameEl) nameEl.textContent = file.name;

    const formatSize = (bytes) => {
      if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
      if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
      return `${Math.round(bytes / 1024)} KB`;
    };

    const sizeStr = formatSize(file.size);
    if (metaEl) metaEl.textContent = `Reading & parsing (${sizeStr})…`;

    try {
      const onProgress = (bytesRead, totalBytes, tableCount) => {
        const pct = Math.min(100, Math.round((bytesRead / totalBytes) * 100));
        const readFormatted = formatSize(bytesRead);
        if (metaEl) {
          metaEl.textContent = `Streaming ${readFormatted} / ${sizeStr} (${pct}%) — ${tableCount} tables found`;
        }
      };

      const parsed = await parseSqlFileStreaming(file, onProgress);
      const tablesCount = parsed.tables.length;

      const fileData = {
        name: file.name,
        size: file.size,
        tablesCount,
        tables: parsed.tables,
        detailsObj: parsed.detailsObj,
      };
      if (side === 1) state.compare1FileData = fileData;
      else state.compare2FileData = fileData;

      if (metaEl) {
        metaEl.textContent = `${tablesCount} ${tablesCount === 1 ? 'table' : 'tables'} (${sizeStr})`;
      }
      if (summaryEl) {
        summaryEl.hidden = false;
        summaryEl.removeAttribute('hidden');
      }
      if (chipsEl) renderTableChips(chipsEl, parsed.tables);
    } catch (ex) {
      console.error('Error handling SQL file streaming:', ex);
      if (metaEl) metaEl.textContent = `Error: ${ex.message || 'Failed to process file'}`;
    }
  }

  function clearSqlFile(side) {
    const n = side === 1 ? '1' : '2';
    if (side === 1) state.compare1FileData = null;
    else state.compare2FileData = null;

    const input = document.getElementById(`compare${n}FileInput`);
    if (input) input.value = '';
    const dropArea = document.getElementById(`compare${n}DropArea`);
    const badge = document.getElementById(`compare${n}FileBadge`);
    const summaryEl = document.getElementById(`compare${n}FileSummary`);
    const chipsEl = document.getElementById(`compare${n}TableChips`);

    if (dropArea) {
      dropArea.hidden = false;
      dropArea.removeAttribute('hidden');
    }
    if (badge) {
      badge.hidden = true;
      badge.setAttribute('hidden', '');
    }
    if (summaryEl) {
      summaryEl.hidden = true;
      summaryEl.setAttribute('hidden', '');
    }
    if (chipsEl) chipsEl.innerHTML = '';
  }

  [1, 2].forEach((side) => {
    const n = String(side);
    const btnDb = document.getElementById(`compare${n}TypeDb`);
    const btnFile = document.getElementById(`compare${n}TypeFile`);
    const fileInput = document.getElementById(`compare${n}FileInput`);
    const clearBtn = document.getElementById(`compare${n}ClearFileBtn`);
    const dropArea = document.getElementById(`compare${n}DropArea`);

    if (btnDb) btnDb.addEventListener('click', () => setCompareSourceType(side, 'db'));
    if (btnFile) btnFile.addEventListener('click', () => setCompareSourceType(side, 'file'));

    if (fileInput) {
      fileInput.addEventListener('click', () => {
        fileInput.value = '';
      });
      fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
          handleSqlFileUpload(side, e.target.files[0]);
        }
      });
    }

    if (dropArea && fileInput) {
      dropArea.addEventListener('click', (e) => {
        if (e.target.id === `compare${n}BrowseBtn` || e.target.closest(`#compare${n}BrowseBtn`)) {
          return; // Native label will trigger fileInput
        }
        fileInput.click();
      });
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

    if (clearBtn) {
      clearBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        clearSqlFile(side);
      });
    }
  });

  function getCompareConn(side) {
    const n = side === 1 ? '1' : '2';
    const isFile = (side === 1 ? state.compare1Type : state.compare2Type) === 'file';
    if (isFile) {
      const data = side === 1 ? state.compare1FileData : state.compare2FileData;
      return {
        type: 'file',
        fileName: data?.name || `File ${n}`,
        tables: data?.tables || [],
        detailsObj: data?.detailsObj || {},
        sql: data?.sql || '',
      };
    }

    const useEnv = document.getElementById(`compare${n}UseEnv`)?.checked;
    const driver = document.getElementById('compareDriver')?.value;
    const conn = { type: 'db', useEnv };
    if (useEnv) return conn;
    if (driver === 'mongo') {
      const uriEl = document.getElementById(`compare${n}MongoUri`);
      conn.uri = (uriEl && uriEl.value.trim()) || '';
      return conn;
    }
    const portDefault = driver === 'mysql' ? '3306' : '5432';
    conn.host = document.getElementById(`compare${n}Host`)?.value.trim() || '127.0.0.1';
    conn.port = document.getElementById(`compare${n}Port`)?.value.trim() || portDefault;
    conn.database = document.getElementById(`compare${n}Database`)?.value.trim();
    conn.user = document.getElementById(`compare${n}User`)?.value.trim();
    conn.password = document.getElementById(`compare${n}Password`)?.value;
    return conn;
  }

  const compareDriverSelect = document.getElementById('compareDriver');
  const compareResultStage = document.getElementById('compareResultStage');
  const compareResultContainer = document.getElementById('compareResultContainer');

  function updateCompareFormVisibility() {
    if (!compareDriverSelect) return;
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

  if (compareDriverSelect) {
    compareDriverSelect.addEventListener('change', updateCompareFormVisibility);
    updateCompareFormVisibility();
  }

  document.getElementById('compareBtn')?.addEventListener('click', async () => {
    const driver = compareDriverSelect.value;
    const conn1 = getCompareConn(1);
    const conn2 = getCompareConn(2);
    const needDb = driver !== 'mongo';

    if (state.compare1Type === 'file' && (!state.compare1FileData || (state.compare1FileData.tablesCount === 0 && !state.compare1FileData.detailsObj))) {
      alert('Source 1: Please upload a .sql file.');
      return;
    }
    if (state.compare2Type === 'file' && (!state.compare2FileData || (state.compare2FileData.tablesCount === 0 && !state.compare2FileData.detailsObj))) {
      alert('Source 2: Please upload a .sql file.');
      return;
    }
    if (state.compare1Type === 'db' && !conn1.useEnv && (needDb ? !conn1.database : !conn1.uri)) {
      alert(needDb ? 'Source 1: set Database (or Use .env).' : 'Source 1: set MongoDB URI (or Use .env).');
      return;
    }
    if (state.compare2Type === 'db' && !conn2.useEnv && (needDb ? !conn2.database : !conn2.uri)) {
      alert(needDb ? 'Source 2: set Database (or Use .env).' : 'Source 2: set MongoDB URI (or Use .env).');
      return;
    }

    const insertRowLimit = parseInt(document.getElementById('compareRowLimit')?.value, 10) || 1000;
    const btn = document.getElementById('compareBtn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Comparing…';
    }
    if (compareResultStage) compareResultStage.hidden = false;
    if (compareResultContainer) {
      compareResultContainer.innerHTML = '<p class="compare-none">Running comparison diff…</p>';
    }

    try {
      const res = await fetch(`${API}/api/compare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ driver, conn1, conn2, insertRowLimit }),
      });
      const data = await res.json();
      if (!data.ok) {
        if (compareResultContainer) {
          compareResultContainer.innerHTML = `<p class="alert-banner error">${data.error || 'Compare failed'}</p>`;
        }
        return;
      }

      if (compareResultContainer) compareResultContainer.innerHTML = '';
      state.lastCompareResult = { data, conn1, conn2, driver };

      const esc = (s) =>
        String(s ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');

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
        targetSelect.innerHTML = targetOptions.map((o) => `<option value="${o.val}">${esc(o.label)}</option>`).join('');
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
        const target = targetSelect.value === '2' ? state.lastCompareResult.conn2 : state.lastCompareResult.conn1;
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
            setTimeout(() => {
              runError.hidden = true;
            }, 4000);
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
      const label1 = state.compare1Type === 'file' ? `${state.compare1FileData?.name || 'File 1'} (SQL File)` : `${env1}${db1}`;
      const label2 = state.compare2Type === 'file' ? `${state.compare2FileData?.name || 'File 2'} (SQL File)` : `${env2}${db2}`;
      const side1Name = state.compare1Type === 'file' ? state.compare1FileData?.name || 'File 1' : env1;
      const side2Name = state.compare2Type === 'file' ? state.compare2FileData?.name || 'File 2' : env2;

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
      if (compareResultContainer) {
        compareResultContainer.innerHTML = `<p class="alert-banner error">${err.message || 'Network error'}</p>`;
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg> Run Comparison`;
      }
    }
  });
}
