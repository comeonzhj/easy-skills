import type { InstallStep, ModelConfig, DetectionResult } from '@/types'

// 预设模型提供商配置
export const MODEL_PROVIDERS = [
  {
    id: 'moonshot',
    name: 'Moonshot AI (Kimi)',
    baseUrl: 'https://api.moonshot.cn/anthropic',
    defaultModel: 'kimi-k2-thinking-turbo',
    models: ['kimi-k2-thinking-turbo', 'kimi-k2-0711', 'moonshot-v1-8k'],
    description: '月之暗面 - 国内高速访问'
  },
  {
    id: 'anthropic',
    name: 'Anthropic (官方)',
    baseUrl: 'https://api.anthropic.com',
    defaultModel: 'claude-sonnet-4-20250514',
    models: ['claude-sonnet-4-20250514', 'claude-3-5-sonnet-20241022', 'claude-3-haiku-20240307'],
    description: 'Anthropic 官方 API'
  },
  {
    id: 'custom',
    name: '自定义',
    baseUrl: '',
    defaultModel: '',
    models: [],
    description: '自定义 API 配置'
  }
]

// 检测系统环境
export async function detectEnvironment(): Promise<DetectionResult> {
  const nodejs = await window.electronAPI.checkNodejsInstalled()
  const fnm = await window.electronAPI.checkFnmInstalled()
  const claudeCode = await window.electronAPI.checkClaudeCodeInstalled()

  return { nodejs, fnm, claudeCode }
}

// 获取安装步骤 (macOS/Linux) - 根据是否已有 Node.js 动态生成
export function getInstallStepsMac(hasNodejs: boolean): InstallStep[] {
  const steps: InstallStep[] = []
  
  if (!hasNodejs) {
    steps.push({
      id: 'install-node',
      title: '安装 Node.js',
      description: '从 npmmirror 国内镜像下载并安装 Node.js...',
      status: 'pending'
    })
  }
  
  steps.push(
    {
      id: 'setup-npm-prefix',
      title: '配置 npm 安装路径',
      description: '设置用户级全局安装目录，避免权限问题...',
      status: 'pending'
    },
    {
      id: 'install-claude-code',
      title: '安装 Claude Code',
      description: '使用 npm 从国内镜像安装 claude-code...',
      status: 'pending'
    },
    {
      id: 'init-config',
      title: '初始化配置',
      description: '创建 Claude Code 配置文件...',
      status: 'pending'
    }
  )
  
  return steps
}

// 获取安装步骤 (Windows) - 根据是否已有 Node.js 动态生成
export function getInstallStepsWindows(hasNodejs: boolean): InstallStep[] {
  const steps: InstallStep[] = []
  
  if (!hasNodejs) {
    steps.push({
      id: 'install-node',
      title: '安装 Node.js',
      description: '使用 winget 安装 Node.js...',
      status: 'pending'
    })
  }
  
  steps.push(
    {
      id: 'set-execution-policy',
      title: '设置执行策略',
      description: '配置 PowerShell 执行策略...',
      status: 'pending'
    },
    {
      id: 'setup-npm-prefix',
      title: '配置 npm 安装路径',
      description: '设置用户级全局安装目录...',
      status: 'pending'
    },
    {
      id: 'install-claude-code',
      title: '安装 Claude Code',
      description: '使用 npm 从国内镜像安装 claude-code...',
      status: 'pending'
    },
    {
      id: 'init-config',
      title: '初始化配置',
      description: '创建 Claude Code 配置文件...',
      status: 'pending'
    }
  )
  
  return steps
}

