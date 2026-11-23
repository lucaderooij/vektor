import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Deployment files that keep the test version (compose.preview.yaml) away from production, and
// everything off the public internet.
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

/** The names directly under a top-level key, e.g. services. */
function under(yaml: string, key: string): string[] {
  const lines = yaml.split(/\r?\n/);
  const start = lines.indexOf(`${key}:`);
  const names: string[] = [];
  for (const line of start === -1 ? [] : lines.slice(start + 1)) {
    if (/^\S/.test(line)) break;
    const name = /^ {2}([\w-]+):/.exec(line)?.[1];
    if (name !== undefined) names.push(name);
  }
  return names;
}

/** The block of one service. */
function service(yaml: string, name: string): string {
  const block = new RegExp(`^  ${name}:\\r?\\n((?:    .*\\r?\\n|\\r?\\n)*)`, 'm').exec(yaml)?.[1];
  if (block === undefined) throw new Error(`No service ${name}`);
  return block;
}

describe('the Tailscale serve config', () => {
  const config = JSON.parse(read('docker/tailscale/serve.json')) as {
    TCP: Record<string, unknown>;
    Web: Record<string, { Handlers: Record<string, { Proxy: string }> }>;
    AllowFunnel: Record<string, boolean>;
  };

  it('keeps Funnel off on every port it serves', () => {
    expect(Object.keys(config.AllowFunnel).sort()).toEqual(Object.keys(config.Web).sort());
    expect(Object.values(config.AllowFunnel).every((allowed) => !allowed)).toBe(true);
  });

  it('serves Vektor on 443 and the test version on 8443', () => {
    const targets = Object.entries(config.Web).map(([address, web]) => [
      address.split(':').at(-1),
      web.Handlers['/']?.Proxy,
    ]);
    expect(targets).toEqual([
      ['443', 'http://app:3000'],
      ['8443', 'http://preview-app:3000'],
    ]);
    expect(Object.keys(config.TCP)).toEqual(['443', '8443']);
  });
});

describe('the test version', () => {
  const production = read('compose.yaml');
  const preview = read('compose.preview.yaml');

  it("shares no service name with production, so it can't answer in its place", () => {
    const taken = under(production, 'services');
    expect(under(preview, 'services')).toEqual(['preview-db', 'preview-app']);
    expect(under(preview, 'services').filter((name) => taken.includes(name))).toEqual([]);
  });

  it('is its own project, with its own data and no production secret', () => {
    expect(preview).toMatch(/^name: vektor-preview$/m);
    expect(under(preview, 'volumes')).toEqual(['vektor-preview-db']);
    expect(preview).not.toContain('${');
    expect(preview).not.toContain('.env');
  });

  it('joins no network of production; only Tailscale joins the one it shares', () => {
    expect(preview).not.toContain('vektor_default');
    expect(service(preview, 'preview-app')).toContain('      - vektor-preview\n');
    expect(service(preview, 'preview-db')).not.toContain('networks:');
    expect(service(production, 'tailscale')).toContain('      - vektor-preview\n');
    for (const name of ['db', 'app', 'backup']) {
      expect(service(production, name)).not.toContain('networks:');
    }
  });

  it('opens no port beyond this PC', () => {
    const ports = preview.match(/^ +- '[^']*:\d+'$/gm) ?? [];
    expect(ports).toHaveLength(1);
    expect(ports[0]).toContain("'127.0.0.1:");
  });
});
