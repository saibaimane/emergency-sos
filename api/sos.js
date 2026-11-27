const stages = ["waiting", "accepted", "ready", "complete"];
const categories = ["general", "injury", "breathing", "other"];

function respond(response, status, body) {
  response.setHeader("Cache-Control", "no-store");
  response.status(status).json(body);
}

export default async function handler(request, response) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return respond(response, 503, { error: "Backend is not configured" });

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json"
  };
  const endpoint = `${url}/rest/v1/practice_sos?id=eq.1`;
  try {
    if (request.method === "GET") {
      const result = await fetch(`${endpoint}&select=id,category,stage,events&limit=1`, { headers });
      if (!result.ok) throw new Error(await result.text());
      const [incident] = await result.json();
      return respond(response, 200, { incident: incident || null });
    }

    if (request.method === "POST") {
      if (!categories.includes(request.body?.category)) return respond(response, 400, { error: "Invalid category" });
      const result = await fetch(`${url}/rest/v1/practice_sos?on_conflict=id`, {
        method: "POST",
        headers: { ...headers, Prefer: "resolution=merge-duplicates,return=representation" },
        body: JSON.stringify({ id: 1, category: request.body.category, stage: "waiting", events: [{ stage: "waiting", at: new Date().toISOString() }] })
      });
      if (!result.ok) throw new Error(await result.text());
      const [incident] = await result.json();
      return respond(response, 200, { incident });
    }

    if (request.method === "PATCH") {
      const { stage } = request.body || {};
      if (!stages.includes(stage)) return respond(response, 400, { error: "Invalid stage" });
      const [current] = await (await fetch(`${endpoint}&select=*&limit=1`, { headers })).json();
      if (!current) return respond(response, 404, { error: "No active request" });
      const nextStage = stages[stages.indexOf(current.stage) + 1];
      if (stage !== nextStage) return respond(response, 409, { error: "Request status has changed" });
      const updated = { stage, events: [...current.events, { stage, at: new Date().toISOString() }] };
      const result = await fetch(endpoint, {
        method: "PATCH",
        headers: { ...headers, Prefer: "return=representation" },
        body: JSON.stringify(updated)
      });
      if (!result.ok) throw new Error(await result.text());
      const [incident] = await result.json();
      return respond(response, 200, { incident });
    }

    if (request.method === "DELETE") {
      const result = await fetch(endpoint, { method: "DELETE", headers });
      if (!result.ok) throw new Error(await result.text());
      return respond(response, 200, { incident: null });
    }

    response.setHeader("Allow", "GET, POST, PATCH, DELETE");
    return respond(response, 405, { error: "Method not allowed" });
  } catch (error) {
    console.error("SOS API error", error);
    return respond(response, 502, { error: "Could not reach the practice database" });
  }
}
