import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';

const DATABASE_URL = 'postgres://vektor:secret@db:5432/vektor';

describe('loadConfig', () => {
  it('defaults to port 3000 on localhost only', () => {
    expect(loadConfig({ DATABASE_URL })).toEqual({
      port: 3000,
      host: '127.0.0.1',
      databaseUrl: DATABASE_URL,
    });
  });

  it('reads PORT, HOST and DATABASE_URL', () => {
    expect(
      loadConfig({ PORT: '8080', HOST: '0.0.0.0', DATABASE_URL: 'postgresql://a@b/c' }),
    ).toEqual({ port: 8080, host: '0.0.0.0', databaseUrl: 'postgresql://a@b/c' });
  });

  it.each(['abc', '0', '70000', '3000.5', ''])('rejects PORT=%j', (port) => {
    expect(() => loadConfig({ PORT: port, DATABASE_URL })).toThrow(/PORT/);
  });

  it('requires DATABASE_URL', () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
  });

  it.each(['mysql://a@b/c', 'not a url', ''])('rejects DATABASE_URL=%j', (url) => {
    expect(() => loadConfig({ DATABASE_URL: url })).toThrow(/DATABASE_URL/);
  });

  it('does not echo the database password in errors', () => {
    let message = '';
    try {
      loadConfig({ DATABASE_URL: 'mysql://u:hunter2@b/c' });
    } catch (error) {
      message = (error as Error).message;
    }

    expect(message).toMatch(/DATABASE_URL/);
    expect(message).not.toContain('hunter2');
  });
});
