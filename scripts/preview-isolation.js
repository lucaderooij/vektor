// Run inside the test version's app container by preview.sh. Exit 0: it reaches its own database
// (so this check works) and nothing of production, this PC or the internet. Exit 1 otherwise.
import { connect } from 'node:net';

const PRODUCTION_PORT = Number(process.env.PRODUCTION_PORT ?? 3080);
const mustReach = ['preview-db', 5432];
const mustNot = [
  // This PC, where production's app listens: by name, and by the address Docker Desktop gives it.
  ['host.docker.internal', PRODUCTION_PORT],
  ['192.168.65.254', PRODUCTION_PORT],
  ['gateway.docker.internal', PRODUCTION_PORT],
  ['1.1.1.1', 443],
  // Production's services. Last: an unknown name can take long to look up.
  ['app', 3000],
  ['db', 5432],
];

/** Whether a connection opens. One at a time: lookups of unknown names hold up others. */
function reaches([host, port]) {
  return new Promise((resolve) => {
    const socket = connect({ host, port, timeout: 6000 });
    const end = (open) => {
      socket.destroy();
      resolve(open);
    };
    socket.on('connect', () => end(true));
    socket.on('timeout', () => end(false));
    socket.on('error', () => end(false));
  });
}

if (!(await reaches(mustReach))) {
  console.error('The check does not work: it cannot reach its own database.');
  process.exit(1);
}
let isolated = true;
for (const target of mustNot) {
  if (await reaches(target)) {
    console.error(`It can reach ${target.join(':')}.`);
    isolated = false;
  }
}
process.exit(isolated ? 0 : 1);
