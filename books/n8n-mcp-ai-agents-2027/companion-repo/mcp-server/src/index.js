// Minimal MCP (Model Context Protocol) server
// Serves registered tools via JSON-RPC over HTTP.
// Useful as the backend for n8n AI agent workflows.

const http = require('http');
const url = require('url');
const { v4: uuidv4 } = require('uuid');

const PORT = process.env.MCP_PORT || 3001;
const LOG_LEVEL = process.env.MCP_LOG_LEVEL || 'info';

// In-memory tool registry: name -> {description, handler}
// handler receives { args: any } and returns a Promise<any>
const tools = {};

function log(msg, level = 'info') {
  const levels = { error: 0, warn: 1, info: 2, debug: 3 };
  if (levels[level] <= levels[LOG_LEVEL]) {
    const time = new Date().toISOString();
    console.log(`[MCP ${time}] ${level.toUpperCase()}: ${msg}`);
  }
}

// Register a tool dynamically via HTTP POST
function registerTool(path, handler) {
  tools[path] = handler;
  log(`Tool registered: ${path}`, 'info');
}

// Unregister a tool
function unregisterTool(path) {
  delete tools[path];
  log(`Tool unregistered: ${path}`, 'info');
}

// Handle JSON-RPC 2.0 requests
function handleRpc(req, res) {
  let body = '';
  req.on('data', chunk => { body += chunk; });
  req.on('end', () => {
    try {
      const reqObj = JSON.parse(body);
      const { method, params, id } = reqObj;

      if (method === 'tools/list') {
        const names = Object.keys(tools);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ jsonrpc: '2.0', result: { tools: names.map(n => ({ name: n }) }), id }]));
        return;
      }

      if (method === 'tools/call') {
        const { name, arguments: args } = params;
        if (!tools[name]) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32601, message: `Tool ${name} not found` }, id }));
          return;
        }
        try {
          const result = tools[name](args || {});
          // Ensure thenable then; if result is already a Promise it will resolve
          if (result && typeof result.then === 'function') {
            result.then(resolved => {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ jsonrpc: '2.0', result, id }));
            }).catch(err => {
              res.writeHead(500, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32603, message: err.message }, id }));
            });
          } else {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ jsonrpc: '2.0', result, id }));
          }
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32603, message: err.message }, id }));
        }
        return;
      }

      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32600, message: 'Unknown method' }, id }));
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32600, message: e.message }, id }));
    }
  });
}

// HTTP server setup
const server = http.createServer(handleRpc);

// POST: / - register a tool (body: { name, description, handler })
// The handler receives { args } and should return a value (or a thenable/Promise)
server.on('', (req, res) => {
  if (req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { name, description, handler } = JSON.parse(body);
        if (!name) {
          res.writeHead(400);
          return res.end(JSON.stringify({ error: 'name required' }));
        }
        // Wrap the handler to return a proper thenable
        const wrappedHandler = async (args) => {
          if (typeof handler === 'function') {
            return handler(args);
          }
          return handler;
        };
        tools[name] = wrappedHandler;
        log(`Tool registered via POST: ${name}`, 'info');
        res.writeHead(200);
        res.end(JSON.stringify({ success: true, tool: name }));
      } catch (e) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: e.message }));
      }
    });
  } else {
    res.writeHead(405);
    res.end();
  }
});

// GET: /tools/list - list registered tools
server.on('get', (req, res) => {
  if (req.url === '/' || req.url === '/tools/list') {
    const names = Object.keys(tools);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ tools: names.map(n => ({ name: n })) }));
  } else {
    res.writeHead(404);
    res.end();
  }
});

// Start server
server.listen(PORT, () => {
  log(`MCP server listening on port ${PORT}`, 'info');
  log(`Available methods:`, 'debug');
  log(`  POST / - register tool: { name, description, handler }`, 'debug');
  log(`  GET /tools/list - list tools`, 'debug');
  log(`  POST tools/call - call a tool`, 'debug');
});