// macOS/Linux 安装命令 - 不依赖 fnm，使用更稳妥的方式
export const MAC_LINUX_COMMANDS: Record<string, string> = {
  // 检测并安装 Node.js（如果用户没有）
  // 这里提供一个下载脚本，优先使用 Homebrew，否则引导手动下载
  'install-node': `
# 检查是否已有 Node.js
if command -v node &> /dev/null; then
    NODE_VERSION=$(node --version)
    echo "✓ Node.js 已安装: $NODE_VERSION"
    exit 0
fi

# 检查是否有 Homebrew
if command -v brew &> /dev/null; then
    echo "使用 Homebrew 安装 Node.js..."
    brew install node
    exit $?
fi

# 没有 Homebrew，尝试使用 n (Node.js 版本管理器)
echo "正在安装 Node.js..."

# 使用国内镜像下载 n 安装脚本
export N_NODE_MIRROR=https://npmmirror.com/mirrors/node
export N_PREFIX=$HOME/.n

# 创建安装目录
mkdir -p $N_PREFIX/bin

# 下载并安装 n
curl -fsSL https://gitee.com/nicholaslee119/n/raw/master/bin/n -o $N_PREFIX/bin/n
chmod +x $N_PREFIX/bin/n

# 使用 n 安装 Node.js LTS 版本
$N_PREFIX/bin/n lts

# 配置 PATH
echo 'export N_PREFIX=$HOME/.n' >> ~/.zshrc
echo 'export PATH=$N_PREFIX/bin:$PATH' >> ~/.zshrc

# 也添加到 bashrc
if [ -f ~/.bashrc ]; then
    echo 'export N_PREFIX=$HOME/.n' >> ~/.bashrc
    echo 'export PATH=$N_PREFIX/bin:$PATH' >> ~/.bashrc
fi

echo "✓ Node.js 安装完成"
echo "请重新打开终端或执行: source ~/.zshrc"
`,

  // 配置 npm prefix 到用户目录，避免权限问题
  // 注意：如果用户使用 nvm，跳过此步骤（nvm 自己管理 npm prefix）
  'setup-npm-prefix': `
# 检测是否使用 nvm
if [ -d "$HOME/.nvm" ]; then
    echo "✓ 检测到 nvm，跳过 npm prefix 配置（nvm 会自动管理）"
    # 确保 nvm 已加载
    export NVM_DIR="$HOME/.nvm"
    [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
    exit 0
fi

# 检测是否使用 fnm
if command -v fnm &> /dev/null; then
    echo "✓ 检测到 fnm，跳过 npm prefix 配置"
    exit 0
fi

# 没有使用版本管理器，设置 npm prefix 避免权限问题
echo "配置 npm 全局安装路径..."

# 创建用户级 npm 全局目录
mkdir -p $HOME/.npm-global

# 设置 npm prefix
npm config set prefix $HOME/.npm-global

# 检查当前 shell
SHELL_RC=""
if [ -n "$ZSH_VERSION" ] || [ "$SHELL" = "/bin/zsh" ]; then
    SHELL_RC="$HOME/.zshrc"
elif [ -n "$BASH_VERSION" ] || [ "$SHELL" = "/bin/bash" ]; then
    SHELL_RC="$HOME/.bashrc"
fi

# 添加到 PATH（如果还没有）
if [ -n "$SHELL_RC" ]; then
    if ! grep -q '.npm-global/bin' "$SHELL_RC" 2>/dev/null; then
        echo '' >> "$SHELL_RC"
        echo '# npm 全局安装路径 (由 Skills 安装助手添加)' >> "$SHELL_RC"
        echo 'export PATH=$HOME/.npm-global/bin:$PATH' >> "$SHELL_RC"
        echo "✓ 已将 ~/.npm-global/bin 添加到 $SHELL_RC"
    fi
fi

# 立即生效
export PATH=$HOME/.npm-global/bin:$PATH

echo "✓ npm 全局安装路径已配置为: $HOME/.npm-global"
`,

  // 安装 Claude Code - 使用国内镜像
  'install-claude-code': `
# 加载 nvm（如果存在）
if [ -d "$HOME/.nvm" ]; then
    export NVM_DIR="$HOME/.nvm"
    [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
fi

# 加载 fnm（如果存在）
if command -v fnm &> /dev/null; then
    eval "$(fnm env)"
fi

# 确保 PATH 包含 npm-global（如果使用）
export PATH=$HOME/.npm-global/bin:$HOME/.n/bin:$PATH

# 设置 npm 使用国内镜像
npm config set registry https://registry.npmmirror.com

# 安装 Claude Code
echo "正在从国内镜像安装 Claude Code..."
npm install -g @anthropic-ai/claude-code

# 验证安装 - 检查多个可能的位置
CLAUDE_FOUND=false

# 检查 nvm 安装的位置
if [ -d "$HOME/.nvm" ]; then
    NVM_BIN=$(dirname $(which node) 2>/dev/null)
    if [ -f "$NVM_BIN/claude" ]; then
        echo "✓ Claude Code 安装成功 (nvm 管理)"
        CLAUDE_FOUND=true
    fi
fi

# 检查 npm-global 位置
if [ -f "$HOME/.npm-global/bin/claude" ]; then
    echo "✓ Claude Code 安装成功 (位于 ~/.npm-global/bin/claude)"
    CLAUDE_FOUND=true
fi

# 检查系统路径
if command -v claude &> /dev/null; then
    echo "✓ Claude Code 安装成功"
    claude --version
    CLAUDE_FOUND=true
fi

if [ "$CLAUDE_FOUND" = false ]; then
    echo "⚠ 安装完成，但需要重新打开终端才能使用 claude 命令"
fi
`,

  // 初始化配置
  'init-config': `
# 加载 nvm（如果存在）
if [ -d "$HOME/.nvm" ]; then
    export NVM_DIR="$HOME/.nvm"
    [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
fi

# 确保 PATH 正确
export PATH=$HOME/.npm-global/bin:$HOME/.n/bin:$PATH

node -e "
  const os = require('os');
  const fs = require('fs');
  const path = require('path');
  const homeDir = os.homedir();
  const filePath = path.join(homeDir, '.claude.json');
  
  let config = { hasCompletedOnboarding: true };
  
  if (fs.existsSync(filePath)) {
    try {
      const existing = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      config = { ...existing, hasCompletedOnboarding: true };
    } catch (e) {
      // 文件损坏，使用默认配置
    }
  }
  
  fs.writeFileSync(filePath, JSON.stringify(config, null, 2), 'utf-8');
  console.log('✓ 配置文件已创建/更新: ' + filePath);
"
`
}

