// oj-enhancer 自动更新逻辑自测：验证“官方 GitHub 仓库为默认源 + 官方 API / 同仓库镜像回退 + 下载地址映射”。
// 纯本地模拟（不联网），运行：node tools/test_update_fallback.js
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'oj-enhancer.user.js'), 'utf8');

function extract(name) {
  let i = src.indexOf('async function ' + name + '(');
  if (i >= 0) {
    let depth = 0, j = src.indexOf('{', i);
    for (let k = j; k < src.length; k++) {
      if (src[k] === '{') depth++;
      else if (src[k] === '}') { depth--; if (depth === 0) return src.slice(i, k + 1); }
    }
  }
  i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('not found: ' + name);
  let depth = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (depth === 0) return src.slice(i, k + 1); }
  }
  throw new Error('unclosed ' + name);
}

// 提取更新源常量区（从 OFFICIAL_REPO 到 CHECK_INTERVAL_MS 之前）
const constBlock = src.slice(
  src.indexOf('const OFFICIAL_REPO'),
  src.indexOf('const CHECK_INTERVAL_MS')
);
const consts = new Function(constBlock + '\nreturn { OFFICIAL_REPO, UPDATE_MANIFEST_URL, OFFICIAL_API_MANIFEST_URL, OFFICIAL_MIRRORS, DEFAULT_UPDATE_SOURCES, UPDATE_SOURCE_TIMEOUT_MS };')();

const ctxCode = [
  extract('isSafeUpdateUrl'),
  extract('isOfficialUpdateSource'),
  extract('mirrorDownloadUrl'),
  extract('resolveDownloadUrl'),
  extract('decodeBase64Utf8'),
  extract('normalizeManifest'),
  extract('fetchManifestOnce'),
  extract('fetchManifestWithFallback')
].join('\n');

const loc = { href: 'https://oj.example.com/status.php' };
const lsStub = { get: (k, d) => d };

function makeApi(fetchImpl) {
  return new Function(
    'LS', 'location', 'UPDATE_MANIFEST_URL', 'UPDATE_SOURCE_TIMEOUT_MS', 'fetch', 'AbortController', 'setTimeout', 'clearTimeout', 'atob', 'TextDecoder',
    ctxCode + '\nreturn { isSafeUpdateUrl, isOfficialUpdateSource, mirrorDownloadUrl, resolveDownloadUrl, decodeBase64Utf8, normalizeManifest, fetchManifestOnce, fetchManifestWithFallback };'
  )(lsStub, loc, consts.UPDATE_MANIFEST_URL, 6000, fetchImpl, AbortController, setTimeout, clearTimeout, atob, TextDecoder);
}

const rawDl = 'https://raw.githubusercontent.com/gitHowToName/oj-enhancer/main/oj-enhancer.user.js';
const cdnManifest = 'https://cdn.jsdelivr.net/gh/gitHowToName/oj-enhancer@main/update.json';
const fastlyManifest = 'https://fastly.jsdelivr.net/gh/gitHowToName/oj-enhancer@main/update.json';
const apiManifest = consts.OFFICIAL_API_MANIFEST_URL;

let pass = 0, fail = 0;
function ok(cond, name) { if (cond) { pass++; } else { fail++; console.log('FAIL: ' + name); } }
const mirrorRe = new RegExp('^https://(cdn|fastly|gcore|testingcf)[.]jsdelivr[.]net/gh/gitHowToName/oj-enhancer@main/update[.]json$');

