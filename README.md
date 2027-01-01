# OJ 刷题增强器

一个装在浏览器里的刷题小助手（油猴脚本），给 **HUSTOJ 系在线评测系统（OJ）** 补上很多顺手的功能：写代码不丢草稿、提交不再点不动、交完不用跳走就能看结果和报错、验证码自动填、界面更好用。

不需要改 OJ 服务器，不需要注册账号，装好后打开 OJ 就自动生效。

原版仓库地址：<https://github.com/gitHowToName/oj-enhancer>

---

## 它能帮你做什么

| 功能 | 解决什么问题 |
|---|---|
| **草稿自动保存** | 手滑刷新、关掉标签页、网络断了，代码都还在；支持 `Ctrl+S` 手动保存、一键恢复 |
| **提交失效修复** | 修复某些 OJ 页面「点提交没反应」「提交一次后按钮卡住」的问题 |
| **页内判题结果** | 提交后留在当前页面直接看 AC / WA / TLE 等结果，不用跳到状态页；没过还会自动展开报错详情和得分 |
| **报错表格美化** | 把 OJ 挤成一团的评测详情还原成整齐表格 |
| **验证码自动识别** | 自动填入识别结果（内测功能，准确度较差，仅供体验；提交前请核对一眼） |
| **常用代码模板** | 内置 C / C++ / Python 模板，一键载入（替换当前代码前会先确认） |
| **字体与编辑器** | 调代码字体大小、拖动调整编辑器高度，避免多层滚动相互干扰 |
| **快捷提交与快捷键** | 题目页快速跳到提交页，配合常用快捷键操作 |
| **防误关闭** | 代码没保存就关页面时提醒你 |
| **状态页自动刷新 / 列表搜索** | 看评测进度不用反复手动刷新，题单可快速搜索 |
| **自动更新** | 有新版本会提示，点「立即更新」即可获取新版，不用重装 |

---

## 一分钟安装（Windows 新手推荐）

**准备**：一个受支持的浏览器（推荐 **Microsoft Edge**，也可 Google Chrome 或 Mozilla Firefox）。

1. 下载整个项目文件夹并**解压**（不要只单独取出 `install.bat`）。
2. 双击 `installer/install.bat`。
3. 按中文提示选择浏览器，剩下的它会自动完成：
   - 检测你装了哪些浏览器；
   - 检测有没有装「Tampermonkey（油猴）」扩展，没有就帮你打开官方商店页；
   - 自动用浏览器打开本插件文件，弹出油猴的安装确认。

> **只需要你亲手点两下**：商店里的「获取」和油猴弹出的「安装确认」。浏览器不允许任何程序偷偷装扩展，这两下无法自动化，其余全由安装器代劳，不用复制粘贴代码。

> **关于浏览器**：
> - Windows 下最省心的是 **Microsoft Edge**。
> - 选 **Google Chrome** 时，油猴需从 Google 官方商店获取；如果商店页打开较慢或暂时打不开，可以检查网络是否能正常访问 Google 服务，或换用 Edge / Firefox，效果完全一样。
> - 如果三个浏览器都没检测到，安装器会请你手动填写浏览器主程序路径。不太建议用 360、搜狗等浏览器，它们对油猴扩展的支持通常不完善。
> - 若想自己手动安装：先在浏览器装好 Tampermonkey，再把 `oj-enhancer.user.js` 拖进浏览器窗口，点「安装」即可。

---

## 装好后怎么确认 / 怎么用

- **确认装好了**：打开你的 OJ，顶栏右侧会出现插件的 **盾牌图标 +「OJ 刷题增强器 + 版本印章」**；首次使用还会弹出一次功能介绍。点顶栏图标可随时再看介绍。
- **首页、榜单、登录页等所有页面都能用**：只要识别过一次是本 OJ，之后这个站点的所有页面都会自动启用，不需要每页手动开关。
- **万一某个页面没识别出来**：在该页面按 `Alt+Shift+O` 即可手动启用，并记住这个站点，以后不会再漏。
- **检查更新**：按 `Ctrl+Shift+U`，或点顶栏图标打开介绍弹窗后点「检查更新」。结果会直接显示在弹窗里；有新版本点「立即更新」即可。
- **验证码**：默认自动填入概率最高的识别结果，但它是内测功能，**准确度较差，仅供体验，提交前请核对一眼**；识别失败会提示手动输入，不会覆盖你已经填好的内容。

---

## 常见问题

**Q：双击安装器后中文显示乱码？**
A：安装器已按中文 Windows 命令行环境做好编码处理，正常不会出现乱码。若你改动过 `install.bat`，请保持 **GBK 编码 + CRLF 换行**，不要另存为 UTF-8。

