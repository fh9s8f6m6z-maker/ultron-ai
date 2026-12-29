 
module.exports = async function handler(req, res) {
  const key = process.env.GEMINI_API_KEY;
  const code = process.env.APP_ACCESS_CODE;

  if (!key || !code) {
    return res.status(500).json({ error: "Server variables missing" });
  }

  if (req.headers["x-access-code"] !== code) {
    return res.status(401).json({ error: "Wrong access code" });
  }

  if (req.method === "GET") {
    return res.status(200).json({ ok: true });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = req.body || {};
  const messages = Array.isArray(body.messages)
    ? body.messages.slice(-12)
    : [];

  if (!messages.length) {
    return res.status(400).json({ error: "No message" });
  }

  const notes = Array.isArray(body.memories)
    ? body.memories.join("\n").slice(0, 3000)
    : "";

  const contents = messages.map(m => ({
    role: m.role === "model" ? "model" : "user",
    parts: [{ text: String(m.text || "").slice(0, 4000) }]
  }));

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key
        },
        body: JSON.stringify({
          system_instruction: {
            parts: [{
              text: "You are ULTRON AI, a futuristic Urdu-speaking assistant. Always reply in Urdu language using Urdu script when the user speaks Urdu or Roman Urdu. Never reply in English to an Urdu message unless the user requests English. Keep replies friendly, clear and natural. " + " +
                (notes ? "Saved notes:\n" + notes : "")
            }]
          },
          contents,
        
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(502).json({
        error: data.error?.message || "Gemini error"
      });
    }

    const reply = (data.candidates?.[0]?.content?.parts || [])
      .filter(p => p.text && !p.thought)
      .map(p => p.text)
      .join("");

    if (!reply) {
      return res.status(502).json({ error: "No AI response" });
    }

    return res.status(200).json({ reply });

  } catch (error) {
    return res.status(502).json({ error: "Could not reach Gemini" });
  }
}
