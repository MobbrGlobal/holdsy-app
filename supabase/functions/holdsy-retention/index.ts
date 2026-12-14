// Holdsy retention: deletes right to work evidence and records 2 years after a crew member's last job
// (Home Office: keep copies for the engagement plus 2 years). Daily cron calls this only when something is due.
// Safe to call by anyone: it only acts on what the database says is due (rtw_retention_due, service role only).

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" };

async function rpc(name: string, body: unknown) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, { method: "POST", headers: H, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`${name} failed: ${res.status} ${await res.text()}`);
  const txt = await res.text();
  return txt ? JSON.parse(txt) : null;
}

Deno.serve(async () => {
  const due: { crew_id: string; paths: string[] }[] = (await rpc("rtw_retention_due", { p_limit: 50 })) ?? [];
  let purged = 0, failed = 0;
  for (const d of due) {
    try {
      if (d.paths.length) {
        // Storage API bulk delete; missing files are not an error.
        const res = await fetch(`${SUPABASE_URL}/storage/v1/object/docs`, { method: "DELETE", headers: H, body: JSON.stringify({ prefixes: d.paths }) });
        if (!res.ok) throw new Error(`storage ${res.status}: ${await res.text()}`);
      }
      await rpc("rtw_retention_purge", { p_crew: d.crew_id });
      purged++;
    } catch (e) {
      console.error("retention", d.crew_id, String(e));
      failed++;
    }
  }
  return Response.json({ ok: true, due: due.length, purged, failed });
});
