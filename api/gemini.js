
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Use POST." });
  }

  const key = process.env.GEMINI_API_KEY;
  const pass = process.env.APP_ACCESS_CODE;

  if (!key || !pass) {
    return res.status(500).json({ error: "Server settings missing." });
  }

  const { password, messages } = req.body || {};

  if (password !== pass) {
    return res.status(401).json({ error: "Wrong access code." });
  }

  if (
    !Array.isArray(messages) ||
    !messages.length ||
    messages.length > 20 ||
    !messages.every(
      m =>
        ["user", "assistant"].includes(m?.role) &&
        typeof m.content === "string"
    )
  ) {
    return res.status(400).json({ error: "Invalid messages." });
  }

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key
        },
        body: JSON.stringify({
          contents: messages.map(m => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: m.content }]
          })),
          generationConfig: { maxOutputTokens: 2000 }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(502).json({
        error: data.error?.message || "Gemini API error."
      });
    }

    const text = (data.candidates?.[0]?.content?.parts || [])
      .filter(p => p.text && !p.thought)
      .map(p => p.text)
      .join("");

    if (!text) {
      return res.status(502).json({ error: "No AI response." });
    }

    return res.status(200).json({ text });
  } catch {
    return res.status(502).json({ error: "Could not reach Gemini." });
  }
}
