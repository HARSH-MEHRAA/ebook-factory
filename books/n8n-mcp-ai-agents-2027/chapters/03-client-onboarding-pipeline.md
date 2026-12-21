# Chapter 3: Client Onboarding Pipeline

> **Status:** Free / Lead Magnet. Learn how to automate the "boring" part of agency work: spinning up new client environments.

When you land a new client, manual onboarding is a productivity killer. You have to create folders, set up n8n sub-workspaces, generate API keys, and draft welcome emails. This chapter builds a **Fully Automated Onboarding Pipeline** that turns a 2-hour manual process into a 1-click trigger.

## 3.1 The Objective
We're building an **Onboarding Engine** that activates immediately after a contract is signed.

**Key Features:**
- **Instant Provisioning:** Automatically creates client folders and sub-workspaces via n8n API.
- **Credential Management:** Securely generates unique API keys and scopes them to the client.
- **Automated Communication:** Sends a personalized "Getting Started" welcome package.

## 3.2 Prerequisites
1. **n8n Enterprise:** Sub-account/workspace features are required for multi-client isolation.
2. **Admin API Token:** For your main n8n instance.
3. **Email Credentials:** SMTP or SendGrid/Resend to send professional welcome emails.
4. **Onboarding Checklist:** A prepared markdown template for your welcome package.

## 3.3 The Onboarding Architecture
This workflow uses n8n's own API to manage resources.

![Architecture: Signed Contract Webhook -> n8n API (Create Workspace) -> Email (Welcome Package).](assets/ch03-flow.svg)

## 3.4 The Production Workflow (JSON)
Copy this and paste it into your "Main" (Admin) n8n instance.

```json
{
  "name": "Automated Client Onboarding Pipeline v2027",
  "nodes": [
    {
      "parameters": {
        "httpMethod": "POST",
        "path": "v1/new-client",
        "options": {}
      },
      "name": "Webhook: Contract Signed",
      "type": "n8n-nodes-base.webhook",
      "typeVersion": 1,
      "position": [0, 240]
    },
    {
      "parameters": {
        "method": "POST",
        "url": "=https://n8n.yourcompany.com/api/v1/workspaces",
        "sendBody": true,
        "bodyParameters": {
          "parameters": [
            {
              "name": "name",
              "value": "={{ $json.body.company_name }}'s Workspace"
            }
          ]
        },
        "options": {}
      },
      "name": "n8n API: Create Workspace",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.1,
      "position": [220, 240]
    },
    {
      "parameters": {
        "fromEmail": "onboarding@yourcompany.com",
        "toEmail": "={{ $json.body.client_contact_email }}",
        "subject": "Welcome to your new n8n workspace!",
        "htmlBody": "=<h2>Welcome, {{ $json.body.client_name }}!</h2><p>Your workspace is ready at {{ $node['n8n API: Create Workspace'].json.url }}</p>",
        "options": {}
      },
      "name": "Email: Welcome Package",
      "type": "n8n-nodes-base.emailSend",
      "typeVersion": 1,
      "position": [440, 240]
    }
  ],
  "connections": {
    "Webhook: Contract Signed": {
      "main": [
        [
          {
            "node": "n8n API: Create Workspace",
            "type": "main",
            "index": 0
          }
        ]
      ]
    },
    "n8n API: Create Workspace": {
      "main": [
        [
          {
            "node": "Email: Welcome Package",
            "type": "main",
            "index": 0
          }
        ]
      ]
    }
  }
}
```

## 3.5 Setup Procedures

### Step 1: Secure the n8n API
Generate a new API token for your n8n instance under **Settings → API Keys**. Ensure it has "Admin" scope so it can create workspaces.

### Step 2: Configure the Workspace Template
If you want new workspaces to come pre-loaded with standard tools, modify the **n8n API: Create Workspace** node to also POST a JSON template containing your base workflows.

### Step 3: Test with a Dummy Client
1. Trigger the webhook with curl:
   ```bash
   curl -X POST http://localhost:5678/webhook/v1/new-client \
     -H "Content-Type: application/json" \
     -d '{"company_name": "TestCorp", "client_contact_email": "test@testcorp.com", "client_name": "Jane Test"}'
   ```
2. Verify:
   - A new workspace appears in your instance manager.
   - You receive an email at the dummy address with the new workspace URL.

## 3.6 Chapter Takeaways
1. **Infrastructure as Code (IaC) for workflows.** Your client environments should be reproducible, not artisanal.
2. **Use APIs for automation.** Anything you do in the n8n GUI, you can do via the n8n API.
3. **Standardize the welcome.** A consistent onboarding experience builds trust from day one.

---

Next Chapter 4 - Automated Research & Report Generation.
