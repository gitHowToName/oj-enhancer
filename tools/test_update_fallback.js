const fs = require('fs');
const src = fs.readFileSync('oj-enhancer.user.js', 'utf8');

function extract(name) {
  let i = src.indexOf('async function ' + name + '(');
  if (i >= 0) {
    const fnStart = i;
    let depth = 0, j = src.indexOf('{', i);
    for (let k = j; k < src.length; k++) {
      if (src[k] === '{') depth++;
      else if (src[k] === '}') { depth--; if (depth === 0) return src.slice(fnStart, k + 1); }
    }
  }
  i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('not found: ' + name);
  let depth = 0, j = src.indexOf('{', i);
  const start = i;
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (depth === 0) return src.slice(start, k + 1); }
  }
  throw new Error('unclosed ' + name);
}
const isSafe = extract('isSafeUpdateUrl');
const mirror = extract('mirrorDownloadUrl');
const resolveDl = extract('resolveDownloadUrl');
const fetchOnce = extract('fetchManifestOnce');
const fetchAll = extract('fetchManifestWithFallback');

const mUrl = src.match(/const UPDATE_MANIFEST_URL = '([^']+)'/)[1];
const mIrrors = src.match(/const OFFICIAL_MIRRORS = (\[[\s\S]*?\]);/)[1];
const mTimeout = src.match(/const UPDATE_SOURCE_TIMEOUT_MS = (\d+)/)[1];

const mirrorRe = new RegExp('^https://(cdn|fastly|gcore|testingcf)[.]jsdelivr[.]net/gh/gitHowToName/oj-enhancer@main/update[.]json$');
const rawDl = 'https://raw.githubusercontent.com/gitHowToName/oj-enhancer/main/oj-enhancer.user.js';
const cdnManifest = 'https://cdn.jsdelivr.net/gh/gitHowToName/oj-enhancer@main/update.json';
const fastlyManifest = 'https://fastly.jsdelivr.net/gh/gitHowToName/oj-enhancer@main/update.json';

const ctx = new Function('LS', 'location', 'UPDATE_MANIFEST_URL', 'UPDATE_SOURCE_TIMEOUT_MS', 'fetch', 'AbortController', 'setTimeout', 'clearTimeout', `
  ${isSafe}
  ${mirror}
  ${resolveDl}
  ${fetchOnce}
  ${fetchAll}
  return { isSafeUpdateUrl, mirrorDownloadUrl, resolveDownloadUrl, fetchManifestOnce, fetchManifestWithFallback };
`);

let pass = 0, fail = 0;
function ok(cond, name) { if (cond) { pass++; } else { fail++; console.log('FAIL: ' + name); } }

ok(mUrl === 'https://raw.githubusercontent.com/gitHowToName/oj-enhancer/main/update.json', 'default manifest is official GitHub repo raw URL');
ok(!/jsdelivr/.test(mUrl), 'default manifest is NOT a mirror');
const mirrors = eval(mIrrors);
ok(mirrors.length === 4, 'four mirrors configured');
for (const mu of mirrors) {
  ok(mirrorRe.test(mu), 'mirror derives from official repo: ' + mu);
}
ok(Number(mTimeout) === 6000, 'per-source timeout 6s');

const loc = { href: 'https://oj.example.com/status.php' };
const lsStub = { get: (k, d) => d };
const api = ctx(lsStub, loc, mUrl, 6000, () => {}, function () {}, setTimeout, clearTimeout);

ok(api.mirrorDownloadUrl(rawDl, mUrl) === rawDl, 'raw source keeps raw download');
ok(api.mirrorDownloadUrl(rawDl, cdnManifest) === 'https://cdn.jsdelivr.net/gh/gitHowToName/oj-enhancer@main/oj-enhancer.user.js', 'jsdelivr source maps download to same mirror');
ok(api.mirrorDownloadUrl(rawDl, fastlyManifest) === 'https://fastly.jsdelivr.net/gh/gitHowToName/oj-enhancer@main/oj-enhancer.user.js', 'fastly source maps to fastly');
ok(api.mirrorDownloadUrl('https://example.com/a.user.js', cdnManifest) === 'https://example.com/a.user.js', 'non-raw download untouched');

const info = { version: '9.9.9', download: rawDl };
ok(api.resolveDownloadUrl(info) === rawDl, 'resolve without source returns raw');
ok(api.resolveDownloadUrl(info, cdnManifest) === 'https://cdn.jsdelivr.net/gh/gitHowToName/oj-enhancer@main/oj-enhancer.user.js', 'resolve with mirror source returns mirror');
ok(api.resolveDownloadUrl({ version: '9.9.9', download: 'http://evil.com/x.user.js' }) === '', 'unsafe download rejected');
ok(api.resolveDownloadUrl({ version: '9.9.9', download: 'javascript:alert(1)' }) === '', 'javascript: download rejected');

(async () => {
  const calls = [];
  const mockFetch = (url) => {
    calls.push(url);
    if (url.includes('raw.githubusercontent.com')) return Promise.reject(new TypeError('Failed to fetch'));
    if (url.includes('cdn.jsdelivr.net')) return Promise.resolve({ ok: true, json: () => Promise.resolve({ version: '9.9.9', download: rawDl }) });
    return Promise.reject(new TypeError('Failed to fetch'));
  };
  const api2 = ctx(lsStub, loc, mUrl, 6000, mockFetch, AbortController, setTimeout, clearTimeout);
  const sources = [mUrl].concat(mirrors);
  const res = await api2.fetchManifestWithFallback(sources);
  ok(res.source === cdnManifest, 'falls back to cdn.jsdelivr.net after raw fails');
  ok(res.info.version === '9.9.9', 'returns manifest from mirror');
  ok(calls[0] === mUrl, 'official raw is tried first');
  ok(calls.length === 2, 'stops after first working source');

  const failFetch = () => Promise.reject(new TypeError('Failed to fetch'));
  const api3 = ctx(lsStub, loc, mUrl, 6000, failFetch, AbortController, setTimeout, clearTimeout);
  let rejected = false;
  try { await api3.fetchManifestWithFallback([mUrl]); } catch (e) { rejected = true; }
  ok(rejected, 'all-failed rejects');

  const calls2 = [];
  const mockFetch2 = (url) => {
    calls2.push(url);
    if (url.includes('raw.githubusercontent.com')) return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) });
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ version: '9.9.9', download: rawDl }) });
  };
  const api4 = ctx(lsStub, loc, mUrl, 6000, mockFetch2, AbortController, setTimeout, clearTimeout);
  const res2 = await api4.fetchManifestWithFallback([mUrl].concat(mirrors));
  ok(res2.source === cdnManifest, 'non-2xx also falls back');
  ok(calls2.length === 2, 'non-2xx does not stop fallback');

  console.log('PASS ' + pass + ' / FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})();
