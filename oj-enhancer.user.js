// ==UserScript==
// @name         OJ 刷题增强器
// @version      5.16
// @description  通用 HUSTOJ 增强：草稿、模板、字体、快捷键、防误关闭、提交修复、页内判题结果、错误信息表格美化、验证码识别、可拖拽编辑器、顶栏Logo、判题彩色徽章、功能介绍、自动更新
// @author       OJ Enhancer
// @match        http://*/*
// @match        https://*/*
// @grant        none
// @run-at       document-start
// @noframes
// @updateURL    https://raw.githubusercontent.com/gitHowToName/oj-enhancer/main/update-check.user.js
// @downloadURL  https://raw.githubusercontent.com/gitHowToName/oj-enhancer/main/oj-enhancer.user.js
// ==/UserScript==

(function () {
    'use strict';

    // ==================== 站点识别与通用路径 ====================
    // 不绑定任何固定域名：多特征综合判定 HUSTOJ，确认后记住该站点，
    // 以后该站任意页面（主页、排名、登录、榜单等）都会直接启用，避免误伤其它网站。
    const SCRIPT_VERSION = '5.16';
    const SCRIPT_NAME = 'OJ 刷题增强器';
    const BUILD_LABEL = '通用测试版';
    const REPO_URL = 'https://github.com/gitHowToName/oj-enhancer';
    const README_URL = REPO_URL + '#readme';
    const BASE = location.pathname.replace(/[^/]*$/, '') || './';

    // HUSTOJ 各模板共有的路由名：任何页面的导航栏/脚本里都会出现若干个
    const HUSTOJ_ROUTES = [
        'submitpage.php', 'problemset.php', 'problem.php', 'status.php', 'status-ajax.php',
        'ranklist.php', 'contest.php', 'category.php', 'faqs.php', 'userinfo.php',
        'problem_list.php', 'submit.php', 'reinfo.php', 'ceinfo.php', 'vcode.php',
        'loginpage.php', 'login.php', 'registerpage.php', 'lostpassword.php', 'csrf.php'
    ];
    // 直接命中即基本可确认的 HUSTOJ 页面文件名
    const HUSTOJ_PAGE_RE = /(?:^|\/)(?:submitpage|problemset|problem|status-ajax|reinfo|ceinfo|contest|userinfo|problem_list|ranklist|category|faqs|loginpage|registerpage|lostpassword)\.php(?:$|\?)/i;

    function originKey() {
        return location.origin + '|' + BASE;
    }

    // 代码托管与脚本分发站点常展示 HUSTOJ 源码或本脚本本身，
    // 直接排除，避免把 GitHub 等页面误判成 OJ（手动 Alt+Shift+O 仍可强制启用）。
    const EXCLUDED_HOSTS = [
        'github.com', 'githubusercontent.com', 'gitee.com', 'gitlab.com',
        'bitbucket.org', 'codeberg.org', 'greasyfork.org', 'openuserjs.org',
        'tampermonkey.net', 'gitcode.com', 'github.io', 'gitee.io',
        'gitlab.io', 'jsdelivr.net'
    ];
    function isExcludedHost() {
        const host = (location.hostname || '').toLowerCase();
        return EXCLUDED_HOSTS.some(h => host === h || host.endsWith('.' + h));
    }

    function isKnownOrigin() {
        const list = LS.get('knownOrigins', []);
        return Array.isArray(list) && list.indexOf(originKey()) !== -1;
    }

    function rememberOrigin() {
        const arr = LS.get('knownOrigins', []);
        const list = Array.isArray(arr) ? arr : [];
        const key = originKey();
        if (list.indexOf(key) === -1) {
            list.push(key);
            LS.set('knownOrigins', list.slice(-50));
        }
    }

    // 多特征独立打分，达到 3 分即认定为 HUSTOJ；命中即提前返回，开销很低。
    function hustojScore() {
        let score = 0;
        const add = n => { score += n; return score >= 3; };

        if (HUSTOJ_PAGE_RE.test(location.pathname)) { if (add(3)) return score; }

        // 1. HUSTOJ 模板资源路径（bs3 / syzoj / sidebar / sweet / bshark / mdui 等）
        //    单独只值 2 分：/template/xxx/css/ 这类路径在其它网站也常见，需再配合其它特征
        const links = document.querySelectorAll('link[href], script[src]');
        for (const el of links) {
            const u = (el.getAttribute('href') || el.getAttribute('src') || '');
            if (/template\/[a-z0-9_-]+\/(?:css|js)\//i.test(u)) { if (add(2)) return score; }
        }

        // 2. HUSTOJ 源码特征（页头控制台横幅、模板配置注释、页脚等）
        //    剔除 script/style/pre/code/textarea 内容，避免把展示代码的页面（如源码查看器、说明文档）误判为 OJ
        const html = (document.documentElement ? document.documentElement.outerHTML : '')
            .replace(/<(script|style|pre|code|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
        if (/github\.com\/zhblue\/hustoj|\$OJ_TEMPLATE|Powered by HUSTOJ|to enable mathjax in hustoj/i.test(html)) {
            if (add(3)) return score;
        }

        // 3. HUSTOJ 特有静态资源
        if (/csrf\.php|include\/md5-min\.js|include\/jquery-latest\.js/i.test(html)) {
            if (add(2)) return score;
        }

        // 4. 登录表单与验证码图片（首页/登录页常见）
        if (document.querySelector('form[action*="login.php"] input[name="user_id"]')) {
            if (add(2)) return score;
        }
        if (document.querySelector('#vcode, #vcode-img, #frmSolution, img[src*="vcode.php"], input[name="vcode"]')) {
            if (add(2)) return score;
        }

        // 5. 页面中出现的 HUSTOJ 路由种类数（最多 3 分）
        const routes = new Set();
        const refs = document.querySelectorAll('a[href], script[src], form[action]');
        for (const el of refs) {
            const u = el.getAttribute('href') || el.getAttribute('src') || el.getAttribute('action') || '';
            for (const r of HUSTOJ_ROUTES) {
                if (u.indexOf(r) !== -1) routes.add(r);
            }
            if (routes.size >= 3) break;
        }
        if (add(Math.min(3, routes.size))) return score;

        // 注：曾经用「Semantic UI 顶栏/容器骨架」单独加 1 分，但这类骨架在非 OJ 站点也很常见，
        // 与通用的 /template/xxx/css/ 路径相加即可凑够 3 分造成误判，因此不再作为判定特征。
        return score;
    }

    function isHustoj() {
        if (isExcludedHost()) return false;
        return isKnownOrigin() || hustojScore() >= 3;
    }

    // 页面文件名（兼容部署在 /oj/ 等子目录的情况）
    function pageName() {
        return (location.pathname.split('/').pop() || '').toLowerCase();
    }

    // ==================== 工具 ====================
    const log = (...a) => console.log('[OJ增强]', ...a);

    // 原生 HTTP 封装：不依赖页面是否加载 jQuery
    function httpGet(url) {
        return fetch(BASE + url, { credentials: 'same-origin' }).then(r => r.text());
    }
    function httpPost(url, body) {
        return fetch(BASE + url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body,
            credentials: 'same-origin'
        }).then(r => r.text());
    }
    function serializeForm(form) {
        if (window.jQuery && window.jQuery(form).serialize) return window.jQuery(form).serialize();
        return new URLSearchParams(new FormData(form)).toString();
    }

    // 多套 DOM 兜底选择器：适配不同 HUSTOJ 模板
    function getForm() {
        const byId = document.getElementById('frmSolution');
        if (byId) return byId;
        const forms = Array.from(document.querySelectorAll('form'));
        return forms.find(f => f.querySelector('input[name="vcode"], #hide_source, textarea[name="source"]'))
            || forms.find(f => /submit\.php/i.test(f.action || ''))
            || null;
    }
    function getSubmitButton() {
        const byId = document.getElementById('Submit') || document.getElementById('submit');
        if (byId) return byId;
        const form = getForm();
        if (form) {
            const inForm = form.querySelector('input[type="submit"], button[type="submit"], button[id*="Submit"], button[id*="submit"], button[onclick*="submit"], button[onclick*="Submit"]');
            if (inForm) return inForm;
        }
        return document.querySelector('input[type="submit"], button[type="submit"]');
    }
    function getVcodeImg() {
        return document.getElementById('vcode')
            || document.querySelector('img[src*="vcode.php"]');
    }
    function getVcodeInput() {
        return document.querySelector('input[name="vcode"]');
    }
    function getCidInput() {
        return document.getElementById('cid') || document.querySelector('input[name="cid"]');
    }
    function getMenu() {
        return document.getElementById('menu')
            || document.querySelector('.ui.menu')
            || document.querySelector('nav, header');
    }

    const LS = {
        get(k, d) { try { const v = localStorage.getItem('ojEnh_' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
        // 返回是否写入成功：配额满或被禁用时返回 false，调用方据此提示，避免"以为存上了"
        set(k, v) { try { localStorage.setItem('ojEnh_' + k, JSON.stringify(v)); return true; } catch { return false; } }
    };

    function toast(msg, color = '#2185d0') {
        const host = document.body || document.documentElement;
        if (!host) return;
        const el = document.createElement('div');
        el.textContent = msg;
        el.style.cssText = `position:fixed;top:80px;left:50%;transform:translateX(-50%);background:${color};color:#fff;padding:10px 18px;border-radius:6px;z-index:2147483648;font-size:14px;pointer-events:none;box-shadow:0 4px 12px rgba(0,0,0,.25);transition:opacity .4s;`;
        host.appendChild(el);
        setTimeout(() => el.style.opacity = '0', 1800);
        setTimeout(() => el.remove(), 2300);
    }

    function debounce(fn, ms) {
        let t; return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); };
    }

    // 页面已加载完成（load 已触发）时立即执行，否则等 load 事件。
    // 用于手动 Alt+Shift+O 启用或延迟识别（晚于 load）的场景，避免监听器永远不触发。
    function onLoaded(fn) {
        if (document.readyState === 'complete') {
            try { fn(); } catch (e) { log('页面初始化异常', e); }
        } else {
            window.addEventListener('load', fn);
        }
    }

    // 所有新按钮必须是 type="button"，否则在 form 内会默认 submit
    function makeButton(text, css, onClick) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = text;
        b.style.cssText = css;
        b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); onClick(e); });
        return b;
    }

    // ==================== 错误信息表格美化 ====================
    // OJ 把 markdown 表格原文塞进 <pre>，导致错位。这里解析成真正的 HTML 表格。
    const ERROR_CSS = `
.ojerr{font-family:var(--font-sans,-apple-system,"Segoe UI","Microsoft YaHei",sans-serif);color:var(--foreground,#1f2937);}
.ojerr h4{margin:10px 0 6px;font-size:14px;font-weight:600;}
.ojerr table{border-collapse:collapse;width:auto;max-width:100%;margin:6px 0 12px;font-size:12px;}
.ojerr th,.ojerr td{border:1px solid var(--border,#d9dee5);padding:5px 12px;text-align:center;white-space:nowrap;background:var(--card,#fff);color:var(--card-foreground,#1f2937);}
.ojerr th{background:var(--secondary,#eef2f7);color:var(--secondary-foreground,#334155);font-weight:600;}
.ojerr td.l{text-align:left;}
.ojerr .ac{color:#21ba45;font-weight:600;}
.ojerr .bad{color:#db2828;font-weight:600;}
.ojerr .warn{color:#f2711c;font-weight:600;}
.ojerr .score{display:inline-block;margin:8px 0;padding:4px 14px;border-radius:4px;background:var(--secondary,#eef2f7);font-weight:600;}
.ojerr .raw{white-space:pre-wrap;word-break:break-word;}
.ojerr .diffbox{border:1px solid var(--border,#d9dee5);border-radius:4px;padding:8px 12px;margin:6px 0;font-family:var(--font-mono,Consolas,Menlo,monospace);font-size:13px;line-height:1.7;}
.ojerr .diffbox .exp{color:#21ba45;}
.ojerr .diffbox .yours{color:#db2828;}
/* 判题状态展示 */
.ojv{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}
.ojv .badge{display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:6px;font-size:15px;font-weight:600;color:#fff;letter-spacing:.3px;}
.ojv .badge.ac{background:#21ba45;}
.ojv .badge.wa{background:#db2828;}
.ojv .badge.tle{background:#f2711c;}
.ojv .badge.other{background:#8b7cf6;}
.ojv .badge.pending{background:#a0a8b5;}
.ojv .badge .dot{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.85);}
.ojv .meta{font-size:12px;color:var(--muted-foreground,#6b7280);}
.ojv .meta b{color:var(--foreground,#1f2937);font-weight:600;}
.ojv .score{font-size:14px;font-weight:600;color:#f2711c;padding:3px 10px;border:1px solid #f2711c;border-radius:6px;}
.ojv .score.full{color:#21ba45;border-color:#21ba45;}
`;

    function injectErrorCSS(doc) {
        if (doc.getElementById('ojerr-style')) return;
        const s = doc.createElement('style');
        s.id = 'ojerr-style';
        s.textContent = ERROR_CSS;
        (doc.head || doc.documentElement).appendChild(s);
    }

    // 解析一行 markdown 表格（兼容 |a|b| 和 a|b 两种写法）
    function parseRow(line) {
        let s = line.trim();
        if (s.startsWith('|')) s = s.slice(1);
        if (s.endsWith('|')) s = s.slice(0, -1);
        return s.split('|').map(c => c.trim());
    }

    // 判断是否为表格分隔行：--|--|--  或  |--|--|
    // 注意首尾可能有空串（|--|--| split 后是 ['', '--', '--', '']），要过滤
    function isSepLine(line) {
        const s = line.trim();
        if (!s.includes('-') || !s.includes('|')) return false;
        const cells = s.split('|').map(c => c.trim()).filter(c => c !== '');
        if (cells.length === 0) return false;
        return cells.every(c => /^:?-{2,}:?$/.test(c));
    }

    // 从元素提取纯文本：把 <br> 转成换行，再去掉其它标签
    // OJ 的错误详情用 <br> 分行，直接 textContent 会把所有行挤成一串
    // 注意：不能用当前页面的 div.innerHTML 来解析——评测信息（如编译报错回显的源码）
    // 可能含用户可控 HTML，塞进当前文档的 div 会触发 <img onerror> 之类的载荷；
    // 用 DOMParser 生成惰性文档（不执行脚本、不加载资源、不触发事件）再取 textContent。
    function extractErrText(el) {
        const html = String((el && el.innerHTML) || '').replace(/<br\s*\/?>/gi, '\n');
        try {
            const doc = new DOMParser().parseFromString('<!doctype html><body>' + html + '</body>', 'text/html');
            return (doc.body && doc.body.textContent) || '';
        } catch (e) {
            return '';
        }
    }

    // 从错误文本里提取得分
    function extractScore(raw) {
        const m = String(raw || '').match(/得分[:：]\s*(\d+)/);
        return m ? m[1] : null;
    }

    // 提取单元格的 CSS 类：结果列着色
    function cellClass(header, index, value) {
        const h = (header[index] || '').toLowerCase();
        const v = value.trim();
        if (h.includes('result') || h.includes('结果')) {
            if (/^AC$/i.test(v)) return 'ac';
            if (/WA|TLE|MLE|RE|CE|OLE|PE|答案|超时|超限|错误/i.test(v)) return 'bad';
        }
        return '';
    }

    // 把 #errtxt 的 markdown 文本渲染成美化 HTML
    // 统一按"表头行 + 分隔行 + 数据行"处理，Expected|Yours 对比块也当表格渲染，
    // 支持一段文本里出现多个表格（多个测试点的对比）。
    function renderErrorText(raw) {
        const lines = String(raw || '').split(/\r?\n/);
        let html = '<div class="ojerr">';
        let i = 0;

        while (i < lines.length) {
            const line = lines[i];
            const next = lines[i + 1] || '';

            // 表格：当前行是表头，下一行是分隔行
            if (line.includes('|') && isSepLine(next)) {
                const header = parseRow(line);
                const isDiff = header.some(h => /expected/i.test(h)) && header.some(h => /yours/i.test(h));
                html += `<table class="${isDiff ? 'diff' : ''}"><thead><tr>`;
                header.forEach(h => { html += `<th>${escapeHtml(h)}</th>`; });
                html += '</tr></thead><tbody>';
                i += 2;
                // 数据行：含 | 且非空、非分隔行；遇到不含 | 的文本行则结束本表
                // 数据行后紧跟分隔行时，当前行其实是下一张表的表头（如测试点表后的 Expected|Yours 对比表），
                // 必须在此结束本表，否则对比表表头会被当成上一张表的数据行
                while (i < lines.length && lines[i].includes('|') && lines[i].trim() && !isSepLine(lines[i])
                       && !isSepLine(lines[i + 1] || '')) {
                    const cells = parseRow(lines[i]);
                    html += '<tr>';
                    header.forEach((h, idx) => {
                        const val = cells[idx] || '';
                        let cls = cellClass(header, idx, val);
                        // 对比块：Expected 绿、Yours 红
                        if (isDiff && /expected/i.test(h)) cls = 'ac';
                        if (isDiff && /yours/i.test(h)) cls = 'bad';
                        html += `<td class="${cls}">${escapeHtml(val)}</td>`;
                    });
                    html += '</tr>';
                    i++;
                }
                html += '</tbody></table>';
                continue;
            }

            // 得分行
            const scoreMatch = line.match(/得分[:：]\s*(\d+)/);
            if (scoreMatch) {
                html += `<div><span class="score">得分：${scoreMatch[1]}</span></div>`;
                i++;
                continue;
            }

            // 普通文本行（忽略空行和分隔线）
            if (line.trim() && !isSepLine(line)) {
                html += `<div class="raw">${escapeHtml(line)}</div>`;
            }
            i++;
        }
        html += '</div>';
        return html;
    }

    // 转义后只用于文本节点/标签内容；引号一并转义，避免以后被误用到属性里时出问题
    function escapeHtml(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    // 抓取错误详情页（reinfo/ceinfo），提取错误文本并美化，插入指定容器
    // onScore：拿到分数后的回调，用于在状态行显示本题得分
    function loadErrorDetail(solutionId, result, container, onScore) {
        const url = (result === 11) ? ('ceinfo.php?sid=' + solutionId)
                                    : ('reinfo.php?sid=' + solutionId);
        httpGet(url)
            .then(function (html) {
                const doc = new DOMParser().parseFromString(html, 'text/html');
                // 用 innerHTML 提取，把 <br> 转成换行（OJ 用 <br> 分行）
                let raw = '';
                const errEl = doc.getElementById('errtxt');
                if (errEl) raw = extractErrText(errEl);
                else {
                    const pres = doc.querySelectorAll('pre');
                    for (const p of pres) {
                        const t = extractErrText(p);
                        if (t.trim()) { raw = t; break; }
                    }
                }
                // 把分数回传给状态行
                const score = extractScore(raw);
                if (score !== null && typeof onScore === 'function') onScore(score);
                injectErrorCSS(document);
                if (raw.trim()) {
                    const wrap = document.createElement('div');
                    wrap.innerHTML = renderErrorText(raw);
                    container.appendChild(wrap);
                } else {
                    container.textContent = '未取到错误详情，请点击右上角「状态页」查看。';
                }
            })
            .catch(function () {
                container.textContent = '错误详情加载失败，请点击右上角「状态页」查看。';
            });
    }

    // 美化独立错误页（reinfo.php / ceinfo.php）
    function initErrorPage() {
        onLoaded(() => {
            const errEl = document.getElementById('errtxt');
            if (!errEl || errEl.dataset.beautified) return;
            injectErrorCSS(document);
            const raw = extractErrText(errEl);
            const wrap = document.createElement('div');
            wrap.innerHTML = renderErrorText(raw);
            errEl.dataset.beautified = '1';
            errEl.style.display = 'none';
            errEl.parentNode.insertBefore(wrap, errEl);
            log('错误信息表格已美化');
        });
    }



    // ==================== 验证码识别（精确反色 + 固定字形模板） ====================
    // 实测确认 vcode.php 输出 GIF87a（4 位数字 60x24；vfail 困难模式 8 位字母 120x24），
    // 两种模式渲染方式完全一致：
    //   1. 背景为随机纯色，字符笔画色 = 背景色精确反色 (255-r,255-g,255-b)；
    //   2. 其余亮色点是随机噪点，按「精确反色」取掩码可彻底滤除；
    //   3. 固定字体 Vera.ttf（GD 15 号 = 20px）、无旋转，同一字符字形像素级一致；
    //   4. 20 张图 80 个字形恰好只有 10 种；新样本 40/40 距离 0 精确命中。
    //   5. 易混提示：Vera.ttf 的 6 为「上部左弧 + 下部闭环」，9 为「上部闭环 + 右下竖尾」。
    // 字母模板由官方 Vera.ttf 同参数生成，已与线上 10 个数字模板逐像素核对一致。
    // 识别成功即正常提交一次，服务器会把 vfail 清零，自动退回 4 位数字模式。
    const VCODE_TEMPLATES = {
        '0': '...##.../.######./.#....#./#......#/#......#/#......#/#......#/#......#/#......#/#......#/#......#/#......#/.#....#./.######./...##...',
        '1': '...#.../####.../...#.../...#.../...#.../...#.../...#.../...#.../...#.../...#.../...#.../...#.../...#.../#######/#######',
        '2': '...#..../#######./......#./......##/.......#/......##/......#./.....#../....#.../......../......../......../......../########/########',
        '3': '...#..../#######./......#./.......#/.......#/......#./..####../..####../......#./.......#/.......#/.......#/......##/#######./...#....',
        '4': '......##../.....###../.......#../....#..#../.......#../...#...#../.......#../.......#../.#.....#../.......#../##########/##########/.......#../.......#../.......#..',
        '5': '#######./#######./#......./#......./#......./##.#..../#######./......#./.......#/.......#/.......#/.......#/......#./#######./...#....',
        '6': '....#.../..#####./.#....../##....../#......./#......./#...#.../#.#####./##.....#/#......#/#......#/#......#/.#.....#/.######./...##...',
        '7': '########/########/......../......#./......#./.....#../.....#../.....#../....#.../....#.../...##.../...#..../...#..../..#...../..#.....',
        '8': '.######./##....##/#......#/#......#/.#....#./..####../..####../##....##/#......#/#......#/#......#/##.....#/.######./...##...',
        '9': '...#..../.######./#.....#./#......#/#......#/#......#/#.....##/.#####.#/...#...#/.......#/.......#/......##/......#./.#####../...#....',
    };
    const VCODE_TEMPLATES_ALPHA = {
        'a': '...##.../.######./.......#/.......#/...#####/.#######/#......#/#......#/#.....##/#####..#/...#...#',
        'b': '#......./#......./#......./#......./#...#.../#..####./##.....#/##.....#/#......#/#......#/#......#/##.....#/##.....#/#..####./#...#...',
        'c': '....##../..######/.##...../.#....../##....../#......./##....../.#....../.##...../..######/....##..',
        'd': '.......#/.......#/.......#/.......#/...#...#/.#####.#/##....##/#.....##/#......#/#......#/#......#/#.....##/##....##/.####..#/...#...#',
        'e': '....#.../.######./##.....#/#......#/########/########/#......./#......./##....../.#######/....#...',
        'f': '......##/....####/...#..../...#..../########/########/...#..../...#..../...#..../...#..../...#..../...#..../...#..../...#..../...#....',
        'g': '...#...#/.####..#/##....##/#.....##/#......#/#......#/#......#/#.....##/##....##/.####..#/...#...#/.......#/......#./.######./...#....',
        'h': '#......./#......./#......./#......./#...##../#..####./##....##/##.....#/#......#/#......#/#......#/#......#/#......#/#......#/#......#',
        'i': '....#.../....#.../......../......../.####.../.####.../....#.../....#.../....#.../....#.../....#.../....#.../....#.../########/########',
        'j': '....#/....#/...../...../.####/.####/....#/....#/....#/....#/....#/....#/....#/....#/....#/....#/....#/####./###..',
        'k': '#......./#......./#......./#......./#.....#./#....#../#...#.../#..#..../#.##..../##.#..../#...#.../#....#../#....#../#.....#./#......#',
        'l': '####..../####..../...#..../...#..../...#..../...#..../...#..../...#..../...#..../...#..../...#..../...#..../...#..../....####/.....###',
        'm': '#..#...#../#.###.###./##..##..../#....#...#/#........#/#........#/#........#/#........#/#........#/#........#/#........#',
        'n': '#...##../#..####./##....##/##.....#/#......#/#......#/#......#/#......#/#......#/#......#/#......#',
        'o': '...##.../.######./##....##/#......#/#......#/#......#/#......#/#......#/##....##/.######./...##...',
        'p': '#...#.../#..####./##....##/##.....#/#......#/#......#/#......#/##.....#/##.....#/#..####./#...#.../#......./#......./#......./#.......',
        'q': '...#...#/.#####.#/##....##/#......#/#......#/#......#/#......#/#......#/##....##/.#####.#/...#...#/.......#/.......#/.......#/.......#',
        'r': '#....../#..####/#....../#....../#....../#....../#....../#....../#....../#....../#......',
        's': '...#.../######./#....../#....../#....../..##.../.....#./......#/.....##/######./..#....',
        't': '...#..../...#..../...#..../########/########/...#..../...#..../...#..../...#..../...#..../...#..../...#..../...#####/.....###',
        'u': '#......#/#......#/#......#/#......#/#......#/#......#/#......#/#......#/.#....##/.####..#/...#...#',
        'v': '#......#/#......#/#......#/.#....#./.#....#./.#....#./..#..#../..#..#../..#..#../...##.../...##...',
        'w': '#........#/#........#/#........#/#...##...#/.#......../.#......#./.#.#..#.#./.#.#....#./..#....#../..#....#..',
        'x': '#......#/.#....#./......#./..#..#../...##.../...##.../...##.../..#..#../.#....#./#......#/#......#',
        'y': '#.......#/#......#./.......#./.#......./.#....#../..#...#../..#..#.../.....#.../...#...../...##..../....#..../...#...../...#...../###....../##.......',
        'z': '.#######/.#######/......#./......../......../......../......../..#...../.#....../.#######/########',
        'A': '....##..../....##..../......#.../...#..#.../...#..#.../...#..#.../..#....#../..#....#../..#....#../.##....##./.########./.########./.#......#./#........#/#........#',
        'B': '#####..../#######../#......#./#......#./#......#./#......#./######.../######.../#......#./#......#./#.......#/#......##/#......#./########./#####....',
        'C': '.....#../..######/.##...../.#....../#......./#......./#......./#......./#......./#......./#......./.#....../.##...../..######/.....#..',
        'D': '###...../######../#.....#./#.....##/#......#/#......#/#......#/#......#/#......#/#......#/#......#/#.....##/#.....#./######../###.....',
        'E': '########/########/#......./#......./#......./#......./########/########/#......./#......./#......./#......./#......./########/########',
        'F': '#######/#######/#....../#....../#....../#....../#######/#######/#....../#....../#....../#....../#....../#....../#......',
        'G': '.....#.../...######/..#....../.#......./.#......./.#......./##......./##....###/##....###/.#......#/.#......#/.#......#/..#.....#/...######/.....##..',
        'H': '#......#/#......#/#......#/#......#/#......#/#......#/########/########/#......#/#......#/#......#/#......#/#......#/#......#/#......#',
        'I': '########/########/...##.../...##.../...##.../...##.../...##.../...##.../...##.../...##.../...##.../...##.../...##.../########/########',
        'J': '...#####/...#####/.......#/.......#/.......#/.......#/.......#/.......#/.......#/.......#/.......#/.......#/......##/#######./...##...',
        'K': '#.......#/#......#./#.....#../#....#.../#...#..../#..#...../#.##...../##.#...../#...#..../#....#.../#....#.../#.....#../#......#./#......#./#.......#',
        'L': '#......./#......./#......./#......./#......./#......./#......./#......./#......./#......./#......./#......./#......./########/########',
        'M': '##......##/###.....##/#.#....#.#/#........#/#........#/#..#..#..#/#........#/#........#/#...##...#/#........#/#........#/#........#/#........#/#........#/#........#',
        'N': '##.....#/##.....#/##.....#/#.#....#/#.#....#/#..#...#/#..#...#/#......#/#...#..#/#...#..#/#....#.#/#....#.#/#.....##/#.....##/#.....##',
        'O': '...##.../.######./.#....##/#......#/#......#/#......#/#......#/#......#/#......#/#......#/#......#/#......#/.#....##/.######./...##...',
        'P': '#####..../########./#......#./#......##/#......##/#......##/#......#./########./#####..../#......../#......../#......../#......../#......../#........',
        'Q': '...##.../.######./.#....##/#......#/#......#/#......#/#......#/#......#/#......#/#......#/#......#/#......#/.#....##/.######./...###../.....##./......#.',
        'R': '####...../#######../#.....##./#......#./#......#./#.....#../######.../#####..../#....##../#.....#../#......#./#......#./#......#./#.......#/#.......#',
        'S': '...##.../.######./##....../#......./#......./#......./.#....../..####../......#./.......#/.......#/.......#/.......#/#######./...##...',
        'T': '##########/##########/....##..../....##..../....##..../....##..../....##..../....##..../....##..../....##..../....##..../....##..../....##..../....##..../....##....',
        'U': '#......#/#......#/#......#/#......#/#......#/#......#/#......#/#......#/#......#/#......#/#......#/#......#/##....##/.######./...##...',
        'V': '#........#/##......##/.#......#./.#......#./.#......#./..#....#../..#....#../..#....#../..#....#../...#..#.../...#..#.../...#..#.../........../....##..../....##....',
        'W': '#........##/#........#./#........#./#........#./#...##...#./#...##...#./#........#./.........#./......#..../.#.#..#.#../.#.#..#.#../.#......#../.##....##../.##....##../..#....#...',
        'X': '.#.......#/.#......#./..#....#../..#....#../...#..#.../....#.#.../....##..../....##..../....#.#.../...#..#.../..#....#../..#....#../.#......#./.#......#./#........#',
        'Y': '#........#/.#......#./.#......#./..#....#../..#....#../...#..#.../........../....##..../....##..../....##..../....##..../....##..../....##..../....##..../....##....',
        'Z': '#########/#########/.......#./......#../......#../.....#.../........./....#..../...#...../........./..#....../.#......./........./#########/#########',
    };

    // 预建「字形 -> 字符」精确索引，以及归一化兜底模板（应对字体微调）
    const VCODE_EXACT = {};
    const VCODE_NORM_W = 10, VCODE_NORM_H = 15;
    const VCODE_NORM = {};
    function normalizeGlyphBitmap(rows, outW, outH) {
        const inH = rows.length, inW = rows[0].length;
        const bits = new Array(outW * outH);
        for (let y = 0; y < outH; y++) {
            const sy = Math.min(inH - 1, Math.floor(y * inH / outH));
            for (let x = 0; x < outW; x++) {
                const sx = Math.min(inW - 1, Math.floor(x * inW / outW));
                bits[y * outW + x] = rows[sy][sx] === '#' ? 1 : 0;
            }
        }
        return bits;
    }
    for (const kind of [VCODE_TEMPLATES, VCODE_TEMPLATES_ALPHA]) {
        for (const ch in kind) {
            VCODE_EXACT[kind[ch]] = ch;
            VCODE_NORM[ch] = normalizeGlyphBitmap(kind[ch].split('/'), VCODE_NORM_W, VCODE_NORM_H);
        }
    }

    function recognizeVcodeExact(img) {
        try {
            const w = img.naturalWidth, h = img.naturalHeight;
            if (w < 20 || h < 12 || w > 200 || h > 100) return '';
            // 每个字符占 15px 宽：60->4 位数字，120->8 位字母困难模式
            const expectedLen = Math.round(w / 15);
            if (expectedLen !== 4 && expectedLen !== 8) return '';

            const cv = document.createElement('canvas');
            cv.width = w; cv.height = h;
            const ctx = cv.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(img, 0, 0);
            const d = ctx.getImageData(0, 0, w, h).data;

            // 1. 统计全图像素众数作为背景色（黑边框只占少数，不影响众数）
            const colorCount = new Map();
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const i = (y * w + x) * 4;
                    const key = ((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
                    colorCount.set(key, (colorCount.get(key) || 0) + 1);
                }
            }
            let bgKey = -1, maxCount = 0;
            for (const [key, count] of colorCount) {
                if (count > maxCount) { maxCount = count; bgKey = key; }
            }
            if (bgKey < 0) return '';
            const invR = 255 - ((bgKey >> 16) & 255);
            const invG = 255 - ((bgKey >> 8) & 255);
            const invB = 255 - (bgKey & 255);

            // 2. 只保留「精确反色」像素：字符笔画与噪点彻底分离（含最后一行下伸部）
            const mask = new Uint8Array(w * h);
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const i = (y * w + x) * 4;
                    if (d[i] === invR && d[i + 1] === invG && d[i + 2] === invB) {
                        mask[y * w + x] = 1;
                    }
                }
            }

            // 3. 字符切分
            //    GD imagettftext 在 Vera.ttf 20px 下逐字符等距推进，每字符固定 12px 槽位，
            //    起点 x=4。8 位字母是比例字形，列投影容易把字母拆开或粘连，必须按槽位切。
            //    4 位数字列投影已验证 100% 准确，优先列投影，异常时回退槽位。
            const intervals = [];
            if (expectedLen === 4) {
                let inside = false, start = 0;
                for (let x = 0; x < w; x++) {
                    let hasInk = false;
                    for (let y = 0; y < h; y++) {
                        if (mask[y * w + x]) { hasInk = true; break; }
                    }
                    if (hasInk && !inside) { inside = true; start = x; }
                    if (!hasInk && inside) {
                        inside = false;
                        if (x - 1 - start >= 2) intervals.push([start, x - 1]);
                    }
                }
                if (inside && w - 1 - start >= 2) intervals.push([start, w - 1]);
            }
            if (intervals.length !== expectedLen) {
                intervals.length = 0;
                for (let i = 0; i < expectedLen; i++) {
                    const x0 = 4 + 12 * i;
                    if (x0 + 1 >= w - 1) return '';
                    intervals.push([x0, Math.min(x0 + 11, w - 2)]);
                }
            }

            // 4. 逐字符裁到墨迹外接框，优先精确匹配，失败则用归一化汉明距离兜底
            let result = '';
            for (const [x0, x1] of intervals) {
                let yMin = h, yMax = -1;
                for (let y = 0; y < h; y++) {
                    for (let x = x0; x <= x1; x++) {
                        if (mask[y * w + x]) {
                            if (y < yMin) yMin = y;
                            if (y > yMax) yMax = y;
                        }
                    }
                }
                if (yMax < 0) return '';
                // 再裁掉左右空列，使槽位切分与列投影切分的外接框一致
                let xMin = x1, xMax = x0;
                for (let y = yMin; y <= yMax; y++) {
                    for (let x = x0; x <= x1; x++) {
                        if (mask[y * w + x]) {
                            if (x < xMin) xMin = x;
                            if (x > xMax) xMax = x;
                        }
                    }
                }
                const rows = [];
                for (let y = yMin; y <= yMax; y++) {
                    let row = '';
                    for (let x = xMin; x <= xMax; x++) row += mask[y * w + x] ? '#' : '.';
                    rows.push(row);
                }
                const glyphKey = rows.join('/');
                if (Object.prototype.hasOwnProperty.call(VCODE_EXACT, glyphKey)) {
                    result += VCODE_EXACT[glyphKey];
                    continue;
                }
                // 兜底匹配加了置信度上限：其它站点若换了字体/干扰方式，
                // 宁可放弃识别也不乱填错误验证码，避免误伤手动输入。
                const norm = normalizeGlyphBitmap(rows, VCODE_NORM_W, VCODE_NORM_H);
                let bestChar = '', bestDist = 9999;
                for (const ch in VCODE_NORM) {
                    let dist = 0;
                    for (let i = 0; i < norm.length; i++) {
                        if (norm[i] !== VCODE_NORM[ch][i]) dist++;
                    }
                    if (dist < bestDist) { bestDist = dist; bestChar = ch; }
                }
                if (!bestChar || bestDist > 30) return '';
                result += bestChar;
            }
            return result.length === expectedLen ? result : '';
        } catch (e) {
            log('验证码识别异常', e);
            return '';
        }
    }

    // 识别成功后默认填入验证码输入框；内测提示用 title 悬浮显示，不占空间、不遮挡。
    // 跨站降级：识别不出来时绝不覆盖用户已填内容，且只提示一次，避免刷屏。
    function setupVcodeSuggest() {
        if (pageName() !== 'submitpage.php') return;
        let warned = false;
        let lastAutoFill = '';

        const apply = () => {
            const img = getVcodeImg();
            const input = getVcodeInput();
            if (!img || !input || img.dataset.suggestBound) return;
            img.dataset.suggestBound = '1';

            const TIP = '验证码自动识别（内测功能，准确度较差，仅供体验；支持 4 位数字与 8 位字母困难模式），请核对后再提交';
            img.title = TIP;
            input.title = TIP;

            const run = () => {
                if (!img.complete || !img.naturalWidth) return;
                const code = recognizeVcodeExact(img);
                if (code) {
                    // 用户手动改过验证码时不要覆盖；只覆盖本插件上一次自动填入的值或空值
                    if (!input.value.trim() || input.value === lastAutoFill) {
                        input.value = code;
                        lastAutoFill = code;
                        input.size = code.length;
                    }
                } else if (!warned) {
                    warned = true;
                    toast('验证码识别失败，请手动输入', '#f2711c');
                }
            };
            img.addEventListener('load', () => setTimeout(run, 60));
            if (img.complete && img.naturalWidth) setTimeout(run, 60);
        };
        apply();
        setTimeout(apply, 500);
    }



    // ==================== 功能介绍弹窗 ====================
    const FEATURES = [
        ['🚀', '快速提交', '题目页一键打开提交面板，支持上一题/下一题导航。'],
        ['⌨️', '增强编辑区', '大文本框自由编辑，与 Ace / CodeMirror / 原生输入框双向同步，Ctrl+Enter 提交。'],
        ['💾', '草稿自动保存', '输入自动存本地，Ctrl+S 手动保存，刷新后可一键恢复。'],
        ['✅', '提交失效修复', '解决点击提交无反应，提交时给出明确反馈。'],
        ['📊', '页内判题结果', '提交后原地展示结果，非 AC 自动展开对齐的错误表格与得分。'],
        ['🔢', '验证码识别（内测）', '内测功能，准确度较差，仅供体验：精确反色 + 模板匹配，自动填入 4 位数字与 8 位字母困难模式的最高概率结果，提交前请核对。'],
        ['🎨', '判题彩色徽章', 'AC 绿 / WA·RE·CE 红 / TLE·MLE 橙，成绩一目了然。'],
        ['🔄', '自动更新', '定期检查新版本并提示；也可按 Ctrl+Shift+U 手动检查。'],
        ['🔧', '其它', '字体调节、代码模板、状态自动刷新、列表搜索、拖拽调整编辑器高度。']
    ];
    function showIntro() {
        if (document.getElementById('oj-intro-overlay')) return;
        const overlay = document.createElement('div');
        overlay.id = 'oj-intro-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', SCRIPT_NAME + ' 功能介绍');
        overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:20px;';
        const card = document.createElement('div');
        card.style.cssText = 'width:min(560px,100%);max-height:86vh;overflow:auto;background:var(--card,#fff);color:var(--card-foreground,#1a1a1a);border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.35);font-family:var(--font-sans,sans-serif);';

        // 头部（品牌区）
        const head = document.createElement('div');
        head.style.cssText = 'padding:24px 28px 18px;background:linear-gradient(135deg,#2f80ed,#8b5cf6);color:#fff;border-radius:16px 16px 0 0;display:flex;align-items:center;gap:14px;';
        head.innerHTML =
            '<svg width="46" height="46" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">'
            + '<defs><linearGradient id="ojIntroLogoGrad" x1="0" y1="0" x2="1" y2="1">'
            + '<stop offset="0%" stop-color="#fff"/><stop offset="100%" stop-color="#e8d5ff"/></linearGradient></defs>'
            + '<path d="M20 2 L35 9 V20 C35 29 28 35 20 38 C12 35 5 29 5 20 V9 Z" fill="url(#ojIntroLogoGrad)"/>'
            + '<path d="M22 10 L12 22 H19 L17 30 L28 17 H21 Z" fill="#6d28d9"/>'
            + '</svg>'
            + '<div><div style="font-size:19px;font-weight:600;letter-spacing:.3px;">' + SCRIPT_NAME + '</div>'
            + '<div style="font-size:12px;opacity:.85;margin-top:2px;">' + BUILD_LABEL + ' v' + SCRIPT_VERSION + ' · 让刷题更顺畅</div></div>';
        card.appendChild(head);

        // 功能列表
        const body = document.createElement('div');
        body.style.cssText = 'padding:18px 28px;';
        const grid = document.createElement('div');
        grid.style.cssText = 'display:grid;grid-template-columns:1fr;gap:12px;';
        FEATURES.forEach(f => {
            const row = document.createElement('div');
            row.style.cssText = 'display:flex;gap:12px;align-items:flex-start;';
            const icon = document.createElement('span');
            icon.style.cssText = 'font-size:18px;width:24px;text-align:center;flex:none;';
            icon.textContent = f[0];
            const txt = document.createElement('div');
            txt.style.cssText = 'font-size:13px;line-height:1.5;';
            txt.innerHTML = '<b style="font-weight:600;">' + f[1] + '</b> <span style="opacity:.72;">— ' + f[2] + '</span>';
            row.appendChild(icon); row.appendChild(txt);
            grid.appendChild(row);
        });
        body.appendChild(grid);

        // 原版出处与二次修改说明：温和告知，具体约定放在原项目 README 中
        const origin = document.createElement('div');
        origin.style.cssText = 'margin-top:18px;padding:12px 14px;border-radius:8px;background:rgba(139,92,246,.08);border:1px solid rgba(139,92,246,.18);font-size:12px;line-height:1.7;';
        origin.innerHTML =
            '<div style="font-weight:600;margin-bottom:4px;">关于原版与二次修改</div>'
            + '<div>标注「' + BUILD_LABEL + '」的是原版插件，开源仓库为 <a href="' + REPO_URL + '" target="_blank" rel="noopener" style="color:#2f80ed;">' + REPO_URL + '</a>。</div>'
            + '<div style="margin-top:4px;opacity:.85;">其它名称或版本均为二次修改版本，由各自的修改者维护与负责。</div>'
            + '<div style="margin-top:4px;opacity:.85;">我们允许并鼓励二次修改，具体要求可参考 <a href="' + README_URL + '" target="_blank" rel="noopener" style="color:#2f80ed;">原项目 README</a>。</div>';
        body.appendChild(origin);

        const tip = document.createElement('div');
        tip.style.cssText = 'margin-top:12px;padding:10px 14px;border-radius:8px;background:rgba(47,128,237,.1);font-size:12px;line-height:1.6;';
        tip.textContent = '提示：点击顶栏 Logo 可再次查看本介绍；按 Ctrl+Shift+U 检查更新，默认从官方 GitHub 仓库自动获取最新版本（不可达时自动切换镜像）；若某个页面未能自动识别为本 OJ，可按 Alt+Shift+O 手动启用。';
        body.appendChild(tip);

        // 检查结果内联区：在介绍弹窗内直接显示，不另开角落横幅、不被遮挡
        const updateSlot = document.createElement('div');
        updateSlot.id = 'oj-intro-update-status';
        body.appendChild(updateSlot);

        // 更新源设置：小号次级文字链接，独立于底部主按钮行
        const sourceRow = document.createElement('div');
        sourceRow.style.cssText = 'margin-top:10px;text-align:left;';
        const sourceBtn = document.createElement('button');
        sourceBtn.type = 'button';
        sourceBtn.textContent = '设置更新源';
        sourceBtn.style.cssText = 'padding:0;border:none;background:none;color:#64748b;font-size:11px;cursor:pointer;text-decoration:underline;opacity:.8;';
        sourceBtn.onmouseenter = () => { sourceBtn.style.opacity = '1'; };
        sourceBtn.onmouseleave = () => { sourceBtn.style.opacity = '.8'; };
        sourceBtn.onclick = configureUpdateUrl;
        sourceRow.appendChild(sourceBtn);
        body.appendChild(sourceRow);
        card.appendChild(body);

        // 底部按钮（仅保留「检查更新」与「开始使用」）
        const foot = document.createElement('div');
        foot.style.cssText = 'padding:0 28px 24px;text-align:right;display:flex;gap:10px;justify-content:flex-end;';
        const checkBtn = document.createElement('button');
        checkBtn.type = 'button';
        checkBtn.textContent = '检查更新';
        checkBtn.style.cssText = 'padding:9px 18px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#475569;font-size:14px;cursor:pointer;';
        checkBtn.onclick = () => checkUpdate(true);
        const ok = document.createElement('button');
        ok.type = 'button';
        ok.textContent = '开始使用';
        ok.style.cssText = 'padding:9px 26px;border:none;border-radius:8px;background:linear-gradient(135deg,#2f80ed,#8b5cf6);color:#fff;font-size:14px;font-weight:600;cursor:pointer;';
        ok.onclick = () => closeIntro();
        foot.appendChild(checkBtn);
        foot.appendChild(ok);
        card.appendChild(foot);

        // 所有关闭入口都走同一函数，确保 Esc 监听器一并移除（避免残留监听器与内存泄漏）
        function closeIntro() {
            overlay.remove();
            document.removeEventListener('keydown', onIntroKey);
        }
        function onIntroKey(e) {
            if (e.key === 'Escape') closeIntro();
        }
        overlay.appendChild(card);
        overlay.addEventListener('click', e => { if (e.target === overlay) closeIntro(); });
        document.addEventListener('keydown', onIntroKey);
        (document.body || document.documentElement).appendChild(overlay);
    }

    // ==================== 顶栏 Logo ====================
    // 页头导航项右侧空白处绘制 SVG logo（盾牌+闪电），配名称与版本；
    // 点击 logo / 名称 / 版本可弹出功能介绍；空间不足时整体隐藏。
    function injectHeaderBadge() {
        const menu = getMenu();
        if (!menu || document.getElementById('oj-header-badge')) return;
        const badge = document.createElement('div');
        badge.id = 'oj-header-badge';
        badge.style.cssText = 'flex:1 1 auto;min-width:0;display:flex;justify-content:flex-end;align-items:center;overflow:hidden;pointer-events:none;height:100%;';

        const wrap = document.createElement('div');
        wrap.id = 'oj-logo-wrap';
        wrap.style.cssText = 'display:flex;align-items:center;gap:9px;padding-right:12px;white-space:nowrap;pointer-events:auto;cursor:pointer;';
        wrap.title = '点击查看插件功能介绍';

        const svgHost = document.createElement('div');
        svgHost.style.cssText = 'line-height:0;filter:drop-shadow(0 1px 2px rgba(0,0,0,.18));';
        svgHost.innerHTML =
            '<svg width="30" height="30" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">'
            + '<defs>'
            + '<linearGradient id="ojLogoGrad" x1="0" y1="0" x2="1" y2="1">'
            + '<stop offset="0%" stop-color="#2f80ed"/><stop offset="100%" stop-color="#8b5cf6"/>'
            + '</linearGradient>'
            + '<linearGradient id="ojLogoSheen" x1="0" y1="0" x2="0" y2="1">'
            + '<stop offset="0%" stop-color="#fff" stop-opacity=".35"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/>'
            + '</linearGradient></defs>'
            + '<path d="M20 2 L35 9 V20 C35 29 28 35 20 38 C12 35 5 29 5 20 V9 Z" fill="url(#ojLogoGrad)"/>'
            + '<path d="M20 2 L35 9 V20 C35 29 28 35 20 38 C12 35 5 29 5 20 V9 Z" fill="url(#ojLogoSheen)"/>'
            + '<path d="M22 10 L12 22 H19 L17 30 L28 17 H21 Z" fill="#fff"/>'
            + '</svg>';
        const svg = svgHost.firstChild;

        const label = document.createElement('div');
        label.style.cssText = 'display:flex;flex-direction:column;line-height:1.15;';
        const name = document.createElement('span');
        name.textContent = SCRIPT_NAME;
        // 继承所在导航栏的文字颜色，避免暗色模板下固定深色字看不见
        name.style.cssText = 'font-size:12px;font-weight:600;color:inherit;letter-spacing:.2px;';
        const verRow = document.createElement('div');
        verRow.style.cssText = 'display:flex;align-items:center;gap:5px;margin-top:2px;';
        // 版本印章：小号描边、轻微倾斜，像盖章
        const stamp = document.createElement('span');
        stamp.textContent = BUILD_LABEL;
        stamp.style.cssText = 'display:inline-block;font-size:9px;line-height:1;padding:2px 4px;color:#fff;background:#f2711c;border:1px solid #d2691c;border-radius:3px;transform:rotate(-6deg);box-shadow:0 1px 2px rgba(0,0,0,.15);letter-spacing:.5px;';
        const ver = document.createElement('span');
        ver.textContent = 'v' + SCRIPT_VERSION;
        ver.style.cssText = 'font-size:10px;color:#909399;font-weight:400;';
        verRow.appendChild(stamp);
        verRow.appendChild(ver);
        label.appendChild(name);
        label.appendChild(verRow);

        wrap.appendChild(svg);
        wrap.appendChild(label);
        wrap.addEventListener('click', showIntro);
        badge.appendChild(wrap);

        const rightMenu = menu.querySelector('.right.menu');
        if (rightMenu) menu.insertBefore(badge, rightMenu);
        else menu.appendChild(badge);

        const refine = () => {
            const w = badge.getBoundingClientRect().width;
            wrap.style.display = w < 235 ? 'none' : 'flex';
        };
        setTimeout(refine, 100);
        window.addEventListener('resize', refine);
        if (window.ResizeObserver) {
            try { new ResizeObserver(refine).observe(badge); } catch (e) {}
        }
    }
    // ==================== 自动更新 ====================
    // 双重机制：
    // 1) 油猴原生：@updateURL 指向轻量元数据文件 update-check.user.js（只含版本号，
    //    日常检查不必下载整份脚本），@downloadURL 才是完整脚本；确认更新时才下载正文并弹窗；
    // 2) 内置检查：读取 update.json，发现新版本时就近显示——介绍弹窗打开时直接内联在
    //    弹窗内，否则显示与介绍弹窗同款居中弹窗，绝不放在角落或被弹窗遮挡。
    // 发布新版本时必须同步更新 oj-enhancer.user.js 的 @version 与 SCRIPT_VERSION、
    // update-check.user.js 的 @version，以及 update.json 的 version。
    // 默认更新源固定为官方 GitHub 仓库：raw.githubusercontent.com 为主源（推送后立即可见）。
    // 官方 raw 地址在部分网络（如国内）可能无法直连，此时按顺序回退：
    //   1) GitHub 官方 API（api.github.com，内容实时、不受 CDN 缓存影响）；
    //   2) jsDelivr 对同一官方仓库的镜像（内容自动从该 GitHub 仓库同步，分支缓存最长约 12 小时）。
    // 若部署到自己的仓库，可在控制台执行 localStorage.setItem('ojEnh_updateUrl', '你的 update.json 地址') 覆盖。
    const OFFICIAL_REPO = 'gitHowToName/oj-enhancer';
    const UPDATE_MANIFEST_URL = 'https://raw.githubusercontent.com/' + OFFICIAL_REPO + '/main/update.json';
    const OFFICIAL_API_MANIFEST_URL = 'https://api.github.com/repos/' + OFFICIAL_REPO + '/contents/update.json?ref=main';
    const OFFICIAL_MIRRORS = [
        'https://cdn.jsdelivr.net/gh/' + OFFICIAL_REPO + '@main/update.json',
        'https://fastly.jsdelivr.net/gh/' + OFFICIAL_REPO + '@main/update.json',
        'https://gcore.jsdelivr.net/gh/' + OFFICIAL_REPO + '@main/update.json',
        'https://testingcf.jsdelivr.net/gh/' + OFFICIAL_REPO + '@main/update.json'
    ];
    const DEFAULT_UPDATE_SOURCES = [UPDATE_MANIFEST_URL, OFFICIAL_API_MANIFEST_URL].concat(OFFICIAL_MIRRORS);
    const UPDATE_SOURCE_TIMEOUT_MS = 6000;
    const CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000;

    function compareVersion(a, b) {
        const pa = String(a || '').split('.').map(n => parseInt(n, 10) || 0);
        const pb = String(b || '').split('.').map(n => parseInt(n, 10) || 0);
        const len = Math.max(pa.length, pb.length);
        for (let i = 0; i < len; i++) {
            const x = pa[i] || 0, y = pb[i] || 0;
            if (x !== y) return x > y ? 1 : -1;
        }
        return 0;
    }

    // 更新源/下载地址校验：只接受 https；本机调试例外允许 http://localhost 与 http://127.0.0.1。
    // 目的：即使 localStorage 里的 ojEnh_updateUrl 被同源页面脚本或控制台改写，
    // 也不会把用户导向 http、javascript:、data: 等非安全地址。
    function isSafeUpdateUrl(raw) {
        if (typeof raw !== 'string') return false;
        const s = raw.trim();
        if (!/^https?:\/\//i.test(s)) return false;   // 必须是完整的 http(s) 地址，不接受相对路径或其它协议
        try {
            const u = new URL(s);
            if (u.username || u.password) return false;
            if (u.protocol === 'https:') return true;
            return u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1');
        } catch (e) {
            return false;
        }
    }

    // 判断一个更新源是否属于作者的官方 GitHub 仓库（含官方 raw / API / 同仓库镜像）。
    // 非官方来源即使通过 https 校验，也必须经用户二次确认后才可使用。
    function isOfficialUpdateSource(raw) {
      if (!isSafeUpdateUrl(raw)) return false;
      try {
        const u = new URL(String(raw).trim());
        const host = u.hostname.toLowerCase();
        const p = u.pathname.replace(/^\/+/, '');
        if (host === 'raw.githubusercontent.com')
          return /^gitHowToName\/oj-enhancer\/[^/]+\/update\.json$/i.test(p);
        if (host === 'api.github.com')
          return /^repos\/gitHowToName\/oj-enhancer\/contents\/update\.json$/i.test(p);
        if (/(^|\.)jsdelivr\.net$/i.test(host))
          return /^gh\/gitHowToName\/oj-enhancer@[^/]+\/update\.json$/i.test(p);
      } catch (e) {}
      return false;
    }

    // 清单经非 raw 通道（GitHub API 或 jsDelivr 镜像）取得、但 download 仍是官方
    // raw.githubusercontent.com 地址时，映射到同一可用通道，避免用户点「立即更新」
    // 又跳到不可达的地址。镜像通道用同一镜像域名；API 通道改用 cdn.jsdelivr.net。
    function mirrorDownloadUrl(downloadUrl, sourceUrl) {
        try {
            const src = new URL(sourceUrl);
            let mirrorHost = '';
            if (/(^|\.)jsdelivr\.net$/i.test(src.hostname)) mirrorHost = src.hostname;
            else if (/(^|\.)api\.github\.com$/i.test(src.hostname)) mirrorHost = 'cdn.jsdelivr.net';
            if (!mirrorHost) return downloadUrl;
            const m = /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/i.exec(downloadUrl);
            if (!m) return downloadUrl;
            return 'https://' + mirrorHost + '/gh/' + m[1] + '/' + m[2] + '@' + m[3] + '/' + m[4];
        } catch (e) { return downloadUrl; }
    }

    // 返回通过校验的下载地址（绝对 URL）；缺失或不安全时返回 ''，调用方不得打开
    function resolveDownloadUrl(info, sourceUrl) {
        const baseUrl = LS.get('updateUrl', UPDATE_MANIFEST_URL);
        const explicit = (info && typeof info.download === 'string') ? info.download.trim() : '';
        const cand = explicit || (typeof baseUrl === 'string' ? baseUrl.replace(/update\.json.*$/, 'oj-enhancer.user.js') : '');
        if (!isSafeUpdateUrl(cand)) return '';
        try {
            let abs = new URL(cand.trim(), location.href).href;
            if (sourceUrl) abs = mirrorDownloadUrl(abs, sourceUrl);
            return isSafeUpdateUrl(abs) ? abs : '';
        } catch (e) { return ''; }
    }

    // 介绍弹窗内的更新结果槽；打开介绍弹窗时才存在
    function introUpdateSlot() {
        const overlay = document.getElementById('oj-intro-overlay');
        return overlay ? overlay.querySelector('#oj-intro-update-status') : null;
    }

    function setIntroUpdateMsg(slot, text, color, bg) {
        if (!slot) { toast(text, color); return; }
        slot.innerHTML = '';
        const box = document.createElement('div');
        box.style.cssText = 'padding:9px 12px;border-radius:8px;font-size:12px;line-height:1.5;color:' + color + ';background:' + bg + ';';
        box.textContent = text;
        slot.appendChild(box);
    }

    // 构建「发现新版本」的操作卡片，内联与居中弹窗共用
    function buildUpdateCard(info, compact, sourceHost) {
        const latest = String(info.version || '');
        const dl = isSafeUpdateUrl(info.download) ? String(info.download).trim() : resolveDownloadUrl(info);
        if (!dl) return null;   // 下载地址未通过校验，不生成更新卡片
        const card = document.createElement('div');
        card.style.cssText = compact
            ? 'padding:12px 14px;border:1px solid #f4b183;border-radius:8px;background:#fff8f0;color:#333;font-size:12px;line-height:1.5;'
            : 'padding:22px 28px;color:#334155;font-size:14px;line-height:1.6;';

        const title = document.createElement('div');
        title.style.cssText = 'font-weight:600;color:#d2691c;' + (compact ? 'font-size:13px;margin-bottom:4px;' : 'font-size:16px;margin-bottom:8px;');
        title.textContent = '发现新版本 v' + latest + '（当前 v' + SCRIPT_VERSION + '）';
        const desc = document.createElement('div');
        desc.textContent = info.notes || '点击「立即更新」获取最新版本。';
        const hint = document.createElement('div');
        hint.style.cssText = 'margin-top:6px;font-size:12px;opacity:.75;';
        hint.textContent = '安装新版本后需刷新网页才会生效。';
        let originLine = null;
        if (sourceHost) {
            originLine = document.createElement('div');
            originLine.style.cssText = 'margin-top:6px;font-size:12px;color:#b45309;';
            originLine.textContent = '更新来源：' + sourceHost + '（非官方源，请确认脚本内容后再安装）';
        }

        const btns = document.createElement('div');
        btns.style.cssText = 'margin-top:' + (compact ? '10px' : '18px') + ';display:flex;gap:10px;justify-content:flex-end;';
        const later = makeButton('稍后', 'padding:7px 16px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#475569;cursor:pointer;font-size:13px;', () => {
            LS.set('dismissedUpdate', latest);
            const slot = card.parentNode;
            if (slot && slot.id === 'oj-intro-update-status') slot.innerHTML = '';
            else {
                const modal = document.getElementById('oj-update-dialog');
                if (modal) modal.remove();
            }
        });
        const now = makeButton('立即更新', 'padding:7px 18px;border:none;border-radius:8px;background:linear-gradient(135deg,#f2711c,#e06c00);color:#fff;cursor:pointer;font-size:13px;font-weight:600;', () => {
            if (!isSafeUpdateUrl(dl)) { toast('下载地址无效，已取消', '#db2828'); return; }
            window.open(dl, '_blank', 'noopener');
            // 点击后停在当前卡片给出明确指引：油猴确认安装 + 刷新网页，
            // 避免用户以为点完更新就已生效（已打开的页面仍运行旧脚本）。
            card.innerHTML = '';
            const done = document.createElement('div');
            done.style.cssText = 'color:#1b7f3a;font-size:' + (compact ? '12px' : '14px') + ';line-height:1.7;';
            done.innerHTML =
                '<div style="font-weight:600;margin-bottom:4px;">已打开更新页面，请刷新网页</div>'
                + '<div>请在油猴中确认安装新版本，然后<b>刷新当前网页</b>，新版本才会生效。若代码尚未提交，刷新前请先保存草稿（Ctrl+S）。</div>';
            const row = document.createElement('div');
            row.style.cssText = 'margin-top:10px;display:flex;gap:10px;justify-content:flex-end;';
            row.appendChild(makeButton('刷新当前网页', 'padding:7px 16px;border:none;border-radius:8px;background:#21ba45;color:#fff;cursor:pointer;font-size:13px;', () => location.reload()));
            card.appendChild(done);
            card.appendChild(row);
            toast('请在油猴中确认安装，然后刷新当前网页生效', '#21ba45');
        });
        btns.appendChild(later); btns.appendChild(now);
        card.appendChild(title); card.appendChild(desc);
        if (originLine) card.appendChild(originLine);
        card.appendChild(hint); card.appendChild(btns);
        return card;
    }

    // 介绍弹窗未打开时使用：与介绍弹窗同款居中弹窗（层级最高，不会被遮挡）
    function showUpdateModal(info, sourceHost) {
        if (document.getElementById('oj-update-dialog')) return;
        const updateCard = buildUpdateCard(info, false, sourceHost);
        if (!updateCard) return;
        const overlay = document.createElement('div');
        overlay.id = 'oj-update-dialog';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', SCRIPT_NAME + ' 版本更新');
        overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:20px;';
        const card = document.createElement('div');
        card.style.cssText = 'width:min(460px,100%);background:#fff;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.35);overflow:hidden;font-family:sans-serif;';
        const head = document.createElement('div');
        head.style.cssText = 'padding:18px 24px;background:linear-gradient(135deg,#2f80ed,#8b5cf6);color:#fff;font-size:16px;font-weight:600;';
        head.textContent = SCRIPT_NAME + ' · 版本更新';
        card.appendChild(head);
        card.appendChild(updateCard);
        overlay.appendChild(card);
        const closeModal = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
        const onKey = (e) => { if (e.key === 'Escape') { LS.set('dismissedUpdate', String(info.version || '')); closeModal(); } };
        overlay.addEventListener('click', e => {
            if (e.target === overlay) { LS.set('dismissedUpdate', String(info.version || '')); closeModal(); }
        });
        document.addEventListener('keydown', onKey);
        (document.body || document.documentElement).appendChild(overlay);
    }

    // GitHub contents API 返回 base64 编码的文件内容，这里解码为 UTF-8 文本再解析为清单
    function decodeBase64Utf8(b64) {
        const bin = atob(String(b64).replace(/\s+/g, ''));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        if (typeof TextDecoder === 'function') return new TextDecoder('utf-8').decode(bytes);
        let s = '';
        for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
        return decodeURIComponent(escape(s));
    }

    // 把不同更新源的响应统一成脚本自己的清单对象：
    // raw / jsDelivr 直接返回 update.json；api.github.com 返回 { encoding:'base64', content:'...' }
    function normalizeManifest(url, data) {
        if (/^https:\/\/api\.github\.com\//i.test(url)) {
            if (!data || data.encoding !== 'base64' || typeof data.content !== 'string') {
                throw new Error('更新清单格式不正确');
            }
            return JSON.parse(decodeBase64Utf8(data.content));
        }
        return data;
    }

    // 读取单个更新源的清单（带超时）；失败时 reject，由调用方决定是否回退到下一个源
    function fetchManifestOnce(url) {
        return new Promise((resolve, reject) => {
            const ctrl = (typeof AbortController === 'function') ? new AbortController() : null;
            const timer = setTimeout(() => {
                try { if (ctrl) ctrl.abort(); } catch (e) {}
                reject(new Error('请求超时'));
            }, UPDATE_SOURCE_TIMEOUT_MS);
            const opts = { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' };
            if (ctrl) opts.signal = ctrl.signal;
            const finish = (fn, v) => { clearTimeout(timer); fn(v); };
            fetch(url, opts)
                .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
                .then(data => normalizeManifest(url, data))
                .then(info => finish(resolve, info), err => finish(reject, err || new Error('网络异常')));
        });
    }

    // 依次尝试各更新源，返回 { info, source }；全部失败时抛出最后一个错误
    async function fetchManifestWithFallback(sources) {
        let lastError = null;
        for (let i = 0; i < sources.length; i++) {
            try {
                const info = await fetchManifestOnce(sources[i]);
                return { info: info, source: sources[i] };
            } catch (e) {
                lastError = e;
            }
        }
        throw lastError || new Error('没有可用的更新源');
    }

    function checkUpdate(manual) {
        const slot = introUpdateSlot();
        if (manual) {
            if (slot) setIntroUpdateMsg(slot, '正在检查更新…', '#2f80ed', 'rgba(47,128,237,.1)');
            else toast('正在检查更新…', '#2185d0');
        }
        let hint = '请检查网络能否访问官方 GitHub 仓库或其镜像，或点「设置更新源」自定义地址';
        const fail = (msg) => {
            if (!manual) return;
            const text = '检查更新失败：' + msg + '（' + hint + '）';
            if (slot) setIntroUpdateMsg(slot, text, '#c0392b', '#fff0f0');
            else toast(text, '#db2828');
        };
        let sources = DEFAULT_UPDATE_SOURCES.slice();
        let sourceHost = '';
        const raw = LS.get('updateUrl', '');
        if (typeof raw === 'string' && raw.trim()) {
            const custom = raw.trim();
            hint = '请检查网络能否访问该更新源，或在「设置更新源」中清空以恢复默认官方源';
            // 自定义更新源只允许 https（本机调试可用 http://localhost）：即使 ojEnh_updateUrl 被改写，
            // 也不会向任意 http / 内网地址发起请求；自定义源只请求该地址，不再回退官方镜像
            if (!isSafeUpdateUrl(custom)) { fail('更新源地址不安全，仅支持 https:// 地址'); return; }
            if (!isOfficialUpdateSource(custom)) {
                // 非官方源必须经「设置更新源」二次确认：防止同源脚本/控制台仅改写
                // ojEnh_updateUrl，就借本脚本的品牌弹窗引导用户安装第三方 .user.js。
                if (LS.get('updateUrlConfirmed', '') !== custom) {
                    if (!manual) { log('忽略未经确认的非官方更新源', custom); return; }
                    let host = '';
                    try { host = new URL(custom).hostname; } catch (e) {}
                    const accept = window.confirm(
                        '检测到非官方更新源：\n来源主机：' + host + '\n完整地址：' + custom
                        + '\n\n该地址不属于作者的官方 GitHub 仓库，清单与脚本下载地址将由该来源控制。\n'
                        + '确定仍要使用它检查更新吗？\n（选「取消」将恢复默认官方更新源）'
                    );
                    if (!accept) {
                        try { localStorage.removeItem('ojEnh_updateUrl'); } catch (e) {}
                        try { localStorage.removeItem('ojEnh_updateUrlConfirmed'); } catch (e) {}
                        toast('已恢复默认官方更新源', '#2185d0');
                        hint = '请检查网络能否访问官方 GitHub 仓库或其镜像，或点「设置更新源」自定义地址';
                    } else {
                        LS.set('updateUrlConfirmed', custom);
                        sources = [custom];
                        sourceHost = host;
                    }
                } else {
                    sources = [custom];
                    try { sourceHost = new URL(custom).hostname; } catch (e) {}
                }
            } else {
                sources = [custom];
            }
        }

        fetchManifestWithFallback(sources).then(({ info, source }) => {
            if (!info || typeof info !== 'object') throw new Error('更新清单格式不正确');
            LS.set('lastUpdateCheck', Date.now());
            const latest = String(info.version || '').trim().slice(0, 32);
            if (!latest) {
                if (manual) setIntroUpdateMsg(slot, '未能获取版本信息，请稍后重试', '#db2828', '#fff0f0');
                return;
            }
            if (compareVersion(latest, SCRIPT_VERSION) <= 0) {
                if (manual) setIntroUpdateMsg(slot, '✓ 当前已是最新版本 v' + SCRIPT_VERSION, '#1b7f3a', '#eafaf0');
                return;
            }
            if (!manual && LS.get('dismissedUpdate', '') === latest) return;
            // 下载地址同样必须通过 https 校验；清单里的版本号与更新说明只作为纯文本展示
            const dl = resolveDownloadUrl(info, source);
            if (!dl) {
                if (manual) setIntroUpdateMsg(slot, '更新清单中的下载地址无效（仅支持 https），已忽略本次更新', '#db2828', '#fff0f0');
                return;
            }
            const safeInfo = { version: latest, notes: String(info.notes || '').slice(0, 500), download: dl };
            const card = slot ? buildUpdateCard(safeInfo, true, sourceHost) : null;
            if (slot && card) {
                slot.innerHTML = '';
                slot.appendChild(card);
            } else if (!slot) {
                showUpdateModal(safeInfo, sourceHost);
            }
        }).catch(e => { fail(e && e.message ? e.message : '网络异常'); });
    }

    function configureUpdateUrl() {
        const current = LS.get('updateUrl', '');
        const input = window.prompt(
            '输入自定义 update.json 在线地址（仅支持 https://；留空并确定可恢复默认官方源）：\n默认源为官方 GitHub 仓库（不可达时自动尝试同仓库镜像）：\n' + UPDATE_MANIFEST_URL,
            current
        );
        if (input === null) return;
        const url = input.trim();
        if (url && !isSafeUpdateUrl(url)) {
            toast('更新源地址无效：仅支持 https:// 开头的地址（本机调试可用 http://localhost）', '#db2828');
            return;
        }
        if (url && !isOfficialUpdateSource(url)) {
            let host = '';
            try { host = new URL(url).hostname; } catch (e) {}
            if (!window.confirm(
                '非官方更新源二次确认\n\n来源主机：' + host + '\n完整地址：' + url
                + '\n\n此地址不属于作者的官方 GitHub 仓库，更新清单与下载地址将由该来源控制。\n确认仍要保存并使用吗？'
            )) return;
        }
        if (url) {
            if (!LS.set('updateUrl', url)) { toast('保存失败：浏览器本地存储已满或被禁用', '#db2828'); return; }
            LS.set('updateUrlConfirmed', url);
        } else {
            try { localStorage.removeItem('ojEnh_updateUrl'); } catch (e) {}
            try { localStorage.removeItem('ojEnh_updateUrlConfirmed'); } catch (e) {}
        }
        toast(url ? '更新源已保存，正在检查…' : '已恢复默认更新源', '#2185d0');
        checkUpdate(true);
    }

    function scheduleUpdateCheck() {
        const last = LS.get('lastUpdateCheck', 0);
        if (Date.now() - last < CHECK_INTERVAL_MS) return;
        setTimeout(() => checkUpdate(false), 3000);
    }

    // ==================== 启动入口 ====================
    // 多特征识别为 HUSTOJ 后注入 UI，并记住该站点；其它网站静默退出。
    let started = false;
    function startEnhancer() {
        if (started) return;
        started = true;
        rememberOrigin();
        log('已识别为 HUSTOJ 页面，启动增强', originKey());
        injectHeaderBadge();
        setupVcodeSuggest();
        scheduleUpdateCheck();
        document.addEventListener('keydown', e => {
            if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'u') {
                e.preventDefault(); checkUpdate(true);
            }
        });

        // 首次使用展示一次介绍（用 localStorage 记录），顺便让新手立刻确认脚本已生效
        setTimeout(function () {
            if (!LS.get('introShown', false)) {
                showIntro();
                LS.set('introShown', true);
            }
        }, 400);

        // 路由按文件名匹配，兼容 /oj/ 等子目录部署
        const page = pageName();
        if (page === 'problem.php') initProblemPage();
        else if (page === 'submitpage.php') initSubmitPage();
        else if (page === 'status.php') initStatusPage();
        else if (page === 'reinfo.php' || page === 'ceinfo.php') initErrorPage();
        else if (page === 'contest.php' || page === 'problemset.php' || page === 'problem_list.php') initProblemListPage();
    }

    function boot() {
        // 手动强制启用：任何页面按 Alt+Shift+O 都可启用并记住当前站点
        document.addEventListener('keydown', e => {
            if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'o') {
                e.preventDefault();
                toast(started ? '当前站点已启用 OJ 刷题增强器' : '已手动启用 OJ 刷题增强器，并记住当前站点', '#21ba45');
                startEnhancer();
            }
        });

        if (isHustoj()) { startEnhancer(); return; }

        // 首次访问时 DOM 可能尚未渲染完整：延迟 + load + MutationObserver 多次复检
        const recheck = () => { if (!started && isHustoj()) startEnhancer(); };
        window.addEventListener('load', recheck);
        setTimeout(recheck, 800);
        setTimeout(recheck, 2500);
        if (window.MutationObserver) {
            try {
                // 复检需要序列化整页 HTML，开销不小：对突变做 200ms 合并，避免重页面加载期间卡顿
                let obsTimer = null;
                const obs = new MutationObserver(() => {
                    if (started) { obs.disconnect(); return; }
                    if (obsTimer) return;
                    obsTimer = setTimeout(() => {
                        obsTimer = null;
                        if (started) { obs.disconnect(); return; }
                        if (isHustoj()) { obs.disconnect(); startEnhancer(); }
                    }, 200);
                });
                obs.observe(document.documentElement || document, { childList: true, subtree: true });
                setTimeout(() => { obs.disconnect(); if (obsTimer) { clearTimeout(obsTimer); obsTimer = null; } }, 6000);
            } catch (e) {}
        }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();

    // ==================== 题目页 ====================
    function initProblemPage() {
        onLoaded(() => {
            const params = new URLSearchParams(location.search);
            const cid = params.get('cid');
            const pid = parseInt(params.get('pid'));

            // 快速提交
            if (!document.getElementById('oj-quick-submit')) {
                const btn = makeButton('🚀 快速提交',
                    'position:fixed;bottom:30px;right:30px;z-index:10000;padding:12px 20px;background:#2185d0;color:#fff;border:none;border-radius:8px;font-size:16px;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.3);transition:transform .2s;',
                    () => {
                        // 不要在这里隐藏按钮：若走新标签打开或被浏览器拦截，按钮会永久消失；
                        // 只有出现了页内 #submitPage（原版 transform() 注入的提交表单）才由下面的观察器隐藏
                        const t = document.querySelector('a[onclick="transform()"]');
                        if (t) t.click();
                        else if (cid && !isNaN(pid)) window.open(`submitpage.php?cid=${cid}&pid=${pid}&langmask=16777214`, '_blank', 'noopener');
                    });
                btn.id = 'oj-quick-submit';
                btn.onmouseover = () => btn.style.transform = 'scale(1.06)';
                btn.onmouseout  = () => btn.style.transform = 'scale(1)';
                document.body.appendChild(btn);
                new MutationObserver(() => {
                    if (document.getElementById('submitPage')) btn.style.display = 'none';
                }).observe(document.body, { childList: true, subtree: true });
            }

            // 上一题 / 下一题
            if (cid && !isNaN(pid)) {
                const container = document.querySelector('#submit-buttons .ui.buttons');
                if (container && !document.getElementById('oj-nav-added')) {
                    container.id = container.id || 'oj-nav-added';
                    if (pid > 0) {
                        const prev = makeButton('◀ 上一题',
                            'padding:8px 14px;background:#f2711c;color:#fff;border:none;border-radius:3px;cursor:pointer;font-size:14px;',
                            () => location.href = `problem.php?cid=${cid}&pid=${pid - 1}`);
                        container.insertBefore(prev, container.firstChild);
                    }
                    const next = makeButton('下一题 ▶',
                        'padding:8px 14px;background:#f2711c;color:#fff;border:none;border-radius:3px;cursor:pointer;font-size:14px;margin-left:6px;',
                        () => location.href = `problem.php?cid=${cid}&pid=${pid + 1}`);
                    container.appendChild(next);
                }
            }
        });
    }

    // ==================== 提交页 ====================
    function initSubmitPage() {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', waitForEditor);
        else waitForEditor();
    }

    function waitForEditor() {
        let tries = 0;
        const timer = setInterval(() => {
            const ed = getCodeAdapter();
            if (ed) { clearInterval(timer); setupSubmitEnhancer(ed); }
            else if (++tries > 150) { clearInterval(timer); log('未找到代码编辑器'); }
        }, 200);
    }

    // 统一编辑器适配层：Ace / CodeMirror / 原生 textarea 均可工作
    function getCodeAdapter() {
        // 1) Ace：HUSTOJ 原版模板通常把实例放在 window.editor
        if (window.editor && typeof window.editor.setValue === 'function' && typeof window.editor.getValue === 'function') {
            return window.editor;
        }
        if (window.ace && window.ace.edit) {
            const el = document.querySelector('.ace_editor') || document.getElementById('source');
            if (el) {
                try { return window.ace.edit(el); } catch (e) {}
            }
        }
        // 2) CodeMirror：部分二次开发站点使用
        const cmEl = document.querySelector('.CodeMirror');
        if (cmEl && cmEl.CodeMirror) {
            const cm = cmEl.CodeMirror;
            return {
                container: cmEl,
                getValue: () => cm.getValue(),
                setValue: (v) => cm.setValue(v),
                insert: (t) => cm.replaceSelection(t),
                on: (ev, fn) => { if (ev === 'change') cm.on('change', fn); },
                setReadOnly: (v) => cm.setOption('readOnly', !!v),
                setOption: (k, v) => cm.setOption(k, v),
                getOption: (k) => cm.getOption(k),
                setFontSize: (s) => { cmEl.style.fontSize = s + 'px'; },
                resize: () => cm.refresh(),
                focus: () => cm.focus()
            };
        }
        // 3) 原生 textarea 兜底：保证草稿/提交修复/结果面板仍可用
        const ta = document.getElementById('source') || document.querySelector('textarea[name="source"]');
        if (ta) {
            return {
                container: ta,
                getValue: () => ta.value,
                setValue: (v) => { ta.value = v; ta.dispatchEvent(new Event('input', { bubbles: true })); },
                insert: (t) => {
                    const s = ta.selectionStart, e = ta.selectionEnd;
                    ta.value = ta.value.slice(0, s) + t + ta.value.slice(e);
                    ta.setSelectionRange(s + t.length, s + t.length);
                },
                on: (ev, fn) => { if (ev === 'change') ta.addEventListener('input', fn); },
                setReadOnly: (v) => { ta.readOnly = !!v; },
                setOption: () => {},
                getOption: () => false,
                setFontSize: (s) => { ta.style.fontSize = s + 'px'; },
                resize: () => {},
                focus: () => ta.focus()
            };
        }
        return null;
    }

    function setupSubmitEnhancer(ed) {
        const params = new URLSearchParams(location.search);
        const cid = params.get('cid') || '0';
        const pid = params.get('pid') || '0';
        const draftKey = `draft_${cid}_${pid}`;

        // 恢复可编辑
        let aceEditable = true;
        try {
            ed.setReadOnly(false);
            ed.setOption('readOnly', false);
            if (typeof ed.getOption === 'function' && ed.getOption('readOnly') === true) aceEditable = false;
        } catch { aceEditable = false; }
        const sourceAreas = Array.from(document.querySelectorAll('#source, textarea[name="source"]'));
        sourceAreas.forEach(ta => { ta.removeAttribute('readonly'); ta.removeAttribute('disabled'); ta.readOnly = false; });

        // 修复恶性 bug：OJ 源码给 ace 注册了 paste 监听，它执行
        //   editor.setValue(text, -1)  —— 用剪贴板内容“整体替换”全部代码（看起来像清空），
        //   editor.setReadOnly(true)   —— 然后把编辑器锁死（粘贴后无法打字）。
        // 这里在捕获阶段拦截官方编辑器的粘贴，自己实现“在光标处插入”，
        // 并阻止 OJ 的监听器执行，既不丢代码也不锁死。
        // 注意：增强区是普通 textarea，不在 ed.container 内，其粘贴是标准插入，不受影响。
        const handleAcePaste = (e) => {
            const clip = e.clipboardData || window.clipboardData;
            const text = clip ? clip.getData('text') : null;
            if (typeof text !== 'string') return;   // 拿不到内容就交给默认处理
            e.preventDefault();
            e.stopImmediatePropagation();           // 挡掉 OJ 的整体替换+锁定监听器
            try {
                ed.setReadOnly(false);
                ed.setOption('readOnly', false);
                ed.insert(text);                    // 在光标处插入，不清空原代码
                ed.focus();
            } catch (err) {
                log('粘贴处理异常：', err);
            }
        };
        if (ed.container) ed.container.addEventListener('paste', handleAcePaste, true);

        // 保险：定时巡检，一旦发现被锁成只读就解开（低频，不影响性能）
        setInterval(() => {
            try {
                if (ed.getOption && ed.getOption('readOnly') === true) {
                    ed.setReadOnly(false);
                    ed.setOption('readOnly', false);
                }
            } catch (e) {}
        }, 1500);

        // 编辑器高度：默认固定紧凑值，用户可拖动调整（手动值优先、记忆到 localStorage）。
        // 不做窗口自适应，避免 resize 频繁重排导致卡顿。
        const HEIGHT_KEY = 'editorHeight';
        const MIN_H = 160, MAX_H = 900;
        const setEditorHeight = (h) => {
            h = Math.max(MIN_H, Math.min(MAX_H, Math.round(h)));
            try {
                if (ed.container) ed.container.style.height = h + 'px';
                sourceAreas.forEach(src => { src.style.height = h + 'px'; });
                ed.resize();
            } catch (e) {}
        };
        // 用户拖过的高度优先；否则用默认值
        const savedH = LS.get(HEIGHT_KEY, null);
        const defaultH = Math.round(Math.max(240, Math.min(360, window.innerHeight * 0.42)));
        const initialH = (typeof savedH === 'number') ? savedH : defaultH;
        setEditorHeight(initialH);
        // OJ 的 ready 会再设一次高度，延迟覆盖确保生效
        setTimeout(() => setEditorHeight(initialH), 300);

        // 拖拽手柄：放在原编辑器容器底部，拖动调整高度
        if (ed.container && !document.getElementById('oj-editor-resizer')) {
            const handle = document.createElement('div');
            handle.id = 'oj-editor-resizer';
            handle.title = '拖动调整编辑器高度';
            handle.style.cssText = 'height:8px;cursor:ns-resize;background:linear-gradient(180deg,transparent 40%,#c8d6e5 40%,#c8d6e5 60%,transparent 60%);margin-top:-2px;';
            ed.container.parentNode.insertBefore(handle, ed.container.nextSibling);

            let dragging = false, startY = 0, startH = 0, rafId = 0, pendingH = 0;
            handle.addEventListener('mousedown', (e) => {
                e.preventDefault();
                dragging = true;
                startY = e.clientY;
                startH = ed.container.getBoundingClientRect().height;
                document.body.style.userSelect = 'none';
                document.body.style.cursor = 'ns-resize';
            });
            window.addEventListener('mousemove', (e) => {
                if (!dragging) return;
                pendingH = startH + (e.clientY - startY);
                if (!rafId) {
                    rafId = requestAnimationFrame(() => {
                        setEditorHeight(pendingH);
                        rafId = 0;
                    });
                }
            });
            window.addEventListener('mouseup', () => {
                if (!dragging) return;
                dragging = false;
                if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
                const finalH = ed.container.getBoundingClientRect().height;
                setEditorHeight(finalH);
                LS.set(HEIGHT_KEY, Math.max(MIN_H, Math.min(MAX_H, Math.round(finalH))));
                document.body.style.userSelect = '';
                document.body.style.cursor = '';
            });
        }

        // 字体大小记忆
        let fontSize = LS.get('fontSize', 14);
        try { ed.setFontSize(fontSize + 'px'); } catch {}

        // 保存草稿。返回是否真正写入成功；localStorage 写满时先清理本项目其它题目的旧草稿
        // 再重试一次，仍失败则返回 false，由手动保存处给出明确失败提示（不静默丢数据）。
        const pruneOtherDrafts = () => {
            let removed = false;
            try {
                for (let i = localStorage.length - 1; i >= 0; i--) {
                    const k = localStorage.key(i);
                    if (k && k.indexOf('ojEnh_draft_') === 0 && k !== 'ojEnh_' + draftKey) {
                        localStorage.removeItem(k);
                        removed = true;
                    }
                }
            } catch (e) {}
            return removed;
        };
        const saveDraft = () => {
            const code = ed.getValue();
            if (!code.trim()) return true;
            const payload = { code, time: Date.now() };
            if (LS.set(draftKey, payload)) return true;
            return pruneOtherDrafts() && LS.set(draftKey, payload);
        };
        const saveDraftManually = (okMsg) => {
            if (saveDraft()) toast(okMsg, '#21ba45');
            else toast('草稿保存失败：浏览器本地存储已满或被禁用，请立即手动备份代码', '#db2828');
        };
        const saveDraftDebounced = debounce(saveDraft, 1000);
        ed.on('change', saveDraftDebounced);

        // 提交成功标记（配合防误关闭）
        let submitted = false;
        const markSubmitted = () => { submitted = true; };

        // 防误关闭：只在真正没提交时才拦
        window.addEventListener('beforeunload', e => {
            if (!submitted && ed.getValue().trim()) { e.preventDefault(); e.returnValue = ''; }
        });

        // 刷新验证码
        function refreshVcode() {
            const img = getVcodeImg();
            if (img) img.src = BASE + 'vcode.php?t=' + Date.now();
        }

        // 判题结果文字表（索引即结果码，取自 OJ 源码 judge_result）
        const JUDGE_RESULT = ['等待', '等待重判', '编译中', '运行并评判', '正确', '格式错误', '答案错误',
            '时间超限', '内存超限', '输出超限', '运行错误', '编译错误', '编译成功', '运行完成',
            '自动评测通过，等待人工确认', '提交中', '远程等待', '远程判题', ''];

        // 结果码 → 徽章样式类：AC 绿、WA/RE/CE 红、TLE/MLE/OLE 橙、其余灰
        function resultBadgeClass(code) {
            if (code === 4) return 'ac';
            if (code === 6 || code === 10 || code === 11) return 'wa';
            if (code === 7 || code === 8 || code === 9) return 'tle';
            if (code === 5 || code === 12 || code === 13 || code === 14) return 'other';
            return 'pending';
        }

        let resultPollTimer = null;   // 上一次的轮询定时器，重新提交时先停掉
        let pollSeq = 0;              // 轮询代次：重新提交后，旧请求迟到的响应一律丢弃

        // 在提交区下方展示判题结果，不跳转页面，方便继续改代码重新提交
        function showResultPanel(solutionId) {
            if (resultPollTimer) { clearInterval(resultPollTimer); resultPollTimer = null; }
            const mySeq = ++pollSeq;
            injectErrorCSS(document);   // 状态徽章样式

            // 复用或创建面板
            let panel = document.getElementById('oj-result-panel');
            if (!panel) {
                panel = document.createElement('div');
                panel.id = 'oj-result-panel';
                panel.style.cssText = 'margin:12px 0;border:1px solid #2185d0;border-radius:6px;background:#fff;overflow:hidden;font-family:sans-serif;';
                const form = getForm();
                if (form && form.parentNode) form.parentNode.appendChild(panel);
                else document.body.appendChild(panel);
            }
            panel.style.display = 'block';
            panel.innerHTML = '';

            // 头部：标题 + 状态页链接 + 收起
            const head = document.createElement('div');
            head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:#2185d0;color:#fff;font-size:13px;font-weight:bold;';
            const headText = document.createElement('span');
            headText.textContent = '判题结果 #' + solutionId;
            head.appendChild(headText);
            const headBtns = document.createElement('span');
            const openLink = document.createElement('a');
            openLink.textContent = '状态页';
            openLink.href = BASE + 'status.php?solution_id=' + solutionId;
            openLink.target = '_blank';
            openLink.rel = 'noopener noreferrer';
            openLink.style.cssText = 'color:#fff;margin-right:10px;font-size:12px;';
            const closeBtn = makeButton('收起', 'padding:2px 8px;border:none;border-radius:3px;background:rgba(255,255,255,.25);color:#fff;cursor:pointer;font-size:12px;', () => { panel.style.display = 'none'; });
            headBtns.appendChild(openLink);
            headBtns.appendChild(closeBtn);
            head.appendChild(headBtns);
            panel.appendChild(head);

            // 状态行
            const statusLine = document.createElement('div');
            statusLine.style.cssText = 'padding:10px 12px;font-size:14px;color:#333;';
            statusLine.textContent = '正在评测…';
            panel.appendChild(statusLine);

            // 详情容器（非 AC 时放错误信息 iframe）
            const detail = document.createElement('div');
            detail.style.cssText = 'padding:0 12px 12px;';
            panel.appendChild(detail);

            // 滚到面板位置，方便查看
            panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

            let tries = 0;
            const maxTries = 90;   // 最多约 3 分钟

            resultPollTimer = setInterval(function () {
                if (mySeq !== pollSeq) return;   // 已被新的提交取代
                tries++;
                httpGet('status-ajax.php?solution_id=' + solutionId).then(function (data) {
                    // 旧提交的响应可能晚于新一次提交到达：丢弃，否则会误清新提交的轮询定时器
                    if (mySeq !== pollSeq) return;
                    const text = String(data == null ? '' : data).trim();
                    const ra = text.split(',');
                    const result = parseInt(ra[0], 10);
                    if (!isFinite(result)) return;

                    const label = JUDGE_RESULT[result] || ('未知 ' + result);
                    const memory = ra[1] || '0';
                    const time = ra[2] || '0';
                    const finished = result >= 4 && result <= 14;   // 4~14 为终态

                    if (finished) {
                        clearInterval(resultPollTimer);
                        resultPollTimer = null;

                        const isAC = (result === 4);
                        const badgeCls = resultBadgeClass(result);
                        // 状态行：彩色徽章 + 内存/时间 + 分数框（非 AC 时异步填入分数）
                        statusLine.innerHTML =
                            '<div class="ojv">'
                            + '<span class="badge ' + badgeCls + '"><span class="dot"></span>' + escapeHtml(label) + '</span>'
                            + (isAC ? '' : '<span class="meta">内存 <b>' + escapeHtml(memory) + '</b> KB · 时间 <b>' + escapeHtml(time) + '</b> ms</span>')
                            + (isAC ? '' : '<span id="oj-score-inline" class="score">得分：…</span>')
                            + '</div>';

                        // 非 AC：抓取错误详情并渲染成对齐表格，不再用错位的 iframe
                        // 不设内部滚动：结果面板自然展开，整个页面只有一个滚动轴，
                        // 避免"外层 + 编辑器 + 结果面板"三层滚动导致的同步滚动。
                        if (!isAC) {
                            detail.style.maxHeight = '';
                            detail.style.overflow = 'visible';
                            loadErrorDetail(solutionId, result, detail, function (score) {
                                const scoreEl = document.getElementById('oj-score-inline');
                                if (scoreEl) {
                                    scoreEl.textContent = '得分：' + score;
                                    if (parseInt(score, 10) >= 100) scoreEl.classList.add('full');
                                }
                            });
                        }
                        toast(isAC ? '评测完成：正确' : ('评测完成：' + label), isAC ? '#21ba45' : '#f2711c');
                    } else {
                        statusLine.textContent = label + '…（已等待 ' + (tries * 2) + ' 秒）';
                    }

                    if (tries >= maxTries && resultPollTimer) {
                        clearInterval(resultPollTimer);
                        resultPollTimer = null;
                        statusLine.textContent = '评测超时，请点右上角"状态页"查看';
                    }
                }).catch(function () {
                    // 单次轮询失败不中断，继续等待
                });
            }, 2000);
        }

        // ---------- 统一提交入口（修复核心） ----------
        let submitting = false;

        function robustSubmit() {
            if (submitting) return;

            // 1. 提交前把增强区内容同步回原编辑器。
            //    增强区已是原编辑器的实时镜像，两者通常一致；这里只处理
            //    "正在增强区输入、debounce 尚未同步"的边界，以增强区为准。
            //    关键：不能在增强区是旧快照时盲目覆盖编辑器的新代码。
            const area = document.getElementById('oj-enhanced-textarea');
            if (area && area.value !== ed.getValue()) ed.setValue(area.value, -1);

            // 2. 读取并校验代码
            const code = ed.getValue();
            if (!code.trim()) { toast('代码为空，请先写代码', '#db2828'); return; }

            // 3. 校验验证码（站点关闭验证码时输入框不存在或隐藏，直接跳过）
            const vcodeInput = getVcodeInput();
            const needVcode = vcodeInput && vcodeInput.offsetParent !== null;
            if (needVcode && !vcodeInput.value.trim()) {
                toast('请先填写验证码', '#db2828');
                refreshVcode();
                vcodeInput.focus();
                return;
            }

            // 4. 同步代码到 OJ 真正使用的字段（通常 #hide_source 或 textarea[name="source"]）
            const hiddenSource = document.getElementById('hide_source') || document.querySelector('input[name="hide_source"]');
            if (hiddenSource) hiddenSource.value = code;
            sourceAreas.forEach(ta => { ta.value = code; });

            // 5. 写回比赛 ID（OJ 用 cid 判断竞赛提交）
            const cidInput = getCidInput();
            if (cidInput && cid) cidInput.value = cid;

            // 6. 关键修复：直接标记已提交，解除 beforeunload 拦截
            //    原脚本把这个标记绑在 form 的 submit 事件上，但 OJ 用 form.submit()
            //    原生方法不触发该事件，导致 submitted 永远为 false
            markSubmitted();

            // 7. 解开 OJ 置上的按钮禁用/倒计时锁
            const submitBtn = getSubmitButton();
            const originalLabel = submitBtn ? (submitBtn.value || submitBtn.textContent || '提交') : '提交';
            if (submitBtn) { submitBtn.disabled = false; setSubmitLabel(submitBtn, '提交中…'); }
            submitting = true;

            // 8. 用 OJ 自带 ajax 接口提交，拿到明确反馈（不依赖 jQuery）
            const form = getForm();
            if (!form) { toast('未找到提交表单', '#db2828'); submitting = false; return; }

            httpPost('submit.php?ajax', serializeForm(form)).then(function (data) {
                const text = String(data == null ? '' : data).trim();
                const solutionId = parseInt(text, 10);
                submitting = false;
                if (submitBtn) { submitBtn.disabled = false; setSubmitLabel(submitBtn, originalLabel); }

                // 返回非纯数字：验证码错误或提交异常
                if (!/^\d+$/.test(text) || !isFinite(solutionId)) {
                    toast('提交失败：验证码错误或已失效，已换新验证码，请重新输入', '#db2828');
                    refreshVcode();
                    if (vcodeInput) { vcodeInput.value = ''; vcodeInput.focus(); }
                    return;
                }
                // 返回非正数：提交过于频繁
                if (solutionId <= 0) {
                    toast('提交过于频繁，请稍后再试', '#f2711c');
                    refreshVcode();
                    return;
                }
                // 成功：不跳转，在提交区下方展示判题结果，保留提交界面方便继续改代码
                toast('提交成功，编号 ' + solutionId + '，正在评测…', '#21ba45');
                showResultPanel(solutionId);
                // 验证码是一次性的，提交后换新，方便马上改代码再提交
                refreshVcode();
                if (vcodeInput) vcodeInput.value = '';
            }).catch(function () {
                // ajax 失败可能是网络中断，也可能是请求已到达服务器但响应丢失；
                // 静默整页重提会重复提交，改为在页面内让用户先看状态页再决定是否重提。
                log('ajax 提交失败，等待用户确认是否整页重提');
                submitting = false;
                if (submitBtn) setSubmitLabel(submitBtn, originalLabel);
                let box = document.getElementById('oj-submit-fallback');
                if (!box) {
                    box = document.createElement('div');
                    box.id = 'oj-submit-fallback';
                    const anchor = getForm();
                    if (anchor && anchor.parentNode) anchor.parentNode.appendChild(box);
                    else (document.body || document.documentElement).appendChild(box);
                }
                box.innerHTML = '';
                box.style.cssText = 'margin:12px 0;padding:12px 14px;border:1px solid #f4b183;border-radius:8px;background:#fff8f0;color:#7c2d12;font:13px/1.6 sans-serif;';
                const msg = document.createElement('div');
                msg.textContent = '提交未收到响应：可能已提交成功，也可能未送达。为避免重复提交，建议先到状态页查看最近记录，确认后再决定是否重新提交。';
                box.appendChild(msg);
                const row = document.createElement('div');
                row.style.cssText = 'margin-top:10px;display:flex;gap:10px;flex-wrap:wrap;';
                const statusLink = document.createElement('a');
                statusLink.href = BASE + 'status.php';
                statusLink.target = '_blank';
                statusLink.rel = 'noopener noreferrer';
                statusLink.textContent = '去状态页查看';
                statusLink.style.cssText = 'display:inline-block;padding:7px 14px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#334155;text-decoration:none;font-size:13px;';
                const retry = makeButton('重新整页提交', 'padding:7px 14px;border:none;border-radius:8px;background:#f2711c;color:#fff;cursor:pointer;font-size:13px;', () => {
                    box.remove();
                    form.setAttribute('target', '_self');
                    form.submit();
                });
                const dismiss = makeButton('暂不提交', 'padding:7px 14px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#475569;cursor:pointer;font-size:13px;', () => box.remove());
                row.appendChild(statusLink); row.appendChild(retry); row.appendChild(dismiss);
                box.appendChild(row);
                toast('提交未收到响应，请在页面提示中确认是否重提', '#f2711c');
            });
        }

        function setSubmitLabel(btn, text) {
            if (btn.tagName === 'INPUT') btn.value = text;
            else btn.textContent = text;
        }

        // 拦截 OJ 原生提交按钮（捕获阶段，抢在 onclick="do_submit()" 之前）
        document.addEventListener('click', function (e) {
            const t = e.target;
            const form = getForm();
            const isSubmitCtrl = t && (
                t.id === 'Submit'
                || (form && t.form === form && (t.type === 'submit' || /提交/.test(t.textContent || t.value || '')))
            );
            if (!isSubmitCtrl) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            robustSubmit();
        }, true);

        // 定期解除被倒计时/禁用锁卡死的按钮
        setInterval(function () {
            if (submitting) return;
            const submitBtn = getSubmitButton();
            if (!submitBtn) return;
            const label = submitBtn.value || submitBtn.textContent || '';
            if (submitBtn.disabled || /提交\(\d+\)/.test(label)) {
                submitBtn.disabled = false;
                setSubmitLabel(submitBtn, '提交');
                log('已解除卡死的提交按钮');
            }
        }, 1000);

        // 注入增强编辑区
        injectEnhancedEditor(ed, aceEditable, {
            onFontSize: size => { try { ed.setFontSize(size + 'px'); } catch {} LS.set('fontSize', size); },
            getFontSize: () => fontSize,
            saveDraft: () => saveDraftManually('草稿已保存'),
            getSubmitted: () => submitted,
            markSubmitted,
            robustSubmit
        });

        // 恢复草稿提示
        const draft = LS.get(draftKey);
        if (draft && typeof draft.code === 'string' && draft.code.trim() && draft.code.trim() !== ed.getValue().trim()) {
            showRestoreBar(draft, ed);
        }

        // 快捷键 Ctrl+S
        document.addEventListener('keydown', e => {
            if (e.ctrlKey && e.key.toLowerCase() === 's') {
                e.preventDefault(); saveDraftManually('草稿已保存 (Ctrl+S)');
            }
        });
    }

    function showRestoreBar(draft, ed) {
        const bar = document.createElement('div');
        // 放在底部居中，避开提交页顶部的验证码输入框与提交按钮
        bar.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#fff;border:1px solid #2185d0;border-radius:6px;padding:10px 16px;z-index:999998;font-size:13px;box-shadow:0 4px 12px rgba(0,0,0,.15);display:flex;gap:12px;align-items:center;';
        const time = new Date(draft.time).toLocaleString();
        // 用 textContent 写入，不拼接 HTML（draft.time 来自本地存储，可能被改写成异常值）
        const msg = document.createElement('span');
        msg.textContent = `💾 发现 ${time} 的草稿，是否恢复？`;
        bar.appendChild(msg);
        const restore = makeButton('恢复', 'padding:3px 10px;border:none;border-radius:3px;background:#21ba45;color:#fff;cursor:pointer;font-size:12px;', () => {
            ed.setValue(draft.code, -1);
            const area = document.getElementById('oj-enhanced-textarea');
            if (area) area.value = draft.code;
            bar.remove(); toast('草稿已恢复', '#21ba45');
        });
        const ignore = makeButton('忽略', 'padding:3px 10px;border:1px solid #ccc;border-radius:3px;background:#fff;cursor:pointer;font-size:12px;', () => bar.remove());
        bar.appendChild(restore); bar.appendChild(ignore);
        document.body.appendChild(bar);
        setTimeout(() => bar.remove(), 15000);
    }

    const TEMPLATES = {
        c: `#include <stdio.h>\n\nint main() {\n    \n    return 0;\n}\n`,
        cpp: `#include <iostream>\n#include <algorithm>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(0);\n    \n    return 0;\n}\n`,
        py: `import sys\n\ndef main():\n    pass\n\nif __name__ == "__main__":\n    main()\n`
    };

    function injectEnhancedEditor(ed, aceEditable, opts) {
        if (document.getElementById('oj-enhanced-toggle')) return;

        const wrapper = document.createElement('div');
        wrapper.id = 'oj-enhanced-editor';
        wrapper.style.cssText = 'display:none;margin:8px 0;border:1px solid #2185d0;border-radius:6px;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.12);overflow:hidden;';

        // 头部
        const header = document.createElement('div');
        header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:6px 10px;background:#2185d0;color:#fff;font-size:13px;font-weight:bold;';
        const title = document.createElement('span');
        title.textContent = '⚡ 增强编辑区（自由增删改，自动与原编辑器双向同步）';
        header.appendChild(title);

        const btns = document.createElement('span');

        // 自由文本域
        const area = document.createElement('textarea');
        area.id = 'oj-enhanced-textarea';
        area.value = ed.getValue();
        area.spellcheck = false;
        area.style.cssText = 'width:100%;min-height:220px;max-height:60vh;padding:10px;border:none;outline:none;resize:vertical;font-family:Consolas,Monaco,"Courier New",monospace;font-size:14px;line-height:1.5;box-sizing:border-box;background:#fafafa;color:#222;display:block;';

        // 原编辑器 → 增强区 的反向同步。
        // 注意两个恶性 bug 的修复：
        // 1) 用户在增强区打字时，area.input → autoSync → ed.setValue → 触发 change，
        //    如果这里再 area.value=latest，会把 textarea 光标重置到末尾（高频跳动）。
        //    解决：当 area 正持有焦点时不同步（用户正在这里输入）。
        // 2) 直接赋值 .value 会丢光标，必须记录并恢复 selectionStart/End。
        let areaIsSource = false;   // 标记"内容变化源自增强区"
        area.addEventListener('input', () => { areaIsSource = true; });
        area.addEventListener('blur', () => { areaIsSource = false; });
        ed.on('change', function () {
            const latest = ed.getValue();
            // 增强区正在输入，或本次变化源自增强区：跳过反向同步，避免光标跳动
            if (areaIsSource || document.activeElement === area) {
                areaIsSource = false;   // 消费标记，避免影响后续原编辑器输入
                return;
            }
            if (area.value !== latest) {
                const s = area.selectionStart, e = area.selectionEnd;
                area.value = latest;
                try { area.setSelectionRange(s, e); } catch (err) {}
            }
        });

        const closeBtn = makeButton('收起', 'margin-left:8px;padding:2px 8px;border:none;border-radius:3px;cursor:pointer;background:#888;color:#fff;font-size:12px;', () => toggleEnhanced(false));
        const syncBtn  = makeButton('同步到原编辑器', 'margin-left:4px;padding:2px 8px;border:none;border-radius:3px;cursor:pointer;background:#21ba45;color:#fff;font-size:12px;', () => { ed.setValue(area.value, -1); toast('已同步到原编辑器', '#21ba45'); });
        const pullBtn  = makeButton('拉取原编辑器', 'margin-left:4px;padding:2px 8px;border:none;border-radius:3px;cursor:pointer;background:#fbbd08;color:#333;font-size:12px;', () => { area.value = ed.getValue(); toast('已拉取原编辑器内容', '#fbbd08'); });
        const submitBtn= makeButton('安全提交', 'margin-left:4px;padding:2px 8px;border:none;border-radius:3px;cursor:pointer;background:#db2828;color:#fff;font-size:12px;', () => {
            if (typeof opts.robustSubmit === 'function') opts.robustSubmit();
        });
        [closeBtn, syncBtn, pullBtn, submitBtn].forEach(b => btns.appendChild(b));
        header.appendChild(btns);

        // 工具栏（字体 + 模板）
        const toolbar = document.createElement('div');
        toolbar.style.cssText = 'display:flex;gap:6px;padding:6px 10px;border-top:1px solid #eee;background:#f8f9fa;font-size:12px;align-items:center;flex-wrap:wrap;';

        const fontMinus = makeButton('A-', 'padding:2px 8px;border:1px solid #ccc;border-radius:3px;cursor:pointer;background:#fff;font-size:11px;', () => {
            let s = opts.getFontSize() - 1; if (s < 10) s = 10;
            opts.onFontSize(s); toolbar.querySelector('#oj-font-label').textContent = s + 'px';
        });
        const fontLabel = document.createElement('span');
        fontLabel.id = 'oj-font-label';
        fontLabel.textContent = opts.getFontSize() + 'px';
        fontLabel.style.cssText = 'color:#666;min-width:32px;text-align:center;';
        const fontPlus = makeButton('A+', 'padding:2px 8px;border:1px solid #ccc;border-radius:3px;cursor:pointer;background:#fff;font-size:11px;', () => {
            let s = opts.getFontSize() + 1; if (s > 28) s = 28;
            opts.onFontSize(s); toolbar.querySelector('#oj-font-label').textContent = s + 'px';
        });

        const tplSelect = document.createElement('select');
        tplSelect.style.cssText = 'padding:2px 6px;border:1px solid #ccc;border-radius:3px;font-size:12px;background:#fff;cursor:pointer;';
        tplSelect.innerHTML = '<option value="">载入模板…</option><option value="c">C</option><option value="cpp">C++</option><option value="py">Python</option>';
        tplSelect.onchange = () => {
            const tpl = TEMPLATES[tplSelect.value];
            if (!tpl) return;
            if (area.value.trim() && !confirm('增强区已有内容，载入模板会替换当前代码，是否继续？')) { tplSelect.value = ''; return; }
            area.value = tpl; ed.setValue(tpl, -1); tplSelect.value = '';
            toast('模板已载入', '#21ba45');
        };

        toolbar.appendChild(fontMinus); toolbar.appendChild(fontLabel); toolbar.appendChild(fontPlus);
        toolbar.appendChild(tplSelect);

        // 自动同步
        const autoSync = debounce(() => ed.setValue(area.value, -1), 250);
        area.addEventListener('input', autoSync);
        area.addEventListener('keydown', e => {
            if (e.ctrlKey && e.key === 'Enter') {
                e.preventDefault();
                if (typeof opts.robustSubmit === 'function') opts.robustSubmit();
            }
        });

        wrapper.appendChild(header);
        wrapper.appendChild(area);
        wrapper.appendChild(toolbar);

        const editorEl = document.querySelector('.ace_editor, .CodeMirror, #source, textarea[name="source"]');
        if (editorEl && editorEl.parentNode) editorEl.parentNode.insertBefore(wrapper, editorEl);
        else document.body.appendChild(wrapper);

        // 浮动开关：贴在右边缘中部的细竖标签，默认收窄不遮挡正文，hover 展开
        const toggle = makeButton('⚡ 增强',
            `position:fixed;right:0;top:50%;transform:translateY(-50%);z-index:99999;padding:14px 6px;background:${aceEditable ? '#2185d0' : '#db2828'};color:#fff;border:none;border-radius:6px 0 0 6px;font-size:12px;line-height:1.2;cursor:pointer;box-shadow:-2px 0 8px rgba(0,0,0,.2);writing-mode:vertical-rl;letter-spacing:2px;transition:padding .2s;white-space:nowrap;`,
            () => toggleEnhanced(wrapper.style.display === 'none'));
        toggle.id = 'oj-enhanced-toggle';
        toggle.title = '展开/收起增强编辑区（Ctrl+Shift+E）';
        toggle.onmouseover = () => { toggle.style.padding = '14px 10px'; };
        toggle.onmouseout = () => { toggle.style.padding = '14px 6px'; };
        document.body.appendChild(toggle);

        function toggleEnhanced(show) {
            wrapper.style.display = show ? 'block' : 'none';
            if (show) {
                // 打开时用原编辑器最新内容刷新增强区（双向同步已常驻，这里保证首次打开一致）
                area.value = ed.getValue();
                area.focus();
            }
        }

        // Ctrl+Shift+E 切换
        document.addEventListener('keydown', e => {
            if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'e') {
                e.preventDefault(); toggleEnhanced(wrapper.style.display === 'none');
            }
        });
    }

    // ==================== 状态页 ====================
    function initStatusPage() {
        onLoaded(() => {
            if (document.getElementById('oj-auto-refresh')) return;

            const runningWords = ['Pending', 'Compiling', 'Running', 'Judging', '等待', '编译中', '运行', '评测'];
            // 终态关键词：「运行错误」包含「运行」、「自动评测通过」包含「评测」，
            // 若只看运行词，已出结果的行会让 hasRunning 永远为真 → 页面每 3 秒无限重载。
            // 结果列同时含运行词与终态词的行视为已完成。
            const doneWords = ['正确', '错误', '超限', '通过', '完成', 'Accepted', 'Wrong', 'Error', 'Limit', 'Exceeded'];
            const hasRunning = () => {
                const cells = document.querySelectorAll('td');
                for (const c of cells) {
                    const t = c.textContent;
                    if (runningWords.some(w => t.includes(w)) && !doneWords.some(w => t.includes(w))) return true;
                }
                return false;
            };

            const enabled = LS.get('autoRefreshStatus', false);
            const btn = makeButton(
                enabled ? '🔄 自动刷新：开' : '🔄 自动刷新：关',
                `position:fixed;bottom:20px;right:20px;z-index:99999;padding:10px 16px;background:${enabled ? '#21ba45' : '#888'};color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.3);`,
                () => {
                    const now = !LS.get('autoRefreshStatus', false);
                    LS.set('autoRefreshStatus', now);
                    btn.textContent = now ? '🔄 自动刷新：开' : '🔄 自动刷新：关';
                    btn.style.background = now ? '#21ba45' : '#888';
                    if (now) scheduleRefresh();
                });
            btn.id = 'oj-auto-refresh';
            document.body.appendChild(btn);

            if (enabled) scheduleRefresh();

            function scheduleRefresh() {
                if (!LS.get('autoRefreshStatus', false)) return;
                if (!hasRunning()) {
                    LS.set('autoRefreshStatus', false);
                    btn.textContent = '🔄 自动刷新：关';
                    btn.style.background = '#888';
                    toast('评测全部完成，已停止自动刷新', '#21ba45');
                    return;
                }
                setTimeout(() => location.reload(), 3000);
            }
        });
    }

    // ==================== 题目列表搜索 ====================
    function initProblemListPage() {
        onLoaded(() => {
            if (document.getElementById('oj-problem-search')) return;
            const table = document.querySelector('table');
            if (!table) return;

            const box = document.createElement('div');
            box.id = 'oj-problem-search';
            box.style.cssText = 'margin:10px 0;padding:8px 12px;background:#f8f9fa;border:1px solid #e0e0e0;border-radius:6px;display:flex;gap:10px;align-items:center;';

            const input = document.createElement('input');
            input.type = 'text';
            input.placeholder = '🔍 搜索题号或标题…';
            input.style.cssText = 'flex:1;padding:6px 10px;border:1px solid #ccc;border-radius:4px;font-size:14px;outline:none;';

            const clearBtn = makeButton('清除', 'padding:4px 10px;border:1px solid #ccc;border-radius:4px;background:#fff;cursor:pointer;font-size:12px;', () => {
                input.value = ''; input.dispatchEvent(new Event('input'));
            });

            box.appendChild(input); box.appendChild(clearBtn);
            table.parentNode.insertBefore(box, table);

            input.addEventListener('input', () => {
                const kw = input.value.trim().toLowerCase();
                table.querySelectorAll('tbody tr').forEach(tr => {
                    tr.style.display = !kw || tr.textContent.toLowerCase().includes(kw) ? '' : 'none';
                });
            });

            // Ctrl+F 聚焦搜索框
            document.addEventListener('keydown', e => {
                if (e.ctrlKey && e.key.toLowerCase() === 'f') { e.preventDefault(); input.focus(); }
            });
        });
    }
})();
