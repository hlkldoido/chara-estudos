// Banco de dados SQLite (módulo nativo do Node — não precisa instalar nada).
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const DEFAULT_GOALS = [
  { key: 'javascript', name: 'JavaScript', icon: 'js', position: 1 },
  { key: 'python', name: 'Python', icon: 'py', position: 2 },
  { key: 'html', name: 'HTML', icon: 'html', position: 3 },
  { key: 'css', name: 'CSS', icon: 'css', position: 4 },
];

export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  migrate(db);
  return db;
}

function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS goals (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      key       TEXT NOT NULL UNIQUE,
      name      TEXT NOT NULL,
      icon      TEXT NOT NULL,
      progress  INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
      position  INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Um registro por dia (a data é a chave): "YYYY-MM-DD".
    CREATE TABLE IF NOT EXISTS logs (
      date      TEXT PRIMARY KEY,
      studied   INTEGER NOT NULL CHECK (studied IN (0, 1)),
      language  TEXT,
      minutes   INTEGER NOT NULL DEFAULT 0 CHECK (minutes BETWEEN 0 AND 1440),
      notes     TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS projects (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      name         TEXT NOT NULL,
      description  TEXT NOT NULL DEFAULT '',
      language     TEXT NOT NULL DEFAULT '',
      github_url   TEXT NOT NULL DEFAULT '',
      code         TEXT NOT NULL DEFAULT '',
      status       TEXT NOT NULL DEFAULT 'em_andamento',
      evaluation   TEXT,               -- JSON devolvido pela IA
      evaluated_at TEXT,
      eval_model   TEXT,
      created_at   TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Memória geral (nome do usuário, falas recentes da Chara etc.).
    CREATE TABLE IF NOT EXISTS meta (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const count = db.prepare('SELECT COUNT(*) AS n FROM goals').get().n;
  if (count === 0) {
    const ins = db.prepare('INSERT INTO goals (key, name, icon, position) VALUES (?, ?, ?, ?)');
    for (const g of DEFAULT_GOALS) ins.run(g.key, g.name, g.icon, g.position);
  }
}
