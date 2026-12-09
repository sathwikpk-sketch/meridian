// Lightweight secret scanner for the working tree AND git history. CI additionally runs gitleaks (see .github/workflows/ci.yml).
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

const RULES = [
  ['AWS access key id', /\bAKIA[0-9A-Z]{16}\b/], ['AWS secret key', /aws_secret_access_key\s*[:=]\s*['"]?[A-Za-z0-9/+=]{40}/i],
  ['Private key block', /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/], ['GitHub token', /\b(?:ghp|gho|ghu|ghs|ghr|github_pat)_[A-Za-z0-9_]{30,}\b/],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/], ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/], ['Stripe live key', /\b[sr]k_live_[0-9A-Za-z]{20,}\b/],
  ['JSON Web Token', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/],
  ['Hard-coded credential', /\b(?:api[_-]?key|secret|token|passwd|password|client[_-]?secret)\b['"]?\s*[:=]\s*['"][A-Za-z0-9_\-/+=]{20,}['"]/i],
  ['Credentials in URL', /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@]{2,}:[^\s/:@]{3,}@[^\s/]+/i],
];
const SKIP = /(^|\/)(node_modules|public\/vendor)\/|package-lock\.json$|sbom\.json$|\.(png|jpg|zip|woff2?)$/;
const hits = [];
function scan(label, text) {
  text.split('\n').forEach((line, i) => { if (line.length > 2000) return; for (const [name, re] of RULES) if (re.test(line)) hits.push(`${label}:${i + 1}  ${name}`); });
}
const inGit = existsSync('.git');
const files = inGit ? execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' }).split('\n').filter(Boolean) : [];
for (const f of files) if (!SKIP.test(f) && existsSync(f)) { try { scan(f, readFileSync(f, 'utf8')); } catch { /* binary or unreadable */ } }
let commits = 0;
if (inGit) {
  try {
    const log = execFileSync('git', ['log', '--all', '-p', '--no-color', '--max-count=500', '--diff-filter=AM'], { encoding: 'utf8', maxBuffer: 200 * 1048576 });
    commits = (log.match(/^commit [0-9a-f]{40}/gm) || []).length;
    let cur = 'history';
    for (const line of log.split('\n')) { const m = line.match(/^\+\+\+ b\/(.+)$/); if (m) cur = `history:${m[1]}`; else if (line.startsWith('+') && !SKIP.test(cur.replace('history:', ''))) for (const [name, re] of RULES) if (re.test(line)) hits.push(`${cur}  ${name}`); }
  } catch (e) { console.warn('could not read git history:', e.message.split('\n')[0]); }
}
const envTracked = files.filter((f) => /(^|\/)\.env($|\.(?!example))/.test(f));
for (const f of envTracked) hits.push(`${f}  a real .env file is tracked`);
console.log(`scanned ${files.length} files and ${commits} commit(s) of history with ${RULES.length} rules`);
if (hits.length) { console.error(`\nPossible secrets found (${hits.length}):\n  ${[...new Set(hits)].join('\n  ')}`); process.exit(1); }
console.log('no secrets found');
