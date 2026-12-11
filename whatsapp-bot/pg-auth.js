import postgres from "postgres";
import { BufferJSON, initAuthCreds, proto } from "@whiskeysockets/baileys";

/**
 * Stores Baileys multi-file auth state inside PostgreSQL (Supabase/Neon)
 * so Render free-tier restarts/redeploys never wipe WhatsApp login session.
 */
export async function usePostgresAuthState(databaseUrl) {
  const sql = postgres(databaseUrl, {
    ssl: databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1") ? false : "require",
    prepare: false,
    max: 3,
    idle_timeout: 20,
    connect_timeout: 15,
  });

  await sql`
    CREATE TABLE IF NOT EXISTS whatsapp_auth_state (
      key_id TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `;

  async function readData(keyId) {
    const rows = await sql`SELECT value_json FROM whatsapp_auth_state WHERE key_id = ${keyId} LIMIT 1`;
    if (!rows[0]?.value_json) return null;
    return JSON.parse(rows[0].value_json, BufferJSON.reviver);
  }

  async function writeData(keyId, data) {
    const serialized = JSON.stringify(data, BufferJSON.replacer);
    await sql`
      INSERT INTO whatsapp_auth_state (key_id, value_json, updated_at)
      VALUES (${keyId}, ${serialized}, NOW())
      ON CONFLICT (key_id) DO UPDATE SET
        value_json = EXCLUDED.value_json,
        updated_at = NOW();
    `;
  }

  async function removeData(keyId) {
    await sql`DELETE FROM whatsapp_auth_state WHERE key_id = ${keyId}`;
  }

  async function clearAll() {
    await sql`DELETE FROM whatsapp_auth_state`;
  }

  const creds = (await readData("creds")) || initAuthCreds();

  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const data = {};
          await Promise.all(
            ids.map(async (id) => {
              let value = await readData(`${type}-${id}`);
              if (type === "app-state-sync-key" && value) {
                value = proto.Message.AppStateSyncKeyData.fromObject(value);
              }
              if (value !== null && value !== undefined) {
                data[id] = value;
              }
            }),
          );
          return data;
        },
        set: async (data) => {
          const tasks = [];
          for (const category of Object.keys(data)) {
            const categoryMap = data[category];
            if (!categoryMap) continue;
            for (const id of Object.keys(categoryMap)) {
              const value = categoryMap[id];
              const keyId = `${category}-${id}`;
              tasks.push(value ? writeData(keyId, value) : removeData(keyId));
            }
          }
          await Promise.all(tasks);
        },
        clear: async () => {
          await sql`DELETE FROM whatsapp_auth_state WHERE key_id <> 'creds'`;
        },
      },
    },
    saveCreds: async () => {
      await writeData("creds", creds);
    },
    clearAll,
    close: async () => {
      await sql.end({ timeout: 5 });
    },
  };
}
