import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDbConfig } from './config.js';
import { listTables, getDdlForTables, getIndexes, getRelationships, getTableDataAsInserts, executeSql, querySql, runMongoQuery } from './db.js';
import { askGemini } from './gemini.js';
import { parseSqlDump } from './sql-parser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.join(__dirname, '..', 'dist');

const app = express();
app.use(cors());
// Allow large payloads for /api/execute (generated DDL + INSERTs can be big)
app.use(express.json({ limit: '50mb' }));
app.use(express.static(distPath));

const DRIVERS = ['postgres', 'mysql', 'mongo'];

app.post('/api/connect', async (req, res) => {
  try {
    const { driver, useEnv, ...body } = req.body;
    if (!DRIVERS.includes(driver)) {
      return res.status(400).json({ ok: false, error: `driver must be one of: ${DRIVERS.join(', ')}` });
    }
    const config = getDbConfig(driver, !!useEnv, body);
    const tables = await listTables(driver, config);
    res.json({ ok: true, tables });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/ddl', async (req, res) => {
  try {
    const { driver, useEnv, ...body } = req.body;
    const tableNames = req.body.tableNames || req.body.tables;
    if (!DRIVERS.includes(driver)) {
      return res.status(400).json({ ok: false, error: `driver must be one of: ${DRIVERS.join(', ')}` });
    }
    if (!Array.isArray(tableNames) || tableNames.length === 0) {
      return res.status(400).json({ ok: false, error: 'tableNames or tables array required' });
    }
    const config = getDbConfig(driver, !!useEnv, body);
    const ddl = await getDdlForTables(driver, config, tableNames);
    res.json({ ok: true, ddl });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/indexes', async (req, res) => {
  try {
    const { driver, useEnv, ...body } = req.body;
    const tableNames = req.body.tableNames || req.body.tables;
    if (!DRIVERS.includes(driver)) {
      return res.status(400).json({ ok: false, error: `driver must be one of: ${DRIVERS.join(', ')}` });
    }
    if (!Array.isArray(tableNames) || tableNames.length === 0) {
      return res.status(400).json({ ok: false, error: 'tableNames or tables array required' });
    }
    const config = getDbConfig(driver, !!useEnv, body);
    const indexes = await getIndexes(driver, config, tableNames);
    res.json({ ok: true, indexes });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/relationships', async (req, res) => {
  try {
    const { driver, useEnv, ...body } = req.body;
    const tableNames = req.body.tableNames || req.body.tables;
    if (!DRIVERS.includes(driver)) {
      return res.status(400).json({ ok: false, error: `driver must be one of: ${DRIVERS.join(', ')}` });
    }
    if (!Array.isArray(tableNames) || tableNames.length === 0) {
      return res.status(400).json({ ok: false, error: 'tableNames or tables array required' });
    }
    const config = getDbConfig(driver, !!useEnv, body);
    const relationships = await getRelationships(driver, config, tableNames);
    res.json({ ok: true, relationships });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/compare', async (req, res) => {
  try {
    const { driver = 'mysql', conn1, conn2, insertRowLimit = 1000 } = req.body;
    if (!conn1 || !conn2) {
      return res.status(400).json({ ok: false, error: 'conn1 and conn2 are required' });
    }

    let tables1 = [];
    let tables2 = [];
    let fileDetails1 = null;
    let fileDetails2 = null;

    // Process Source 1 (SQL File or DB Connection)
    if (conn1.type === 'file') {
      if (conn1.tables && (conn1.detailsObj || conn1.details)) {
        tables1 = conn1.tables;
        const srcObj = conn1.detailsObj || conn1.details;
        fileDetails1 = srcObj instanceof Map ? srcObj : new Map(Object.entries(srcObj));
      } else {
        const parsed1 = parseSqlDump(conn1.sql || '');
        tables1 = parsed1.tables;
        fileDetails1 = parsed1.details;
      }
    } else {
      if (!DRIVERS.includes(driver)) {
        return res.status(400).json({ ok: false, error: `driver must be one of: ${DRIVERS.join(', ')}` });
      }
      const config1 = getDbConfig(driver, !!conn1.useEnv, conn1);
      tables1 = await listTables(driver, config1);
    }

    // Process Source 2 (SQL File or DB Connection)
    if (conn2.type === 'file') {
      if (conn2.tables && (conn2.detailsObj || conn2.details)) {
        tables2 = conn2.tables;
        const srcObj = conn2.detailsObj || conn2.details;
        fileDetails2 = srcObj instanceof Map ? srcObj : new Map(Object.entries(srcObj));
      } else {
        const parsed2 = parseSqlDump(conn2.sql || '');
        tables2 = parsed2.tables;
        fileDetails2 = parsed2.details;
      }
    } else {
      if (!DRIVERS.includes(driver)) {
        return res.status(400).json({ ok: false, error: `driver must be one of: ${DRIVERS.join(', ')}` });
      }
      const config2 = getDbConfig(driver, !!conn2.useEnv, conn2);
      tables2 = await listTables(driver, config2);
    }

    const set1 = new Set(tables1.map((t) => t.fullName));
    const set2 = new Set(tables2.map((t) => t.fullName));
    const onlyInFirst = tables1.filter((t) => !set2.has(t.fullName)).map((t) => t.fullName);
    const onlyInSecond = tables2.filter((t) => !set1.has(t.fullName)).map((t) => t.fullName);
    const inBoth = tables1.filter((t) => set2.has(t.fullName)).map((t) => t.fullName);

    const limit = Math.min(Math.max(Number(insertRowLimit) || 1000, 0), 5000);

    // Get details for tables only in Source 1
    const firstOnlyDetails = [];
    for (const table of onlyInFirst) {
      if (conn1.type === 'file' && fileDetails1) {
        const item = fileDetails1.get(table);
        firstOnlyDetails.push({
          table,
          ddl: item?.ddl || '-- (empty)',
          inserts: item?.inserts || [],
          rowCount: item?.rowCount || 0,
        });
      } else {
        try {
          const config1 = getDbConfig(driver, !!conn1.useEnv, conn1);
          const ddl = await getDdlForTables(driver, config1, [table]);
          let inserts = [];
          let rowCount = 0;
          try {
            const data = await getTableDataAsInserts(driver, config1, table, limit);
            inserts = data.inserts;
            rowCount = data.rowCount;
          } catch (e) {
            inserts = [`-- Failed to export data: ${e.message}`];
          }
          firstOnlyDetails.push({ table, ddl, inserts, rowCount });
        } catch (e) {
          firstOnlyDetails.push({ table, ddl: `-- Error: ${e.message}`, inserts: [], rowCount: 0 });
        }
      }
    }

    // Get details for tables only in Source 2
    const secondOnlyDetails = [];
    for (const table of onlyInSecond) {
      if (conn2.type === 'file' && fileDetails2) {
        const item = fileDetails2.get(table);
        secondOnlyDetails.push({
          table,
          ddl: item?.ddl || '-- (empty)',
          inserts: item?.inserts || [],
          rowCount: item?.rowCount || 0,
        });
      } else {
        try {
          const config2 = getDbConfig(driver, !!conn2.useEnv, conn2);
          const ddl = await getDdlForTables(driver, config2, [table]);
          let inserts = [];
          let rowCount = 0;
          try {
            const data = await getTableDataAsInserts(driver, config2, table, limit);
            inserts = data.inserts;
            rowCount = data.rowCount;
          } catch (e) {
            inserts = [`-- Failed to export data: ${e.message}`];
          }
          secondOnlyDetails.push({ table, ddl, inserts, rowCount });
        } catch (e) {
          secondOnlyDetails.push({ table, ddl: `-- Error: ${e.message}`, inserts: [], rowCount: 0 });
        }
      }
    }

    res.json({
      ok: true,
      onlyInFirst,
      onlyInSecond,
      inBoth,
      firstOnlyDetails,
      secondOnlyDetails,
      insertRowLimit: limit,
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/execute', async (req, res) => {
  try {
    const { driver, useEnv, sql, ...body } = req.body;
    if (driver !== 'mysql' && driver !== 'postgres') {
      return res.status(400).json({ ok: false, error: 'Execute is only supported for MySQL and PostgreSQL.' });
    }
    if (!sql || typeof sql !== 'string') {
      return res.status(400).json({ ok: false, error: 'sql is required.' });
    }
    const config = getDbConfig(driver, !!useEnv, body);
    await executeSql(driver, config, sql);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/query', async (req, res) => {
  try {
    const { driver, useEnv, ...body } = req.body;
    const sqlQuery = req.body.sql || req.body.query;
    if (!DRIVERS.includes(driver)) {
      return res.status(400).json({ ok: false, error: `driver must be one of: ${DRIVERS.join(', ')}` });
    }
    const config = getDbConfig(driver, !!useEnv, body);
    if (driver === 'mongo') {
      const q = typeof sqlQuery === 'string' ? JSON.parse(sqlQuery) : sqlQuery;
      const { documents } = await runMongoQuery(config, q);
      return res.json({ ok: true, documents });
    }
    if (driver === 'mysql' || driver === 'postgres') {
      if (!sqlQuery || typeof sqlQuery !== 'string') {
        return res.status(400).json({ ok: false, error: 'sql or query string is required for MySQL/PostgreSQL.' });
      }
      const { columns, rows } = await querySql(driver, config, sqlQuery);
      return res.json({ ok: true, columns, rows });
    }
    return res.status(400).json({ ok: false, error: 'Unsupported driver for query.' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/gemini', async (req, res) => {
  try {
    const { prompt, ddl, apiKey, model, useEnv } = req.body;
    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ ok: false, error: 'prompt is required' });
    }
    if (!ddl || typeof ddl !== 'string') {
      return res.status(400).json({ ok: false, error: 'ddl is required' });
    }
    const result = await askGemini(prompt, ddl, { apiKey, model, useEnv });
    res.json({ ok: true, result });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// SPA fallback
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(distPath, 'index.html'));
});

const PORT = process.env.PORT || 3002;
app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
