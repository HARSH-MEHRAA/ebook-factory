# Chapter 2: The RAG Knowledge Bot

> **Status:** Free / Lead Magnet. Learn how to build a support bot that actually stays within the lines of your documentation.

In 2027, "RAG" (Retrieval-Augmented Generation) is the backbone of business AI. But most implementations are fragile and expensive. This chapter builds a **Self-Correction RAG Bot** in n8n. Instead of just "searching and summarizing," it uses a dedicated AI Agent node to decide if the retrieved context is actually sufficient before answering.

## 2.1 The Objective
We're creating a Support Agent that handles customer queries by searching a private knowledge base (PDFs/Markdown). 

**Key Features:**
- **Zero Hallucination:** The agent is instructed to say "I don't know" if the answer isn't in the context.
- **Native n8n AI Agent:** Uses the latest n8n "AI Agent" node for better reasoning.
- **Vector Store Integration:** Connects to Pinecone or ChromaDB for sub-second retrieval.
- **Source Citations:** Automatically tells the user which document the answer came from.

## 2.2 Prerequisites
1. **OpenAI API Key:** For `gpt-4o` (reasoning) and `text-embedding-3-small` (search).
2. **Vector Store:** A free Pinecone index or a local ChromaDB instance.
3. **Knowledge Base:** At least one PDF or a folder of Markdown files (e.g., your product FAQ).

## 2.3 The "Agentic RAG" Architecture
Unlike basic RAG, which is a linear chain, our **Agentic RAG** allows the LLM to search multiple times if the first search results are poor.

![Architecture: Webhook -> AI Agent Node (Tool: Vector Store) -> Response.](assets/ch02-flow.svg)

1. **AI Agent Node:** The "brain" that receives the query.
2. **Vector Store Tool:** A tool the agent can "call" to find information.
3. **Embeddings:** Converts your text and queries into math that the computer understands.

## 2.4 The Production Workflow (JSON)
Copy and paste this into n8n. This workflow uses the **AI Agent** node (introduced in n8n v1.10+) which is significantly more robust than the old "Chains" approach.

```json
{
  "name": "Agentic RAG Support Bot v2027",
  "nodes": [
    {
      "parameters": {
        "httpMethod": "POST",
        "path": "v1/support-query",
        "options": {}
      },
      "name": "Webhook: Support",
      "type": "n8n-nodes-base.webhook",
      "typeVersion": 1,
      "position": [0, 240]
    },
    {
      "parameters": {
        "promptType": "define",
        "text": "={{ $json.body.query }}",
        "options": {
          "systemMessage": "You are a professional support agent. Use the 'search_knowledge_base' tool to answer user questions. \n\nRules:\n1. ONLY use information from the tool.\n2. If the tool returns no relevant info, say: \"I'm sorry, I couldn't find that in our current documentation.\"\n3. Always cite the 'source' metadata from the tool."
        }
      },
      "name": "AI Agent: Support",
      "type": "@n8n/n8n-nodes-langchain.agent",
      "typeVersion": 1.1,
      "position": [220, 240]
    },
    {
      "parameters": {
        "model": "gpt-4o",
        "options": {
          "temperature": 0
        }
      },
      "name": "LLM: gpt-4o",
      "type": "@n8n/n8n-nodes-langchain.lmChatOpenAi",
      "typeVersion": 1,
      "position": [180, 440]
    },
    {
      "parameters": {
        "toolDescription": "Search the official product documentation and FAQs.",
        "method": "retrieve",
        "indexName": "knowledge-base",
        "topK": 3
      },
      "name": "Tool: Vector Store",
      "type": "@n8n/n8n-nodes-langchain.toolVectorStore",
      "typeVersion": 1,
      "position": [400, 440]
    },
    {
      "parameters": {
        "options": {}
      },
      "name": "Pinecone Vector Store",
      "type": "@n8n/n8n-nodes-langchain.vectorStorePinecone",
      "typeVersion": 1,
      "position": [350, 640]
    },
    {
      "parameters": {
        "options": {}
      },
      "name": "Embeddings: OpenAI",
      "type": "@n8n/n8n-nodes-langchain.embeddingsOpenAi",
      "typeVersion": 1,
      "position": [200, 640]
    }
  ],
  "connections": {
    "Webhook: Support": {
      "main": [
        [
          {
            "node": "AI Agent: Support",
            "type": "main",
            "index": 0
          }
        ]
      ]
    },
    "LLM: gpt-4o": {
      "ai_languageModel": [
        [
          {
            "node": "AI Agent: Support",
            "type": "ai_languageModel",
            "index": 0
          }
        ]
      ]
    },
    "Tool: Vector Store": {
      "ai_tool": [
        [
          {
            "node": "AI Agent: Support",
            "type": "ai_tool",
            "index": 0
          }
        ]
      ]
    },
    "Pinecone Vector Store": {
      "ai_vectorStore": [
        [
          {
            "node": "Tool: Vector Store",
            "type": "ai_vectorStore",
            "index": 0
          }
        ]
      ]
    },
    "Embeddings: OpenAI": {
      "ai_embeddingModel": [
        [
          {
            "node": "Pinecone Vector Store",
            "type": "ai_embeddingModel",
            "index": 0
          }
        ]
      ]
    }
  }
}
```

## 2.5 Ingesting Your Knowledge
Before the bot can answer, you must "feed" it your data. n8n makes this simple:
1. Create a **new workflow** for ingestion.
2. Use the **Default Helper: Read Binary File** node to grab your PDF.
3. Use the **Recursive Character Text Splitter** node (set Chunk Size to 1000).
4. Connect it to the **Pinecone Vector Store** node with the "Upsert" operation.

Once you run this ingestion workflow once, your Pinecone index is ready.

## 2.6 The "Self-Correction" Loop
The magic happens in the **AI Agent** node's System Message. By forcing the agent to use the `search_knowledge_base` tool, we prevent it from using its internal training data (which might be outdated) and force it to use your current docs.

**Pro-Tip:** If the agent gives generic answers, increase the `temperature` to 0.1, but keep it low to prevent "creative" hallucinations.

## 2.7 Testing Your Support Bot
Run this curl command to test your RAG support endpoint:

```bash
curl -X POST http://localhost:5678/webhook/v1/support-query \
  -H "Content-Type: application/json" \
  -d '{"query": "How do I reset my API key?"}'
```

## 2.8 Chapter Takeaways
1. **Agents > Chains.** Use the AI Agent node when you need the LLM to decide *how* to search.
2. **Chunking matters.** 1000-character chunks with a 100-character overlap are the "goldilocks" settings for most business PDFs.
3. **Citations build trust.** Always instruct the agent to output the source filename so users can verify the answer themselves.

---

Next Chapter 3 - The Automated Client Onboarding Pipeline.
