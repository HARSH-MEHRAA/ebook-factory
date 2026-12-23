# Chapter 5: MCP Server Config & Basic Tool Integration

> **Status:** Free / Lead Magnet. This chapter provides a complete, production-ready workflow you can import today.

Most tutorials show you how to *use* MCP tools from a client. In production, you need to *build* and *host* your own MCP server so n8n can call custom tools (database queries, file ops, API aggregations) without writing custom n8n nodes. This chapter walks through deploying a minimal MCP server, registering a tool, and calling it from n8n via a standard HTTP Request node.

## 5.1 The Objective

We are building a **bridge** between n8n and a custom MCP server. The server exposes a tool (e.g., `get_weather`) that n8n calls like any other HTTP API.

**Key Features:**
- **Self-Hosted MCP Server:** Node.js + Express, runs in Docker or bare metal.
- **Tool Registration:** JSON-RPC 2.0 compliant `tools/list` and `tools/call` endpoints.
- **n8n Integration:** Standard HTTP Request node — no custom n8n nodes required.
- **Auth-Ready:** Bearer token auth built in; swap for OAuth/mTLS in production.

## 5.2 Prerequisites

1. **Docker** (recommended) or **Node.js 20+** installed locally.
2. **n8n Instance:** Self-hosted (Docker/NPM) or n8n Cloud.
3. **API Testing Tool:** curl, Postman, or n8n's built-in "Execute Node" for testing.

## 5.3 The MCP Server Architecture

The server implements the minimal MCP spec over HTTP:
- `GET /health` — health check
- `POST /mcp/tools/list` — returns available tools
- `POST /mcp/tools/call` — executes a tool by name with arguments

```
n8n HTTP Request → MCP Server (/mcp/tools/call) → Your Logic → JSON Response → n8n Workflow
```

## 5.4 Step 1: Deploy the MCP Server

### Option A: Docker Compose (Recommended)

Create `docker-compose.yml`:

```yaml
services:
  mcp-server:
    build: .
    ports:
      - "3000:3000"
    environment:
      - MCP_API_TOKEN=${MCP_API_TOKEN:-changeme}
      - PORT=3000
    restart: unless-stopped
```

Create `Dockerfile`:

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
```

Create `package.json`:

```json
{
  "name": "mcp-minimal-server",
  "version": "1.0.0",
  "type": "module",
  "main": "server.js",
  "scripts": {
    "start": "node server.js"
  },
  "dependencies": {
    "express": "^4.19.2",
    "cors": "^2.8.5"
  }
}
```

Create `server.js`:

```javascript
import express from "express";
import cors from "cors";

const app = express();
const PORT = process.env.PORT || 3000;
const API_TOKEN = process.env.MCP_API_TOKEN || "changeme";

app.use(cors());
app.use(express.json());

// Auth middleware
app.use((req, res, next) => {
  if (req.path === "/health") return next();
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid Authorization header" });
  }
  if (auth.slice(7) !== API_TOKEN) {
    return res.status(403).json({ error: "Invalid token" });
  }
  next();
});

app.get("/health", (req, res) => res.json({ status: "ok", server: "mcp-minimal" }));

// MCP: List available tools
app.post("/mcp/tools/list", (req, res) => {
  res.json({
    jsonrpc: "2.0",
    id: req.body.id || 1,
    result: {
      tools: [
        {
          name: "get_weather",
          description: "Get current weather for a city",
          inputSchema: {
            type: "object",
            properties: {
              city: { type: "string", description: "City name, e.g., 'London'" },
              units: { type: "string", enum: ["metric", "imperial"], default: "metric" }
            },
            required: ["city"]
          }
        },
        {
          name: "get_time",
          description: "Get current time for a timezone",
          inputSchema: {
            type: "object",
            properties: {
              timezone: { type: "string", description: "IANA timezone, e.g., 'America/New_York'" }
            },
            required: ["timezone"]
          }
        }
      ]
    }
  });
});

