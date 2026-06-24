#!/bin/bash
echo "Camofox MCP Server Installer"
echo "============================"
echo "Select the tools you want to configure with Camofox MCP:"

read -p "Install for Claude Desktop / Claude Code? (y/N) " install_claude
read -p "Install for VS Code (Cline)? (y/N) " install_cline
read -p "Install for Antigravity? (y/N) " install_anti

# Check for node
if ! command -v node &> /dev/null
then
    echo "Node.js could not be found. Please install it first."
    exit 1
fi

MCP_SCRIPT_PATH="$(pwd)/mcp-server.js"
if [ ! -f "$MCP_SCRIPT_PATH" ]; then
    echo "Could not find mcp-server.js in the current directory. Please run from the camofox-browser directory."
    exit 1
fi

SUCCESS_COUNT=0

update_config() {
    local config_file="$1"
    
    # Ensure config directory exists
    mkdir -p "$(dirname "$config_file")"
    
    # Use node to parse and update JSON safely since `jq` might not be installed
    node -e "
        const fs = require('fs');
        const path = '$config_file';
        let config = {};
        if (fs.existsSync(path)) {
            try { config = JSON.parse(fs.readFileSync(path, 'utf8')); } catch (e) {}
        }
        if (!config.mcpServers) config.mcpServers = {};
        config.mcpServers['camofox-browser'] = {
            command: 'node',
            args: ['$MCP_SCRIPT_PATH']
        };
        fs.writeFileSync(path, JSON.stringify(config, null, 2));
    "
    if [ $? -eq 0 ]; then
        SUCCESS_COUNT=$((SUCCESS_COUNT + 1))
        echo "Successfully updated: $config_file"
    else
        echo "Failed to update: $config_file"
    fi
}

if [[ "$install_claude" =~ ^[Yy]$ ]]; then
    # Default for Mac/Linux
    CLAUDE_PATH="$HOME/Library/Application Support/Claude/claude_desktop_config.json"
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        CLAUDE_PATH="$HOME/.config/Claude/claude_desktop_config.json"
    fi
    update_config "$CLAUDE_PATH"
fi

if [[ "$install_cline" =~ ^[Yy]$ ]]; then
    CLINE_PATH="$HOME/Library/Application Support/Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json"
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        CLINE_PATH="$HOME/.config/Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json"
    fi
    update_config "$CLINE_PATH"
fi

if [[ "$install_anti" =~ ^[Yy]$ ]]; then
    ANTI_PATH="$HOME/.gemini/config/mcp_config.json"
    update_config "$ANTI_PATH"
fi

echo "Successfully configured $SUCCESS_COUNT tools."
