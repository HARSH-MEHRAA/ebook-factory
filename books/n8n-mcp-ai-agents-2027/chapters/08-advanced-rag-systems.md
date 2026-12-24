# Chapter 8: Advanced RAG Systems & Multi-Source Knowledge Bases (Paid)

> **Status:** Paid Bundle. This chapter upgrades the single-PDF bot from Chapter 2 into a cached, hybrid, multi-source knowledge engine backed by Qdrant, Redis, Notion, and Crawl4AI.

Single-source RAG (Retrieval-Augmented Generation) breaks the moment you deploy it for a paying client. A bot wired to one static PDF folder returns stale pricing, misses exact product SKUs during vector search, and burns through your LLM token budget answering the same five customer questions hundreds of times a day.

Production agents require a **Multi-Source Brain**: an architecture that pulls live internal docs from Notion, deep technical manuals from Qdrant, and breaking updates from the web, while intercepting repeat queries in a Redis semantic cache before a single LLM token is spent.

## 8.1 Why Single-Source RAG Fails in Production

Three bottlenecks kill naive RAG pipelines in real client deployments:

1. **Stale Context:** Exporting Notion pages or help docs to PDF once a week guarantees wrong answers the day after a policy or pricing change.
2. **Dense Vector Blind Spots:** Pure semantic embeddings excel at conceptual questions (*"How do I reset access?"*) but fail on exact identifiers (*"Error code E-4092"* or *"SKU-991-B"*).
3. **Linear Cost Scaling:** Without semantic caching, 1,000 support queries trigger 1,000 embedding calls, 1,000 vector lookups, and 1,000 LLM synthesis calls—even when 40–60% of those questions ask the exact same thing with slightly different phrasing.

![Multi-Source RAG Architecture and Redis Caching Engine](assets/ch08-flow.svg)

## 8.2 Core Concept: The Multi-Source Brain Architecture

Instead of routing every user query straight into an LLM prompt, split your knowledge layer into four coordinated components:

| Layer | Technology | Role in Production |
|---|---|---|
| **Semantic Cache** | Redis Stack (`vectorStoreRedis`) | Intercepts repeat or paraphrased queries in `<20ms`, cutting LLM token spend by 40–60%. |
| **Hybrid Vector Store** | Qdrant (`vectorStoreQdrant` + Query API) | Stores PDFs and synced Notion chunks with both dense embeddings and sparse keyword vectors. |
| **Live Web Index** | Crawl4AI / Firecrawl | Scrapes clean Markdown on demand when internal knowledge is missing or time-sensitive. |
| **Agent Dispatcher** | n8n AI Agent (`@n8n/n8n-nodes-langchain.agent`) | Routes each query to the right tool based on intent and enforces source citations. |

### Hybrid Search: Dense + Sparse Retrieval

Standard vector search uses **dense embeddings** (e.g., OpenAI `text-embedding-3-small`, 1536 dimensions) to capture meaning. **Hybrid RAG** pairs that dense vector with a **sparse vector** (BM25 / SPLADE keyword weights) inside Qdrant, then merges both ranked lists using **Reciprocal Rank Fusion (RRF)**.

If a user asks *"Why did invoice INV-2027-884 fail webhook validation?"*, sparse search locks onto `INV-2027-884` while dense search retrieves docs covering *webhook validation failures*. Neither approach works reliably alone; together they eliminate most retrieval misses.

### Metadata Tagging for Dynamic Attribution

Every chunk inserted into Qdrant must carry structured payload metadata so the LLM can cite exact sources rather than guessing:

```json
{
  "page_id": "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
  "chunk_index": 0,
  "source_type": "notion",
  "page_title": "Webhook Retry & Timeout Policy",
  "source_url": "https://www.notion.so/Webhook-Retry-Timeout-Policy-1a2b3c4d",
  "last_edited_time": "2026-12-20T14:22:00.000Z",
  "sync_date": "2026-12-24T06:00:00.000Z",
  "content_hash": "8f14e45fceea167a5a36dedd4bea2543"
}
```

