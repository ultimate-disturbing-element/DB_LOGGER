import * as postgres from './db-postgres.js';
import * as mysql from './db-mysql.js';
import * as mongo from './db-mongo.js';

const drivers = {
  postgres,
  mysql,
  mongo,
};

export async function listTables(driver, config) {
  const d = drivers[driver];
  if (!d) throw new Error(`Unsupported driver: ${driver}. Use postgres, mysql, or mongo.`);
  return d.listTables(config);
}

export async function getDdlForTables(driver, config, tableNames) {
  const d = drivers[driver];
  if (!d) throw new Error(`Unsupported driver: ${driver}. Use postgres, mysql, or mongo.`);
  return d.getDdlForTables(config, tableNames);
}

export async function getIndexes(driver, config, tableNames) {
  const d = drivers[driver];
  if (!d) throw new Error(`Unsupported driver: ${driver}. Use postgres, mysql, or mongo.`);
  return d.getIndexes(config, tableNames);
}

export async function getRelationships(driver, config, tableNames) {
  const d = drivers[driver];
  if (!d) throw new Error(`Unsupported driver: ${driver}. Use postgres, mysql, or mongo.`);
  return d.getRelationships(config, tableNames);
}

export async function getTableDataAsInserts(driver, config, tableName, rowLimit) {
  const d = drivers[driver];
  if (!d || !d.getTableDataAsInserts) throw new Error(`Table data export not supported for driver: ${driver}.`);
  return d.getTableDataAsInserts(config, tableName, rowLimit);
}

export async function executeSql(driver, config, sql) {
  const d = drivers[driver];
  if (!d || !d.executeSql) throw new Error(`Execute SQL not supported for driver: ${driver}. Use MySQL or PostgreSQL.`);
  return d.executeSql(config, sql);
}

export async function querySql(driver, config, sql) {
  const d = drivers[driver];
  if (!d || !d.querySql) throw new Error(`Query not supported for driver: ${driver}. Use MySQL or PostgreSQL.`);
  return d.querySql(config, sql);
}

export async function runMongoQuery(config, query) {
  const d = drivers.mongo;
  if (!d || !d.runQuery) throw new Error('Mongo runQuery not available.');
  return d.runQuery(config, query);
}
