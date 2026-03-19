import { MongoClient } from 'mongodb';

export async function listTables(config) {
  const uri = config.uri;
  if (!uri) throw new Error('MONGODB_URI (or uri) is required');
  const client = new MongoClient(uri);
  await client.connect();
  try {
    const db = client.db();
    const collections = await db.listCollections().toArray();
    return collections.map((c) => ({
      schema: '',
      name: c.name,
      fullName: c.name,
    }));
  } finally {
    await client.close();
  }
}

/**
 * Return "DDL-like" structure for selected collections: name, indexes, and field names only (from one doc).
 * No document data is included.
 */
export async function getDdlForTables(config, tableNames) {
  const uri = config.uri;
  if (!uri) throw new Error('MONGODB_URI (or uri) is required');
  const client = new MongoClient(uri);
  await client.connect();
  try {
    const db = client.db();
    const parts = [];
    for (const collName of tableNames) {
      const coll = db.collection(collName);
      const indexList = await coll.indexes().toArray();
      const indexSpecs = indexList
        .map((idx) => `  - ${idx.name}: ${JSON.stringify(idx.key)}`)
        .join('\n');
      let fieldNames = '';
      const sample = await coll.findOne({}, { projection: { _id: 0 }, limit: 1 });
      if (sample && typeof sample === 'object') {
        const keys = Object.keys(sample);
        fieldNames = keys.length ? `  Field names (from one doc, no data): ${keys.join(', ')}` : '  (no sample)';
      } else {
        fieldNames = '  (empty collection or no sample)';
      }
      parts.push(
        `COLLECTION: ${collName}\n` +
        `Indexes:\n${indexSpecs || '  (none)'}\n${fieldNames}`
      );
    }
    return parts.join('\n\n');
  } finally {
    await client.close();
  }
}

export async function getIndexes(config, tableNames) {
  const uri = config.uri;
  if (!uri) throw new Error('MONGODB_URI (or uri) is required');
  const client = new MongoClient(uri);
  await client.connect();
  try {
    const db = client.db();
    const result = [];
    for (const collName of tableNames) {
      const coll = db.collection(collName);
      const indexList = await coll.indexes().toArray();
      result.push({
        table: collName,
        indexes: indexList.map((idx) => ({
          name: idx.name,
          definition: JSON.stringify(idx.key),
        })),
      });
    }
    return result;
  } finally {
    await client.close();
  }
}

export async function getRelationships(config, tableNames) {
  return [];
}

export async function getTableDataAsInserts(config, tableName, rowLimit = 1000) {
  const uri = config.uri;
  if (!uri) throw new Error('MONGODB_URI (or uri) is required');
  const client = new MongoClient(uri);
  await client.connect();
  try {
    const db = client.db();
    const coll = db.collection(tableName);
    const docs = await coll.find({}).limit(rowLimit).toArray();
    const inserts = docs.map((doc) => {
      const str = JSON.stringify(doc);
      return `db.${tableName}.insertOne(${str});`;
    });
    return { inserts, rowCount: docs.length };
  } finally {
    await client.close();
  }
}

/**
 * Run a read-only query. query: { collection, filter?, pipeline?, limit? }.
 * If pipeline is provided runs aggregate; otherwise find with filter and limit.
 */
export async function runQuery(config, query) {
  const uri = config.uri;
  if (!uri) throw new Error('MONGODB_URI (or uri) is required');
  const { collection: collName, filter = {}, pipeline, limit = 1000 } = query;
  if (!collName || typeof collName !== 'string') throw new Error('query.collection is required');
  const client = new MongoClient(uri);
  await client.connect();
  try {
    const db = client.db();
    const coll = db.collection(collName);
    const cap = Math.min(Math.max(Number(limit) || 1000, 0), 10000);
    let documents;
    if (Array.isArray(pipeline) && pipeline.length > 0) {
      documents = await coll.aggregate([...pipeline, { $limit: cap }]).toArray();
    } else {
      documents = await coll.find(filter).limit(cap).toArray();
    }
    return { documents };
  } finally {
    await client.close();
  }
}
