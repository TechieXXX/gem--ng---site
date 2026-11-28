const hits = new Map();

const reply = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return reply(405, { error: "Method not allowed" });

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return reply(400, { error: "Bad request" });
  }

  if (body.website) return reply(200, { ok: true });

  const text = String(body.message || "").trim();
  if (!text) return reply(400, { error: "Write something first" });
  if (text.length > 500) return reply(400, { error: "Too long (500 max)" });

  const key = event.headers["x-nf-client-connection-ip"] || "unknown";
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < 60000);
  if (recent.length >= 5) return reply(429, { error: "Slow down, try again in a minute" });
  recent.push(now);
  hits.set(key, recent);

  const { BOT_TOKEN, CHAT_ID } = process.env;
  if (!BOT_TOKEN || !CHAT_ID) return reply(500, { error: "Server not set up yet" });

  try {
    const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text: `📩 New anonymous message\n\n${text}`,
        disable_web_page_preview: true,
      }),
    });
    if (!r.ok) return reply(502, { error: "Couldn't deliver it, try again" });
    return reply(200, { ok: true });
  } catch {
    return reply(502, { error: "Couldn't deliver it, try again" });
  }
};
