# 信奥讲解视频工坊

输入一道信奥题和答案代码，自动生成带配音的动画讲解视频。现在是独立的桌面客户端（Electron），无需安装 Node、Chrome 或 ffmpeg，也不需要打开浏览器。

## 一、下载与安装

| 平台 | 安装包 |
| --- | --- |
| macOS（Apple Silicon，macOS 13 及以上） | `OIVideoStudio-v0.3.0-macos-arm64.dmg` |
| Windows（64 位，Windows 10/11） | `OIVideoStudio-v0.3.0-windows-x64-setup.exe` |

- macOS：打开 dmg，把「OIVideoStudio」拖进「应用程序」。应用没有 Apple 公证，第一次打开如果提示“无法验证开发者”，请右键点应用 →「打开」，或在「系统设置 → 隐私与安全性」里选「仍要打开」。
- Windows：运行 setup.exe。没有代码签名，SmartScreen 可能提示“未知发布者”，点「更多信息」→「仍要运行」。
- 也可以下载 `.zip` 版本，解压后直接运行，不需要安装。

## 二、使用

1. 点右上角「AI 模型配置」：选择模型服务，填写 API Key 和模型名称，点「测试连接」，再「保存并使用」。
2. 提供题目（粘贴文字、上传截图、填写链接，可以同时提供），在右侧粘贴答案代码。
3. 选择讲解角色（可以上传自己的图片）、配音、学生年龄、时长和场景。
4. 点「生成讲解视频」。完成后可以在线观看，下载视频、字幕和分镜。
5. 需要分享视频时，点「上传到 NOS 获取分享链接」（只在有道内网可用，只在点击时上传）。

不想先配置模型，可以点「不配置模型，先用示例试一试」，它使用内置的《排队接水》分镜，不调用 AI。

生成视频需要联网：配音使用微软在线语音服务（Edge TTS）。

## 三、数据保存在哪里

| 平台 | 目录 |
| --- | --- |
| macOS | `~/Library/Application Support/OIVideoStudio` |
| Windows | `%APPDATA%\OIVideoStudio` |

- `config.json`：模型配置和 API Key（明文保存，注意不要外传）。
- `jobs/`：生成的视频、字幕、分镜。
- `characters/`：上传的角色图片。
- `.browser/`：客户端内置浏览器的缓存，可以安全删除。

从 v0.2.x 升级时数据目录不变，历史视频和配置会直接沿用。

## 工作原理

1. AI 模型根据题目和代码写出“分镜 JSON”：每句旁白，以及这句话播放时画面上的动作。
2. Edge TTS 给每句旁白配音，按真实音频时长生成时间轴和字幕。
3. 客户端内置的 Chromium 加载播放器（`player/`），逐帧绘制并截图。
4. ffmpeg 把画面和配音合成 MP4。

画面由固定的控件组成：数组 / 队列 / 栈、网格（迷宫、二维表）、图 / 树、变量、代码编辑器、输入输出、文字。AI 只决定“放哪些控件、每句话做什么动作”，不直接写画面代码。

## 目录

| 路径 | 内容 |
| --- | --- |
| `main.js` | Electron 主进程：启动本地服务、窗口、菜单、下载 |
| `server.js` | 本地 API 服务和页面静态文件 |
| `lib/llm.js` | 模型服务预置和调用 |
| `lib/storyboard.js` | 给模型的提示词、分镜校验 |
| `lib/pipeline.js` | 任务流水线（分镜 → 配音 → 渲染 → 合成） |
| `lib/voice.js` | 配音、时间轴、字幕 |
| `lib/render-electron.js` | 用内置 Chromium 逐帧渲染 |
| `lib/page-fetch.js` | 用内置 Chromium 读取题目网页 |
| `lib/nos.js` | 上传视频到有道 NOS |
| `player/` | 动画播放器和各种控件 |
| `public/` | 客户端界面（液态玻璃主题） |
| `builtin/` | 内置角色和示例 |
| `scripts/electron-selftest.js` | 客户端自检（渲染、抓题、ffmpeg、API） |

## 开发

需要 Node.js 20 以上（开发时用 ffmpeg，可从 PATH 或 `OIVS_FFMPEG` 获取）。

```bash
npm ci
npm start          # 启动客户端
npm run dev        # 启动客户端并打开开发者工具
npm run selftest   # 命令行自检：ffmpeg、分镜、API
npm run selftest:app  # 客户端自检：真实渲染 10 帧、抓题、API
npm run server     # 只启动本地 API（调试用，渲染/抓题需要客户端）
```

打包：

```bash
OIVS_FFMPEG_MAC=/path/to/ffmpeg OIVS_FFMPEG_WIN=/path/to/ffmpeg.exe npm run vendor
npm run pack:mac   # macOS arm64 dmg + zip
npm run pack:win   # Windows x64 nsis + zip（Linux/mac 交叉构建需要 Wine）
```

Windows 包也可以交给 GitHub Actions 构建：把 `desktop/ci/build-windows.yml` 复制到 `.github/workflows/build-desktop.yml`（需要带 `workflow` 权限的令牌）后手动触发，即可在 Windows 实机上产出安装包。

常用环境变量（开发 / 排障）：

| 变量 | 作用 |
| --- | --- |
| `OIVS_DATA_DIR` | 覆盖数据目录 |
| `OIVS_FFMPEG` | 指定 ffmpeg 可执行文件 |
| `OIVS_RENDER_WORKERS` | 渲染窗口数量，默认 `min(6, CPU-2)` |
| `OIVS_RENDER_VISIBLE=1` | 渲染窗口改为移出屏幕显示（排查隐藏窗口截帧问题） |
| `OIVS_DISABLE_GPU=1` | 关闭硬件加速 |

## 注意

- API Key 以明文保存在数据目录的 `config.json` 中。
- 演示数据的每一步数值由 AI 手算，可能出错。发现问题可以在结果页修改分镜后重新生成。
- 上传到 NOS 的视频，拿到链接的人都能观看，文件会一直保留，客户端里无法删除。
- macOS 包是 Ad-hoc 签名、未公证；Windows 包未签名。内部分发没有问题，对外分发如有需要请补充证书。
