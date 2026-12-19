// PostgreSQL no Supabase. O frontend permanece independente do banco.
import pg from 'pg';
const { Pool } = pg;

export const DEFAULT_GOALS = [
  { key: 'javascript', name: 'JavaScript', icon: 'js', position: 1 },
  { key: 'python', name: 'Python', icon: 'py', position: 2 },
  { key: 'html', name: 'HTML', icon: 'html', position: 3 },
  { key: 'css', name: 'CSS', icon: 'css', position: 4 },
];

export async function openDb(connectionString) {
  if (!connectionString) throw new Error('DATABASE_URL não configurada. Adicione a conexão do Supabase nas variáveis do Render.');
  const pool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 15000,
  });
  await pool.query('SELECT 1');
  await migrate(pool);
  return pool;
}

async function migrate(db) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS goals (
      id BIGSERIAL PRIMARY KEY,
      key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      icon TEXT NOT NULL,
      progress INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
      position INTEGER NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS logs (
      date TEXT PRIMARY KEY,
      studied SMALLINT NOT NULL CHECK (studied IN (0, 1)),
      language TEXT,
      minutes INTEGER NOT NULL DEFAULT 0 CHECK (minutes BETWEEN 0 AND 1440),
      notes TEXT NOT NULL DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS projects (
      id BIGSERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      language TEXT NOT NULL DEFAULT '',
      github_url TEXT NOT NULL DEFAULT '',
      code TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'em_andamento',
      evaluation JSONB,
      evaluated_at TIMESTAMPTZ,
      eval_model TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  const { rows } = await db.query('SELECT COUNT(*)::int AS n FROM goals');
  if (rows[0].n === 0) {
    for (const g of DEFAULT_GOALS) {
      await db.query(
        'INSERT INTO goals (key, name, icon, position) VALUES ($1, $2, $3, $4) ON CONFLICT (key) DO NOTHING',
        [g.key, g.name, g.icon, g.position],
      );
    }
  }
}
