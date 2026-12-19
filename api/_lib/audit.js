export async function logAudit(db, { actor = "admin", action, entity, entityId = "", details = "" }) {
  if (!db) return;
  try {
    await db.execute({
      sql: `INSERT INTO audit_logs (actor, action, entity, entity_id, details, created_at)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        String(actor || "admin").slice(0, 64),
        String(action || "").slice(0, 64),
        String(entity || "").slice(0, 64),
        String(entityId || "").slice(0, 128),
        String(details || "").slice(0, 500),
        new Date().toISOString()
      ]
    });
  } catch (err) {
    console.warn("[audit log warning]", err && err.message);
  }
}
