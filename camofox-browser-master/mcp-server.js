#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import path from "path";
import { fileURLToPath } from "url";
import { spawn } from "child_process";

const PORT = 9377;
const API_BASE = `http://localhost:${PORT}`;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let serverProc = null;

async function checkServerRunning() {
  try {
    const res = await fetch(`${API_BASE}/health`);
    return res.ok;
  } catch (e) {
    return false;
  }
}

async function startServer() {
  if (await checkServerRunning()) {
    console.error("[camofox-mcp] Camofox server already running on port 9377. Connecting to existing instance.");
    return;
  }

  return new Promise((resolve, reject) => {
    const serverPath = path.join(__dirname, 'server.js');
    serverProc = spawn('node', [serverPath], {
      env: { ...process.env, PORT: PORT.toString() },
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let started = false;

    serverProc.stdout.on('data', (data) => {
      const output = data.toString();
      if (output.includes(`"port":${PORT}`)) {
        if (!started) {
          started = true;
          resolve();
        }
      }
    });

    serverProc.stderr.on('data', (data) => {
      console.error(`[camofox-server] ERROR: ${data}`);
    });

    serverProc.on('error', (err) => {
      if (!started) reject(err);
    });

    serverProc.on('exit', (code) => {
      console.error(`[camofox-server] exited with code ${code}`);
      process.exit(code || 1);
    });
    
    // Fallback resolve after 3s
    setTimeout(() => {
      if (!started) {
        started = true;
        resolve();
      }
    }, 3000);
  });
}

// Ensure child process is killed when MCP server exits
['SIGINT', 'SIGTERM', 'exit'].forEach(signal => {
  process.on(signal, () => {
    if (serverProc) {
      serverProc.kill();
    }
    if (signal !== 'exit') {
      process.exit(0);
    }
  });
});

const server = new McpServer({
  name: "camofox-browser-mcp",
  version: "1.11.2"
});

async function apiCall(method, endpoint, body = null, query = {}) {
  const q = new URLSearchParams(query).toString();
  const url = `${API_BASE}${endpoint}${q ? '?' + q : ''}`;
  const options = {
    method,
    headers: {
      'Content-Type': 'application/json'
    }
  };
  if (body) {
    options.body = JSON.stringify(body);
  }
  
  const res = await fetch(url, options);
  if (!res.ok) {
    let errText = await res.text().catch(() => res.statusText);
    throw new Error(`API Error ${res.status}: ${errText}`);
  }
  
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('image/')) {
    const arrayBuffer = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    return {
      isImage: true,
      mimeType: contentType,
      data: buffer.toString('base64')
    };
  }
  if (contentType.includes('application/json')) {
    return res.json();
  }
  return res.text();
}

server.tool("camofox_create_tab", "Open a new browser tab at a URL", {
  url: z.string().describe("The URL to navigate to"),
  userId: z.string().default("agent1").describe("User isolation ID"),
  sessionKey: z.string().default("task1").describe("Session isolation key")
}, async ({ url, userId, sessionKey }) => {
  const result = await apiCall('POST', '/tabs', { url, userId, sessionKey });
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
  };
});

server.tool("camofox_navigate", "Navigate to URL or search macro", {
  tabId: z.string().describe("The tab ID"),
  url: z.string().optional().describe("URL to navigate to"),
  macro: z.string().optional().describe("Search macro (e.g. @google_search)"),
  query: z.string().optional().describe("Search query (if using macro)"),
  userId: z.string().default("agent1").describe("User isolation ID")
}, async ({ tabId, url, macro, query, userId }) => {
  const body = { userId };
  if (url) body.url = url;
  if (macro) body.macro = macro;
  if (query) body.query = query;
  
  const result = await apiCall('POST', `/tabs/${tabId}/navigate`, body);
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
  };
});

server.tool("camofox_snapshot", "Get accessibility snapshot with element refs", {
  tabId: z.string().describe("The tab ID"),
  userId: z.string().default("agent1").describe("User isolation ID")
}, async ({ tabId, userId }) => {
  const result = await apiCall('GET', `/tabs/${tabId}/snapshot`, null, { userId });
  const text = typeof result === 'string' ? result : JSON.stringify(result, null, 2);
  return {
    content: [{ type: "text", text: text }]
  };
});

server.tool("camofox_click", "Click an element by ref or CSS selector", {
  tabId: z.string().describe("The tab ID"),
  ref: z.string().optional().describe("Element reference from snapshot (e.g. e1)"),
  selector: z.string().optional().describe("CSS selector"),
  userId: z.string().default("agent1").describe("User isolation ID")
}, async ({ tabId, ref, selector, userId }) => {
  const body = { userId };
  if (ref) body.ref = ref;
  if (selector) body.selector = selector;
  
  const result = await apiCall('POST', `/tabs/${tabId}/click`, body);
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
  };
});

server.tool("camofox_type", "Type text into an element", {
  tabId: z.string().describe("The tab ID"),
  ref: z.string().describe("Element reference from snapshot (e.g. e1)"),
  text: z.string().describe("Text to type"),
  pressEnter: z.boolean().default(false).describe("Press enter after typing"),
  userId: z.string().default("agent1").describe("User isolation ID")
}, async ({ tabId, ref, text, pressEnter, userId }) => {
  const body = { userId, ref, text, pressEnter };
  const result = await apiCall('POST', `/tabs/${tabId}/type`, body);
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
  };
});