**Q：双击 `installer/install.bat` 没反应、一闪而过，或提示找不到脚本？**
A：v5.14 已修复一个常见原因：**项目路径里带括号或 `&`** 时（例如浏览器重复下载生成的 `oj-enhancer-main (1)` 目录、解压到 `Program Files (x86)` 下等），旧版安装器会因为批处理的解析规则出错而直接退出或找不到脚本。更新到 v5.14（或更新安装器文件）后重试即可，现在路径含空格、中文、括号、`&`、`!`、`%`、`^` 都能正常安装。
另外注意两点：① 请先在资源管理器里把压缩包**完整解压**再双击运行，不要在压缩软件的预览窗口里直接双击 `install.bat`（那样只会临时解出这一个文件，旁边没有 `oj-enhancer.user.js`，会提示找不到脚本）；② 如果 Windows 弹出「打开文件 - 安全警告」或 SmartScreen 拦截，需要先点「运行」/「仍要运行」。

**Q：在别的学校的 OJ 上能用吗？**
A：本插件面向 HUSTOJ 系 OJ，不绑定固定网址。页面结构相似的站点大多可用；草稿、模板、提交修复等通用功能适配度较高，验证码识别则是按特定渲染参数标定的，换站点可能识别不准，此时会安全降级为手动输入，不影响其它功能。

**Q：自动更新提示「检查更新失败」？**
A：默认更新源是官方 GitHub 仓库，若当前网络无法直连 `raw.githubusercontent.com`，脚本会自动回退到 GitHub 官方 API 与同一官方仓库的 jsDelivr 镜像（`cdn.jsdelivr.net` 等）；全部失败才提示错误。请先确认网络是否可用，稍后按 `Ctrl+Shift+U` 重试；也可在介绍弹窗左下角点小字「设置更新源」填写自己的 `update.json` 地址，留空确定可恢复默认官方源。

**Q：在 GitHub 等代码网站也弹出了插件提示？**
A：v5.8 之前，源码页面里出现 HUSTOJ 特征文字可能被误判为本 OJ；v5.8 起已排除常见代码托管与脚本分发站点，升级后刷新页面即可，不影响 OJ 上的正常使用。

**Q：会不会上传我的代码或题目？**
A：不会。脚本只在浏览器本地运行，数据保存在本地存储中；联网仅用于检查更新（读取一个版本信息文件），不上传代码、题目或账号信息。

---

## 给开发者 / 二次修改者

项目文件很简单：

```
OJ-Enhancer/
├── oj-enhancer.user.js          # 主脚本（油猴加载的就是它）
├── update-check.user.js         # 轻量版本元数据，供油猴日常更新检查（仅几百字节）
├── update.json                  # 版本清单，供脚本内置检查读取
├── installer/install.bat        # Windows 一键安装器（GBK 编码）
├── tools/
│   ├── test-site/               # 本地测试站（迷你 HUSTOJ）+ 无头浏览器冒烟测试
│   └── test_update_fallback.js  # 更新源回退与下载地址映射的单元测试（node）
├── LICENSE                      # GPL-3.0 许可证
└── README.md                    # 本说明
```

**自动更新怎么工作**：油猴按脚本头部的 `@updateURL` 定期检查版本，该地址指向轻量的 `update-check.user.js`（只含版本号和安装地址），所以**日常检查不会下载整份脚本**；只有你确认更新时，油猴才会按 `@downloadURL` 下载完整脚本并弹出安装确认。脚本内另外每 12 小时读取一次 `update.json` 做补充检查，同样只拉取几百字节。

**默认更新源固定为官方 GitHub 仓库**：`https://raw.githubusercontent.com/gitHowToName/oj-enhancer/main/update.json`（推送新版本后立即可见）。由于部分网络（如国内）无法直连 GitHub raw，内置检查会按顺序自动回退，全部指向**同一官方仓库**：

1. GitHub 官方 API：`https://api.github.com/repos/gitHowToName/oj-enhancer/contents/update.json?ref=main`（实时内容、不受 CDN 缓存影响；返回的 base64 内容由脚本解码）；
2. jsDelivr 镜像：`cdn.jsdelivr.net` / `fastly.jsdelivr.net` / `gcore.jsdelivr.net` / `testingcf.jsdelivr.net` 的 `/gh/gitHowToName/oj-enhancer@main/`（分支缓存最长约 12 小时）。

若清单经 API 或镜像取得，点「立即更新」时下载地址（清单里的 `download` 仍是官方 raw 地址）会自动映射到可用通道（API 通道映射到 `cdn.jsdelivr.net`，镜像通道用同一镜像域名），避免又跳到不可达的 GitHub raw。所有请求每源 6 秒超时，依次尝试直到成功。

如果要换成自己的仓库，把 `oj-enhancer.user.js`（`@updateURL`、`@downloadURL` + `UPDATE_MANIFEST_URL` + `OFFICIAL_MIRRORS`）、`update-check.user.js`（`@downloadURL`、`@updateURL`）和 `update.json`（`download`）里的 `gitHowToName/oj-enhancer` 替换为你的用户名/仓库名，再推到公开仓库即可。临时测试也可以在浏览器控制台执行：