## 8.3 Workflow A: Syncing Notion to Qdrant Without Duplicates

Running a full re-index every night wastes embedding API credits and creates duplicate chunks in Qdrant. Use an incremental **Polling + Deterministic Upsert** workflow instead.

### Step 1: Poll the Notion Search API

1. Add a **Schedule Trigger** node set to run every 15 minutes (or hourly for low-churn docs).
2. Add an **HTTP Request** node (`typeVersion: 4.2`) to query recently modified Notion pages:
   - **Method:** `POST`
   - **URL:** `https://api.notion.com/v1/search`
   - **Headers:**
     - `Authorization`: `=Bearer {{ $env.NOTION_API_KEY }}`
     - `Notion-Version`: `2022-06-28`
   - **JSON Body:**

```json
{
  "filter": { "value": "page", "property": "object" },
  "sort": { "direction": "descending", "timestamp": "last_edited_time" },
  "page_size": 25
}
```

3. Add an **IF** node to keep only pages where `$json.last_edited_time` is newer than your last sync timestamp (stored in n8n static data or a lightweight Redis key `notion:last_sync`).

### Step 2: Fetch Blocks, Chunk Text, and Generate Deterministic UUIDs

Qdrant requires every point ID to be either an unsigned 64-bit integer or a valid **UUID** (`8-4-4-4-12` hex format). Sending an unformatted 32-character MD5 string causes Qdrant to reject the upsert with a `400 Bad Request` error.

Add a **Code** node (`typeVersion: 2`) to split the Notion markdown into ~500-token chunks and derive a deterministic UUID from `page_id` + `chunk_index`:

```javascript
const crypto = require('crypto');

function toDeterministicUuid(input) {
  const hex = crypto.createHash('md5').update(input).digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32)
  ].join('-');
}

const results = [];
for (const item of $input.all()) {
  const pageId = item.json.page_id;
  const text = item.json.markdown || '';
  const chunks = text.match(/[\s\S]{1,1800}(?:\s|$)/g) || [];
  const contentHash = crypto.createHash('sha256').update(text).digest('hex');

  chunks.forEach((chunk, idx) => {
    const pointId = toDeterministicUuid(`${pageId}:chunk:${idx}`);
    results.push({
      json: {
        point_id: pointId,
        text: chunk.trim(),
        metadata: {
          page_id: pageId,
          chunk_index: idx,
          source_type: 'notion',
          page_title: item.json.page_title,
          source_url: item.json.source_url,
          last_edited_time: item.json.last_edited_time,
          sync_date: new Date().toISOString(),
          content_hash: contentHash
        }
      }
    });
  });
}

return results;
```

### Step 3: Upsert to Qdrant via PUT

Send each generated embedding + sparse vector + payload to Qdrant:

- **Method:** `PUT`
- **URL:** `={{ $env.QDRANT_URL }}/collections/company_knowledge/points?wait=true`
- **Headers:** `api-key: ={{ $env.QDRANT_API_KEY }}`
- **Body:** Map `id` to `{{ $json.point_id }}`, `vector` to your dense/sparse object, and `payload` to `{{ $json.metadata }}` plus `pageContent`.

Because `point_id` stays constant for a given `page_id` and `chunk_index`, Qdrant overwrites the existing point in place whenever you edit a Notion page. Zero duplicate vectors accumulate.

### Pro-Tip: Hash the Location for IDs, Hash the Content to Skip Work

Never include `last_edited_time` inside the Qdrant point ID hash. If you do, editing a Notion page generates a *brand-new* point ID, leaving the old outdated chunk orphaned in Qdrant where your agent can still retrieve it. Instead:

1. Derive the Qdrant **Point ID** strictly from `${page_id}:chunk:${chunk_index}` so updates overwrite old chunks cleanly.
2. Store `content_hash` in the **payload** (or Redis) and skip embedding entirely when `content_hash` has not changed.
3. If a revised page shrinks from 5 chunks to 3 chunks, run a Qdrant delete filter (`page_id == X AND chunk_index >= 3`) to prune trailing stale chunks.

