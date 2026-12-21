# n8n + MCP AI Agents — Free Lead-Magnet Repo

**This repository contains 3 complete, ready-to-import n8n workflows** that are included for free with the purchase of "Production AI Agents with n8n & MCP (2027 Edition)."  
Use these to start automating lead qualification, RAG knowledge bots, and client onboarding today.

---

## 📦 3 Free Workflow JSONs

Each workflow is a complete n8n import file (JSON format).  
1. **[Lead Qualification Bot](workflow-lead-qualification.json)** — Auto-scores inbound leads and routes to Slack/Email.
2. **[RAG Knowledge Bot](workflow-rag-knowledge-bot.json)** — Answers questions from your PDF knowledge base.
3. **[Client Onboarding Pipeline](workflow-client-onboarding.json)** — Spins up new client workspaces and sends welcome packs.

---

## 🛠️ MCP Server — Minimal Configuration

A lightweight Node.js MCP server example is provided in `mcp-server/`.  
- `docker-compose.yml` — spin up the MCP server in minutes.
- `src/index.js` — registers a single tool (`get_weather`) and serves it via JSON-RPC.
- `env.example` — environment variables you'll need.

See the `mcp-server/README.md` for full setup instructions.

---

## 🔐 Environment Setup

Copy `.env.example` and fill in your values:

```bash
cp .env.example .env
# Then edit .env with your actual keys
```

Required keys:
- `N8N_API_KEY` — your n8n instance API token (admin scope)
- `OPENAI_API_KEY` — for embeddings and LLM calls in the RAG workflows
- `TAVILY_API_KEY` — (optional, for Chapter 9 live-search pattern)
- `SLACK_WEBHOOK_URL` — (optional, for lead qualification bot notifications)
- `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` — (optional, for report email delivery)

---

## 📄 Paid Bundle

The remaining **7 workflows** (advanced scoring, multi-source RAG, client onboarding white-label, real-time web search, and 5 MCP tool integration patterns) are **only included in the paid book bundle**.  
Purchase the full book to unlock the complete 10-workflow playbook.

---

## 🛒 Where to Buy

- **Amazon KDP:** `[AMAZON_KDP_LINK]`
- **Payhip (PDF + bonus assets):** `[PAYHIP_LINK]`

---

*This repo is the free lead-magnet companion to the book. Star ⭐ this repo, fork it, and use the workflows in your own n8n instance today!*