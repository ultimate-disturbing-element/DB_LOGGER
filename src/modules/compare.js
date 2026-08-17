import { API } from './config.js';
import { state } from './state.js';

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
      const sizeStr =
        file.size > 1024 * 1024
          ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.round(file.size / 1024)} KB`;

      const fileData = {
        name: file.name,
        size: file.size,
        sql: text,
        tablesCount,
      };
      if (side === 1) state.compare1FileData = fileData;
      else state.compare2FileData = fileData;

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
    if (side === 1) state.compare1FileData = null;
    else state.compare2FileData = null;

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
    const isFile = (side === 1 ? state.compare1Type : state.compare2Type) === 'file';
    if (isFile) {
      const data = side === 1 ? state.compare1FileData : state.compare2FileData;
      return {
        type: 'file',
        fileName: data?.name || `File ${n}`,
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

    if (state.compare1Type === 'file' && (!state.compare1FileData || !state.compare1FileData.sql)) {
      alert('Source 1: Please upload a .sql file.');
      return;
    }
    if (state.compare2Type === 'file' && (!state.compare2FileData || !state.compare2FileData.sql)) {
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
