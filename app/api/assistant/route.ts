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
    if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    const messages = Array.isArray(body.messages) ? body.messages.slice(-24) : [];
    const requestedMode = typeof body.mode === "string" ? body.mode : "chat";
    const mode = ["chat", "build", "slides"].includes(requestedMode) ? requestedMode : "chat";
    const existingProject = body.project && typeof body.project === "object" && Array.isArray(body.project.files) ? body.project : null;
    const valid = messages.filter((m: any) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .map((m: any) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content.slice(0, 18000) }] }));
    if (!valid.length) return NextResponse.json({ error: "Add a message first." }, { status: 400 });
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const prompt = mode === "build"
      ? system + "\n\nBUILD MODE: Act as a senior full-stack engineer. Return ONLY valid JSON with this exact shape: {\"name\":string,\"summary\":string,\"files\":[{\"path\":string,\"content\":string}]} . Generate a coherent, runnable multi-file project. Include package.json and README when appropriate. Use relative paths, no markdown fences, and do not omit essential files. Keep file contents complete. Never include secrets. If an EXISTING PROJECT is supplied, treat the latest user message as a change request: preserve working features, modify the relevant files, add/remove files only when needed, and return the COMPLETE updated project (not a patch). Keep file paths stable unless a rename is necessary."
      : mode === "slides"
      ? system + "\n\nSLIDE MODE: Create a presentation plan. Return ONLY valid JSON: {\"title\":string,\"subtitle\":string,\"slides\":[{\"title\":string,\"bullets\":[string,string,string]}]} with 5-12 informative slides."
      : system;
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompt }] },
        contents: mode === "build" && existingProject ? [...valid, { role: "user", parts: [{ text: "EXISTING PROJECT TO ITERATE ON (JSON):\\n" + JSON.stringify(existingProject).slice(0, 90000) }] }] : valid,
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
