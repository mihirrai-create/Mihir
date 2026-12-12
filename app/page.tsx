"use client";

import { useEffect, useMemo, useState } from "react";
import { Bot, Code2, Presentation, FileText, Image as ImageIcon, Search, Send, Plus, Menu, Sparkles, Download, Trash2, PanelLeftClose, MessageSquare, Loader2, Copy, Check, Zap } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import pptxgen from "pptxgenjs";
import { Document, Packer, Paragraph, HeadingLevel } from "docx";

type Message = { role: "user" | "assistant"; content: string };
type ProjectFile = { path: string; content: string };
type Project = { name: string; summary: string; files: ProjectFile[] };
type Slide = { title: string; bullets: string[] };
type Deck = { title: string; subtitle: string; slides: Slide[] };

const modes = [
  { id: "chat", label: "Ask anything", icon: MessageSquare, hint: "Ask a question, explain an idea, or solve a problem." },
  { id: "build", label: "Vibe coding", icon: Code2, hint: "Describe an app or website. MIRA generates a real multi-file project." },
  { id: "slides", label: "Presentation", icon: Presentation, hint: "Describe your topic and MIRA creates a presentation you can export." }
] as const;

const starters = [
  { icon: Code2, title: "Build a complete app", prompt: "Build a polished task manager web app with add, edit, delete, filters and local persistence." },
  { icon: Presentation, title: "Create a presentation", prompt: "Create a 9-slide presentation about the future of renewable energy for students." },
  { icon: FileText, title: "Write a project report", prompt: "Write a structured project report about responsible use of artificial intelligence." },
  { icon: Search, title: "Explain something deeply", prompt: "Explain how large language models work, with examples and limitations." }
];

