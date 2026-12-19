#!/usr/bin/env bash
set -euo pipefail

repo_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
agent_dir="${PI_AGENT_DIR:-$HOME/.pi/agent}"

mkdir -p "$agent_dir/extensions" "$agent_dir/skills"
cp "$repo_dir/settings.json" "$agent_dir/settings.json"
cp "$repo_dir/mcp.json" "$agent_dir/mcp.json"
cp "$repo_dir/AGENTS.md" "$agent_dir/AGENTS.md"
cp -R "$repo_dir/extensions/." "$agent_dir/extensions/"
cp -R "$repo_dir/skills/." "$agent_dir/skills/"

printf 'Installed shared Pi configuration into %s\n' "$agent_dir"
printf 'Restart Pi to load changed settings and resources. Authenticate providers separately on this machine.\n'
