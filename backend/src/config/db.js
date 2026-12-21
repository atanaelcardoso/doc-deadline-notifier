import pg from 'pg';
import './env.js';

const { Pool } = pg;

const localHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]', 'db']);
const databaseHost = process.env.DATABASE_URL
  ? new URL(process.env.DATABASE_URL).hostname
  : process.env.PGHOST;
const isLocal = localHosts.has(databaseHost);

const sslConfig = isLocal ? false : { rejectUnauthorized: false };

const poolConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl: sslConfig,
    }
  : {
      host: process.env.PGHOST,
      port: Number(process.env.PGPORT || 5432),
      database: process.env.PGDATABASE,
      user: process.env.PGUSER,
      password: process.env.PGPASSWORD,
      ssl: sslConfig,
    };

export const pool = new Pool(poolConfig);
