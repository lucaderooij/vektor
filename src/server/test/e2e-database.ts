/**
 * The end-to-end test database in a URL, and the URL to drop and create it from. Refuses any
 * other database: what it names is thrown away.
 */
export function e2eDatabase(url: string): { name: string; adminUrl: string } {
  const admin = new URL(url);
  const name = admin.pathname.slice(1);
  if (admin.hostname !== '127.0.0.1' || !/^vektor_e2e[a-z_]*$/.test(name)) {
    throw new Error('Not a local end-to-end test database.');
  }
  admin.pathname = '/postgres';
  return { name, adminUrl: admin.toString() };
}
