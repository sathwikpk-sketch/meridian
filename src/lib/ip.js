import net from 'node:net';
import dns from 'node:dns';

/**
 * Address policy. An address is "public" only if it is NOT in any special-purpose range
 * (RFC 6890 and successors). Used for (a) validating user-supplied IPs and (b) pinning outbound
 * connections so an allow-listed hostname can never be rebound to an internal address.
 */
const v4 = new net.BlockList();
for (const [a, p] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]]) v4.addSubnet(a, p, 'ipv4');
const v6 = new net.BlockList();
for (const [a, p] of [['::', 96], ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['100::', 64], ['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20], ['5f00::', 16], ['fc00::', 7], ['fe80::', 10], ['fec0::', 10], ['ff00::', 8]]) v6.addSubnet(a, p, 'ipv6');

/** Parses an IPv6 literal into 16 bytes (handles "::" and a dotted IPv4 tail). Zone ids are rejected. */
export function parseIPv6(str) {
  if (typeof str !== 'string' || str.includes('%') || !net.isIPv6(str)) return null;
  let s = str, tail = [];
  const dotted = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) { if (!strictV4(dotted[1])) return null; const o = dotted[1].split('.').map(Number); tail = [(o[0] << 8) | o[1], (o[2] << 8) | o[3]]; s = s.slice(0, -dotted[1].length) + '0:0'; }
  const [head, rest] = s.split('::');
  const h = head ? head.split(':') : [], r = rest !== undefined ? (rest ? rest.split(':') : []) : null;
  const groups = r === null ? h : [...h, ...new Array(8 - h.length - r.length).fill('0'), ...r];
  if (groups.length !== 8) return null;
  const words = groups.map((g) => parseInt(g, 16));
  if (words.some((w) => !Number.isInteger(w) || w < 0 || w > 0xffff)) return null;
  if (tail.length) { words[6] = tail[0]; words[7] = tail[1]; }
  const bytes = new Uint8Array(16);
  words.forEach((w, i) => { bytes[i * 2] = w >> 8; bytes[i * 2 + 1] = w & 255; });
  return bytes;
}
/** Canonical dotted-decimal only: no octal/hex/short forms, no leading zeros. */
export function strictV4(s) {
  return typeof s === 'string' && net.isIPv4(s) && s.split('.').every((o) => o === String(Number(o)));
}
/** @returns {{ok:boolean, version?:4|6, public?:boolean, reason?:string}} */
export function classifyIp(input) {
  if (typeof input !== 'string') return { ok: false, reason: 'not a string' };
  if (strictV4(input)) return v4.check(input, 'ipv4') ? { ok: true, version: 4, public: false, reason: 'special-purpose IPv4 range' } : { ok: true, version: 4, public: true };
  const b = parseIPv6(input);
  if (b) {
    const mapped = b.slice(0, 10).every((x) => x === 0) && b[10] === 0xff && b[11] === 0xff;
    if (mapped) { const inner = `${b[12]}.${b[13]}.${b[14]}.${b[15]}`; const c = classifyIp(inner); return { ...c, version: 6, reason: c.public ? undefined : `IPv4-mapped ${c.reason}` }; }
    return v6.check(input, 'ipv6') ? { ok: true, version: 6, public: false, reason: 'special-purpose IPv6 range' } : { ok: true, version: 6, public: true };
  }
  return { ok: false, reason: 'not an IP address' };
}
export const isPublicIp = (s) => { const c = classifyIp(s); return c.ok && c.public === true; };
export const isIpLiteral = (host) => net.isIP(String(host).replace(/^\[|\]$/g, '')) !== 0;

/** dns.lookup replacement for the HTTP agent: resolves, refuses any non-public answer, and pins the connection to what it validated. */
export function safeLookup(hostname, options, cb) {
  if (typeof options === 'function') { cb = options; options = {}; }
  dns.lookup(hostname, { all: true, verbatim: true }, (err, addrs) => {
    if (err) return cb(err);
    if (!addrs?.length || addrs.some((a) => !isPublicIp(a.address))) { const e = new Error(`refusing to connect: ${hostname} resolves to a non-public address`); e.code = 'EBLOCKED'; return cb(e); }
    if (options?.all) return cb(null, addrs.map((a) => ({ address: a.address, family: a.family })));
    cb(null, addrs[0].address, addrs[0].family);
  });
}
