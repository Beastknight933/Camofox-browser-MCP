import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const mcpServerPath = path.join(__dirname, 'mcp-server.js');

async function main() {
    console.log("Starting MCP Test...");
    const transport = new StdioClientTransport({
        command: "node",
        args: [mcpServerPath]
    });
    const client = new Client({
        name: "test-client",
        version: "1.0.0"
    }, {
        capabilities: {}
    });

    try {
        console.log("Connecting to MCP server...");
        await client.connect(transport);
        console.log("Connected successfully!");

        // Wait a couple seconds to ensure backend server fully initializes
        await new Promise(resolve => setTimeout(resolve, 3000));

        // Create a tab
        console.log("Calling camofox_create_tab...");
        const res1 = await client.callTool({
            name: "camofox_create_tab",
            arguments: {
                url: "https://example.com"
            }
        });
        console.log("Create tab result:");
        console.log(res1);
        
        const contentStr = res1.content[0].text;
        const tabData = JSON.parse(contentStr);
        const tabId = tabData.tabId;
        
        if (!tabId) {
            throw new Error("Failed to get tabId!");
        }

        // Navigate
        console.log(`Calling camofox_navigate for tab ${tabId}...`);
        const res2 = await client.callTool({
            name: "camofox_navigate",
            arguments: {
                tabId: tabId,
                url: "https://example.com"
            }
        });
        console.log("Navigate result:");
        console.log(res2);

        // Snapshot
        console.log(`Calling camofox_snapshot for tab ${tabId}...`);
        const res3 = await client.callTool({
            name: "camofox_snapshot",
            arguments: {
                tabId: tabId
            }
        });
        console.log("Snapshot result:");
        console.log(res3.content[0].text.substring(0, 200) + "..."); // Just first 200 chars

        // Evaluate JavaScript
        console.log(`Calling camofox_evaluate for tab ${tabId}...`);
        const resEval = await client.callTool({
            name: "camofox_evaluate",
            arguments: {
                tabId: tabId,
                expression: "document.title"
            }
        });
        console.log("Evaluate result:");
        console.log(resEval);

        // List Tabs
        console.log(`Calling camofox_list_tabs...`);
        const resList = await client.callTool({
            name: "camofox_list_tabs",
            arguments: {}
        });
        console.log("List Tabs result:");
        console.log(resList);

        // Close Tab
        console.log(`Calling camofox_close_tab for tab ${tabId}...`);
        const res4 = await client.callTool({
            name: "camofox_close_tab",
            arguments: {
                tabId: tabId
            }
        });
        console.log("Close tab result:");
        console.log(res4);

        console.log("PASS: MCP integration test completed successfully.");
    } catch (e) {
        console.error("FAIL: Error during test", e);
    } finally {
        await client.close();
    }
}

main().catch(console.error);
