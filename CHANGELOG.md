# Changelog

本项目所有重要变更都会记录在此文件中。

格式基于 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.0.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [1.0.0] - 2026-08-09

### 新增

- 首个正式版本 🎉
- 内置 14 个国内外大模型提供商模板（DeepSeek / Kimi / 智谱 GLM / 通义千问 / 豆包 / 硅基流动 / 百度千帆 / 腾讯混元 / MiniMax / 阶跃星辰 / 零一万物 / 百川 / OpenAI / OpenRouter）
- 一键切换 Codex CLI 模型提供商，自动改写 `config.toml` 与 `auth.json`
- 连接测试与模型列表拉取（`/models` 接口）
- 切换前自动备份（默认保留 20 份），支持一键恢复
- 智能合并手写配置，只替换模型相关字段
- API Key 系统级加密存储（Windows DPAPI / macOS Keychain）
- 自定义 OpenAI 兼容提供商
- Codex CLI 环境自动检测（PATH / 官方安装器 / npm 全局 / ~/.codex/bin）
- 自定义 Codex 配置目录
