#!/usr/bin/env bash
# Builds the test version from what is checked out, starts it, and proves that it answers and that
# it can't reach production (compose.preview.yaml). When it can, it is stopped.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

compose() { docker compose -f compose.preview.yaml "$@"; }

compose up -d --build --wait

# Every way to production or out: by service name, through this PC, and to the internet.
isolated() {
  compose exec -T preview-app node -e "
    const net = require('node:net');
    const targets = [['db', 5432], ['app', 3000], ['host.docker.internal', ${VEKTOR_LOCAL_PORT:-3080}],
      ['gateway.docker.internal', ${VEKTOR_LOCAL_PORT:-3080}], ['1.1.1.1', 443]];
    const reach = ([host, port]) => new Promise((resolve) => {
      const s = net.connect({ host, port, timeout: 4000 });
      const end = (open) => { s.destroy(); if (open) console.error('It can reach ' + host + ':' + port); resolve(open); };
      s.on('connect', () => end(true));
      s.on('timeout', () => end(false));
      s.on('error', () => end(false));
    });
    Promise.all(targets.map(reach)).then((open) => process.exit(open.some(Boolean) ? 1 : 0));
  "
}

if ! isolated; then
  compose down
  echo 'Stopped: the test version is not cut off from production.' >&2
  exit 1
fi

# As the phone reaches it: through the Tailscale container.
docker compose exec -T tailscale wget -qO- -T 10 http://preview-app:3000/api/health | grep -q '"database":"ok"'
echo "The test version of $(git rev-parse --short HEAD) runs on port 8443, cut off from production."
