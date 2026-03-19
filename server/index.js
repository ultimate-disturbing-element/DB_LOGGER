import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { getDbConfig } from './config.js';
import { listTables, getDdlForTables, getIndexes, getRelationships, getTableDataAsInserts, executeSql, querySql, runMongoQuery } from './db.js';
import { askGemini } from './gemini.js';

const app = express();
app.use(cors());
// Allow large payloads for /api/execute (generated DDL + INSERTs can be big)
app.use(express.json({ limit: '50mb' }));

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
    const { driver, useEnv, tableNames, ...body } = req.body;
    if (!DRIVERS.includes(driver)) {
      return res.status(400).json({ ok: false, error: `driver must be one of: ${DRIVERS.join(', ')}` });
    }
    if (!Array.isArray(tableNames) || tableNames.length === 0) {
      return res.status(400).json({ ok: false, error: 'tableNames array required' });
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
    const { driver, useEnv, tableNames, ...body } = req.body;
    if (!DRIVERS.includes(driver)) {
      return res.status(400).json({ ok: false, error: `driver must be one of: ${DRIVERS.join(', ')}` });
    }
    if (!Array.isArray(tableNames) || tableNames.length === 0) {
      return res.status(400).json({ ok: false, error: 'tableNames array required' });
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
    const { driver, useEnv, tableNames, ...body } = req.body;
    if (!DRIVERS.includes(driver)) {
      return res.status(400).json({ ok: false, error: `driver must be one of: ${DRIVERS.join(', ')}` });
    }
    if (!Array.isArray(tableNames) || tableNames.length === 0) {
      return res.status(400).json({ ok: false, error: 'tableNames array required' });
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
    const { driver, conn1, conn2, insertRowLimit = 1000 } = req.body;
    if (!DRIVERS.includes(driver)) {
      return res.status(400).json({ ok: false, error: `driver must be one of: ${DRIVERS.join(', ')}` });
    }
    if (!conn1 || !conn2) {
      return res.status(400).json({ ok: false, error: 'conn1 and conn2 are required' });
    }
    const config1 = getDbConfig(driver, !!conn1.useEnv, conn1);
    const config2 = getDbConfig(driver, !!conn2.useEnv, conn2);
    const [tables1, tables2] = await Promise.all([
      listTables(driver, config1),
      listTables(driver, config2),
    ]);
    const set1 = new Set(tables1.map((t) => t.fullName));
    const set2 = new Set(tables2.map((t) => t.fullName));
    const onlyInFirst = tables1.filter((t) => !set2.has(t.fullName)).map((t) => t.fullName);
    const onlyInSecond = tables2.filter((t) => !set1.has(t.fullName)).map((t) => t.fullName);
    const inBoth = tables1.filter((t) => set2.has(t.fullName)).map((t) => t.fullName);

    const limit = Math.min(Math.max(Number(insertRowLimit) || 1000, 0), 5000);
    const firstOnlyDetails = [];
    for (const table of onlyInFirst) {
      try {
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
    const secondOnlyDetails = [];
    for (const table of onlyInSecond) {
      try {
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
    const { driver, useEnv, sql, query, ...body } = req.body;
    if (!DRIVERS.includes(driver)) {
      return res.status(400).json({ ok: false, error: `driver must be one of: ${DRIVERS.join(', ')}` });
    }
    const config = getDbConfig(driver, !!useEnv, body);
    if (driver === 'mongo') {
      const q = typeof query === 'string' ? JSON.parse(query) : query;
      const { documents } = await runMongoQuery(config, q);
      return res.json({ ok: true, documents });
    }
    if (driver === 'mysql' || driver === 'postgres') {
      if (!sql || typeof sql !== 'string') {
        return res.status(400).json({ ok: false, error: 'sql is required for MySQL/PostgreSQL.' });
      }
      const { columns, rows } = await querySql(driver, config, sql);
      return res.json({ ok: true, columns, rows });
    }
    return res.status(400).json({ ok: false, error: 'Unsupported driver for query.' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/gemini', async (req, res) => {
  try {
    const { prompt, ddl } = req.body;
    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ ok: false, error: 'prompt is required' });
    }
    if (!ddl || typeof ddl !== 'string') {
      return res.status(400).json({ ok: false, error: 'ddl is required' });
    }
    const result = await askGemini(prompt, ddl);
    res.json({ ok: true, result });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
