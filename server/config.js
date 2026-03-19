/**
 * Use 127.0.0.1 instead of localhost to avoid IPv6 (::1) ECONNREFUSED when DB listens on IPv4 only.
 */
function resolveHost(host) {
  const h = typeof host === 'string' ? host.trim() : '';
  if (!h || h === 'localhost') return '127.0.0.1';
  return h;
}

function normalizeUrlLocalhost(url) {
  if (typeof url !== 'string' || !url) return url;
  return url.replace(/localhost/g, '127.0.0.1');
}

export function getDbConfig(driver, useEnv, body = {}) {
  if (useEnv) {
    return getConfigFromEnv(driver);
  }
  return normalizeBodyConfig(driver, body);
}

function getConfigFromEnv(driver) {
  if (driver === 'postgres') {
    if (process.env.POSTGRES_URL) {
      return { url: normalizeUrlLocalhost(String(process.env.POSTGRES_URL).trim()) };
    }
    return {
      host: resolveHost(process.env.POSTGRES_HOST),
      port: parseInt(process.env.POSTGRES_PORT, 10) || 5432,
      database: (process.env.POSTGRES_DATABASE || '').trim() || undefined,
      user: (process.env.POSTGRES_USER || '').trim() || undefined,
      password: process.env.POSTGRES_PASSWORD ?? '',
    };
  }
  if (driver === 'mysql') {
    if (process.env.MYSQL_URL) {
      return { url: normalizeUrlLocalhost(String(process.env.MYSQL_URL).trim()) };
    }
    return {
      host: resolveHost(process.env.MYSQL_HOST),
      port: parseInt(process.env.MYSQL_PORT, 10) || 3306,
      database: (process.env.MYSQL_DATABASE || '').trim() || undefined,
      user: (process.env.MYSQL_USER || '').trim() || undefined,
      password: process.env.MYSQL_PASSWORD ?? '',
    };
  }
  if (driver === 'mongo') {
    const uri = process.env.MONGODB_URI;
    return { uri: uri ? normalizeUrlLocalhost(String(uri).trim()) : undefined };
  }
  throw new Error(`Unknown driver: ${driver}`);
}

function normalizeBodyConfig(driver, body) {
  if (driver === 'postgres') {
    return {
      host: resolveHost(body.host),
      port: parseInt(body.port, 10) || 5432,
      database: body.database,
      user: body.user,
      password: body.password ?? '',
    };
  }
  if (driver === 'mysql') {
    return {
      host: resolveHost(body.host),
      port: parseInt(body.port, 10) || 3306,
      database: body.database,
      user: body.user,
      password: body.password ?? '',
    };
  }
  if (driver === 'mongo') {
    return {
      uri: body.uri || body.mongodb_uri,
    };
  }
  throw new Error(`Unknown driver: ${driver}`);
}
