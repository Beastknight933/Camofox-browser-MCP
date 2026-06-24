#!/bin/bash

echo "=========================================="
echo "   Camofox MCP Server Uninstaller"
echo "=========================================="
echo ""
echo "Select the tools you want to uninstall Camofox MCP from:"
echo ""

read -p "1. Claude Desktop / Claude Code (y/N): " uninstall_claude
read -p "2. VS Code (Cline) (y/N): " uninstall_cline
read -p "3. Antigravity (y/N): " uninstall_antigravity

echo ""

function remove_from_json() {
  local config_path="$1"
  local tool_name="$2"
  
  if [ -f "$config_path" ]; then
    # We use a tiny Node.js script to safely parse and remove the config
    if command -v node >/dev/null 2>&1; then
      node -e "
        const fs = require('fs');
        const path = '$config_path';
        try {
          const content = fs.readFileSync(path, 'utf8');
          const config = JSON.parse(content);
          if (config.mcpServers && config.mcpServers['camofox-browser']) {
            delete config.mcpServers['camofox-browser'];
            fs.writeFileSync(path, JSON.stringify(config, null, 2));
            console.log('Successfully removed from ' + '$tool_name');
          } else {
            console.log('camofox-browser MCP was not found in ' + '$tool_name');
          }
        } catch (e) {
          console.error('Error modifying ' + path + ': ' + e.message);
        }
      "
    else
      echo "Error: Node.js is required to modify JSON configs safely."
      exit 1
    fi
  else
    echo "Config file for $tool_name not found. Skipping."
  fi
}

if [[ "$uninstall_claude" =~ ^[Yy]$ ]]; then
  # Claude config paths (macOS/Linux)
  if [ "$(uname)" == "Darwin" ]; then
    claude_path="$HOME/Library/Application Support/Claude/claude_desktop_config.json"
  else
    claude_path="$HOME/.config/Claude/claude_desktop_config.json"
  fi
  remove_from_json "$claude_path" "Claude Desktop/Code"
fi

if [[ "$uninstall_cline" =~ ^[Yy]$ ]]; then
  # Cline config paths (macOS/Linux)
  if [ "$(uname)" == "Darwin" ]; then
    cline_path="$HOME/Library/Application Support/Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json"
  else
    cline_path="$HOME/.config/Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json"
  fi
  remove_from_json "$cline_path" "VS Code (Cline)"
fi

if [[ "$uninstall_antigravity" =~ ^[Yy]$ ]]; then
  # Antigravity config path
  ag_path="$HOME/.gemini/config/mcp_config.json"
  remove_from_json "$ag_path" "Antigravity"
fi

echo ""
echo "Uninstallation complete!"
