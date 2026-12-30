import mysql, {
  type Pool,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from 'mysql2/promise';

type SqlValue = string | number | boolean | Date | Buffer | null;

const globalForMysql = globalThis as typeof globalThis & {
  upmartMysqlPool?: Pool;
};

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required to connect to MySQL.');
  }
  if (!globalForMysql.upmartMysqlPool) {
    const url = new URL(process.env.DATABASE_URL);
    globalForMysql.upmartMysqlPool = mysql.createPool({
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.replace(/^\/+/, '')),
      waitForConnections: true,
      connectionLimit: Number(url.searchParams.get('connection_limit') || 5),
      queueLimit: 0,
      supportBigNumbers: true,
      bigNumberStrings: true,
      decimalNumbers: true,
      timezone: 'Z',
    });
  }
  return globalForMysql.upmartMysqlPool;
}

export async function queryRows<T extends RowDataPacket = RowDataPacket>(sql: string, values: SqlValue[] = []) {
  const [rows] = await getPool().execute<T[]>(sql, values);
  return rows;
}

export async function execute(sql: string, values: SqlValue[] = []) {
  const [result] = await getPool().execute<ResultSetHeader>(sql, values);
  return result;
}

export async function withTransaction<T>(callback: (connection: PoolConnection) => Promise<T>) {
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
