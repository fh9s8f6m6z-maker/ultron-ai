module.exports = async function handler(req, res) {
  const key = process.env.GEMINI_API_KEY;
  const code = process.env.APP_ACCESS_CODE;

  if (!key || !code) return res.status(500).json({ error: "Server variables missing" });
  if (req.headers["x-access-code"] !== code) return res.status(401).json({ error: "Wrong access code" });
  if (req.method === "GET") return res.status(200).json({ ok: true });
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const body = req.body || {};
  const audio = body.audio && typeof body.audio.data === "string" ? body.audio : null;
  const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
  if (!messages.length && !audio) return res.status(400).json({ error: "No message or audio" });

  const notes = Array.isArray(body.memories) ? body.memories.join("\n").slice(0, 3000) : "";
  const contents = messages.map(m => ({
    role: m.role === "model" ? "model" : "user",
    parts: [{ text: String(m.text || "").slice(0, 4000) }]
  }));

  if (audio) {
    if (audio.data.length > 12000000) return res.status(413).json({ error: "Audio is too large. Please speak for a shorter time." });
    const mimeType = String(audio.mimeType || "audio/mp4").split(";")[0];
    const supported = ["audio/mp4","audio/m4a","audio/webm","audio/ogg","audio/wav","audio/mpeg","audio/aac"];
    if (!supported.includes(mimeType)) return res.status(400).json({ error: "Unsupported microphone audio format: " + mimeType });
    const audioPart = { inline_data: { mime_type: mimeType, data: audio.data } };
    const prompt = "Listen to the user's spoken audio. Understand the language they speak, including Urdu, Hindi, or Roman Urdu. Reply naturally and conversationally in the same language. Do not merely transcribe; answer what they said.";
    if (contents.length && contents[contents.length - 1].role === "user") {
      contents[contents.length - 1].parts.push({ text: prompt }, audioPart);
    } else {
      contents.push({ role: "user", parts: [{ text: prompt }, audioPart] });
    }
  }

  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: "You are Saba (صبا), the warm, friendly female-voiced conversational assistant inside ULTRON AI. Speak naturally like a person on a phone call. When the user speaks Urdu or Roman Urdu, reply in natural Urdu script; when the user speaks Hindi, reply in Hindi. Keep spoken replies concise, warm, and easy to say aloud. Remember the conversation context. Never claim you changed phone settings, sent messages, made calls, or controlled another app unless a real connected tool actually completed that action. Explain when iPhone permissions or an external action are required. " + (notes ? "Saved notes:\n" + notes : "") }] },
        contents,
        generationConfig: {}
      })
    });
    const data = await response.json();
    if (!response.ok) return res.status(502).json({ error: data.error?.message || "Gemini error" });
    const reply = (data.candidates?.[0]?.content?.parts || []).filter(p => p.text && !p.thought).map(p => p.text).join("");
    if (!reply) return res.status(502).json({ error: "No AI response" });
    return res.status(200).json({ reply });
  } catch (error) {
    return res.status(502).json({ error: "Could not reach Gemini" });
  }
};