server.tool("camofox_scroll", "Scroll page up/down/left/right", {
  tabId: z.string().describe("The tab ID"),
  direction: z.enum(["up", "down", "left", "right"]).describe("Scroll direction"),
  amount: z.number().optional().describe("Scroll amount in pixels"),
  userId: z.string().default("agent1").describe("User isolation ID")
}, async ({ tabId, direction, amount, userId }) => {
  const body = { userId, direction };
  if (amount) body.amount = amount;
  
  const result = await apiCall('POST', `/tabs/${tabId}/scroll`, body);
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
  };
});

server.tool("camofox_close_tab", "Close a browser tab", {
  tabId: z.string().describe("The tab ID"),
  userId: z.string().default("agent1").describe("User isolation ID")
}, async ({ tabId, userId }) => {
  const result = await apiCall('DELETE', `/tabs/${tabId}`, null, { userId });
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
  };
});

server.tool("camofox_screenshot", "Capture page screenshot", {
  tabId: z.string().describe("The tab ID"),
  userId: z.string().default("agent1").describe("User isolation ID")
}, async ({ tabId, userId }) => {
  const result = await apiCall('GET', `/tabs/${tabId}/screenshot`, null, { userId });
  if (result && result.isImage) {
    return {
      content: [{ type: "image", data: result.data, mimeType: result.mimeType }]
    };
  }
  return {
    content: [{ type: "text", text: "Screenshot failed or returned non-image format" }]
  };
});

server.tool("camofox_evaluate", "Execute JavaScript in a Camoufox tab page context", {
  tabId: z.string().describe("The tab ID"),
  expression: z.string().describe("JavaScript expression to evaluate"),
  userId: z.string().default("agent1").describe("User isolation ID")
}, async ({ tabId, expression, userId }) => {
  const result = await apiCall('POST', `/tabs/${tabId}/evaluate`, { expression, userId });
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
  };
});

server.tool("camofox_list_tabs", "List open tabs for a user", {
  userId: z.string().default("agent1").describe("User isolation ID")
}, async ({ userId }) => {
  const result = await apiCall('GET', `/tabs`, null, { userId });
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
  };
});

server.tool("camofox_import_cookies", "Import Netscape cookie file (requires CAMOFOX_API_KEY)", {
  userId: z.string().default("agent1").describe("User isolation ID"),
  cookies: z.string().describe("Cookie string data")
}, async ({ userId, cookies }) => {
  const result = await apiCall('POST', `/sessions/${userId}/cookies`, { cookies, userId });
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
  };
});

server.tool("camofox_back", "Navigate backwards in history", {
  tabId: z.string().describe("The tab ID"),
  userId: z.string().default("agent1").describe("User isolation ID")
}, async ({ tabId, userId }) => {
  const result = await apiCall('POST', `/tabs/${tabId}/back`, { userId });
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
  };
});

server.tool("camofox_forward", "Navigate forwards in history", {
  tabId: z.string().describe("The tab ID"),
  userId: z.string().default("agent1").describe("User isolation ID")
}, async ({ tabId, userId }) => {
  const result = await apiCall('POST', `/tabs/${tabId}/forward`, { userId });
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
  };
});

server.tool("camofox_refresh", "Refresh the tab", {
  tabId: z.string().describe("The tab ID"),
  userId: z.string().default("agent1").describe("User isolation ID")
}, async ({ tabId, userId }) => {
  const result = await apiCall('POST', `/tabs/${tabId}/refresh`, { userId });
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
  };
});

server.tool("camofox_get_links", "Get all links on the current page", {
  tabId: z.string().describe("The tab ID"),
  userId: z.string().default("agent1").describe("User isolation ID"),
  limit: z.number().default(50).describe("Max number of links to retrieve")
}, async ({ tabId, userId, limit }) => {
  const result = await apiCall('GET', `/tabs/${tabId}/links`, null, { userId, limit });
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
  };
});

server.tool("camofox_youtube_transcript", "Extract transcript for a YouTube video URL", {
  url: z.string().describe("YouTube video URL"),
  lang: z.string().optional().describe("Requested language code (e.g. en)"),
  userId: z.string().default("agent1").describe("User isolation ID")
}, async ({ url, lang, userId }) => {
  const body = { url, userId };
  if (lang) body.lang = lang;
  const result = await apiCall('POST', `/youtube/transcript`, body);
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
  };
});

server.tool("camofox_extract", "Extract data from a page using an instruction schema", {
  tabId: z.string().describe("The tab ID"),
  instruction: z.string().describe("What data to extract"),
  schema: z.record(z.any()).describe("JSON schema of the expected data structure"),
  userId: z.string().default("agent1").describe("User isolation ID")
}, async ({ tabId, instruction, schema, userId }) => {
  const result = await apiCall('POST', `/tabs/${tabId}/extract`, { instruction, schema, userId });
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
  };
});


async function run() {
  try {
    console.error("[camofox-mcp] Starting background server...");
    await startServer();
    console.error(`[camofox-mcp] Background server listening on port ${PORT}`);
    
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("[camofox-mcp] MCP Server running on stdio");
  } catch (err) {
    console.error("[camofox-mcp] Error starting server:", err);
    process.exit(1);
  }
}

run();

process.on('SIGINT', () => {
  if (serverProc) serverProc.kill();
  process.exit(0);
});
process.on('SIGTERM', () => {
  if (serverProc) serverProc.kill();
  process.exit(0);
});
