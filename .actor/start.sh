#!/bin/sh
# Starts the server on the Apify platform, which sets all these variables.
if [ -n "$APIFY_META_ORIGIN" ] && [ "$APIFY_META_ORIGIN" != STANDBY ]; then
  echo "This Actor is an MCP server. Do not start it by hand: connect an MCP client to $ACTOR_STANDBY_URL/mcp"
  exit 0
fi
# tarifebi.ge refuses Apify's own addresses, so it is asked from Georgia. %2C is a comma.
if [ -n "$APIFY_PROXY_PASSWORD" ]; then
  export NODE_USE_ENV_PROXY=1 NO_PROXY=gamige.com,api.apify.com
  export HTTPS_PROXY="http://groups-RESIDENTIAL%2Ccountry-GE:$APIFY_PROXY_PASSWORD@$APIFY_PROXY_HOSTNAME:$APIFY_PROXY_PORT"
fi
# Dazoge's robots.txt keeps its /api/ for a few named AI assistants, and this Actor is not one of them.
export SKIP_SOURCES=dazoge
export HOST=0.0.0.0 PORT="${ACTOR_WEB_SERVER_PORT:-8000}"
exec node index.js --http