// 1) 默认更新源 = 官方 GitHub 仓库；回退顺序：raw -> 官方 API -> 同仓库镜像
ok(consts.OFFICIAL_REPO === 'gitHowToName/oj-enhancer', 'official repo constant');
ok(consts.UPDATE_MANIFEST_URL === 'https://raw.githubusercontent.com/gitHowToName/oj-enhancer/main/update.json', 'default source is official GitHub repo raw URL');
ok(!/jsdelivr|api[.]github/.test(consts.UPDATE_MANIFEST_URL), 'default source is NOT a mirror');
ok(consts.OFFICIAL_API_MANIFEST_URL === 'https://api.github.com/repos/gitHowToName/oj-enhancer/contents/update.json?ref=main', 'official API fallback URL');
ok(consts.OFFICIAL_MIRRORS.length === 4, 'four mirrors configured');
for (const mu of consts.OFFICIAL_MIRRORS) ok(mirrorRe.test(mu), 'mirror derives from official repo: ' + mu);
ok(consts.DEFAULT_UPDATE_SOURCES[0] === consts.UPDATE_MANIFEST_URL, 'raw tried first');
ok(consts.DEFAULT_UPDATE_SOURCES[1] === consts.OFFICIAL_API_MANIFEST_URL, 'official API tried second');
ok(consts.DEFAULT_UPDATE_SOURCES.length === 6, 'six default sources in total');
ok(consts.UPDATE_SOURCE_TIMEOUT_MS === 6000, 'per-source timeout 6s');

const api = makeApi(() => {});

// 2) 下载地址映射
ok(api.mirrorDownloadUrl(rawDl, consts.UPDATE_MANIFEST_URL) === rawDl, 'raw source keeps raw download');
ok(api.mirrorDownloadUrl(rawDl, cdnManifest) === 'https://cdn.jsdelivr.net/gh/gitHowToName/oj-enhancer@main/oj-enhancer.user.js', 'jsdelivr source maps download to same mirror');
ok(api.mirrorDownloadUrl(rawDl, fastlyManifest) === 'https://fastly.jsdelivr.net/gh/gitHowToName/oj-enhancer@main/oj-enhancer.user.js', 'fastly source maps to fastly');
ok(api.mirrorDownloadUrl(rawDl, apiManifest) === 'https://cdn.jsdelivr.net/gh/gitHowToName/oj-enhancer@main/oj-enhancer.user.js', 'api source maps download to cdn.jsdelivr.net');
ok(api.mirrorDownloadUrl('https://example.com/a.user.js', cdnManifest) === 'https://example.com/a.user.js', 'non-raw download untouched');

const info = { version: '9.9.9', download: rawDl };
ok(api.resolveDownloadUrl(info) === rawDl, 'resolve without source returns raw');
ok(api.resolveDownloadUrl(info, cdnManifest) === 'https://cdn.jsdelivr.net/gh/gitHowToName/oj-enhancer@main/oj-enhancer.user.js', 'resolve with mirror source returns mirror');
ok(api.resolveDownloadUrl(info, apiManifest) === 'https://cdn.jsdelivr.net/gh/gitHowToName/oj-enhancer@main/oj-enhancer.user.js', 'resolve with api source returns mirror download');
ok(api.resolveDownloadUrl({ version: '9.9.9', download: 'http://evil.com/x.user.js' }) === '', 'unsafe download rejected');
ok(api.resolveDownloadUrl({ version: '9.9.9', download: 'javascript:alert(1)' }) === '', 'javascript: download rejected');

// 3) GitHub API base64 解码
const manifestObj = { version: '9.9.9', notes: '中文说明', download: rawDl };
const b64 = Buffer.from(JSON.stringify(manifestObj), 'utf8').toString('base64');
const decoded = api.normalizeManifest(apiManifest, { encoding: 'base64', content: b64 });
ok(decoded.version === '9.9.9' && decoded.notes === '中文说明', 'api base64 manifest decoded with UTF-8');
ok(api.normalizeManifest(consts.UPDATE_MANIFEST_URL, manifestObj).version === '9.9.9', 'raw/jsdelivr manifest passed through');
let bad = false;
try { api.normalizeManifest(apiManifest, { message: 'API rate limit exceeded' }); } catch (e) { bad = true; }
ok(bad, 'api error shape rejected');

