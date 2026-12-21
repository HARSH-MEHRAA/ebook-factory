# Autonomous AI Marketing Engine — Quickstart & Setup Guide

This marketing engine automatically repurposes the book **"Production AI Agents with n8n & MCP (2027 Edition)"** into high-performing X/Twitter threads, LinkedIn articles/posts, Reddit value posts, Dev.to/Medium tech articles, and lead-magnet email sequences.

Designed for **~1% human involvement** (zero password sharing, zero manual posting after 1-time setup).

---

## 🚀 1-Time Setup (10 Minutes)

### Option A: Fully Managed via Postiz / API Keys (Recommended)
1. **Get Postiz API Key or Platform API Keys:**
   - Sign up/log in to [Postiz](https://postiz.com) (or self-host Postiz) or obtain your API Keys for X (OAuth2/Bearer), LinkedIn (AccessToken), and Dev.to (API Key).
2. **Add GitHub Secrets:**
   In your repository: `Settings -> Secrets and variables -> Actions`, add:
   - `POSTIZ_API_KEY` (or `X_BEARER_TOKEN`, `LINKEDIN_ACCESS_TOKEN`, `DEVTO_API_KEY`)
   - `N8N_MARKETING_WEBHOOK_URL` (Optional: if triggering self-hosted n8n instance)
   - `SLACK_WEBHOOK_URL` (For execution logs & daily post notifications)
   - `ANTHROPIC_API_KEY` (For AI dynamic content generation on the fly)

### Option B: Zero-Code n8n Workflow Import
1. Open your n8n workspace (`https://your-n8n-instance`).
2. Go to `Workflows -> Import from File` and select `n8n-autonomous-marketing-workflow.json`.
3. Fill credentials for:
   - **Claude / Anthropic API** (`claude-sonnet-5-5`)
   - **Postiz / Social Network API HTTP Nodes**
   - **Google Sheets / Local Queue log**

---

## 📁 Marketing Directory Structure

```
books/n8n-mcp-ai-agents-2027/marketing/
  ├── README.md                           # This setup guide
  ├── 30-day-calendar.md                  # Complete 30-day cross-platform posting schedule
  ├── visual-briefs.md                    # 1200x1200 & 1200x628 image/card prompts for each post
  ├── queue/
  │   └── posts-queue.json                # Pre-written 30-day multi-platform post repository
  └── n8n-autonomous-marketing-workflow.json # Importable n8n workflow JSON
```

---

## 🎯 Funnel & Call to Action (CTA) Setup

All posts follow the **Value-First Lead Magnet Strategy**:
- **Free Hooks (Chapters 1–4):** Point users to your public GitHub repo / free lead-magnet landing page (e.g., `https://github.com/your-username/n8n-mcp-ai-agents-free`).
- **Paid Bundle Upgrade (Chapters 6–10):** Point users to your Gumroad / Payhip / Topmate store link (e.g., `https://payhip.com/b/your-book-slug`).

Replace placeholder links in `queue/posts-queue.json` with your real production links before activating the automated daily cron!
