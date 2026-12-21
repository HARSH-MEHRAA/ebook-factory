#!/usr/bin/env node
/**
 * Autonomous Marketing Dispatcher
 * Reads posts-queue.json for today's scheduled post and dispatches to
 * configured platforms via API keys / GitHub Secrets.
 *
 * No hardcoded secrets. All credentials read from environment variables.
 */

import fs from "node:fs";
import path from "node:path";

const QUEUE_PATH = process.env.POSTS_QUEUE_PATH || "./books/n8n-mcp-ai-agents-2027/marketing/queue/posts-queue.json";
const TODAY = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
const DAY_NUMBER = new Date().getDate();

function log(...args) {
  console.log(`[${new Date().toISOString()}]`, ...args);
}

function getEnv(name) {
  const value = process.env[name];
  if (!value) {
    log(`WARN: ${name} environment variable is not set`);
  }
  return value || "";
}

async function postToSlack(text) {
  const webhook = getEnv("SLACK_WEBHOOK_URL");
  if (!webhook) return;
  try {
    const res = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    log("Slack log:", res.status, await res.text());
  } catch (err) {
    log("Slack log failed:", err.message);
  }
}

async function postToPostiz(post) {
  const apiKey = getEnv("POSTIZ_API_KEY");
  const webhook = getEnv("POSTIZ_WEBHOOK_URL");
  const url = webhook || "https://api.postiz.app/v1/schedule";
  if (!apiKey && !webhook) {
    log("Skipping Postiz: no POSTIZ_API_KEY or POSTIZ_WEBHOOK_URL");
    return;
  }
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        content: `${post.text}\n\n${(post.hashtags || []).join(" ")}`,
        scheduledAt: new Date().toISOString(),
        platforms: ["x"],
      }),
    });
    log("Postiz/X:", res.status, await res.text());
  } catch (err) {
    log("Postiz/X failed:", err.message);
  }
}

async function postToLinkedIn(post) {
  const token = getEnv("LINKEDIN_ACCESS_TOKEN");
  const authorId = getEnv("LINKEDIN_AUTHOR_ID");
  const url = getEnv("LINKEDIN_API_URL") || "https://api.linkedin.com/v2/shares";
  if (!token || !authorId) {
    log("Skipping LinkedIn: missing LINKEDIN_ACCESS_TOKEN or LINKEDIN_AUTHOR_ID");
    return;
  }
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        author: `urn:li:person:${authorId}`,
        lifecycleState: "PUBLISHED",
        specificContent: {
          "com.linkedin.ugc.ShareContent": {
            shareCommentary: {
              text: `${post.text}\n\n${(post.hashtags || []).join(" ")}`,
            },
          },
        },
        visibility: {
          "com.linkedin.ugc.MemberNetworkVisibility": "CONNECTIONS",
        },
      }),
    });
    log("LinkedIn:", res.status, await res.text());
  } catch (err) {
    log("LinkedIn failed:", err.message);
  }
}

async function postToDevTo(post) {
  const apiKey = getEnv("DEVTO_API_KEY");
  if (!apiKey) {
    log("Skipping Dev.to: no DEVTO_API_KEY");
    return;
  }
  const url = getEnv("DEVTO_API_URL") || "https://dev.to/api/articles";
  try {
    const rawBody = post.body || `${post.text || ""}\n\n---\n{{FREE_LINK}}\n{{PAID_LINK}}`;
    const bodyMarkdown = rawBody;
    const cleanTags = (post.hashtags || [])
      .map((t) => String(t).replace(/[^a-z0-9]/gi, "").toLowerCase())
      .filter(Boolean)
      .slice(0, 4);
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify({
        article: {
          title: post.title || (post.text || "").substring(0, 80) + "...",
          published: true,
          body_markdown: bodyMarkdown,
          tags: cleanTags,
        },
      }),
    });
    log("Dev.to:", res.status, await res.text());
  } catch (err) {
    log("Dev.to failed:", err.message);
  }
}

async function main() {
  log("Starting autonomous marketing dispatcher");
  log("Today:", TODAY, "| Day number:", DAY_NUMBER);

  let queue;
  try {
    queue = JSON.parse(fs.readFileSync(path.resolve(QUEUE_PATH), "utf8"));
  } catch (err) {
    log("FATAL: Could not read queue file:", err.message);
    process.exit(1);
  }

  const posts = queue.posts || [];
  const todays = posts.filter((p) => p.day === DAY_NUMBER);

  if (todays.length === 0) {
    log("No post scheduled for today (day", DAY_NUMBER, "). Nothing to dispatch.");
    await postToSlack(`📭 Marketing Engine: No post scheduled for day ${DAY_NUMBER} (${TODAY}).`);
    return;
  }

  const post = todays[0];
  log(`Found post for day ${post.day}: platform=${post.platform} category=${post.category} type=${post.free_or_paid}`);

  // Substitute funnel links across text, body, and title/subject
  const freeLink = getEnv("FREE_LINK") || queue.funnel?.free_lead_magnet_link || "https://github.com/your-username/n8n-mcp-ai-agents-free";
  const paidLink = getEnv("PAID_LINK") || queue.funnel?.paid_bundle_link || "https://payhip.com/b/your-book-slug";
  const sub = (s) => (s ? s.replace(/{{FREE_LINK}}/g, freeLink).replace(/{{PAID_LINK}}/g, paidLink) : s);
  post.text = sub(post.text);
  post.body = sub(post.body);
  post.title = sub(post.title);
  post.subject = sub(post.subject);

  if (post.platform === "x" || post.platform === "twitter") {
    await postToPostiz(post);
  } else if (post.platform === "linkedin") {
    await postToLinkedIn(post);
  } else if (post.platform === "devto" || post.platform === "dev.to") {
    await postToDevTo(post);
  } else if (post.platform === "email") {
    log("Email platform post detected. Content ready for manual newsletter send:");
    log(post.subject || `Newsletter Issue - Day ${post.day}`);
    log(post.body || post.text);
  } else if (post.platform === "reddit") {
    log("Reddit platform detected. Post content ready for manual submission:");
    log(post.text);
  } else {
    log("Unknown platform:", post.platform, "- skipping automated dispatch, content logged above.");
  }

  const preview = (post.text || post.title || post.subject || post.body || "").replace(/\s+/g, " ").substring(0, 60);
  await postToSlack(
    `🚀 Marketing Engine: Day ${post.day} dispatched to ${post.platform} — "${preview}..." (${post.free_or_paid})`
  );

  log("Dispatch complete.");
}

main().catch((err) => {
  log("FATAL:", err.message);
  process.exit(1);
});