export default function Home() {
  const [mode, setMode] = useState<"chat" | "build" | "slides">("chat");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [project, setProject] = useState<Project | null>(null);
  const [deck, setDeck] = useState<Deck | null>(null);
  const [activeFile, setActiveFile] = useState(0);
  const [sidebar, setSidebar] = useState(true);
  const [copied, setCopied] = useState(false);
  const [editMode, setEditMode] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("mira-messages");
      if (saved) setMessages(JSON.parse(saved));
      const p = localStorage.getItem("mira-project");
      if (p) setProject(JSON.parse(p));
    } catch { /* ignore invalid local cache */ }
  }, []);
  useEffect(() => { try { localStorage.setItem("mira-messages", JSON.stringify(messages.slice(-60))); } catch {} }, [messages]);
  useEffect(() => { try { if (project) localStorage.setItem("mira-project", JSON.stringify(project)); } catch {} }, [project]);

  const currentMode = useMemo(() => modes.find(m => m.id === mode)!, [mode]);

  async function send(text = input) {
    const value = text.trim();
    if (!value || busy) return;
    const next = [...messages, { role: "user" as const, content: value }];
    setMessages(next); setInput(""); setBusy(true); setError(""); setDeck(null);
    try {
      const res = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode, messages: next, project: mode === "build" ? project : null }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      if (mode === "build") {
        const parsed = JSON.parse(data.text) as Project;
        if (!Array.isArray(parsed.files) || !parsed.files.length) throw new Error("The model did not return project files. Try a more specific request.");
        setProject(parsed); setActiveFile(0);
        setMessages(prev => [...prev, { role: "assistant", content: `Created **${parsed.name || "your project"}** with ${parsed.files.length} files. ${parsed.summary || ""}\n\nOpen the project panel to inspect files, or download the ZIP.` }]);
      } else if (mode === "slides") {
        const parsed = JSON.parse(data.text) as Deck;
        if (!Array.isArray(parsed.slides) || !parsed.slides.length) throw new Error("The model did not return a valid slide deck. Please try again.");
        setDeck(parsed);
        setMessages(prev => [...prev, { role: "assistant", content: `Created **${parsed.title}** with ${parsed.slides.length} slides. Use Export PPTX to download the PowerPoint file.` }]);
      } else setMessages(prev => [...prev, { role: "assistant", content: data.text }]);
    } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setBusy(false); }
  }

  function newChat() { setMessages([]); setProject(null); setDeck(null); setError(""); setEditMode(true); }
  async function exportZip() {
    if (!project) return;
    const zip = new JSZip();
    project.files.forEach(f => zip.file(f.path.replace(/^\/+/, ""), f.content));
    saveAs(await zip.generateAsync({ type: "blob" }), (project.name || "mira-project").toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".zip");
  }
  async function exportPptx() {
    if (!deck) return;
    const pptx = new pptxgen(); pptx.layout = "LAYOUT_WIDE"; pptx.author = "MIRA AI"; pptx.subject = deck.title; pptx.title = deck.title;
    pptx.theme = { headFontFace: "Aptos Display", bodyFontFace: "Aptos", lang: "en-US" };
    deck.slides.forEach((s, i) => {
      const slide = pptx.addSlide(); slide.background = { color: "0B1020" };
      slide.addText(s.title, { x: 0.65, y: 0.55, w: 11.9, h: 0.8, fontFace: "Aptos Display", fontSize: i === 0 ? 32 : 27, bold: true, color: "F5F7FF", margin: 0.04 });
      if (i === 0 && deck.subtitle) slide.addText(deck.subtitle, { x: 0.7, y: 1.55, w: 11, h: 0.5, fontSize: 17, color: "A5B4FC" });
      s.bullets.slice(0, 6).forEach((b, j) => slide.addText(b, { x: 1.0, y: (i === 0 ? 2.45 : 1.75) + j * 0.68, w: 11.1, h: 0.5, fontSize: 18, color: "DCE3F5", bullet: { indent: 16 }, breakLine: false, paraSpaceAfterPt: 12 }));
      slide.addText(String(i + 1).padStart(2, "0"), { x: 11.9, y: 6.95, w: 0.6, h: 0.25, fontSize: 10, color: "818CF8", align: "right" });
    });
    await pptx.writeFile({ fileName: (deck.title || "mira-presentation").replace(/[^a-z0-9]+/gi, "-") + ".pptx" });
  }
  async function exportDocx() {
    const text = messages.filter(m => m.role === "assistant").map(m => m.content).join("\n\n");
    if (!text) return;
    const paragraphs = text.split("\n").map(line => new Paragraph({ text: line.replace(/^#+\s*/, ""), heading: /^#{1,2}\s/.test(line) ? HeadingLevel.HEADING_1 : undefined }));
    const doc = new Document({ sections: [{ children: paragraphs }] });
    saveAs(await Packer.toBlob(doc), "mira-document.docx");
  }
  async function copyFile() {
    if (!project?.files[activeFile]) return;
    await navigator.clipboard.writeText(project.files[activeFile].content); setCopied(true); setTimeout(() => setCopied(false), 1500);
  }

  return <main className="shell">
    <aside className={`sidebar ${sidebar ? "" : "hidden"}`}>
      <div className="brand"><div className="brand-mark"><Sparkles size={19}/></div><div><b>MIRA</b><span>AI WORKSPACE</span></div></div>
      <button className="new-chat" onClick={newChat}><Plus size={16}/> New conversation</button>
      <div className="side-label">WORKSPACE</div>
      {modes.map(m => <button key={m.id} className={`nav-item ${mode === m.id ? "selected" : ""}`} onClick={() => { setMode(m.id); setError(""); }}><m.icon size={17}/>{m.label}</button>)}
      <div className="side-label space-top">YOUR TOOLS</div>
      <div className="tool-item"><FileText size={17}/> Document export</div>
      <div className="tool-item"><ImageIcon size={17}/> Image studio <small>Coming later</small></div>
      <div className="side-bottom"><div className="avatar">M</div><div><b>MIRA AI</b><span>Personal workspace</span></div><Zap size={16} className="muted"/></div>
    </aside>
    <section className="main">
      <header className="topbar"><button className="icon-btn" onClick={() => setSidebar(!sidebar)}><Menu size={19}/></button><div className="crumb">Workspace <span>/</span> {currentMode.label}</div><div className="top-right"><span className="status-dot"/> AI ENGINE</div></header>
      <div className="content">
        <div className="welcome"><div className="eyebrow"><span className="pulse"/> YOUR AI, YOUR WORKSPACE</div><h1>Make something<br/><em>extraordinary.</em></h1><p>Ask deeply. Build boldly. Turn ideas into real work.</p></div>
        <div className="mode-tabs">{modes.map(m => <button key={m.id} className={mode === m.id ? "active" : ""} onClick={() => setMode(m.id)}><m.icon size={16}/>{m.label}</button>)}</div>
        <div className="hint">{currentMode.hint}</div>
        {messages.length === 0 && <div className="starter-grid">{starters.map(s => <button className="starter" key={s.title} onClick={() => { const target = s.title.includes("app") ? "build" : s.title.includes("presentation") ? "slides" : "chat"; setMode(target); setTimeout(() => send(s.prompt), 0); }}><s.icon size={18}/><b>{s.title}</b><span>{s.prompt}</span></button>)}</div>}
        <div className="conversation">{messages.map((m, i) => <div className={`message ${m.role}`} key={i}><div className="message-avatar">{m.role === "assistant" ? <Sparkles size={16}/> : "M"}</div><div className="message-body"><div className="message-label">{m.role === "assistant" ? "MIRA" : "YOU"}</div><ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown></div></div>)}
          {busy && <div className="message assistant"><div className="message-avatar"><Sparkles size={16}/></div><div className="message-body"><div className="message-label">MIRA IS THINKING</div><div className="thinking"><i/><i/><i/></div></div></div>}
          <div id="end"/>
        </div>
        {error && <div className="error">{error}</div>}
        {deck && <section className="result-panel"><div className="panel-head"><div><span className="eyebrow">PRESENTATION READY</span><h2>{deck.title}</h2></div><button className="primary small" onClick={exportPptx}><Download size={15}/> Export PPTX</button></div><p className="sub">{deck.subtitle}</p><div className="slide-grid">{deck.slides.map((s,i)=><article className="slide-card" key={i}><span>SLIDE {String(i+1).padStart(2,"0")}</span><h3>{s.title}</h3><ul>{s.bullets.map((b,j)=><li key={j}>{b}</li>)}</ul></article>)}</div></section>}
        {project && <section className="result-panel"><div className="panel-head"><div><span className="eyebrow">PROJECT GENERATED</span><h2>{project.name}</h2><p className="sub">{project.summary}</p></div><button className="primary small" onClick={exportZip}><Download size={15}/> Download ZIP</button></div><div className="file-layout"><div className="file-list">{project.files.map((f,i)=><button key={f.path} className={activeFile===i?"file-active":""} onClick={()=>setActiveFile(i)}><FileText size={14}/>{f.path}</button>)}</div><div className="file-view"><div className="file-toolbar"><span>{project.files[activeFile]?.path}</span><span className="sub">{editMode ? "LIVE EDITING" : "READ ONLY"}</span><button className="icon-btn" onClick={()=>setEditMode(v=>!v)} title="Toggle editing">{editMode ? "View" : "Edit"}</button><button className="icon-btn" onClick={copyFile}>{copied?<Check size={15}/>:<Copy size={15}/>}</button></div>{editMode ? <textarea className="code-editor" spellCheck={false} value={project.files[activeFile]?.content || ""} onChange={e=>setProject(p=>p?({...p,files:p.files.map((f,i)=>i===activeFile?({...f,content:e.target.value}):f)}):p)} /> : <pre><code>{project.files[activeFile]?.content}</code></pre>}</div></div></section>}
        <div className="composer"><div className="composer-top"><span><Sparkles size={14}/> MIRA AI</span><span>{mode === "build" ? "MULTI-FILE BUILD" : mode === "slides" ? "SLIDE GENERATION" : "CONTEXT-AWARE CHAT"}</span></div><textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();}}} placeholder={mode==="build"?"Describe the app you want to build...":mode==="slides"?"Describe your presentation topic...":"Ask MIRA anything..."} rows={3}/><div className="composer-bottom"><span>Enter to send · Shift + Enter for new line</span><div className="composer-actions"><button className="icon-btn" title="Export assistant responses as Word" onClick={exportDocx}><FileText size={17}/></button><button className="send-btn" disabled={busy||!input.trim()} onClick={()=>send()}>{busy?<Loader2 className="spin" size={17}/>:<Send size={17}/>}<span>Send</span></button></div></div></div>
        <footer>AI can make mistakes. Review important information and generated code before use.</footer>
      </div>
    </section>
  </main>;
}