// 3.5) 官方来源识别（非官方源需二次确认）与排除域名补充
ok(api.isOfficialUpdateSource(consts.UPDATE_MANIFEST_URL), 'official raw source recognized');
ok(api.isOfficialUpdateSource(apiManifest), 'official api source recognized');
for (const mu of consts.OFFICIAL_MIRRORS) ok(api.isOfficialUpdateSource(mu), 'official mirror recognized: ' + mu);
ok(!api.isOfficialUpdateSource('https://raw.githubusercontent.com/gitHowToName/other-repo/main/update.json'), 'other repo raw source is NOT official');
ok(!api.isOfficialUpdateSource('https://evil.example.com/update.json'), 'third-party https source is NOT official');
ok(!api.isOfficialUpdateSource('http://localhost:8000/update.json'), 'local debug source is NOT official');
ok(!api.isOfficialUpdateSource('https://raw.githubusercontent.com/gitHowToName/oj-enhancer/main/evil.user.js'), 'other files in official repo are NOT update.json');
const excludedBlock = src.slice(src.indexOf('const EXCLUDED_HOSTS = ['), src.indexOf('function isExcludedHost()'));
for (const h of ['gitcode.com', 'github.io', 'gitee.io', 'gitlab.io', 'jsdelivr.net']) {
  ok(excludedBlock.includes("'" + h + "'"), 'excluded host includes ' + h);
}
const ajaxCatch = src.slice(src.indexOf("log('ajax 提交失败"), src.indexOf('function setSubmitLabel'));
ok(ajaxCatch.includes('oj-submit-fallback') && ajaxCatch.includes('重新整页提交') && ajaxCatch.includes('去状态页查看'),
   'ajax failure asks user to confirm before whole-form resubmit');

// 4) 回退顺序与行为（mock fetch）
(async () => {
  // 4.1 raw 失败 -> 官方 API 成功
  const calls1 = [];
  const apiSuccessBody = { encoding: 'base64', content: b64 };
  const fetch1 = (url) => {
    calls1.push(url);
    if (url === consts.UPDATE_MANIFEST_URL) return Promise.reject(new TypeError('Failed to fetch'));
    if (url === apiManifest) return Promise.resolve({ ok: true, json: () => Promise.resolve(apiSuccessBody) });
    return Promise.reject(new TypeError('Failed to fetch'));
  };
  const r1 = await makeApi(fetch1).fetchManifestWithFallback(consts.DEFAULT_UPDATE_SOURCES);
  ok(r1.source === apiManifest, 'falls back to official github api after raw fails');
  ok(r1.info.version === '9.9.9', 'decoded manifest returned from api');
  ok(calls1.length === 2 && calls1[0] === consts.UPDATE_MANIFEST_URL, 'raw tried first, stops after api success');

  // 4.2 raw 与 API 均失败 -> jsDelivr 镜像成功
  const calls2 = [];
  const fetch2 = (url) => {
    calls2.push(url);
    if (url.includes('raw.githubusercontent.com') || url.includes('api.github.com')) return Promise.reject(new TypeError('Failed to fetch'));
    if (url === cdnManifest) return Promise.resolve({ ok: true, json: () => Promise.resolve({ version: '9.9.9', download: rawDl }) });
    return Promise.reject(new TypeError('Failed to fetch'));
  };
  const r2 = await makeApi(fetch2).fetchManifestWithFallback(consts.DEFAULT_UPDATE_SOURCES);
  ok(r2.source === cdnManifest, 'falls back to cdn.jsdelivr.net after official channels fail');
  ok(calls2.length === 3, 'tries raw -> api -> cdn in order');

  // 4.3 全部失败 -> reject
  const failFetch = () => Promise.reject(new TypeError('Failed to fetch'));
  let rejected = false;
  try { await makeApi(failFetch).fetchManifestWithFallback([consts.UPDATE_MANIFEST_URL]); } catch (e) { rejected = true; }
  ok(rejected, 'all-failed rejects');

  // 4.4 HTTP 404 也触发回退
  const calls4 = [];
  const fetch4 = (url) => {
    calls4.push(url);
    if (url === consts.UPDATE_MANIFEST_URL) return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) });
    if (url === apiManifest) return Promise.resolve({ ok: true, json: () => Promise.resolve({ encoding: 'base64', content: b64 }) });
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ version: '9.9.9', download: rawDl }) });
  };
  const r4 = await makeApi(fetch4).fetchManifestWithFallback([consts.UPDATE_MANIFEST_URL, apiManifest]);
  ok(r4.source === apiManifest, 'non-2xx also falls back');
  ok(calls4.length === 2, 'non-2xx does not stop fallback');

  console.log('PASS ' + pass + ' / FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})();
