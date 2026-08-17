/**
 * Robust parser for SQL dump/DDL files to extract table definitions and INSERT statements.
 */
export function parseSqlDump(sqlString) {
  if (!sqlString || typeof sqlString !== 'string') {
    return { tables: [], details: new Map() };
  }

  const tablesMap = new Map();
  let i = 0;
  const len = sqlString.length;
  let currentStmt = '';
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let inBacktick = false;
  let inBlockComment = false;
  let inLineComment = false;

  const statements = [];

  while (i < len) {
    const char = sqlString[i];
    const nextChar = i + 1 < len ? sqlString[i + 1] : '';

    // Handle comments outside of strings
    if (!inSingleQuote && !inDoubleQuote && !inBacktick) {
      if (!inBlockComment && !inLineComment) {
        if (char === '/' && nextChar === '*') {
          inBlockComment = true;
          i += 2;
          continue;
        }
        if ((char === '-' && nextChar === '-') || char === '#') {
          inLineComment = true;
          i += (char === '-' ? 2 : 1);
          continue;
        }
      } else if (inBlockComment) {
        if (char === '*' && nextChar === '/') {
          inBlockComment = false;
          i += 2;
          continue;
        }
        i++;
        continue;
      } else if (inLineComment) {
        if (char === '\n' || char === '\r') {
          inLineComment = false;
        }
        i++;
        continue;
      }
    }

    // Inside normal SQL statement text
    if (!inBlockComment && !inLineComment) {
      if (char === "'" && !inDoubleQuote && !inBacktick) {
        if (inSingleQuote && sqlString[i - 1] === '\\') {
          // escaped quote in MySQL
        } else if (inSingleQuote && nextChar === "'") {
          // SQL standard escaped single quote
          currentStmt += "''";
          i += 2;
          continue;
        } else {
          inSingleQuote = !inSingleQuote;
        }
      } else if (char === '"' && !inSingleQuote && !inBacktick) {
        if (inDoubleQuote && sqlString[i - 1] === '\\') {
          // escaped quote
        } else {
          inDoubleQuote = !inDoubleQuote;
        }
      } else if (char === '`' && !inSingleQuote && !inDoubleQuote) {
        inBacktick = !inBacktick;
      }

      if (char === ';' && !inSingleQuote && !inDoubleQuote && !inBacktick) {
        const stmt = currentStmt.trim();
        if (stmt) statements.push(stmt);
        currentStmt = '';
        i++;
        continue;
      }

      currentStmt += char;
    }
    i++;
  }

  if (currentStmt.trim()) {
    statements.push(currentStmt.trim());
  }

  const createTableRegex = /^CREATE\s+(?:OR\s+REPLACE\s+)?(?:TEMPORARY\s+|TEMP\s+|UNLOGGED\s+|GLOBAL\s+TEMPORARY\s+|LOCAL\s+TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[`"\[]?([a-zA-Z0-9_$-]+)[`"\]]?\.)?([`"\[]?([a-zA-Z0-9_$-]+)[`"\]]?)/i;
  const insertRegex = /^INSERT\s+(?:LOW_PRIORITY\s+|DELAYED\s+|HIGH_PRIORITY\s+|IGNORE\s+)?INTO\s+(?:[`"\[]?([a-zA-Z0-9_$-]+)[`"\]]?\.)?([`"\[]?([a-zA-Z0-9_$-]+)[`"\]]?)/i;

  function cleanIdentifier(str) {
    if (!str) return '';
    return str.replace(/^[`"\[]+|[`"\]]+$/g, '').trim();
  }

  for (const stmt of statements) {
    const createMatch = stmt.match(createTableRegex);
    if (createMatch) {
      const rawSchema = createMatch[1] && createMatch[2] ? createMatch[1] : undefined;
      const rawName = createMatch[2] || createMatch[1];
      const tableName = cleanIdentifier(rawName);
      if (tableName) {
        const ddl = stmt.endsWith(';') ? stmt : `${stmt};`;
        if (tablesMap.has(tableName)) {
          const existing = tablesMap.get(tableName);
          existing.ddl = ddl;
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
      continue;
    }

    const insertMatch = stmt.match(insertRegex);
    if (insertMatch) {
      const rawName = insertMatch[2] || insertMatch[1];
      const tableName = cleanIdentifier(rawName);
      if (tableName) {
        const insertSql = stmt.endsWith(';') ? stmt : `${stmt};`;
        let count = 1;
        const valuesIndex = stmt.search(/\bVALUES\s*\(/i);
        if (valuesIndex !== -1) {
          const valsPart = stmt.slice(valuesIndex);
          const tuples = valsPart.match(/\)\s*,\s*\(/g);
          if (tuples) {
            count = tuples.length + 1;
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
