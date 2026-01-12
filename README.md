# Skills 安装助手

一款帮助用户快速安装 [Claude Code](https://docs.anthropic.com/en/docs/claude-code) 并管理技能包（Skills）的桌面应用程序。

![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-blue)
![License](https://img.shields.io/badge/license-MIT-green)

## ✨ 功能特性

- **一键安装 Claude Code**：自动检测环境、安装依赖、配置 npm，适配国内网络环境
- **模型配置**：支持配置 API Key、自定义模型端点、选择模型提供商
- **技能管理**：
  - 从文件夹或 ZIP 包导入技能
  - 选择安装到项目级或全局技能目录
  - 查看安装历史记录
  - 管理全局技能

## 📦 下载安装

前往 [Releases](https://github.com/comeonzhj/easy-skills/releases) 页面下载对应平台的安装包：

| 平台 | 文件 |
|-----|------|
| macOS (Apple Silicon) | `Skills 安装助手-x.x.x-arm64.dmg` |
| macOS (Intel) | `Skills 安装助手-x.x.x.dmg` |
| Windows | `Skills 安装助手 Setup x.x.x.exe` |
| Linux | `Skills 安装助手-x.x.x.AppImage` |

> **macOS 用户注意**：首次打开可能会提示"无法验证开发者"，请右键点击应用 → 打开 → 再次点击"打开"即可。

## 🛠️ 开发指南

### 环境要求

- Node.js >= 18
- npm >= 9

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
npm run dev
```

### 构建应用

```bash
# 构建所有平台
npm run build:all

# 仅构建 macOS
npm run build:mac

# 仅构建 Windows
npm run build:win

# 仅构建 Linux
npm run build:linux
```

构建产物位于 `release/` 目录。

## ⚙️ 可选配置

### 翻译功能

应用支持将英文技能描述自动翻译为中文（使用智谱 AI API）。此功能为**可选**，不配置时将显示原文。

如需启用，请在项目根目录创建 `.env` 文件：

```env
VITE_TRANSLATE_API_KEY=你的智谱AI_API_Key
```

获取 API Key：[智谱 AI 开放平台](https://open.bigmodel.cn/)

## 📁 项目结构

```
easy-skills/
├── electron/           # Electron 主进程代码
│   ├── main/          # 主进程入口
│   └── preload/       # 预加载脚本
├── src/               # 渲染进程代码 (React)
│   ├── components/    # UI 组件
│   ├── services/      # 业务逻辑服务
│   ├── hooks/         # React Hooks
│   ├── lib/           # 工具函数
│   ├── styles/        # 样式文件
│   └── types/         # TypeScript 类型定义
├── public/            # 静态资源
└── build/             # 构建配置
```

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📄 许可证

[MIT License](LICENSE)

## 🙏 致谢

- [Anthropic Claude Code](https://docs.anthropic.com/en/docs/claude-code)
- [Electron](https://www.electronjs.org/)
- [React](https://react.dev/)
- [Vite](https://vitejs.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- [shadcn/ui](https://ui.shadcn.com/)
