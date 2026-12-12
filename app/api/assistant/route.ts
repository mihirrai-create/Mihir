import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const system = `You are MIRA, a capable, thoughtful AI assistant inside a multi-tool workspace.
Be specific, useful, honest, and direct. Avoid generic filler. Ask a concise clarifying question only when essential.
For coding tasks, produce complete, runnable solutions and explain setup, files, and limitations.
Never claim you performed actions, browsed live websites, created files, or tested code unless the application actually did so.
When asked for current facts without live search, clearly say that you cannot verify them live.
For presentation and document requests, organize content into a polished, usable structure.
Respect safety, privacy, and copyright.`;

export async function POST(req: NextRequest) {
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key) return NextResponse.json({ error: "MIRA needs a Gemini API key. Add GEMINI_API_KEY to .env.local or your deployment environment." }, { status: 503 });
    const body = await req.json();
    const messages = Array.isArray(body.messages) ? body.messages.slice(-24) : [];
    const mode = typeof body.mode === "string" ? body.mode : "chat";
    const valid = messages.filter((m: any) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .map((m: any) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content.slice(0, 18000) }] }));
    if (!valid.length) return NextResponse.json({ error: "Add a message first." }, { status: 400 });
    const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
    const prompt = mode === "build"
      ? system + "\n\nBUILD MODE: Act as a senior full-stack engineer. Return ONLY valid JSON with this exact shape: {\"name\":string,\"summary\":string,\"files\":[{\"path\":string,\"content\":string}]} . Generate a coherent, runnable multi-file project. Include package.json and README when appropriate. Use relative paths, no markdown fences, and do not omit essential files. Keep file contents complete. Never include secrets."
      : mode === "slides"
      ? system + "\n\nSLIDE MODE: Create a presentation plan. Return ONLY valid JSON: {\"title\":string,\"subtitle\":string,\"slides\":[{\"title\":string,\"bullets\":[string,string,string]}]} with 5-12 informative slides."
      : system;
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompt }] },
        contents: valid,
        generationConfig: { temperature: mode === "build" ? 0.25 : 0.65, maxOutputTokens: mode === "build" ? 12000 : 5000, responseMimeType: mode === "build" || mode === "slides" ? "application/json" : "text/plain" }
      })
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: data?.error?.message || "The AI provider returned an error." }, { status: response.status });
    const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("") || "";
    if (!text) return NextResponse.json({ error: "The model returned an empty response. Please try again." }, { status: 502 });
    return NextResponse.json({ text, model });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Unexpected server error." }, { status: 500 });
  }
}
