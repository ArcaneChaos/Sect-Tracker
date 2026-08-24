import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import 'dotenv/config';

const DB_PATH = process.env.DB_PATH || './data/sect.db';

// Ensure the parent directory exists (important for Railway volumes / fresh clones)
const dir = path.dirname(DB_PATH);
if (dir && dir !== '.' && !fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true });
}

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS members (
  discord_id TEXT PRIMARY KEY,
  guild_id TEXT NOT NULL,
  ign TEXT NOT NULL,
  br INTEGER NOT NULL,
  previous_br INTEGER,
  path TEXT,
  realm TEXT,
  stage TEXT,
  companion TEXT,
  is_f2p INTEGER DEFAULT 0,
  opt_out_giveaways INTEGER DEFAULT 0,
  is_approved INTEGER DEFAULT 0,
  comments TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  last_updated TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS br_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  discord_id TEXT NOT NULL,
  guild_id TEXT NOT NULL,
  br INTEGER NOT NULL,
  recorded_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (discord_id) REFERENCES members(discord_id)
);

CREATE INDEX IF NOT EXISTS idx_br_history_member ON br_history(discord_id, recorded_at);
CREATE INDEX IF NOT EXISTS idx_members_guild ON members(guild_id);
`);

// --- Member helpers ---
// NOTE: everything keyed on Discord snowflake IDs only. No real names, emails,
// or IP addresses are ever stored anywhere in this schema.

export function upsertMember({ discordId, guildId, ign, br, path: cultivationPath, realm, stage, companion, isF2p }) {
  const existing = getMember(discordId, guildId);
  const now = new Date().toISOString();

  if (existing) {
    db.prepare(`
      UPDATE members SET
        ign = ?, previous_br = ?, br = ?, path = ?, realm = ?, stage = ?,
        companion = COALESCE(?, companion), is_f2p = ?, last_updated = ?
      WHERE discord_id = ? AND guild_id = ?
    `).run(ign, existing.br, br, cultivationPath, realm, stage, companion, isF2p ? 1 : 0, now, discordId, guildId);
  } else {
    db.prepare(`
      INSERT INTO members (discord_id, guild_id, ign, br, previous_br, path, realm, stage, companion, is_f2p, is_approved, last_updated)
      VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, 0, ?)
    `).run(discordId, guildId, ign, br, cultivationPath, realm, stage, companion || null, isF2p ? 1 : 0, now);
  }

  db.prepare(`INSERT INTO br_history (discord_id, guild_id, br) VALUES (?, ?, ?)`).run(discordId, guildId, br);

  return getMember(discordId, guildId);
}

export function getMember(discordId, guildId) {
  return db.prepare(`SELECT * FROM members WHERE discord_id = ? AND guild_id = ?`).get(discordId, guildId);
}

export function listMembers(guildId, { approvedOnly = false } = {}) {
  if (approvedOnly) {
    return db.prepare(`SELECT * FROM members WHERE guild_id = ? AND is_approved = 1 ORDER BY br DESC`).all(guildId);
  }
  return db.prepare(`SELECT * FROM members WHERE guild_id = ? ORDER BY br DESC`).all(guildId);
}

export function setApproval(discordId, guildId, approved) {
  db.prepare(`UPDATE members SET is_approved = ? WHERE discord_id = ? AND guild_id = ?`).run(approved ? 1 : 0, discordId, guildId);
}

export function removeMember(discordId, guildId) {
  db.prepare(`DELETE FROM br_history WHERE discord_id = ? AND guild_id = ?`).run(discordId, guildId);
  db.prepare(`DELETE FROM members WHERE discord_id = ? AND guild_id = ?`).run(discordId, guildId);
}

export function setOptOut(discordId, guildId, optOut) {
  db.prepare(`UPDATE members SET opt_out_giveaways = ? WHERE discord_id = ? AND guild_id = ?`).run(optOut ? 1 : 0, discordId, guildId);
}

export function getBrHistory(discordId, guildId) {
  return db.prepare(`SELECT br, recorded_at FROM br_history WHERE discord_id = ? AND guild_id = ? ORDER BY recorded_at ASC`).all(discordId, guildId);
}

export function getGuildTotals(guildId) {
  return db.prepare(`
    SELECT COUNT(*) as memberCount, COALESCE(SUM(br),0) as totalBr, COALESCE(AVG(br),0) as avgBr
    FROM members WHERE guild_id = ? AND is_approved = 1
  `).get(guildId);
}
