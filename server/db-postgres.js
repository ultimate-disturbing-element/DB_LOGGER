import pg from 'pg';

const { Client } = pg;

function getClient(config) {
  if (config.url) {
    return new Client({ connectionString: config.url });
  }
  return new Client({
    host: config.host || 'localhost',
    port: parseInt(config.port, 10) || 5432,
    database: config.database,
    user: config.user,
    password: config.password,
  });
}

export async function listTables(config) {
  const client = getClient(config);
  await client.connect();
  try {
    const r = await client.query(`
      SELECT table_schema, table_name
      FROM information_schema.tables
      WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
        AND table_type = 'BASE TABLE'
      ORDER BY table_schema, table_name
    `);
    return r.rows.map((row) => ({
      schema: row.table_schema,
      name: row.table_name,
      fullName: row.table_schema === 'public' ? row.table_name : `${row.table_schema}.${row.table_name}`,
    }));
  } finally {
    await client.end();
  }
}

export async function getDdlForTables(config, tableNames) {
  const client = getClient(config);
  await client.connect();
  try {
    const parts = [];
    for (const fullName of tableNames) {
      const [schema, name] = fullName.includes('.') ? fullName.split('.') : ['public', fullName];
      const createSql = await getTableDdl(client, schema, name);
      if (createSql) parts.push(createSql);
    }
    return parts.join('\n\n');
  } finally {
    await client.end();
  }
}

async function getTableDdl(client, schema, tableName) {
  const cols = await client.query(
    `SELECT column_name, data_type, character_maximum_length, numeric_precision, numeric_scale,
            is_nullable, column_default
     FROM information_schema.columns
     WHERE table_schema = $1 AND table_name = $2
     ORDER BY ordinal_position`,
    [schema, tableName]
  );

  const pks = await client.query(
    `SELECT a.attname
     FROM pg_index i
     JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
     JOIN pg_class c ON c.oid = i.indrelid
     JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = $1 AND c.relname = $2 AND i.indisprimary AND a.attnum > 0 AND NOT a.attisdropped`,
    [schema, tableName]
  );
  const pkSet = new Set(pks.rows.map((r) => r.attname));

  const fks = await client.query(
    `SELECT kcu.column_name, ccu.table_schema AS foreign_schema, ccu.table_name AS foreign_table, ccu.column_name AS foreign_column
     FROM information_schema.table_constraints tc
     JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
     JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.constraint_schema
     WHERE tc.table_schema = $1 AND tc.table_name = $2 AND tc.constraint_type = 'FOREIGN KEY'`,
    [schema, tableName]
  );

  const lines = [];
  const qualified = schema === 'public' ? `"${tableName}"` : `"${schema}"."${tableName}"`;
  lines.push(`CREATE TABLE ${qualified} (`);

  const colDefs = cols.rows.map((c) => {
    let def = `  "${c.column_name}" ${c.data_type}`;
    if (c.character_maximum_length) def += `(${c.character_maximum_length})`;
    else if (c.numeric_precision) def += `(${c.numeric_precision}${c.numeric_scale ? ',' + c.numeric_scale : ''})`;
    if (c.is_nullable === 'NO') def += ' NOT NULL';
    if (c.column_default) def += ` DEFAULT ${c.column_default}`;
    if (pkSet.has(c.column_name)) def += ' PRIMARY KEY';
    return def;
  });

  lines.push(colDefs.join(',\n'));

  for (const fk of fks.rows) {
    const ref = fk.foreign_schema === 'public'
      ? `"${fk.foreign_table}"("${fk.foreign_column}")`
      : `"${fk.foreign_schema}"."${fk.foreign_table}"("${fk.foreign_column}")`;
    lines[lines.length - 1] += `,\n  CONSTRAINT fk_${fk.column_name} FOREIGN KEY ("${fk.column_name}") REFERENCES ${ref}`;
  }

  lines.push(');');
  return lines.join('\n');
}

export async function getIndexes(config, tableNames) {
  const client = getClient(config);
  await client.connect();
  try {
    const result = [];
    for (const fullName of tableNames) {
      const [schema, name] = fullName.includes('.') ? fullName.split('.') : ['public', fullName];
      const r = await client.query(
        `SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = $1 AND tablename = $2 ORDER BY indexname`,
        [schema, name]
      );
      result.push({
        table: fullName,
        indexes: r.rows.map((row) => ({ name: row.indexname, definition: row.indexdef })),
      });
    }
    return result;
  } finally {
    await client.end();
  }
}

export async function getRelationships(config, tableNames) {
  const client = getClient(config);
  await client.connect();
  try {
    const set = new Set(tableNames);
    const relationships = [];
    for (const fullName of tableNames) {
      const [schema, name] = fullName.includes('.') ? fullName.split('.') : ['public', fullName];
      const r = await client.query(
        `SELECT
          kcu.column_name AS from_column,
          ccu.table_schema AS to_schema,
          ccu.table_name AS to_table,
          ccu.column_name AS to_column
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
        JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.constraint_schema
        WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema = $1 AND tc.table_name = $2`,
        [schema, name]
      );
      const toFull = (s, t) => (s === 'public' ? t : `${s}.${t}`);
      for (const row of r.rows) {
        const toTable = toFull(row.to_schema, row.to_table);
        if (set.has(toTable))
          relationships.push({
            fromTable: fullName,
            fromColumn: row.from_column,
            toTable,
            toColumn: row.to_column,
          });
      }
    }
    return relationships;
  } finally {
    await client.end();
  }
}

function escapePgValue(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number' && !Number.isNaN(val)) return String(val);
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (Buffer.isBuffer(val)) return "'\\x" + val.toString('hex') + "'";
  return "'" + String(val).replace(/'/g, "''").replace(/\\/g, '\\\\') + "'";
}

export async function getTableDataAsInserts(config, tableName, rowLimit = 1000) {
  const client = getClient(config);
  await client.connect();
  try {
    const [schema, name] = tableName.includes('.') ? tableName.split('.') : ['public', tableName];
    const qual = schema === 'public' ? `"${name}"` : `"${schema}"."${name}"`;
    const cols = await client.query(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2 ORDER BY ordinal_position`,
      [schema, name]
    );
    const columnNames = cols.rows.map((r) => r.column_name);
    if (columnNames.length === 0) return { inserts: [], rowCount: 0 };
    const colsList = columnNames.map((c) => `"${c}"`).join(', ');
    const r = await client.query(`SELECT * FROM ${qual} LIMIT $1`, [rowLimit]);
    const inserts = r.rows.map((row) => {
      const vals = columnNames.map((col) => escapePgValue(row[col]));
      return `INSERT INTO ${qual} (${colsList}) VALUES (${vals.join(', ')});`;
    });
    return { inserts, rowCount: r.rows.length };
  } finally {
    await client.end();
  }
}

/** Run multiple SQL statements (DDL/INSERT). Splits by semicolon; ignores empty and comment-only lines. */
export async function executeSql(config, sql) {
  const client = getClient(config);
  await client.connect();
  try {
    const statements = sql
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith('--'));
    for (const stmt of statements) {
      if (stmt) await client.query(stmt);
    }
  } finally {
    await client.end();
  }
}

/** Run a single query and return result set. Returns { columns, rows }. */
export async function querySql(config, sql) {
  const client = getClient(config);
  await client.connect();
  try {
    const result = await client.query(sql);
    const columns = (result.fields || []).map((f) => f.name);
    const rows = result.rows || [];
    return { columns, rows };
  } finally {
    await client.end();
  }
}