// Windows 安装命令
export const WINDOWS_COMMANDS: Record<string, string> = {
  'install-node': `
# 检查是否已有 Node.js
$nodeVersion = node --version 2>$null
if ($nodeVersion) {
    Write-Host "✓ Node.js 已安装: $nodeVersion" -ForegroundColor Green
    exit 0
}

# 使用 winget 安装 Node.js
Write-Host "正在使用 winget 安装 Node.js..."
winget install OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements

# 刷新环境变量
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")

Write-Host "✓ Node.js 安装完成" -ForegroundColor Green
`,

  'set-execution-policy': `
Write-Host "设置 PowerShell 执行策略..."
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned -Force
Write-Host "✓ 执行策略已设置" -ForegroundColor Green
`,

  'setup-npm-prefix': `
# 创建用户级 npm 全局目录
$npmGlobalPath = "$env:USERPROFILE\\.npm-global"
if (-not (Test-Path $npmGlobalPath)) {
    New-Item -ItemType Directory -Path $npmGlobalPath -Force | Out-Null
}

# 设置 npm prefix
npm config set prefix $npmGlobalPath

# 添加到用户 PATH（如果还没有）
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
$binPath = "$npmGlobalPath"
if ($userPath -notlike "*$binPath*") {
    [Environment]::SetEnvironmentVariable("Path", "$userPath;$binPath", "User")
    $env:Path = "$env:Path;$binPath"
    Write-Host "✓ 已将 $binPath 添加到 PATH" -ForegroundColor Green
}

Write-Host "✓ npm 全局安装路径已配置为: $npmGlobalPath" -ForegroundColor Green
`,

  'install-claude-code': `
# 设置 npm 使用国内镜像
npm config set registry https://registry.npmmirror.com

# 刷新 PATH
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")

# 安装 Claude Code
Write-Host "正在从国内镜像安装 Claude Code..."
npm install -g @anthropic-ai/claude-code

# 验证安装
$claudeVersion = claude --version 2>$null
if ($claudeVersion) {
    Write-Host "✓ Claude Code 安装成功: $claudeVersion" -ForegroundColor Green
} else {
    Write-Host "✓ Claude Code 安装完成，请重新打开终端使用" -ForegroundColor Yellow
}
`,

  'init-config': `
node -e "
  const os = require('os');
  const fs = require('fs');
  const path = require('path');
  const homeDir = os.homedir();
  const filePath = path.join(homeDir, '.claude.json');
  
  let config = { hasCompletedOnboarding: true };
  
  if (fs.existsSync(filePath)) {
    try {
      const existing = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      config = { ...existing, hasCompletedOnboarding: true };
    } catch (e) {}
  }
  
  fs.writeFileSync(filePath, JSON.stringify(config, null, 2), 'utf-8');
  console.log('✓ 配置文件已创建/更新: ' + filePath);
"
`
}

