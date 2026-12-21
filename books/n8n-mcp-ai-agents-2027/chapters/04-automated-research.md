# Chapter 4: Automated Research & Report Generation

> **Status:** Free / Lead Magnet. This chapter builds a research agent that handles the weekly "news digest" for you.

Staying updated in tech is a full-time job. Doing it manually—reading newsletters, browsing sites, bookmarking links—is unsustainable. This chapter automates the entire process: an AI agent fetches data from multiple sources every Monday morning, filters for relevance, summarizes the key insights, and generates a clean PDF report emailed directly to your inbox.

## 4.1 The Objective
We are building a **Research Agent** that treats the web as its database.

**Key Features:**
- **Automated Scheduler:** Triggers every Monday at 9:00 AM.
- **Multi-Source Fetching:** Aggregates data from RSS feeds and Tech APIs (e.g., Hacker News, GitHub Trending).
- **Intelligent Summarization:** Uses `gpt-4o` to filter for "impact" rather than just keyword matching.
- **Automated PDF Export:** Converts the summary into a professional PDF using HTML to PDF conversion tools.

## 4.2 Prerequisites
1. **n8n Instance:** With an active Cron trigger node.
2. **OpenAI API Key:** For summarization.
3. **HTTP/API Sources:** Three endpoints (RSS, Hacker News, or tech APIs).
4. **PDF Engine:** n8n's built-in HTML-to-PDF node (or a tool like WeasyPrint/Puppeteer).

## 4.3 Research Pipeline Architecture
The workflow functions as a pipeline: Fetch → Filter → Summarize → Format → Send.

![Architecture: Weekly Cron -> HTTP Request (Sources) -> AI Summary -> PDF Generation -> Email.](assets/ch04-flow.svg)

1. **Cron Trigger:** Fires every Monday.
2. **HTTP Request Nodes:** Concurrent requests to your selected sources.
3. **AI Summarizer:** Extracts the "So What?" from the data.
4. **HTML to PDF:** Converts the summary to a document.

## 4.4 The Production Workflow (JSON)
Import this JSON into your n8n canvas.

```json
{
  "name": "Automated Research Agent v2027",
  "nodes": [
    {
      "parameters": {
        "rule": {
          "interval": [
            {
              "field": "weeks",
              "triggerAt": "0 9 * * 1"
            }
          ]
        }
      },
      "name": "Cron: Weekly Trigger",
      "type": "n8n-nodes-base.cron",
      "typeVersion": 1,
      "position": [0, 240]
    },
    {
      "parameters": {
        "url": "https://hn.algolia.com/api/v1/search_by_date?tags=story&hitsPerPage=10",
        "options": {}
      },
      "name": "HTTP: Fetch HN",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.1,
      "position": [220, 240]
    },
    {
      "parameters": {
        "promptType": "define",
        "text": "=Summarize these tech news items in a 1-page report:\n{{ JSON.stringify($json) }}",
        "options": {}
      },
      "name": "AI: Summarize",
      "type": "@n8n/n8n-nodes-langchain.chainAi",
      "typeVersion": 1,
      "position": [440, 240]
    },
    {
      "parameters": {
        "html": "=<h1>Weekly Tech Digest</h1>{{ $json.output }}",
        "options": {}
      },
      "name": "HTML to PDF",
      "type": "n8n-nodes-base.htmlToPdf",
      "typeVersion": 1,
      "position": [660, 240]
    },
    {
      "parameters": {
        "fromEmail": "research@yourcompany.com",
        "toEmail": "you@yourcompany.com",
        "subject": "Weekly Tech Digest",
        "attachments": "data",
        "options": {}
      },
      "name": "Email: Send Report",
      "type": "n8n-nodes-base.emailSend",
      "typeVersion": 1,
      "position": [880, 240]
    }
  ],
  "connections": {
    "Cron: Weekly Trigger": {
      "main": [
        [
          {
            "node": "HTTP: Fetch HN",
            "type": "main",
            "index": 0
          }
        ]
      ]
    },
    "HTTP: Fetch HN": {
      "main": [
        [
          {
            "node": "AI: Summarize",
            "type": "main",
            "index": 0
          }
        ]
      ]
    },
    "AI: Summarize": {
      "main": [
        [
          {
            "node": "HTML to PDF",
            "type": "main",
            "index": 0
          }
        ]
      ]
    },
    "HTML to PDF": {
      "main": [
        [
          {
            "node": "Email: Send Report",
            "type": "main",
            "index": 0
          }
        ]
      ]
    }
  }
}
```

## 4.5 Setup Procedures

### Step 1: Configure Your Sources
Replace the `HTTP: Fetch HN` node with your required endpoints (RSS feeds or APIs). You can chain multiple HTTP nodes in parallel to aggregate data from many sources at once.

### Step 2: Define the Summary Scope
In the **AI: Summarize** node, adjust the System Message to define your specific interests (e.g., "Only summarize news about AI Agents, LLMs, and Automation"). This is the critical filter.

### Step 3: Test the Monday Trigger
Don't wait until Monday. Manually execute the workflow by clicking "Execute Workflow" in n8n. Check your inbox for the PDF and verify the formatting is correct.

## 4.6 Chapter Takeaways
1. **Focus the Agent.** Without a clear System Message, your report will contain noise. Define your specific interests clearly.
2. **Standardize the output.** PDF is still the gold standard for portable, shareable reports.
3. **Iterate sources.** If you get too much irrelevant data, refine your API query parameters (e.g., `hitsPerPage` in Hacker News API).

---

Next Chapter 5 - MCP Server Config & Basic Tool Integration.
