# 信奥讲解视频工坊

输入一道信奥题和答案代码，自动生成带配音的动画讲解视频。现在是独立的桌面客户端（Electron），无需安装 Node、Chrome 或 ffmpeg，也不需要打开浏览器。

## 一、下载与安装

此处列出的是原版安装包。要使用本分支的随题角色和卡通算法镜头，请按下方「开发」从源码运行，或使用由本分支构建的客户端。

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

默认选择「卡通算法课堂」「按题生成」、童声和约 2 分钟。点「试做示例 · 饼干装袋」可直接生成《饼干店的打包挑战》。选其他场景时，示例为《排队接水》。内置示例使用固定脚本，不调用大语言模型；配音仍需联网，示例时长不随时长下拉框变化。

### 随题角色

选「按题生成」后，模型在同一份分镜的 `hero` 中设计原创人物。客户端本地绘制外形、服饰、配件和表情，口型跟随声音，无需额外的图像接口。模型漏填时，由程序根据题面、标题和算法补足。例如，果园题可由管理员讲解，迷宫题可由带指南针的探险家讲解。仍可指定小 Q、机器人或上传自己的图片。

重绘会沿用分镜中的角色。也可以编辑 `hero`，例如：

```json
{"name":"星仔","role":"星际领航员","kind":"robot","hat":"helmet","prop":"star","color":"#286F9F","accent":"#FFE283","badge":"星"}
```

不限于预设角色名单。`kind:"custom"` 时，`art` 用本地圆形与多边形绘制原创头部轮廓，客户端补上表情；也可以给其他造型设计胸章或手持道具。使用局部坐标 -50 至 50、最多 16 个图形和 `#RRGGBB` 色值，不接受网络图片或脚本。完整参数和回退规则见 `lib/cast.js`。

### 卡通算法课堂

粘贴题面、样例和答案代码，选择学生年龄、模型和时长，再点「生成讲解视频」。模型写每句旁白、选择镜头、提供题目数据。客户端统一绘制角色、字幕和教学动作，使用配音实际时长；换模型无需另写绘图程序。画面风格可以复用，但类比、解法和样例的选择仍取决于模型。用纯文字模型时请粘贴题面文字。

卡通分镜顶层为 `theme: "classroom"`。每个场景的 `steps` 每句包含 `say` 和 `view`，可以加 `tts` 指定读法、`label` 指定板书。内置样本见 `builtin/classroom_storyboard.json`。卡通镜头不执行模型提供的脚本。

| 镜头 | 数据与行为 |
| --- | --- |
| `ask` / `recap` | 角色提问；总结使用 1 至 3 条 `points` |
| `group` / `pairs` | `values` 和可选 `unit` 演示分袋；`number` 计算因数对 |
| `cards` / `sort` | `values` 最多 8 项；`focus` 从 0 开始；升序排序保留原编号 |
| `range` | 已升序的 `values` 和 `low`、`high`，二分后退一格并查左界；不存在输出 -1 |
| `grid` | `rows` 配合从 1 开始、上下左右相邻的 `path`，`#` 为墙 |
| `code` | `lines: [起, 止]` 显示输入代码中连续 1 至 4 行，行号从 1 开始 |
| `twoPointers` | 非降序 `values` 两数和等于 `target`，演示左右指针排除、相遇与无解 |
| `prefix` | `values` 与从 1 开始的闭区间 `left`、`right`，展示前缀累加与区间相减 |
| `recursion` | 递归求 1 到 `n` 的和，演示函数调用和逐层返回 |
| `dp` | 每次走 1 或 2 阶，演示到第 `n` 阶的走法数和状态转移 |
| `dfs` / `bfs` | `n`、无向 `edges`、起点 `start`；按编号升序展示栈与回溯，或队列与距离层次 |
| `binaryTree` | 层序槽位 `nodes`（空槽用 `null`），`order` 取 `pre`、`in`、`post` |
| `unionFind` | `n` 个点，按 `unions` 依次合并，`query` 检查两点是否连通 |

以上八类镜头是具体的小规模演示，不是通用代码执行器。模型只填输入，本地重新计算轨迹，重绘时也不采用分镜里旧的计算结果。数组最多 8 项，图和树最多 7 个点或槽位。完整示例、下标及取值上限见 `lib/sequence-views.js` 和 `lib/graph-views.js`。其他递归和动态规划题可用普通卡片、网格或代码镜头解释。

模型分镜格式不对、动作参数不合法或回复为空时，程序最多再请求一次。编辑已有分镜重绘不再调用大语言模型，仍需在线配音。不要互换两种分镜的 `theme`；原版控件和卡通镜头结构不同。数值结果由程序从镜头参数计算，不能替代核对题目数据和旁白；请在上课前预览。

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

原版场景支持数组 / 队列 / 栈、网格（迷宫、二维表）、图 / 树、变量、代码编辑器、输入输出、文字。需要图、树或完整代码演示时可选原版场景。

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
npm run selftest:app  # 客户端自检：原版、卡通角色和八类算法镜头、抓题、API
npm test              # 离线验证算法、角色、分镜和 API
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