```js
localStorage.setItem('ojEnh_updateUrl', JSON.stringify('https://raw.githubusercontent.com/你的用户名/你的仓库/main/update.json'));
localStorage.setItem('ojEnh_updateUrlConfirmed', JSON.stringify('https://raw.githubusercontent.com/你的用户名/你的仓库/main/update.json'));
```

> 自定义更新源只请求该地址本身（不回退官方镜像）；清空（留空确定）即恢复默认官方源。为防同源脚本借本插件弹窗引导安装第三方脚本，非官方更新源会要求二次确认并显示来源主机，且更新卡片中标注非官方来源；控制台临时测试需同时写入上面两个键，或按 `Ctrl+Shift+U` 后走界面确认。

维护者可用 `node tools/test_update_fallback.js` 验证镜像回退与下载地址映射逻辑（纯本地模拟，不联网）。

**本地测试站（不用真实 OJ 也能测全部功能）**：`tools/test-site/` 是一个只用 Python 标准库写的迷你 HUSTOJ，页面文件名、DOM 结构、验证码图像几何都与真实系统对齐；数据只在内存里，不写磁盘、不联网。

- **Windows 一键启动**：双击 `tools/test-site/start-test-site.bat`，自动找 Python、自动开浏览器（端口 8765 被占用会自动顺延到下一个可用端口并提示实际地址）；保持窗口打开，`Ctrl+C` 或关窗口即停止。
- 其他系统 / 手动启动：在项目根目录执行 `python tools/test-site/serve.py`，然后打开 `http://127.0.0.1:8765/guide.html`。
- 测试站自带烧瓶图标（`tools/test-site/icon.svg`）与 favicon；提交页底部可在普通（4 位数字）与困难（8 位字母）验证码之间一键切换，方便测试字母模板识别。

- 已装油猴：直接打开页面即可；没装油猴：任意页面加 `?__inject=1` 会把当前仓库里的脚本作为普通脚本注入，例如 `http://127.0.0.1:8765/problemset.php?__inject=1`。
- 在源代码里写 `// expect: WA`（可选 `AC/TLE/MLE/OLE/RE/CE/PE/WAIT/RATE`）即可指定模拟的评测结果，用来测结果面板、错误表格与得分、编译错误和频率限制提示。
- 三个对照组页面（`/other/plain.html`、`/other/weak.html`、`/other/source-view.html`）用来验证不会被误判为 OJ。
- 更新提示界面可用测试站自带的 `http://127.0.0.1:8765/update.json`（版本 99.0.0）验证。
- 自动化验证：`python tools/test-site/smoke_test.py`（无头 Edge/Chrome，18 项端到端断言，含验证码识别、提交判题与错误表格美化流程）。详见 `tools/test-site/README.md`。

> 更新源地址以及 `update.json` 里的 `download` 下载地址只接受 `https://`（本机调试可用 `http://localhost` 或 `http://127.0.0.1`）；其他协议或格式不正确的地址会被直接忽略，不会发起请求或打开链接。

**发版注意**：只要改了脚本、安装器或文案，就**必须同步递增** `oj-enhancer.user.js` 的 `@version` 与 `SCRIPT_VERSION`、`update-check.user.js` 的 `@version`、以及 `update.json` 的 `version`，否则已安装的用户收不到更新。

### 二次修改与署名说明

我们允许并鼓励大家基于本项目做二次修改，也希望大家一起维护清晰的出处，方便使用者分辨版本、找到原版与后续更新：

- **原版与衍生版本的区分**：标注「通用测试版」的是原版插件；其它名称或版本均为二次修改版本，由各自的修改者维护与负责。
- **保留原仓库地址**：二次修改并分发时，请保留原版仓库地址 `https://github.com/gitHowToName/oj-enhancer`（脚本介绍页会自动显示该地址，请不要改写或移除）。
- **修改版本名**：请把脚本中的 `BUILD_LABEL` 从「通用测试版」改为你自己的版本名（例如「XX 改版」「某校定制版」），避免与原版混淆。顶栏印章与介绍弹窗都会自动引用这一处常量，只需改这一处。
- **更新与许可**：发布自己的版本时，请同步递增 `oj-enhancer.user.js` 的 `@version` 与 `SCRIPT_VERSION`、`update-check.user.js` 的 `@version` 以及 `update.json` 的 `version`，并按上面的说明配置自己的更新源；分发时请一并保留 `LICENSE` 与版权声明（GPL-3.0）。

以上约定与 GPL-3.0 许可不冲突。若只是自己本地使用，不必改动这些标识。

**开源协议**：GPL-3.0（见 [LICENSE](./LICENSE)）。

**免责声明**：本脚本仅供学习与技术交流使用。验证码识别属于内测功能，准确度较差，仅供体验，请遵守所在平台的使用规定，勿用于高频或自动化刷题。
