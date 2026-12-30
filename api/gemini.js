module.exports = async function handler(req, res) {
  const key = process.env.GEMINI_API_KEY;
  const code = process.env.APP_ACCESS_CODE;

  if (req.method === "GET") {
    if (!key || !code) return res.status(500).json({ ok: false, error: "Server variables missing" });
    if (req.headers["x-access-code"] !== code) return res.status(401).json({ ok: false, error: "Wrong access code" });
    return res.status(200).json({ ok: true, model: "gemini-3.5-flash-lite" });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!key || !code) return res.status(500).json({ error: "Server variables missing" });
  if (req.headers["x-access-code"] !== code) return res.status(401).json({ error: "Wrong access code" });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  if (body.imageEdit && body.imageEdit.image && typeof body.imageEdit.image.data === "string") {
    const source = body.imageEdit.image;
    const prompt = String(body.imageEdit.prompt || "").trim().slice(0, 1500);
    if (!prompt) return res.status(400).json({ error: "تصویر میں کیا تبدیلی کرنی ہے، وہ بتائیں۔" });
    if (source.data.length > 3400000) return res.status(413).json({ error: "تصویر بڑی ہے۔ چھوٹی تصویر منتخب کریں۔" });
    const mimeType = String(source.mimeType || "image/jpeg").split(";")[0].toLowerCase();
    if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) return res.status(400).json({ error: "Unsupported image format: " + mimeType });
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 55000);
      let response;
      try {
        response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ role: "user", parts: [
              { inline_data: { mime_type: mimeType, data: source.data } },
              { text: "Edit the supplied image according to this instruction: " + prompt + ". Preserve the original person's identity and important visual details unless the user explicitly asks to change them. Return the edited image, not just editing instructions." }
            ]}],
            generationConfig: { responseModalities: ["TEXT", "IMAGE"] }
          })
        });
      } finally { clearTimeout(timeout); }
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return res.status(502).json({ error: result.error?.message || "Gemini image editing request failed", upstreamStatus: response.status });
      const parts = result.candidates?.[0]?.content?.parts || [];
      const imagePart = parts.find(p => (p.inline_data || p.inlineData)?.data);
      const textReply = parts.filter(p => p.text && !p.thought).map(p => p.text).join(" ").trim();
      if (!imagePart) return res.status(502).json({ error: textReply || "Gemini نے کوئی ایڈٹ شدہ تصویر واپس نہیں کی۔" });
      const blob = imagePart.inline_data || imagePart.inlineData;
      return res.status(200).json({ reply: textReply || "تصویر ایڈٹ ہوگئی۔ مزید تبدیلی بتائیں۔", editedImage: { mimeType: blob.mime_type || blob.mimeType || "image/png", data: blob.data } });
    } catch (error) {
      return res.status(502).json({ error: error.name === "AbortError" ? "Image editing timed out. Try a smaller image." : "Could not reach Gemini image editing." });
    }
  }
  const audio = body.audio && typeof body.audio.data === "string" ? body.audio : null;
  const image = body.image && typeof body.image.data === "string" ? body.image : null;
  const video = body.video && typeof body.video.data === "string" ? body.video : null;
  const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
  const contents = messages.map(m => ({
    role: m.role === "model" ? "model" : "user",
    parts: [{ text: String(m.text || "").slice(0, 4000) }]
  }));
  if (audio) {
    if (audio.data.length > 3500000) return res.status(413).json({ error: "آواز بہت لمبی ہے۔ مختصر بول کر دوبارہ کوشش کریں۔" });
    const mimeType = String(audio.mimeType || "audio/mp4").split(";")[0].toLowerCase();
    const supported = ["audio/mp4", "audio/m4a", "audio/webm", "audio/ogg", "audio/wav", "audio/mpeg", "audio/aac"];
    if (!supported.includes(mimeType)) return res.status(400).json({ error: "Unsupported audio format: " + mimeType });
    const audioPart = { inline_data: { mime_type: mimeType, data: audio.data } };
    const prompt = "Listen carefully to the user's spoken audio in Urdu, Hindi, Roman Urdu, or English. Understand the meaning and respond conversationally; do not only transcribe. Reply in the same language. If the user speaks Urdu or Roman Urdu, write the answer in natural Urdu script.";
    const last = contents[contents.length - 1];
    if (last && last.role === "user") last.parts.push({ text: prompt }, audioPart);
    else contents.push({ role: "user", parts: [{ text: prompt }, audioPart] });
  }
  if (image) {
    if (image.data.length > 5000000) return res.status(413).json({ error: "تصویر بہت بڑی ہے۔ دوبارہ کوشش کریں۔" });
    const mimeType = String(image.mimeType || "image/jpeg").split(";")[0].toLowerCase();
    if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) return res.status(400).json({ error: "Unsupported image format: " + mimeType });
    const imagePart = { inline_data: { mime_type: mimeType, data: image.data } };
    const prompt = "Look carefully at the image supplied by the user, whether from the camera or photo gallery. Describe only what is visibly supported, and answer the user's question about it. Do not identify people or infer sensitive traits. If the user asks you to edit or generate an image, explain that image generation/editing is not available in this free-only version; never pretend an edit was made.";
    const last = contents[contents.length - 1];
    if (last && last.role === "user") last.parts.push({ text: prompt }, imagePart);
    else contents.push({ role: "user", parts: [{ text: prompt }, imagePart] });
  }
  if (video) {
    if (video.data.length > 3000000) return res.status(413).json({ error: "ویڈیو بہت بڑی ہے۔ مختصر ویڈیو بھیجیں۔" });
    const mimeType = String(video.mimeType || "video/mp4").split(";")[0].toLowerCase();
    if (!["video/mp4", "video/webm", "video/quicktime"].includes(mimeType)) return res.status(400).json({ error: "Unsupported video format: " + mimeType });
    const videoPart = { inline_data: { mime_type: mimeType, data: video.data } };
    const prompt = "Watch the user's uploaded video carefully. Describe the visible events and answer their question. Do not identify people or infer sensitive traits.";
    const last = contents[contents.length - 1];
    if (last && last.role === "user") last.parts.push({ text: prompt }, videoPart);
    else contents.push({ role: "user", parts: [{ text: prompt }, videoPart] });
  }
  if (!contents.length) return res.status(400).json({ error: "No message, audio, image, or video was provided." });

  const notes = Array.isArray(body.memories) ? body.memories.map(String).join("\n").slice(0, 3000) : "";
  const system = [
    "You are Saba (صبا), a capable, warm, natural conversational personal AI inspired by a futuristic JARVIS-style assistant.",
    "Speak naturally, clearly, confidently, and helpfully. Be concise when the user is speaking by voice, but give full explanations when asked.",
    "Reply in the user's language. For Urdu or Roman Urdu, use natural Urdu script; for Hindi, use Hindi; for English, use English.",
    "Be honest about capabilities. Never claim to have opened an app, changed an iPhone setting, sent a message, made a call, or completed an action unless the app actually performed it. Explain when an iPhone Shortcut or user permission is required.",
    "This is a free-only assistant. Never claim to generate or edit an image; image understanding is available when the selected Gemini model and free-tier quota permit it.",
    "Remember the conversation context in the supplied messages. Do not invent personal facts.",
    notes ? "User's saved notes:\n" + notes : ""
  ].filter(Boolean).join("\n\n");

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    let response;
    try {
      response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        signal: controller.signal,
        body: JSON.stringify({
          system_instruction: { parts: [{ text: system }] },
          contents,
          generationConfig: { temperature: 0.7, topP: 0.9, maxOutputTokens: 700 }
        })
      });
    } finally {
      clearTimeout(timeout);
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = data.error?.message || "Gemini API request failed";
      return res.status(502).json({ error: message, upstreamStatus: response.status });
    }
    const reply = (data.candidates?.[0]?.content?.parts || [])
      .filter(p => p.text && !p.thought)
      .map(p => p.text)
      .join("")
      .trim();
    if (!reply) return res.status(502).json({ error: "Gemini returned no text. Please try again." });
    return res.status(200).json({ reply, model: "gemini-3.5-flash-lite" });
  } catch (error) {
    const message = error.name === "AbortError" ? "Gemini took too long to respond. Try again." : "Could not reach Gemini. Check the API key and network.";
    return res.status(502).json({ error: message });
  }
};
