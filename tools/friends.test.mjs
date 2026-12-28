// Pure helper tests for the friends launcher's tunnel fallback. No network, no servers, no processes started.
//   node --test tools/friends.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FALLBACK_TUNNEL_RE, TUNNEL_RE, fallbackSshArgs, matchTunnelUrl, parseCloudflareWait, pickShareLink, sshCandidates } from './friends.mjs';

test('Cloudflare URL parsing: extracts the quick-tunnel link and skips api/www hosts', () => {
  const line = '2026-12-28T12:00:00Z INF |  https://quiet-river-1234.trycloudflare.com  |';
  assert.equal(matchTunnelUrl(line, TUNNEL_RE), 'https://quiet-river-1234.trycloudflare.com');
  assert.equal(matchTunnelUrl('see https://api.trycloudflare.com/x and https://www.trycloudflare.com', TUNNEL_RE), null);
  assert.equal(matchTunnelUrl('nothing here', TUNNEL_RE), null);
  assert.equal(matchTunnelUrl(undefined, TUNNEL_RE), null);
});

test('localhost.run URL parsing: reads lhr.life links out of noisy ANSI output and rejects lookalikes', () => {
  const banner = '\x1b[32mabc123def.app.lhr.life tunneled with tls termination, https://abc123def.app.lhr.life\x1b[0m\r\n';
  assert.equal(matchTunnelUrl(banner, FALLBACK_TUNNEL_RE), 'https://abc123def.app.lhr.life');
  assert.equal(matchTunnelUrl('https://quiet-cat-42.lhr.life\r\n', FALLBACK_TUNNEL_RE), 'https://quiet-cat-42.lhr.life');
  assert.equal(matchTunnelUrl('visit https://abc123.localhost.run/path now', FALLBACK_TUNNEL_RE), 'https://abc123.localhost.run');
  // Admin/docs/bare hosts, plain http, other domains and suffix tricks are not tunnel links.
  assert.equal(matchTunnelUrl('https://admin.localhost.run https://localhost.run/docs http://abc.lhr.life', FALLBACK_TUNNEL_RE), null);
  assert.equal(matchTunnelUrl('https://abc.lhr.life.evil.example', FALLBACK_TUNNEL_RE), null);
  assert.equal(matchTunnelUrl('https://abc.trycloudflare.com', FALLBACK_TUNNEL_RE), null);
});

test('pickShareLink: reachable Cloudflare stays primary, a verified fallback replaces an unverified one', () => {
  assert.deepEqual(pickShareLink({ cloudflareUrl: 'https://cf.test', cloudflareVerified: true, fallbackUrl: 'https://fb.test', fallbackVerified: true }), { kind: 'cloudflare', url: 'https://cf.test', verified: true });
  assert.deepEqual(pickShareLink({ cloudflareUrl: 'https://cf.test', cloudflareVerified: false, fallbackUrl: 'https://fb.test', fallbackVerified: true }), { kind: 'fallback', url: 'https://fb.test', verified: true });
  assert.deepEqual(pickShareLink({ cloudflareUrl: 'https://cf.test', cloudflareVerified: false, fallbackUrl: 'https://fb.test', fallbackVerified: false }), { kind: 'cloudflare', url: 'https://cf.test', verified: false });
  assert.deepEqual(pickShareLink({ cloudflareUrl: null, cloudflareVerified: false, fallbackUrl: 'https://fb.test', fallbackVerified: true }), { kind: 'fallback', url: 'https://fb.test', verified: true });
  assert.equal(pickShareLink({ cloudflareUrl: null, cloudflareVerified: false, fallbackUrl: null, fallbackVerified: false }), null);
});

test('parseCloudflareWait: defaults to 20s, accepts 0-900 whole seconds and rejects bad values', () => {
  assert.equal(parseCloudflareWait(undefined), 20);
  assert.equal(parseCloudflareWait(''), 20);
  assert.equal(parseCloudflareWait(' 0 '), 0);
  assert.equal(parseCloudflareWait('45'), 45);
  assert.equal(parseCloudflareWait('12.9'), 12);
  for (const bad of ['-1', 'abc', '901', 'Infinity']) assert.throws(() => parseCloudflareWait(bad), /FRIENDS_CLOUDFLARE_WAIT/);
});

test('sshCandidates: ssh on PATH for Unix, plus common Git/OpenSSH install paths on Windows', () => {
  assert.deepEqual(sshCandidates('linux', {}), ['ssh']);
  assert.deepEqual(sshCandidates('darwin', {}), ['ssh']);
  const win = sshCandidates('win32', { ProgramFiles: 'C:\\Program Files', ProgramW6432: 'C:\\Program Files', 'ProgramFiles(x86)': 'C:\\Program Files (x86)', LOCALAPPDATA: 'D:\\Local', SystemRoot: 'C:\\Windows' });
  assert.equal(win[0], 'ssh');
  for (const p of [
    'C:\\Program Files\\Git\\usr\\bin\\ssh.exe',
    'C:\\Program Files\\Git\\bin\\ssh.exe',
    'C:\\Program Files (x86)\\Git\\usr\\bin\\ssh.exe',
    'D:\\Local\\Programs\\Git\\usr\\bin\\ssh.exe',
    'C:\\Windows\\System32\\OpenSSH\\ssh.exe',
  ]) assert.ok(win.includes(p), `missing ${p}`);
  assert.equal(new Set(win).size, win.length); // no duplicates
  assert.ok(sshCandidates('win32', {}).includes('C:\\Windows\\System32\\OpenSSH\\ssh.exe'));
});

test('fallbackSshArgs: copies the working localhost.run recipe and forwards to loopback, not localhost', () => {
  const args = fallbackSshArgs(8080, 'C:\\repo\\data\\tools\\localhost.run.known_hosts');
  const opt = (name) => args[args.indexOf(name) + 1];
  assert.equal(opt('-o'), 'StrictHostKeyChecking=accept-new');
  assert.ok(args.includes('UserKnownHostsFile=C:/repo/data/tools/localhost.run.known_hosts'));
  assert.ok(args.includes('ServerAliveInterval=30'));
  assert.ok(args.includes('ServerAliveCountMax=3'));
  assert.ok(args.includes('ExitOnForwardFailure=yes'));
  assert.ok(args.includes('BatchMode=yes'));
  assert.equal(opt('-R'), '80:127.0.0.1:8080');
  assert.ok(!args.some((a) => /^(?:80:)?localhost:/.test(a)));
  assert.equal(args.at(-1), 'nokey@localhost.run');
});
