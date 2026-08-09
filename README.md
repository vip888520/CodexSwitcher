# 🦞 CodexSwitcher — Codex CLI 模型提供商切换器

> 一键切换 Codex CLI 所用的大模型提供商，内置 14 个国内外大模型模板，开箱即用。

![Version](https://img.shields.io/badge/version-1.0.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Platform](https://img.shields.io/badge/platform-Windows-0078D6)
![Electron](https://img.shields.io/badge/Electron-31-47848F)

桌面端应用，用于一键切换 Codex CLI（`codex`）所使用的模型提供商。**内置 14 个国内外大模型模板**（DeepSeek、Kimi、智谱 GLM、通义千问、豆包、硅基流动、百度千帆、腾讯混元、MiniMax、阶跃星辰、零一万物、百川、OpenAI、OpenRouter），也支持任意 OpenAI 兼容的自建网关。

## ✨ 功能特性

- **一键切换**：选中提供商 → 填写 API Key → 点「切换到该提供商」，自动改写 `~/.codex/config.toml` 并把 Key 写入 `~/.codex/auth.json`，重启 `codex` 会话即生效
- **内置国内大模型模板**：模型名、Base URL、环境变量名均已预填，只需填 Key
- **连接测试**：直接调用该提供商的 chat/completions 接口验证 Key 和模型是否可用
- **拉取模型列表**：从提供商的 `/models` 接口自动拉取可用模型并填入
- **自动备份**：每次切换前自动备份 `config.toml` / `auth.json`（默认保留 20 份），可随时一键恢复
- **智能合并**：切换时保留你手写的其它配置（如 `temperature`、`[mcp_servers]`、其它提供商小节），只替换模型相关字段
- **Key 加密存储**：API Key 使用系统级加密（Windows DPAPI / macOS Keychain）保存在应用数据目录
- **自定义提供商**：任意 OpenAI 兼容接口（含自建网关、中转站）都能加
- **Codex 环境检测**：自动检测 Codex CLI 是否安装、当前生效的提供商

## 📦 支持的提供商模板

| 提供商 | Base URL | 环境变量 |
|---|---|---|
| DeepSeek | api.deepseek.com | DEEPSEEK_API_KEY |
| Kimi（月之暗面） | api.moonshot.cn/v1 | MOONSHOT_API_KEY |
| 智谱 GLM | open.bigmodel.cn/api/paas/v4 | ZHIPU_API_KEY |
| 通义千问 Qwen | dashscope.aliyuncs.com/compatible-mode/v1 | DASHSCOPE_API_KEY |
| 豆包（火山方舟） | ark.cn-beijing.volces.com/api/v3 | ARK_API_KEY |
| 硅基流动 SiliconFlow | api.siliconflow.cn/v1 | SILICONFLOW_API_KEY |
| 百度千帆 ERNIE | qianfan.baidubce.com/v2 | BAIDU_API_KEY |
| 腾讯混元 Hunyuan | api.hunyuan.cloud.tencent.com/v1 | HUNYUAN_API_KEY |
| MiniMax 海螺 | api.minimax.chat/v1 | MINIMAX_API_KEY |
| 阶跃星辰 StepFun | api.stepfun.com/v1 | STEPFUN_API_KEY |
| 零一万物 Yi | api.lingyiwanwu.com/v1 | LINGYIWANWU_API_KEY |
| 百川智能 Baichuan | api.baichuan-ai.com/v1 | BAICHUAN_API_KEY |
| OpenAI | api.openai.com/v1 | OPENAI_API_KEY |
| OpenRouter 聚合 | openrouter.ai/api/v1 | OPENROUTER_API_KEY |

> 模板中的模型名会随厂商更新，可直接在「模型列表」里编辑，或点「📋 拉取模型列表」自动获取。

## 🖼 截图

> TODO：放一张应用主界面截图（欢迎 PR 补充）。

## 🚀 快速开始

### 方式一：直接下载（推荐）

从 [Releases](../../releases) 下载最新的 `CodexSwitcher-1.0.0.exe` 便携版，双击即用，无需安装。

### 方式二：源码运行

需要 [Node.js](https://nodejs.org) 16+。

```bash
npm install        # 安装依赖
npm start          # 开发模式启动
```

## 📖 使用方法

1. **安装 Codex CLI**（若未安装）：`npm install -g @openai/codex`（详见 https://github.com/openai/codex）
2. 启动应用（开发模式：`npm start`，或直接用打包好的 exe）
3. 左侧选择一个提供商 → 填写 API Key → 「⚡ 测试连接」确认可用
4. 点「✔ 切换到该提供商」
5. 在终端运行 `codex`，即使用所选模型

### ⚠️ 注意事项

- **新版 Codex CLI（0.147+）已移除 `wire_api = "chat"` 支持**，必须使用 `responses` 协议；应用内所有模板默认 `responses`，旧版用户可在「接口类型」里切换回 `chat`
- 切换会改写 `~/.codex/config.toml`（保留你的其它配置）并向 `auth.json` 写入 Key，切换前自动备份，可在「🗂 备份」面板恢复
- 若你的 Codex 配置目录不在默认位置，可在「⚙ 设置」里指定
- Codex CLI 自动检测：依次查找 PATH、官方安装器目录 `%LOCALAPPDATA%\OpenAI\Codex\bin`、npm 全局、`~/.codex/bin`
- 推理类模型（如 deepseek-reasoner / deepseek-v4-pro）请在「推理模型列表」里配置，Codex 会将其用于深度思考场景；注意所选账号必须实际拥有该模型

## 🛠 开发与构建

```bash
npm install        # 安装依赖
npm start          # 开发模式启动
npm run check      # 语法检查
node test/test-logic.js   # 配置生成/合并逻辑测试
npm run dist       # 打包为便携版 exe（release/ 目录）
npm run dist:installer   # 打包为 NSIS 安装包
```

### 目录结构

```
codex-switcher/
├── main.js              # Electron 主进程（IPC、配置读写、备份、Key 加密）
├── preload.js           # 安全的渲染进程桥接（contextBridge）
├── lib/
│   ├── templates.js     # 内置提供商模板
│   ├── codex-config.js  # config.toml 生成/合并/解析
│   └── provider-api.js  # 连接测试与模型列表拉取
├── renderer/            # 界面（原生 HTML/CSS/JS，无外部依赖）
├── scripts/gen-icon.js  # 图标生成脚本（纯 Node）
├── test/                # 单元测试与端到端测试
└── run.bat              # Windows 一键启动脚本（自动安装依赖）
```

### 数据位置

- 应用数据（提供商、Key、备份）：`%APPDATA%\CodexSwitcher\`
- Codex 配置：`~/.codex/config.toml`、`~/.codex/auth.json`

## 💡 常见问题

**Q：为什么切换后 `codex` 还是用旧模型？**
A：Codex CLI 是常驻进程，切换后请退出当前 `codex` 会话重新启动。

**Q：如何加一个模板里没有的提供商？**
A：在应用里「+ 添加提供商」，填写名称、Base URL（OpenAI 兼容）、环境变量名和模型即可；自建网关/中转站同样适用。

**Q：Key 存在哪里？安全吗？**
A：Key 使用系统级加密（Windows DPAPI）存在 `%APPDATA%\CodexSwitcher\providers.json`，同时在切换时写入 `~/.codex/auth.json`（Codex 运行需要明文 Key）。

**Q：切换会不会弄坏我手写的配置？**
A：不会。切换采用智能合并，只替换模型相关字段，`temperature`、`[mcp_servers]` 等你手写的内容都会保留；且每次切换前自动备份，可在「🗂 备份」面板一键恢复。

## 🧱 技术栈

Electron 31 · 原生 HTML/CSS/JS · Node 内置 fetch · **无任何运行时第三方依赖**（devDependencies 仅 Electron 与 electron-builder）。

## 📄 License

[MIT](LICENSE) © 2026 大龙虾
