# MIRA AI

MIRA AI is a multi-tool AI workspace built with Next.js. It includes conversational AI, an AI coding workspace that generates real multi-file projects, and exports for PowerPoint, PDF and Word documents.

## Requirements
- Node.js 20+
- A Google Gemini API key (get one from Google AI Studio)
- npm

## Run locally
```bash
npm install
cp .env.example .env.local
# Add GEMINI_API_KEY to .env.local
npm run dev
```
Open http://localhost:3000.

## Deploy
Deploy to Vercel or Netlify and add `GEMINI_API_KEY` as a server-side environment variable. Never put the key in a NEXT_PUBLIC_ variable or commit it.

## Features
- Chat assistant with task-aware instructions and conversation context
- Build mode: generates complete multi-file project files as structured JSON
- Export generated projects as ZIP
- Presentation outline generation and real PPTX export
- PDF and DOCX document export
- Local browser storage for chat and generated workspace

## Honest limitations
The app requires a valid model API key and is subject to the provider's current quotas and terms. It does not claim unlimited free AI. AI-generated code should be reviewed and tested before deployment. Research answers are not live web search unless a search provider is separately configured.