## 8.4 Workflow B: Semantic Cache + Agent Dispatcher Retrieval

Every incoming user query runs through a two-stage decision tree before touching the LLM.

### Stage 1: Semantic Cache Lookup (Redis Vector Store)

1. **Webhook Trigger:** Receives `{ "query": "...", "session_id": "..." }`.
2. **Redis Vector Store Node (`@n8n/n8n-nodes-langchain.vectorStoreRedis`):**
   - Set **Operation Mode** to **Get Many** (`load`).
   - Connect an **Embeddings OpenAI** node (`text-embedding-3-small`) to convert the incoming query into a vector.
   - Set **Redis Index** to `rag_semantic_cache` (requires Redis Stack or Redis 8 with the RediSearch module enabled) and **Limit** to `1`.
   - Enable **Include Metadata** so you receive the stored `cached_answer`, `citations`, and `score`.
3. **IF Node (Cache Hit Gate):**
   - Check whether a document was returned and its similarity meets your threshold (for cosine similarity where `1.0` is identical, require `score >= 0.92`; if your Redis index returns cosine *distance* where `0.0` is identical, require `distance <= 0.08`).
   - **TRUE Branch (CACHE HIT):** Return `{ "answer": $json.metadata.cached_answer, "citations": $json.metadata.citations, "cache": "HIT" }` immediately via **Respond to Webhook**. Zero LLM tokens consumed.
   - **FALSE Branch (CACHE MISS):** Forward the query to the **Agent Dispatcher**.

### Stage 2: The Agent Dispatcher (Hybrid Qdrant + Live Web)

On a cache miss, an **AI Agent** node (`@n8n/n8n-nodes-langchain.agent`) decides which knowledge bases to query based on tool descriptions:

1. **Tool 1 — `search_internal_docs` (HTTP Request / Sub-Workflow to Qdrant Query API):**
   Calls `POST /collections/company_knowledge/points/query` using Qdrant's `prefetch` + `rrf` fusion so both dense meaning and sparse keywords are ranked together:

