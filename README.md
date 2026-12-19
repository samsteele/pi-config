# Shared Pi configuration

This repository contains the portable parts of my Pi setup: user instructions, settings, MCP configuration, custom extensions, and the two locally-installed skills enabled in settings.

## Install on a machine

1. Install Pi and clone this repository.
2. Run `./install.sh` from the clone. It copies the shared files into `~/.pi/agent` (or `$PI_AGENT_DIR` if set); it does not delete unrelated local files.
3. Restart Pi. Sign in to providers on that machine as needed.

The settings install the `@shopify/ai-toolkit` and `pi-web-access` packages via Pi. The default provider/model are preferences and may not be available on every machine; change them in `~/.pi/agent/settings.json` if needed.

## Deliberately not tracked

Provider credentials (`auth.json`), the generated model catalogue, sessions, caches, Pi's installed runtime, and machine-specific state are not included. Authenticate separately on each machine; never commit credentials or tokens.

## Update the shared copy

Edit files in this repository, then run `./install.sh` to apply them locally. To capture later local changes, copy the changed files into this repository and review them before committing.
