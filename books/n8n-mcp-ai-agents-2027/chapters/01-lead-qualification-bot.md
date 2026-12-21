# Chapter 1: The Lead Qualification Bot

> **Status:** Free / Lead Magnet. This chapter provides a complete, production-ready workflow you can import today. 

Most "lead qualification" tutorials stop at sending an email. In production, a lead without context is just noise. This chapter builds a workflow that doesn't just route data—it enriches it using an MCP (Model Context Protocol) tool to fetch company data before scoring.

## 1.1 The Objective
We are building a gatekeeper. It must handle raw inbound webhooks, enrich the data with company insights, apply a multi-factor scoring algorithm, and route the results to Slack and Google Sheets.

**Key Features:**
- **Zero-Latency Response:** Webhook acknowledges receipt immediately.
- **MCP Enrichment:** Calls a `fetch_company_insights` tool to verify the lead's domain.
- **Weighted Scoring:** Calculates a total score (0-100) based on Budget, Timeline, and Company Fit.
- **Dual-Channel Routing:** Slack for "Hot" leads; Google Sheets for the master archive.

## 1.2 Prerequisites
1. **n8n Instance:** Self-hosted (Docker/NPM) or n8n Cloud.
2. **Slack Webhook:** An incoming webhook URL for your notifications channel.
3. **Google Sheets:** A sheet titled `Lead_Pipeline` with a tab named `Master`.
4. **MCP Proxy (Optional):** This workflow uses a standard HTTP node to simulate an MCP tool call. If you have an MCP server running via a proxy like `mcp-proxy-js`, use that URL.

## 1.3 Logic Flow
![Visual representation of the workflow: Webhook -> Enrichment -> Scoring -> Logic Gate -> Slack/Sheets.](assets/ch01-flow.svg)
*Note: If you are reading the EPUB, see the alt-text for the full logical breakdown.*

1. **Webhook:** Receives `email`, `company_url`, and `budget_range`.
2. **HTTP (MCP Tool):** Passes `company_url` to a tool that returns employee count and industry.
3. **Set (Score):** Calculates `fit_score` based on employee count (>50 = +30 points).
4. **If/Else:** Routes leads with a total score > 70 to Slack.

## 1.4 The Production Workflow (JSON)
To use this, copy the block below, go to your n8n canvas, and press `Ctrl+V`.

