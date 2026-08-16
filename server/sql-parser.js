/**
 * Parse SQL dump/DDL files to extract table definitions and INSERT statements.
 */
export function parseSqlDump(sqlString) {
  if (!sqlString || typeof sqlString !== 'string') {
    return { tables: [], details: new Map() };
  }

  const tablesMap = new Map(); // tableName -> { table, name, fullName, schema, ddl, inserts: [], rowCount: 0 }
  const text = sqlString.replace(/\r\n/g, '\n');

  // Match CREATE TABLE statements (MySQL, PostgreSQL, SQLite, standard SQL)
  const createTableRegex = /CREATE\s+(?:OR\s+REPLACE\s+)?(?:TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[`"\[]?([a-zA-Z0-9_$]+)[`"\]]?\.)?([`"\[]?([a-zA-Z0-9_$]+)[`"\]]?)\s*\(([\s\S]*?)\)(?:[^;\n]*);?/gi;

  let match;
  while ((match = createTableRegex.exec(text)) !== null) {
    const rawSchema = match[1];
    const rawName = match[3] || match[2];
    const tableName = cleanIdentifier(rawName);
    if (!tableName) continue;

    const ddl = match[0].trim();
    if (!tablesMap.has(tableName)) {
      tablesMap.set(tableName, {
        table: tableName,
        name: tableName,
        fullName: tableName,
        schema: rawSchema ? cleanIdentifier(rawSchema) : undefined,
        ddl: ddl.endsWith(';') ? ddl : `${ddl};`,
        inserts: [],
        rowCount: 0,
      });
    }
  }

  // Match INSERT INTO statements
  const insertRegex = /INSERT\s+(?:LOW_PRIORITY\s+|DELAYED\s+|HIGH_PRIORITY\s+|IGNORE\s+)?INTO\s+(?:[`"\[]?([a-zA-Z0-9_$]+)[`"\]]?\.)?([`"\[]?([a-zA-Z0-9_$]+)[`"\]]?)\s*([\s\S]*?);/gi;

  while ((match = insertRegex.exec(text)) !== null) {
    const rawName = match[3] || match[2];
    const tableName = cleanIdentifier(rawName);
    if (!tableName) continue;

    const insertSql = match[0].trim();
    // Count tuples in VALUES (...), (...)
    const valuesMatch = insertSql.match(/VALUES\s*(\([\s\S]*?\)(?:\s*,\s*\([\s\S]*?\))*)/i);
    let count = 1;
    if (valuesMatch && valuesMatch[1]) {
      const tuples = valuesMatch[1].match(/\)\s*(?:,|$)/g);
      if (tuples && tuples.length > 0) {
        count = tuples.length;
      }
    }

    if (tablesMap.has(tableName)) {
      const t = tablesMap.get(tableName);
      t.inserts.push(insertSql);
      t.rowCount += count;
    } else {
      tablesMap.set(tableName, {
        table: tableName,
        name: tableName,
        fullName: tableName,
        ddl: `-- Table structure for ${tableName} not defined in SQL file`,
        inserts: [insertSql],
        rowCount: count,
      });
    }
  }

  const tables = Array.from(tablesMap.values()).map((t) => ({
    name: t.name,
    fullName: t.fullName,
    schema: t.schema,
  }));

  return {
    tables,
    details: tablesMap,
  };
}

function cleanIdentifier(str) {
  if (!str) return '';
  return str.replace(/^[`"\[]+|[`"\]]+$/g, '').trim();
}
