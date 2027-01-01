#!/bin/sh
# Starts the server on the Apify platform, which sets all these variables.
if [ -n "$APIFY_META_ORIGIN" ] && [ "$APIFY_META_ORIGIN" != STANDBY ]; then
  echo "This Actor is an MCP server. Do not start it by hand: connect an MCP client to $ACTOR_STANDBY_URL/mcp"
  exit 0
fi
export HOST=0.0.0.0 PORT="${ACTOR_WEB_SERVER_PORT:-8000}"
exec node index.js --http