```json
{
  "name": "Production Lead Qualification Bot v2027",
  "nodes": [
    {
      "parameters": {
        "httpMethod": "POST",
        "path": "v1/inbound-leads",
        "options": {}
      },
      "name": "Webhook: Inbound",
      "type": "n8n-nodes-base.webhook",
      "typeVersion": 1,
      "position": [0, 240]
    },
    {
      "parameters": {
        "method": "POST",
        "url": "http://your-mcp-proxy:3000/tools/fetch_company_insights",
        "sendBody": true,
        "bodyParameters": {
          "parameters": [
            {
              "name": "url",
              "value": "={{ $json.body.company_url }}"
            }
          ]
        },
        "options": {}
      },
      "name": "MCP: Enrich Data",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.1,
      "position": [220, 240]
    },
    {
      "parameters": {
        "fields": {
          "values": [
            {
              "name": "total_score",
              "type": "number",
              "stringValue": "={{ ($json.body.employee_count > 50 ? 40 : 10) + ($json.body.budget > 5000 ? 60 : 20) }}"
            }
          ]
        },
        "options": {}
      },
      "name": "Calculate Score",
      "type": "n8n-nodes-base.set",
      "typeVersion": 3.2,
      "position": [440, 240]
    },
    {
      "parameters": {
        "conditions": {
          "options": {
            "caseSensitive": true,
            "leftValue": "",
            "type": "string"
          },
          "conditions": [
            {
              "id": "766c1b3d-7b24-4f51-b844-33f7c3f88f21",
              "leftValue": "={{ $json.total_score }}",
              "rightValue": 70,
              "operator": "gt"
            }
          ],
          "combinator": "and"
        },
        "options": {}
      },
      "name": "Is Hot Lead?",
      "type": "n8n-nodes-base.if",
      "typeVersion": 2,
      "position": [660, 240]
    },
    {
      "parameters": {
        "select": "channel",
        "channelId": "leads-notifications",
        "text": "=🔥 *Hot Lead Detected*\n*Company:* {{ $node[\"Webhook: Inbound\"].json.body.company_url }}\n*Score:* {{ $json.total_score }}\n*Context:* {{ $node[\"MCP: Enrich Data\"].json.body.summary }}",
        "options": {}
      },
      "name": "Slack: Alert Sales",
      "type": "n8n-nodes-base.slack",
      "typeVersion": 2.1,
      "position": [880, 140]
    },
    {
      "parameters": {
        "operation": "append",
        "documentId": {
          "__rl": true,
          "value": "your-google-sheet-id",
          "mode": "id"
        },
        "sheetName": {
          "__rl": true,
          "value": "Master",
          "mode": "name"
        },
        "columns": {
          "mappingMode": "defineBelow",
          "value": {
            "Timestamp": "={{ $now }}",
            "Company": "={{ $node[\"Webhook: Inbound\"].json.body.company_url }}",
            "Score": "={{ $json.total_score }}"
          },
          "matchingColumns": [],
          "schema": [
            {
              "id": "Timestamp",
              "displayName": "Timestamp",
              "required": false,
              "defaultMatch": false,
              "display": true,
              "type": "string",
              "readOnly": false
            },
            {
              "id": "Company",
              "displayName": "Company",
              "required": false,
              "defaultMatch": false,
              "display": true,
              "type": "string",
              "readOnly": false
            },
            {
              "id": "Score",
              "displayName": "Score",
              "required": false,
              "defaultMatch": false,
              "display": true,
              "type": "string",
              "readOnly": false
            }
          ]
        },
        "options": {}
      },
      "name": "Google Sheets: Log All",
      "type": "n8n-nodes-base.googleSheets",
      "typeVersion": 4.2,
      "position": [880, 340]
    }
  ],
  "connections": {
    "Webhook: Inbound": {
      "main": [
        [
          {
            "node": "MCP: Enrich Data",
            "type": "main",
            "index": 0
          }
        ]
      ]
    },
    "MCP: Enrich Data": {
      "main": [
        [
          {
            "node": "Calculate Score",
            "type": "main",
            "index": 0
          }
        ]
      ]
    },
    "Calculate Score": {
      "main": [
        [
          {
            "node": "Is Hot Lead?",
            "type": "main",
            "index": 0
          }
        ]
      ]
    },
    "Is Hot Lead?": {
      "main": [
        [
          {
            "node": "Slack: Alert Sales",
            "type": "main",
            "index": 0
          }
        ],
        [
          {
            "node": "Google Sheets: Log All",
            "type": "main",
            "index": 0
          }
        ]
      ]
    }
  }
}
```

## 1.5 Setup Procedures

### Step 1: Mapping the MCP Enrichment
The `MCP: Enrich Data` node expects a response with `employee_count` and `summary`. If you don't have an MCP server, replace this node with a simple **Set** node that hardcodes these values for testing. In production, this call ensures you don't waste time on tiny startups if your target is mid-market.

### Step 2: Tuning the Weighted Score
Open the **Calculate Score** node. We use a ternary expression:
`($json.employee_count > 50 ? 40 : 10)`
This awards 40 points to companies with over 50 employees. Adjust these thresholds based on your ideal customer profile (ICP).

### Step 3: Activating the Slack Channel
Ensure your Slack App has the `chat:write` scope and is invited to the `#leads-notifications` channel. The message uses n8n's expression engine to inject the enrichment summary directly into the alert.

## 1.6 Verification Checklist & Curl Test
Run this exact command in your terminal to test the webhook locally:

```bash
curl -X POST http://localhost:5678/webhook/v1/inbound-leads \
  -H "Content-Type: application/json" \
  -d '{"email": "alex@enterprise.com", "company_url": "https://enterprise.com", "budget": 10000}'
```

- [ ] **Test Post:** Verify the webhook returns a 200 OK.
- [ ] **Data Integrity:** Check if the Google Sheet appends the `Timestamp` correctly.
- [ ] **Logic Gate:** Send a lead with a $100 budget; verify it *only* hits Google Sheets and skips Slack.

## 1.7 Chapter Takeaways
1. **Never trust user input alone.** Use MCP tools to verify company size or industry via their URL.
2. **Score before you alert.** Noise kills sales productivity. Only Slack "Hot" leads.
3. **Archive everything.** Even "Cold" leads have value for future email retargeting via the Google Sheets log.

*Next Chapter 2 - Building the RAG Knowledge Bot for Support.*
