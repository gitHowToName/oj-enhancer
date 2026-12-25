# OJ 刷题增强器

一个面向 HUSTOJ 系在线评测系统的油猴脚本，提供草稿保存、代码模板、字体调节、快捷键、防误关闭、提交修复、页内判题结果、错误信息表格美化、验证码识别、可拖拽编辑器、顶栏徽章、自动更新等功能。

**开源协议**：GPL-3.0（见 [LICENSE](./LICENSE)），并附加下文的「二次修改版本名约定」。

## 目录结构

```
OJ-Enhancer/
├── oj-enhancer.user.js      # 主脚本（v5.2，通用测试版）
├── update.json              # 自动更新版本清单
├── LICENSE                  # GPL-3.0 许可证全文
├── README.md                # 本说明
└── installer/
    └── install.bat          # Windows 傻瓜式一键安装器
```

## 傻瓜式安装（Windows，推荐给新手）

1. 下载整个项目文件夹并解压（不要只单独拿 `install.bat`）。
2. 双击运行 `installer/install.bat`。
3. 脚本会自动：
   - 定位本目录下的 `oj-enhancer.user.js`；
   - 检测已安装的 Microsoft Edge / Google Chrome / Mozilla Firefox（多个时让你选一个）；
   - 检测是否已安装 Tampermonkey（油猴），未安装则打开对应官方商店页；
   - 自动用浏览器打开本地脚本文件，由油猴弹出安装确认。

> **说明**：浏览器出于安全策略，禁止任何程序静默安装扩展，因此「点击商店的获取」和「点击油猴的安装确认」这两下必须由本人点一次，无法全自动绕过。其余检测、打开、导入步骤均由安装器自动完成，不需要手动复制粘贴代码。

> **温和提示**：选择 Google Chrome 时，油猴需从 Google 官方商店获取；若商店页打开缓慢或失败，可检查网络是否能访问 Google 服务，或改用 Edge / Firefox，效果完全一样。若三个浏览器都未检测到，安装器会请你手动输入浏览器可执行文件的完整路径；不太建议用 360、搜狗等浏览器，它们对油猴扩展的支持通常不完善，Windows 下优先推荐 Microsoft Edge。

> **编码说明**：`install.bat` 全程使用中文提示，文件以 **GBK 编码 + CRLF 换行**保存，并在开头执行 `chcp 936`，可避免 Windows 命令行下的中文乱码。若需编辑它，请保持 GBK 编码，不要另存为 UTF-8（UTF-8 编码的批处理在经典 cmd 中会导致中文解析错乱）。

手动安装也可以：先在浏览器装好 Tampermonkey，再把 `oj-enhancer.user.js` 拖进浏览器窗口，点击安装。

## 自动更新

脚本内置两套更新机制：

1. **油猴原生更新**：脚本头部已声明 `@version`、`@updateURL`、`@downloadURL`，开启油猴自动更新后即可按版本自动提示升级。
2. **脚本内检查**：每 12 小时读取一次 `update.json`，发现新版本会在右上角弹出提示横幅，点击「立即更新」即可；也可在 OJ 页面按 `Ctrl+Shift+U`，或在介绍弹窗里点「检查更新」。

> 默认更新源已绑定 GitHub 仓库 `gitHowToName/oj-enhancer` 的 `main` 分支（GitHub 原生 raw 地址）。需先把本目录推送到该公开仓库，自动更新才会生效；若使用别的仓库名，请按下方说明替换。也可点击介绍弹窗底部的小字「设置更新源」临时自定义地址。

### 发布新版本（维护者）

> **重要**：只要修改了脚本、安装器或说明文案，就**必须递增版本号**并同步 `update.json`，否则已安装的用户不会收到自动更新（油猴原生更新按 `@version` 比较，脚本内检查按 `update.json` 的 `version` 比较）。

1. 递增 `oj-enhancer.user.js` 头部 `@version` 与脚本内 `SCRIPT_VERSION`（两者保持一致）。
2. 同步更新 `update.json` 中的 `version`、`date`、`notes`（`version` 必须与 `@version` 一致）。
3. 把改动推送到仓库 `main` 分支即可，无需重新安装脚本。

### 部署 / 更换 GitHub 仓库

默认更新地址集中在 4 处，全部指向 `https://raw.githubusercontent.com/gitHowToName/oj-enhancer/main/`：
- `oj-enhancer.user.js` 头部 `@updateURL`、`@downloadURL`
- `oj-enhancer.user.js` 内 `UPDATE_MANIFEST_URL`
- `update.json` 内 `download`

把其中的 `gitHowToName/oj-enhancer` 整体替换为你的 GitHub 用户名与仓库名，然后创建同名公开仓库并推送：

```bash
git init
git add .
git commit -m "Initial release of OJ Enhancer v5.1"
git branch -M main
git remote add origin https://github.com/gitHowToName/oj-enhancer.git
git push -u origin main
```

临时覆盖检查地址（无需改代码）：在 OJ 页面控制台执行
```js
localStorage.setItem('ojEnh_updateUrl', 'https://raw.githubusercontent.com/你的用户名/你的仓库/main/update.json');
```

## 兼容性

- **入口**：`@match http://*/*` 与 `https://*/*`，不绑定特定域名；通过 `isHustoj()` 特征探测，仅在运行 HUSTOJ 的页面启动，其它网站静默退出。
- **路径**：按文件名匹配路由并计算站点根目录 `BASE`，兼容部署在 `/oj/` 等子目录的站点。
- **编辑器**：Ace → CodeMirror → 原生 textarea 三级适配。
- **请求**：原生 `fetch` + `FormData`，不依赖页面 jQuery；异常时降级为原生整页提交。
- **验证码**：内置 4 位数字与 8 位字母的精确反色模板（内测功能，准确度有限）。其它站点若字体或渲染方式不同，识别会安全降级并提示手动输入，不会覆盖已填内容。

## 二次修改约定（必须遵守）

> 任何对本插件的二次修改、衍生发布或重新分发，**必须把脚本中 `BUILD_LABEL` 常量的值从「通用测试版」改为对应二次修改的版本名**（例如「XX 改版」「v5.0-fork」「某校定制版」），**不得保留「通用测试版」字样**。

- 顶栏版本印章与介绍弹窗的版本行均自动引用 `BUILD_LABEL`，只需改这一处即可全局生效。
- 该约定与 GPL-3.0 许可并不冲突，属于对衍生版本标识的额外要求；分发时请同时保留 LICENSE 与版权声明。
- 建议在版本名中体现来源与修改者，方便用户区分官方版与衍生版。

## 隐私

脚本不含 `@namespace`，`@author` 为中性名称，不含任何姓名、学号、IP 或学校标识；`@grant none`，仅在浏览器本地与 OJ 同源页面运行，不向第三方上传代码或题目数据（自动更新检查仅请求 `update.json`）。

## 免责声明

本脚本仅供学习与技术交流使用。验证码识别属于内测功能，准确度有限，请遵守所在平台的使用规定，勿用于高频或自动化刷题。