// MCP: Call a tool
app.post("/mcp/tools/call", async (req, res) => {
  const { name, arguments: rawArgs } = req.body.params || {};
  const args = rawArgs || {};
  const id = req.body.id || 1;

  try {
    let result;
    if (name === "get_weather") {
      if (!args.city) {
        return res.status(400).json({
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: "Missing required parameter: city" }
        });
      }
      // Replace with real API call (e.g. OpenWeatherMap) in production
      result = {
        city: args.city,
        temperature: 22,
        condition: "Partly cloudy",
        units: args.units || "metric",
        fetchedAt: new Date().toISOString()
      };
    } else if (name === "get_time") {
      if (!args.timezone) {
        return res.status(400).json({
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: "Missing required parameter: timezone" }
        });
      }
      const tz = args.timezone;
      const now = new Date().toLocaleString("en-US", { timeZone: tz });
      result = { timezone: tz, currentTime: now };
    } else {
      return res.status(404).json({
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Tool not found: ${name}` }
      });
    }

    res.json({
      jsonrpc: "2.0",
      id,
      result: { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] }
    });
  } catch (err) {
    res.status(500).json({
      jsonrpc: "2.0",
      id,
      error: { code: -32603, message: err.message }
    });
  }
});

app.listen(PORT, () => console.log(`MCP server listening on ${PORT}`));
```

**Deploy:**
```bash
# Set your token
export MCP_API_TOKEN="your-secure-token-here"

# Start
docker compose up -d --build

# Verify
curl http://localhost:3000/health
# {"status":"ok","server":"mcp-minimal"}
```

### Option B: Bare Metal (Node.js)

```bash
npm install
export MCP_API_TOKEN="your-secure-token-here"
npm start
```

## 5.5 Step 2: Register & Test Your First Tool

Test `tools/list`:

```bash
curl -X POST http://localhost:3000/mcp/tools/list \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-secure-token-here" \
  -d '{"jsonrpc": "2.0", "id": 1}'
```

Response:
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "tools": [
      {
        "name": "get_weather",
        "description": "Get current weather for a city",
        "inputSchema": {
          "type": "object",
          "properties": { "city": { "type": "string" } },
          "required": ["city"]
        }
      },
      {
        "name": "get_time",
        "description": "Get current time for a timezone",
        "inputSchema": {
          "type": "object",
          "properties": { "timezone": { "type": "string" } },
          "required": ["timezone"]
        }
      }
    ]
  }
}
```

Test `tools/call`:

```bash
curl -X POST http://localhost:3000/mcp/tools/call \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-secure-token-here" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": { "name": "get_weather", "arguments": { "city": "Tokyo", "units": "metric" } }
  }'
```

Response:
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [{ "type": "text", "text": "{\n  \"city\": \"Tokyo\",\n  \"temperature\": 22,\n  \"condition\": \"Partly cloudy\",\n  \"units\": \"metric\",\n  \"fetchedAt\": \"2027-01-15T09:30:00.000Z\"\n}" }]
  }
}
```

## 5.6 Step 3: Call the MCP Tool from n8n

In n8n, add an **HTTP Request** node:

| Field | Value |
|-------|-------|
| Method | POST |
| URL | `={{ $env.MCP_SERVER_URL || 'http://localhost:3000' }}/mcp/tools/call` |
| Send Headers | On (`Authorization`: `=Bearer {{ $env.MCP_API_TOKEN }}`) |
| Send Body | On (Specify Body: **Using JSON**) |
| JSON Body | See below |

**Body JSON:**
```json
{
  "jsonrpc": "2.0",
  "id": "={{ $runIndex + 1 }}",
  "method": "tools/call",
  "params": {
    "name": "={{ $json.body?.tool || $json.tool || 'get_weather' }}",
    "arguments": {
      "city": "={{ $json.body?.city || $json.city || 'Tokyo' }}",
      "units": "={{ $json.body?.units || $json.units || 'metric' }}"
    }
  }
}
```

**Parse the response** with a **Code** node:
```javascript
const mcpText = $input.first().json.result.content[0].text;
const parsed = JSON.parse(mcpText);
return [{ json: { tool_result: parsed } }];
```

## 5.7 The Production Workflow (JSON)

Import this complete workflow into n8n — it includes the webhook trigger, MCP call, response parsing, and conditional logic.

```json
{
  "name": "MCP Tool Integration v2027",
  "nodes": [
    {
      "parameters": {
        "httpMethod": "POST",
        "path": "v1/mcp-tool",
        "options": {}
      },
      "name": "Webhook: MCP Trigger",
      "type": "n8n-nodes-base.webhook",
      "typeVersion": 1,
      "position": [0, 240]
    },
    {
      "parameters": {
        "method": "POST",
        "url": "={{ $env.MCP_SERVER_URL || 'http://localhost:3000' }}/mcp/tools/call",
        "sendHeaders": true,
        "headerParameters": {
          "parameters": [
            {
              "name": "Authorization",
              "value": "=Bearer {{ $env.MCP_API_TOKEN }}"
            }
          ]
        },
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "={{ JSON.stringify({ jsonrpc: '2.0', id: $runIndex + 1, method: 'tools/call', params: { name: $json.body?.tool || $json.tool || 'get_weather', arguments: { city: $json.body?.city || $json.city || 'Tokyo', units: $json.body?.units || $json.units || 'metric' } } }) }}",
        "options": {}
      },
      "name": "MCP: Call Tool",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.1,
      "position": [220, 240]
    },
    {
      "parameters": {
        "jsCode": "const mcpText = $input.first().json.result.content[0].text;\nreturn [{ json: { tool_result: JSON.parse(mcpText) } }];"
      },
      "name": "Parse MCP Response",
      "type": "n8n-nodes-base.code",
      "typeVersion": 2,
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
              "id": "temp-check",
              "leftValue": "={{ $json.tool_result.temperature }}",
              "rightValue": 30,
              "operator": "gt"
            }
          ],
          "combinator": "and"
        },
        "options": {}
      },
      "name": "If: Hot Weather (>30°C)",
      "type": "n8n-nodes-base.if",
      "typeVersion": 2,
      "position": [660, 240]
    },
    {
      "parameters": {
        "channelId": "weather-alerts",
        "text": "=🌡️ *Heat Alert*\n*City:* {{ $json.tool_result.city }}\n*Temp:* {{ $json.tool_result.temperature }}°{{ $json.tool_result.units === 'metric' ? 'C' : 'F' }}\n*Condition:* {{ $json.tool_result.condition }}",
        "options": {}
      },
      "name": "Slack: Heat Alert",
      "type": "n8n-nodes-base.slack",
      "typeVersion": 2.1,
      "position": [880, 140]
    },
    {
      "parameters": {
        "channelId": "weather-updates",
        "text": "=☀️ *Weather Update*\n*City:* {{ $json.tool_result.city }}\n*Temp:* {{ $json.tool_result.temperature }}°{{ $json.tool_result.units === 'metric' ? 'C' : 'F' }}\n*Condition:* {{ $json.tool_result.condition }}",
        "options": {}
      },
      "name": "Slack: Normal Update",
      "type": "n8n-nodes-base.slack",
      "typeVersion": 2.1,
      "position": [880, 340]
    }
  ],
  "connections": {
    "Webhook: MCP Trigger": {
      "main": [[{ "node": "MCP: Call Tool", "type": "main", "index": 0 }]]
    },
    "MCP: Call Tool": {
      "main": [[{ "node": "Parse MCP Response", "type": "main", "index": 0 }]]
    },
    "Parse MCP Response": {
      "main": [[{ "node": "If: Hot Weather (>30°C)", "type": "main", "index": 0 }]]
    },
    "If: Hot Weather (>30°C)": {
      "main": [
        [{ "node": "Slack: Heat Alert", "type": "main", "index": 0 }],
        [{ "node": "Slack: Normal Update", "type": "main", "index": 0 }]
      ]
    }
  },
  "active": false,
  "settings": { "executionOrder": "v1" }
}
```

## 5.8 Setup Procedures

### Step 1: Configure Environment Variables in n8n
In n8n **Settings → Environment Variables**, add:
- `MCP_SERVER_URL` = `http://your-mcp-server:3000` (or your deployed URL)
- `MCP_API_TOKEN` = the same token you set in the MCP server's `MCP_API_TOKEN`

### Step 2: Secure the MCP Server for Production
- **HTTPS:** Put the server behind a reverse proxy (nginx/Traefik) with TLS.
- **Network:** Run on a private network; only allow n8n's IP to reach `/mcp/*`.
- **Rate Limiting:** Add express-rate-limit middleware.
- **Logging:** Add request logging (morgan) for audit trails.

### Step 3: Test the Full Flow
Trigger via curl:
```bash
curl -X POST http://localhost:5678/webhook/v1/mcp-tool \
  -H "Content-Type: application/json" \
  -d '{"tool": "get_weather", "city": "Delhi", "units": "metric"}'
```

Verify:
- [ ] **HTTP 200** from webhook
- [ ] **Slack message** appears in correct channel (heat alert vs normal)
- [ ] **Response parsing** works — no `[object Object]` in messages

## 5.9 Verification Checklist

Run this exact test to validate the integration end-to-end:

```bash
# 1. Health check
curl http://localhost:3000/health

# 2. List tools (authenticated)
curl -X POST http://localhost:3000/mcp/tools/list \
  -H "Authorization: Bearer your-secure-token-here" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1}'

# 3. Call tool directly
curl -X POST http://localhost:3000/mcp/tools/call \
  -H "Authorization: Bearer your-secure-token-here" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_weather","arguments":{"city":"Mumbai"}}}'

# 4. Trigger via n8n webhook
curl -X POST http://localhost:5678/webhook/v1/mcp-tool \
  -H "Content-Type: application/json" \
  -d '{"tool":"get_weather","city":"Bangalore","units":"metric"}'
```

All four should return valid JSON responses.

## 5.10 Chapter Takeaways

1. **MCP over HTTP is just JSON-RPC.** No magic — standard POST with `jsonrpc: "2.0"`, `method: "tools/call"`, and `params: { name, arguments }`.
2. **Auth is your responsibility.** The MCP spec doesn't mandate auth; use Bearer tokens at minimum, mTLS for production.
3. **n8n's HTTP Request node is your universal MCP client.** No custom nodes needed — just set the URL, auth header, and JSON body.
4. **Parse the `content[0].text` field.** MCP wraps tool output in a content array; unwrap it with a Code node before using in logic.

---

*Next Chapter 6 — Lead Qualification Bot: Advanced Scoring (Paid Bundle).*