# Outline: Production AI Agents with n8n & MCP (2027 Edition)

**Target reader:** Solo developers, freelancers, and small automation agency builders who want
copy-paste n8n + MCP AI agent workflows (lead qualification, RAG knowledge bots, client
onboarding, automated research/reporting, and MCP tool integrations) without enterprise bloat.

**Single urgent problem:** You need working, copy-paste AI agent automations for your business
or client work, but most tutorials are either too simple (toy examples) or too complex
(enterprise-scale platforms). You need 10 ready-to-import workflows that actually deliver
value today.

---

## Chapter Overview — 10 Real-World Workflows

Each chapter contains a complete, ready-to-import n8n workflow JSON + explanations.  
**⛪ = Free (3 chapters included in public GitHub lead-magnet repo)**  
**🔒 = Paid (7 chapters only in the private paid bundle)**

| Ch | Title (Workflow Focus) | Hook / Opening | Core Concept | Worked Example (n8n JSON) | Takeaways (3 concrete steps) | Free/Paid |
|----|---|---|---|---|---|---|
| 1 | **Lead Qualification Bot** ⛪ | Your inbound form submits — an AI agent reads the form, scores the lead against 5 criteria (budget, timeline, authority, need, fit), and routes to Slack/Email with a 1-paragraph summary. | n8n Webhook → Set → If/Else → Slack/Email node; MCP: extract CRM fields via HTTP Request. | **Full workflow JSON** — webhook trigger, Set (score), If (score≥7 → Slack, else → Email), MCP HTTP Request to fetch company data. | 1) Add a n8n webhook to your site form. 2) Configure the 5 scoring criteria. 3) Set up Slack webhook URL. | **Free** |
| 2 | **RAG Knowledge Bot for Customer Support** ⛪ | Your customers ask questions — an AI agent retrieves answers from your own PDF knowledge base (no OpenAI Assistants API cost). | n8n HTTP Request → ChromaDB / Pinecone vector store → OpenAI Embeddings → OpenAI LLM → Response. | **Full workflow JSON** — PDF ingest chunker, vector store add, similarity search, LLM answer generation with source citations. | 1) Upload your support FAQ PDFs. 2) Set up OpenAI embeddings key in n8n env vars. 3) Test with a sample support question. | **Free** |
| 3 | **Client Onboarding Pipeline** ⛪ | New client signs a contract — an automated pipeline spins up their n8n workspace, invites them to a sub-workspace, and sends a welcome package. | n8n Trigger → HTTP Request (n8n API) → Set → Email Send; MCP: generate API keys, OAuth setup. | **Full workflow JSON** — n8n API create-user, invite-email, folder creation, welcome email with getting-started links. | 1) Prepare client onboarding checklist as markdown. 2) Set n8n API token with admin scope. 3) Customize welcome email template. | **Free** |
| 4 | **Automated Research & Report Generation** ⛪ | Every Monday, an AI agent researches a topic, pulls the latest data from 3 sources, and generates a PDF report delivered to your inbox. | n8n Cron → HTTP Request (3 news/API sources) → OpenAI Embeddings → Text summarization → PDF generation (WeasyPrint/Puppeteer) → Email. | **Full workflow JSON** — weekly cron, fetch 3 tech news APIs, embeddings-based relevance filter, LLM summary, HTML→PDF via WeasyPrint, send via SMTP. | 1) Configure 3 RSS/API endpoints for your topic. 2) Set OpenAI key + desired report frequency. 3) Test the Monday trigger and inspect the delivered PDF. | **Free** |
| 5 | **MCP Server Config & Basic Tool Integration** ⛪ | You want to connect n8n to your own MCP server — this chapter walks through installing a minimal MCP server, registering a tool, and calling it from n8n. | MCP server (Node.js/Go) → Tool registration → n8n HTTP Request → JSON response → workflow step. | **Full workflow JSON** — MCP server docker compose, tool registration curl, n8n HTTP Request node with auth, parse MCP response, conditional logic. | 1) Deploy the MCP server via the docker compose file. 2) Register your first tool (e.g., "get_weather"). 3) Add the HTTP Request node in n8n and test the response. | **Free** |
| 6 | **Lead Qualification Bot — Advanced Scoring** 🔒 | Same channel as Chapter 1, but with predictive scoring (regression-style), multi-step nurture emails, and integration with Google Sheets for CRM tracking. | n8n Set → IF → Google Sheets → Email → Delay → Email; MCP: append row to Sheets. | **Full workflow JSON** — predictive score formula, Google Sheets integration (append row), 3-step nurture email sequence with delays. | 1) Set up a Google Sheet with columns for each scoring factor. 2) Create a service account with Sheets API access. 3) Map the nurture email delays and content. | **Paid** |
| 7 | **RAG Knowledge Bot — Multi-Source & Caching** 🔒 | Extend Chapter 2 to handle 5+ knowledge sources (PDFs, Confluence pages, Notion databases), with caching so repeated queries are fast and cheap. | n8n Parallel HTTP Request → 5 vector stores → Merging logic → OpenAI LLM → Response with source ranking. | **Full workflow JSON** — 5 concurrent vector store queries, similarity merge algorithm, token-caching via n8n Execute Workflow. | 1) Index all 5 knowledge sources into their respective vector stores. 2) Set up n8n caching Execute Workflow. 3) Test with queries that hit cache vs. fresh lookup. | **Paid** |
| 8 | **Client Onboarding — White-Label Setup** 🔒 | Full white-label onboarding: custom domain, branded email templates, and automated sub-account creation under your n8n enterprise license. | n8n API → White-label domain config → Branded email SendGrid template → Client invitation with custom URL. | **Full workflow JSON** — n8n enterprise API for sub-account creation, SendGrid template injection, custom domain DNS setup steps. | 1) Provision a white-label domain (e.g., client.yourcompany.com). 2) Configure SendGrid branded templates. 3) Test the full onboarding flow end-to-end. | **Paid** |
| 9 | **Automated Research — Real-Time Web Search Integration** 🔒 | Replace the RSS-based research in Chapter 4 with live web search (Tavily/SerpAPI), so the agent can find information that isn't in your pre-indexed knowledge bases. | n8n HTTP Request (Tavily API) → Filter → OpenAI LLM → Structured summary → Email. | **Full workflow JSON** — Tavily search API key, query expansion, LLM extraction of key facts, weekly report with live data. | 1) Sign up for Tavily or SerpAPI and obtain an API key. 2) Configure 3 search queries per research topic. 3) Test the live search and compare report quality vs. pre-indexed only. | **Paid** |
| 10 | **MCP Tool Integrations — 5 Production Patterns** 🔒 | Patterns for connecting n8n to external tools via MCP: database queries, file system operations, API aggregation, file upload/download, and scheduling. | n8n HTTP Request × 5 patterns → MCP JSON-RPC → Responses merged into single workflow step. | **Full workflow JSON** — 5 separate MCP tool calls (PostgreSQL query, S3 upload, GitHub API, SFTP download, Cron schedule) all in one workflow. | 1) Choose the 5 MCP tools you need most. 2) Set up each tool's auth (API key, cert, or token) in n8n env vars. 3) Wire the 5 HTTP Request nodes in sequence and test each pattern. | **Paid** |

---

## Back Matter

- **Conclusion/Next Steps** — how to progress from the 3 free workflows to the full 10-workflow paid bundle; upgrading your n8n instance; moving from solo to agency scale.
- **About the Author** — brief bio, links to other works.
- **Also by** — (if applicable).
- **Resources** — links to n8n docs, MCP server repo, OpenAI key setup, Google Sheets API setup, and SendGrid.
- **Index** — optional, for tech/referenced books.