import mysql from 'mysql2/promise';

// Prefer IPv4 to avoid ECONNREFUSED when MySQL listens on 127.0.0.1 only
function toIpv4Host(host) {
  if (!host || String(host).trim() === 'localhost') return '127.0.0.1';
  return host;
}

function getConnectionConfig(config) {
  if (config.url) {
    const url = String(config.url).replace(/localhost/g, '127.0.0.1');
    return { uri: url };
  }
  return {
    host: toIpv4Host(config.host),
    port: parseInt(config.port, 10) || 3306,
    database: config.database,
    user: config.user,
    password: config.password ?? '',
  };
}

export async function listTables(config) {
  const connConfig = getConnectionConfig(config);
  const conn = connConfig.uri
    ? await mysql.createConnection(connConfig.uri)
    : await mysql.createConnection(connConfig);
  try {
    const db = conn.config.database;
    if (!db) {
      throw new Error('Database name is required. Select one database when connecting.');
    }
    const [rows] = await conn.query(
      `SELECT TABLE_SCHEMA AS table_schema, TABLE_NAME AS table_name
       FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'
       ORDER BY TABLE_NAME`,
      [db]
    );
    return rows.map((row) => ({
      schema: row.table_schema,
      name: row.table_name,
      fullName: row.table_name,
    }));
  } finally {
    await conn.end();
  }
}

export async function getDdlForTables(config, tableNames) {
  const connConfig = getConnectionConfig(config);
  const conn = connConfig.uri
    ? await mysql.createConnection(connConfig.uri)
    : await mysql.createConnection(connConfig);
  try {
    const defaultDb = conn.config.database;
    const parts = [];
    for (const fullName of tableNames) {
      const [schema, name] = fullName.includes('.') ? fullName.split('.') : [defaultDb, fullName];
      const schemaId = conn.escapeId(schema);
      const nameId = conn.escapeId(name);
      const [rows] = await conn.query(`SHOW CREATE TABLE ${schemaId}.${nameId}`);
      if (rows && rows[0]) {
        const key = Object.keys(rows[0]).find((k) => k.toLowerCase().startsWith('create table'));
        if (key) {
          let ddl = rows[0][key];
          // Remove database name so DDL is `CREATE TABLE `table`` not `CREATE TABLE `db`.`table``
          ddl = ddl.replace(/^(\s*CREATE\s+TABLE\s+)`[^`]+`\.(`[^`]+`)/i, '$1$2');
          if (!/;\s*$/.test(ddl.trim())) ddl = ddl.trimEnd() + ';';
          parts.push(ddl);
        }
      }
    }
    return parts.join('\n\n');
  } finally {
    await conn.end();
  }
}

export async function getIndexes(config, tableNames) {
  const connConfig = getConnectionConfig(config);
  const conn = connConfig.uri
    ? await mysql.createConnection(connConfig.uri)
    : await mysql.createConnection(connConfig);
  try {
    const defaultDb = conn.config.database;
    const result = [];
    for (const fullName of tableNames) {
      const [schema, name] = fullName.includes('.') ? fullName.split('.') : [defaultDb, fullName];
      const schemaId = conn.escapeId(schema);
      const nameId = conn.escapeId(name);
      const [rows] = await conn.query(`SHOW INDEX FROM ${schemaId}.${nameId}`);
      const byKey = {};
      for (const row of rows || []) {
        const key = row.Key_name;
        if (!byKey[key]) byKey[key] = { name: key, columns: [], unique: row.Non_unique === 0 };
        byKey[key].columns.push(row.Column_name);
      }
      result.push({
        table: fullName,
        indexes: Object.values(byKey).map((idx) => ({
          name: idx.name,
          definition: (idx.unique ? 'UNIQUE ' : '') + idx.columns.join(', '),
        })),
      });
    }
    return result;
  } finally {
    await conn.end();
  }
}

export async function getRelationships(config, tableNames) {
  const connConfig = getConnectionConfig(config);
  const conn = connConfig.uri
    ? await mysql.createConnection(connConfig.uri)
    : await mysql.createConnection(connConfig);
  try {
    const defaultDb = conn.config.database;
    const set = new Set(tableNames);
    const relationships = [];
    const [rows] = await conn.query(`
      SELECT TABLE_SCHEMA AS from_schema, TABLE_NAME AS from_table, COLUMN_NAME AS from_column,
             REFERENCED_TABLE_SCHEMA AS to_schema, REFERENCED_TABLE_NAME AS to_table, REFERENCED_COLUMN_NAME AS to_column
      FROM information_schema.KEY_COLUMN_USAGE
      WHERE REFERENCED_TABLE_NAME IS NOT NULL
    `);
    const toFull = (s, t) => (s === defaultDb ? t : `${s}.${t}`);
    for (const row of rows || []) {
      const fromTable = toFull(row.from_schema, row.from_table);
      const toTable = toFull(row.to_schema, row.to_table);
      if (set.has(fromTable) && set.has(toTable))
        relationships.push({
          fromTable,
          fromColumn: row.from_column,
          toTable,
          toColumn: row.to_column,
        });
    }
    return relationships;
  } finally {
    await conn.end();
  }
}

export async function getTableDataAsInserts(config, tableName, rowLimit = 1000) {
  const connConfig = getConnectionConfig(config);
  const conn = connConfig.uri
    ? await mysql.createConnection(connConfig.uri)
    : await mysql.createConnection(connConfig);
  try {
    const defaultDb = conn.config.database;
    const [schema, name] = tableName.includes('.') ? tableName.split('.') : [defaultDb, tableName];
    const schemaId = conn.escapeId(schema);
    const nameId = conn.escapeId(name);
    const [colRows] = await conn.query(
      `SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION`,
      [schema, name]
    );
    const columnNames = colRows.map((r) => r.COLUMN_NAME);
    if (columnNames.length === 0) return { inserts: [], rowCount: 0 };
    const qual = `${schemaId}.${nameId}`;
    const [rows] = await conn.query(`SELECT * FROM ${qual} LIMIT ?`, [rowLimit]);
    // Use table name only (no db prefix) so SQL runs in any selected database
    const tableId = nameId;
    const inserts = rows.map((row) => {
      const vals = columnNames.map((col) => conn.escape(row[col]));
      const colsList = columnNames.map((c) => conn.escapeId(c)).join(', ');
      return `INSERT INTO ${tableId} (${colsList}) VALUES (${vals.join(', ')});`;
    });
    return { inserts, rowCount: rows.length };
  } finally {
    await conn.end();
  }
}

export async function executeSql(config, sql) {
  const connConfig = getConnectionConfig(config);
  const opts = connConfig.uri
    ? { uri: connConfig.uri, multipleStatements: true }
    : { ...connConfig, multipleStatements: true };
  const conn = await mysql.createConnection(opts);
  try {
    await conn.query(sql);
  } finally {
    await conn.end();
  }
}

/** Run a single query and return result set (for SELECT). Returns { columns, rows }. */
export async function querySql(config, sql) {
  const connConfig = getConnectionConfig(config);
  const conn = await mysql.createConnection(connConfig);
  try {
    const [rows, fields] = await conn.query(sql);
    const columns = fields ? fields.map((f) => f.name) : [];
    const rowList = Array.isArray(rows) ? rows : [];
    return { columns, rows: rowList };
  } finally {
    await conn.end();
  }
}
