# oj-enhancer 本地测试站（迷你 HUSTOJ）

一个**只在本机运行**的迷你 HUSTOJ 测试站点，用来在没有真实 OJ 账号、或不方便在真实 OJ 上反复提交的情况下，完整验证 oj-enhancer 的各项功能。

- **只用 Python 标准库**（`http.server`），不需要安装任何第三方包；数据全在进程内存里，**不写磁盘、不联网**，关闭即清空。
- 页面文件名（`problemset.php`、`submitpage.php`、`status.php`、`reinfo.php`…）、DOM 结构与 HUSTOJ bs3 模板对齐，并被脚本的页面识别逻辑判定为 HUSTOJ。
- 验证码由 `oj-enhancer.user.js` 里的识别模板位图现场渲染（60×24、纯色底、精确反色笔画、12px 等距槽位），和真实 `vcode.php` 的几何完全一致，所以**验证码自动识别可以真正被测到**。
- 还提供 3 个对照组页面（普通网页 / 弱特征页 / 源码查看页），用来确认不会误判。

## 快速开始

**Windows 最省事：双击 `start-test-site.bat`**。它会自动寻找 Python 3.8+（依次尝试 `py` 启动器、`python` / `python3` 命令、常见安装目录，不依赖 PATH），自动打开浏览器进入测试指引页；端口 8765 被占用时会自动顺延到 8766、8767… 并提示实际地址。使用期间保持那个黑色窗口打开，按 `Ctrl+C` 或直接关掉窗口即可停止。找不到 Python 时会给出安装指引并自动打开 Python 官网下载页。想静默启动、不弹浏览器可以设环境变量 `OJ_TEST_SITE_NO_OPEN=1`，也可以带参数透传，例如 `start-test-site.bat --port 9000`。

其他系统或想手动启动：

```bash
# 在项目根目录（oj-enhancer.user.js 所在目录）执行
python tools/test-site/serve.py
# 浏览器打开：
#   http://127.0.0.1:8765/guide.html     （测试指引 / 功能对照表）
#   http://127.0.0.1:8765/problemset.php （题目列表）
```

可选参数：`--port 9000` 换端口（显式指定时被占用会直接报错退出；不指定则默认从 8765 起自动找空闲端口）、`--host 0.0.0.0` 允许局域网访问（默认只监听本机 127.0.0.1）、`--open` 启动后自动打开浏览器。用 `Ctrl+C` 停止。

## 让脚本跑起来（三选一，别同时用）

| 方式 | 做法 | 适合 |
|---|---|---|
| **油猴正常加载** | 浏览器已装 Tampermonkey + 本脚本，直接打开页面即可 | 最接近真实使用 |
| **`?__inject=1` 注入** | 任意页面地址后加 `?__inject=1`，例如 <http://127.0.0.1:8765/problemset.php?__inject=1>。测试站会把仓库里的 `oj-enhancer.user.js` 当普通脚本塞进页面（脚本不依赖油猴 API，行为等价） | 没装油猴、或想快速对比修改前后的脚本 |
| **控制台粘贴** | 打开页面按 F12，把 `oj-enhancer.user.js` 全文粘进 Console 回车 | 临时调试 |

> 同时用两种方式会让脚本执行两遍，按钮和面板会重复出现。
> `?__inject=1` 注入时用到的就是当前工作区里的 `oj-enhancer.user.js`，改完脚本刷新页面即可看到效果，无需重新安装。

## 测试指引页

启动后打开 <http://127.0.0.1:8765/guide.html>，里面有一张「功能 → 去哪里测 → 预期现象」对照表，覆盖：

- 页面识别、顶栏徽章、功能介绍弹窗（点击 Logo、Esc 关闭）
- 题单搜索（输入筛选、清除、`Ctrl+F`）
- 题目页快速提交、上一题/下一题
- 验证码自动识别（自动填入 4 位数字；点图或「换一张」后重新识别）
- 草稿自动保存、刷新后恢复条、`Ctrl+S`、模板、字体、增强编辑区（`Ctrl+Shift+E`）
- 提交修复、页内判题结果面板、彩色徽章、内存/时间
- 报错详情对齐表格、Expected/Yours 对比、得分
- 编译错误详情（`ceinfo.php`）
- 提交频率限制提示（`// expect: RATE`）、验证码错误提示
- 状态页自动刷新（`status.php?pending=1`）
- 防误关闭提示
- 更新检查（把更新源设为 `http://127.0.0.1:8765/update.json`）
- 手动启用（`Alt+Shift+O`）与三个对照组页面（不应启用）

## 代码里的 `// expect:` 约定

测试站的模拟判题根据源代码里的注释标记决定结果（默认 AC）：

```cpp
// expect: WA    // 可选：AC / WA / TLE / MLE / OLE / RE / CE / PE / WAIT / RATE
```