// 生成模型配置的环境变量
export function generateEnvVars(config: ModelConfig): Record<string, string> {
  return {
    ANTHROPIC_BASE_URL: config.baseUrl,
    ANTHROPIC_AUTH_TOKEN: config.authToken,
    ANTHROPIC_MODEL: config.modelName,
    ANTHROPIC_DEFAULT_OPUS_MODEL: config.opusModel,
    ANTHROPIC_DEFAULT_SONNET_MODEL: config.sonnetModel,
    ANTHROPIC_DEFAULT_HAIKU_MODEL: config.haikuModel,
    CLAUDE_CODE_SUBAGENT_MODEL: config.subagentModel
  }
}

// 生成临时启动命令 (macOS/Linux)
export function generateTempLaunchCommandUnix(config: ModelConfig, projectPath: string): string {
  const envVars = generateEnvVars(config)
  const exports = Object.entries(envVars)
    .map(([key, value]) => `export ${key}="${value}"`)
    .join('\n')
  
  return `cd "${projectPath}" && ${exports} && claude`
}

// 生成临时启动命令 (Windows)
export function generateTempLaunchCommandWindows(config: ModelConfig, projectPath: string): string {
  const envVars = generateEnvVars(config)
  const setVars = Object.entries(envVars)
    .map(([key, value]) => `$env:${key}="${value}"`)
    .join('; ')
  
  return `cd "${projectPath}"; ${setVars}; claude`
}

// 生成永久配置的 shell 脚本内容
export function generatePermanentConfigUnix(config: ModelConfig): string {
  const envVars = generateEnvVars(config)
  return Object.entries(envVars)
    .map(([key, value]) => `export ${key}="${value}"`)
    .join('\n')
}

// 生成永久配置的 PowerShell profile 内容
export function generatePermanentConfigWindows(config: ModelConfig): string {
  const envVars = generateEnvVars(config)
  return Object.entries(envVars)
    .map(([key, value]) => `$env:${key}="${value}"`)
    .join('\n')
}

// Node.js 下载链接 (国内镜像)
export const NODEJS_DOWNLOAD_URLS = {
  mac_arm64: 'https://npmmirror.com/mirrors/node/v20.18.0/node-v20.18.0.pkg',
  mac_x64: 'https://npmmirror.com/mirrors/node/v20.18.0/node-v20.18.0.pkg',
  win_x64: 'https://npmmirror.com/mirrors/node/v20.18.0/node-v20.18.0-x64.msi',
  win_x86: 'https://npmmirror.com/mirrors/node/v20.18.0/node-v20.18.0-x86.msi'
}

// 获取 Node.js 手动下载提示信息
export function getNodejsDownloadInfo(platform: NodeJS.Platform, arch: string): {
  url: string
  instruction: string
} {
  if (platform === 'darwin') {
    return {
      url: NODEJS_DOWNLOAD_URLS.mac_arm64,
      instruction: '请下载并安装 Node.js .pkg 安装包，安装完成后重新打开本应用。'
    }
  } else if (platform === 'win32') {
    const url = arch === 'x64' ? NODEJS_DOWNLOAD_URLS.win_x64 : NODEJS_DOWNLOAD_URLS.win_x86
    return {
      url,
      instruction: '请下载并安装 Node.js .msi 安装包，安装完成后重新打开本应用。'
    }
  }
  return {
    url: 'https://nodejs.org',
    instruction: '请访问 nodejs.org 下载安装 Node.js。'
  }
}
