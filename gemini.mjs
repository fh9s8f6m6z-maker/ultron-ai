const json = (body, status = 200) => Response.json(body, { status });

export default async (req) => {
  const key = process.env.GEMINI_API_KEY;
  const code = process.env.APP_ACCESS_CODE;
  if (!key || !code) return json({ error: "Server variables missing" }, 500);
  if (req.headers.get("x-access-code") !== code) return json({ error: "Wrong access code" }, 401);
  if (req.method === "GET") return json({ ok: true });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let body;
  try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }

  const contents = (Array.isArray(body?.messages) ? body.messages : []).slice(-12).map((m) => ({
    role: m?.role === "model" ? "model" : "user",
    parts: [{ text: String(m?.text ?? "").slice(0, 4000) }],
  }));
  if (!contents.length) return json({ error: "No message" }, 400);

  const notes = (Array.isArray(body.memories) ? body.memories : []).join("\n").slice(0, 3000);
  const system = "You are ULTRON AI, a calm, concise, helpful assistant with a futuristic tone. " +
    "Reply in the user's language. Never claim to control devices or browse the web." +
    (notes ? "\nUser's saved notes:\n" + notes : "");

  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ system_instruction: { parts: [{ text: system }] }, contents }),
    });
    const data = await res.json();
    if (!res.ok) return json({ error: data?.error?.message || "Gemini error" }, 502);
    const reply = data.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text || "").join("");
    return reply ? json({ reply }) : json({ error: "Gemini returned no text" }, 502);
  } catch {
    return json({ error: "Could not reach Gemini" }, 502);
  }
};

export const config = { path: "/api/gemini" };