- `AC`：正确（绿色徽章，无错误详情）
- `WA` / `TLE` / `MLE` / `OLE` / `RE` / `PE`：对应结果 + 对应错误表格与得分
- `CE`：编译错误（`ceinfo.php`）
- `WAIT`：一直停留在「运行并评判」，用来观察轮询
- `RATE`：提交接口返回 `0`，触发「提交过于频繁」提示

判题节奏：提交后第 1 次轮询返回「编译中」、第 2 次「运行并评判」、第 3 次给出最终结果（脚本每 2 秒轮询一次，约 4~6 秒出结果）。

## 页面与路由

| 路由 | 说明 |
|---|---|
| `/` → `/problemset.php` | 题目列表（6 道题，支持题单搜索） |
| `/problem.php?cid=1&pid=0..5` | 题目详情（快速提交、上下题） |
| `/submitpage.php?cid=1&pid=0` | 提交页（代码框、语言、验证码、辅助测试按钮） |
| `/vcode.php` | 验证码 PNG（60×24，4 位数字；`?mode=alpha` 为 120×24、8 位字母困难模式）。提交页渲染时请求地址带 `?code=xxxx` 以固定本次答案（供自动化探针稳定拿到验证码，OCR 仍按像素识别）；不带 `code` 参数则随机生成并刷新答案 |
| `/submit.php`（`?ajax`） | 接收提交：成功返回纯数字编号；验证码错返回文字；频繁返回 `0` |
| `/status-ajax.php?solution_id=N` | 轮询结果，返回 `result,memory,time` |
| `/status.php` | 状态页；`?pending=1` 临时加一行「运行并评判」（约 8 秒后变「正确」，用于验证自动刷新自动停止） |
| `/reinfo.php?sid=N`、`/ceinfo.php?sid=N` | 运行错误 / 编译错误详情页（`#errtxt` 内是竖线文本，供美化逻辑解析） |
| `/loginpage.php`、`/login.php` | 登录页（任意用户名可登录） |
| `/ranklist.php`、`/contest.php` | 排名、比赛列表 |
| `/csrf.php` | CSRF token 文本 |
| `/update.json` | 测试用更新清单（版本号 99.0.0，`download` 指向本机脚本副本） |
| `/oj-enhancer.user.js` | 仓库主脚本（供 `?__inject=1` 与测试下载地址使用） |
| `/other/plain.html`、`/other/weak.html`、`/other/source-view.html` | 对照组页面，**不应**启用插件 |
| `/api/vcode-peek`、`/api/config` | 测试辅助接口（查看当前验证码答案、切换验证码校验开关） |
| `/guide.html` | 测试指引页 |

提交页底部还提供两个测试辅助按钮：**查看当前答案**（核对 OCR 是否识别正确）和**切换验证码校验**（关掉后可以故意填错验证码来测试题页的错误提示）。

## 自动化冒烟测试

```bash
python tools/test-site/smoke_test.py
```

脚本会在随机端口启动测试站，用无头 Edge/Chrome 依次打开带 `?__inject=1` 的页面并检查：

- 各页面是否正确注入了对应元素（徽章、搜索框、快速提交、上下题、增强编辑区、自动刷新按钮、错误表格等）；
- 验证码自动识别填入的值是否与服务器当前验证码一致；
- 提交后是否出现页内结果面板，以及非 AC 时错误表格与得分是否展开；
- 三个对照组页面是否保持「零注入」。

常见浏览器会自动探测（Windows 上优先 Edge）；也可以用 `--browser "浏览器路径"` 指定。没找到浏览器时脚本返回退出码 2 并提示跳过。

> 测试站里带了两个仅供自动化使用的探针（`?__probe=vcode` / `__probe=submit` / `__probe=submit_wa`），它们只会在收到对应参数时把结果写回 `<html>` 的属性上供 `--dump-dom` 读取，正常手动测试不会触发。

## 设计说明

- **为什么测试图要读 `oj-enhancer.user.js` 的模板？** 脚本的验证码识别依赖与 `vcode.php` 完全一致的几何参数（槽位、反色、字号位图）。测试站直接解析脚本里的 `VCODE_TEMPLATES` / `VCODE_TEMPLATES_ALPHA` 来画图，既保证测试图能被识别，也保证以后模板更新时测试图自动同步，不会出现「模板改了、测试图过期」。
- **识别依据**：OJ 页面都带 `<link rel="stylesheet" href="/template/bs3/css/style.css">`、页面文件名命中 `HUSTOJ_PAGE_RE`、导航里有多个 HUSTOJ 路由；对照组三页分别验证「零特征」「只有 1 个路由（不够 3 分）」「特征文字只出现在 `<pre>` 里（会被剔除）」。
- **清理痕迹**：脚本数据都在浏览器 `localStorage` 的 `ojEnh_*` 键下，清空方法见指引页。测试站自身不落盘。