```json
{
  "prefetch": [
    {
      "query": "={{ $json.dense_vector }}",
      "using": "dense",
      "limit": 10
    },
    {
      "query": {
        "indices": "={{ $json.sparse_indices }}",
        "values": "={{ $json.sparse_values }}"
      },
      "using": "sparse",
      "limit": 10
    }
  ],
  "query": { "fusion": "rrf" },
  "limit": 5,
  "with_payload": true
}
```

   *(For simpler deployments without sparse vector generation, swap this tool for n8n's native **Qdrant Vector Store** node in `retrieve-as-tool` mode connected directly to the AI Agent.)*

2. **Tool 2 — `scrape_live_web` (HTTP Request Tool to Crawl4AI or Firecrawl):**
   Targets real-time external docs when internal records are older than 7 days or missing:
   - **Crawl4AI (self-hosted Docker):** `POST http://localhost:11235/md` with `{ "url": "{{ $fromAI('target_url') }}" }`
   - **Firecrawl (managed API):** `POST https://api.firecrawl.dev/v1/scrape` with `{ "url": "{{ $fromAI('target_url') }}", "formats": ["markdown"] }`

3. **System Prompt Rules for Dynamic Source Attribution:**

```text
You are a production support and research assistant. Follow these rules strictly:
1. Always call `search_internal_docs` first.
2. Only call `scrape_live_web` if internal docs return no match, or if the retrieved `sync_date` is older than 7 days for time-sensitive pricing/API questions.
3. Never invent facts. If neither tool contains the answer, respond: "I could not verify that in our current knowledge base."
4. Cite every claim inline using the chunk metadata in this exact format: [Page Title](source_url) (Updated: YYYY-MM-DD).
```

### Stage 3: Write-Back to Redis with TTL

After the AI Agent produces a verified response on a cache miss:

1. Insert the query embedding + `{ "cached_answer": ..., "citations": ..., "created_at": ... }` into the `rag_semantic_cache` index via the **Redis Vector Store** node (`insert` mode).
2. Execute a **Redis** node (`EXPIRE`) on the newly written key with a TTL of `86400` seconds (24 hours) so cached answers refresh automatically after your Notion sync cycle.

## 8.5 Worked Example: Cached Multi-Source Dispatcher (n8n JSON)

Import the JSON fragment below into n8n (`Ctrl+V` on the canvas) to wire the Redis semantic cache gate into the Multi-Source AI Agent. A complete multi-source workflow template is also included in `paid-bundle/workflow-rag-multi-source.json`.

```json
{
  "name": "Ch8 - Cached Multi-Source RAG Dispatcher",
  "nodes": [
    {
      "parameters": {
        "httpMethod": "POST",
        "path": "v1/rag-query",
        "responseMode": "responseNode",
        "options": {}
      },
      "id": "wh-query",
      "name": "Webhook: Query",
      "type": "n8n-nodes-base.webhook",
      "typeVersion": 2,
      "position": [0, 300]
    },
    {
      "parameters": {
        "mode": "load",
        "redisIndex": {
          "__rl": true,
          "value": "rag_semantic_cache",
          "mode": "list"
        },
        "prompt": "={{ $json.body.query }}",
        "topK": 1,
        "options": {}
      },
      "id": "redis-cache-check",
      "name": "Redis: Semantic Cache Lookup",
      "type": "@n8n/n8n-nodes-langchain.vectorStoreRedis",
      "typeVersion": 1,
      "position": [240, 300]
    },
    {
      "parameters": {
        "conditions": {
          "options": { "caseSensitive": true, "leftValue": "", "typeValidation": "strict" },
          "conditions": [
            {
              "id": "cache-hit-check",
              "leftValue": "={{ $json.score }}",
              "rightValue": 0.92,
              "operator": { "type": "number", "operation": "gte" }
            }
          ],
          "combinator": "and"
        }
      },
      "id": "if-cache-hit",
      "name": "IF: Cache Hit?",
      "type": "n8n-nodes-base.if",
      "typeVersion": 2.2,
      "position": [480, 300]
    },
    {
      "parameters": {
        "respondWith": "json",
        "responseBody": "={{ { answer: $json.document.metadata.cached_answer, citations: $json.document.metadata.citations, cache: 'HIT' } }}"
      },
      "id": "respond-hit",
      "name": "Respond: Cache Hit",
      "type": "n8n-nodes-base.respondToWebhook",
      "typeVersion": 1.1,
      "position": [740, 160]
    },
    {
      "parameters": {
        "promptType": "define",
        "text": "={{ $('Webhook: Query').item.json.body.query }}",
        "options": {
          "systemMessage": "Always call search_internal_docs first. Use scrape_live_web only if internal docs lack the answer or sync_date is older than 7 days. Cite every claim using [page_title](source_url)."
        }
      },
      "id": "agent-dispatcher",
      "name": "AI Agent: Dispatcher",
      "type": "@n8n/n8n-nodes-langchain.agent",
      "typeVersion": 1.7,
      "position": [740, 420]
    },
    {
      "parameters": {
        "mode": "retrieve-as-tool",
        "toolName": "search_internal_docs",
        "toolDescription": "Search synced Notion docs and PDFs in Qdrant. Returns text chunks with page_title, source_url, and sync_date metadata.",
        "qdrantCollection": {
          "__rl": true,
          "value": "company_knowledge",
          "mode": "list"
        },
        "topK": 5
      },
      "id": "qdrant-tool",
      "name": "Qdrant: Internal Knowledge Tool",
      "type": "@n8n/n8n-nodes-langchain.vectorStoreQdrant",
      "typeVersion": 1,
      "position": [700, 660]
    },
    {
      "parameters": {
        "toolDescription": "Scrape a live web URL into clean Markdown using Crawl4AI when internal docs are missing or stale.",
        "method": "POST",
        "url": "={{ $env.CRAWL4AI_URL || 'http://localhost:11235' }}/md",
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "={{ JSON.stringify({ url: $fromAI('target_url', 'Full HTTPS URL to scrape') }) }}"
      },
      "id": "crawl4ai-tool",
      "name": "HTTP Tool: Crawl4AI Live Web",
      "type": "n8n-nodes-base.httpRequestTool",
      "typeVersion": 4.2,
      "position": [940, 660]
    }
  ],
  "connections": {
    "Webhook: Query": {
      "main": [[{ "node": "Redis: Semantic Cache Lookup", "type": "main", "index": 0 }]]
    },
    "Redis: Semantic Cache Lookup": {
      "main": [[{ "node": "IF: Cache Hit?", "type": "main", "index": 0 }]]
    },
    "IF: Cache Hit?": {
      "main": [
        [{ "node": "Respond: Cache Hit", "type": "main", "index": 0 }],
        [{ "node": "AI Agent: Dispatcher", "type": "main", "index": 0 }]
      ]
    },
    "Qdrant: Internal Knowledge Tool": {
      "ai_tool": [[{ "node": "AI Agent: Dispatcher", "type": "ai_tool", "index": 0 }]]
    },
    "HTTP Tool: Crawl4AI Live Web": {
      "ai_tool": [[{ "node": "AI Agent: Dispatcher", "type": "ai_tool", "index": 0 }]]
    }
  },
  "settings": { "executionOrder": "v1" }
}
```

### Node Configuration Checklist

1. **Attach Embeddings & Chat Model:** Connect an **Embeddings OpenAI** node (`text-embedding-3-small`) to both `Redis: Semantic Cache Lookup` and `Qdrant: Internal Knowledge Tool`, and attach an **OpenAI Chat Model** (`gpt-4o-mini` or `gpt-4o`) or **Anthropic Chat Model** to `AI Agent: Dispatcher`.
2. **Verify Your Redis Stack Instance:** Standard Redis without RediSearch throws `ERR unknown command 'FT.CREATE'`. Start Redis Stack locally with:
   ```bash
   docker run -d --name redis-stack -p 6379:6379 redis/redis-stack-server:latest
   ```
3. **Test Cache Hit vs. Miss:** Send the same question twice (`"How do I rotate webhook secrets?"` followed by `"Where do I reset my webhook signing secret?"`). The first call routes to the AI Agent (`cache: "MISS"` after write-back); the second hits Redis in under 20ms (`cache: "HIT"`).

## 8.6 Chapter Takeaways

1. **Separate Cache from Storage:** Put a Redis Stack semantic cache (`score >= 0.92`, 24-hour TTL) in front of Qdrant so 40–60% of repeat support queries never reach your LLM.
2. **Hash the Location, Not the Timestamp:** Generate deterministic Qdrant UUIDs from `${page_id}:chunk:${chunk_index}` so Notion edits overwrite existing vectors instead of duplicating them, and store `content_hash` in metadata to skip unchanged pages.
3. **Mandate Metadata Citations:** Store `page_title`, `source_url`, and `sync_date` on every chunk, combine dense + sparse search via Qdrant RRF when exact IDs matter, and let Crawl4AI cover time-sensitive web gaps.

***

### Sources and Further Reading

* [Qdrant Hybrid Queries & Prefetch API Documentation](https://qdrant.tech/documentation/concepts/hybrid-queries/)
* [n8n Redis Vector Store Node Docs](https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.vectorstoreredis/)
* [n8n Qdrant Vector Store Node Docs](https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.vectorstoreqdrant/)
* [Crawl4AI Self-Hosted Docker API](https://docs.crawl4ai.com/)
* [Notion Search API Reference](https://developers.notion.com/reference/post-search)
