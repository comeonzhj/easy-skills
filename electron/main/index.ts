import { app, BrowserWindow, ipcMain, dialog, shell } from 'electron'
import { join } from 'path'
import { exec, spawn, ChildProcess } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'

let mainWindow: BrowserWindow | null = null

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 960,
    height: 720,
    minWidth: 800,
    minHeight: 500,
    maxWidth: 1400,
    maxHeight: 1000,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    icon: join(__dirname, '../../public/icons.png'),
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 16 },
    show: false,
    resizable: true,
  })

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(join(__dirname, '../../dist/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// 获取平台信息
ipcMain.handle('get-platform', () => {
  return process.platform
})

// 获取用户主目录
ipcMain.handle('get-home-dir', () => {
  return os.homedir()
})

// 检查 Claude Code 是否已安装
ipcMain.handle('check-claude-code-installed', async () => {
  const homeDir = os.homedir()
  
  // 方法1: 直接检查常见安装路径是否存在
  const possiblePaths = [
    path.join(homeDir, '.npm-global', 'bin', 'claude'),
    path.join(homeDir, '.npm-global', 'claude'),
    '/usr/local/bin/claude',
    '/opt/homebrew/bin/claude',
    path.join(homeDir, '.n', 'bin', 'claude'),
    // nvm 安装的路径
    path.join(homeDir, '.nvm', 'versions', 'node'),
    // fnm 安装的路径
    path.join(homeDir, '.local', 'share', 'fnm'),
  ]
  
  // 检查直接路径
  for (const p of possiblePaths.slice(0, 5)) {
    if (fs.existsSync(p)) {
      return true
    }
  }
  
  // 方法2: 在用户的 shell 环境中执行 which claude
  return new Promise((resolve) => {
    const shell = process.platform === 'win32' ? 'cmd.exe' : '/bin/bash'
    const shellArgs = process.platform === 'win32' 
      ? ['/c', 'where claude']
      : ['-l', '-c', 'which claude']  // -l 加载登录 shell 配置
    
    const child = spawn(shell, shellArgs, {
      env: {
        ...process.env,
        PATH: `${homeDir}/.npm-global/bin:${homeDir}/.n/bin:${homeDir}/.nvm/versions/node/*/bin:${process.env.PATH}`
      }
    })
    
    let found = false
    child.stdout.on('data', () => { found = true })
    child.on('close', () => resolve(found))
    child.on('error', () => resolve(false))
    
    // 超时保护
    setTimeout(() => {
      child.kill()
      resolve(found)
    }, 3000)
  })
})

// 检查 Node.js 是否已安装
ipcMain.handle('check-nodejs-installed', async () => {
  return new Promise((resolve) => {
    exec('node --version', (error, stdout) => {
      if (error) {
        resolve({ installed: false, version: null })
      } else {
        resolve({ installed: true, version: stdout.trim() })
      }
    })
  })
})

// 检查 fnm 是否已安装 (macOS/Linux)
ipcMain.handle('check-fnm-installed', async () => {
  return new Promise((resolve) => {
    exec('fnm --version', (error, stdout) => {
      if (error) {
        resolve({ installed: false, version: null })
      } else {
        resolve({ installed: true, version: stdout.trim() })
      }
    })
  })
})

// 检查 nvm 是否已安装
ipcMain.handle('check-nvm-installed', async () => {
  const homeDir = os.homedir()
  const nvmDir = path.join(homeDir, '.nvm')
  return fs.existsSync(nvmDir)
})

// 执行终端命令
let currentProcess: ChildProcess | null = null

ipcMain.handle('execute-command', async (_event, command: string, options?: { shell?: string }) => {
  return new Promise((resolve, reject) => {
    const shellOption = options?.shell || (process.platform === 'win32' ? 'powershell.exe' : '/bin/bash')
    
    currentProcess = spawn(shellOption, ['-c', command], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, PATH: process.env.PATH }
    })

    let stdout = ''
    let stderr = ''

    currentProcess.stdout?.on('data', (data) => {
      stdout += data.toString()
      mainWindow?.webContents.send('command-output', data.toString())
    })

    currentProcess.stderr?.on('data', (data) => {
      stderr += data.toString()
      mainWindow?.webContents.send('command-output', data.toString())
    })

    currentProcess.on('close', (code) => {
      currentProcess = null
      if (code === 0) {
        resolve({ success: true, stdout, stderr })
      } else {
        resolve({ success: false, stdout, stderr, code })
      }
    })

    currentProcess.on('error', (error) => {
      currentProcess = null
      reject(error)
    })
  })
})

// 取消当前命令
ipcMain.handle('cancel-command', () => {
  if (currentProcess) {
    currentProcess.kill('SIGTERM')
    currentProcess = null
    return true
  }
  return false
})

// 选择目录
ipcMain.handle('select-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow!, {
    properties: ['openDirectory', 'createDirectory', 'treatPackageAsDirectory'],
    message: '选择文件夹',
    buttonLabel: '选择'
  })
  return result.filePaths[0] || null
})

// 选择文件
ipcMain.handle('select-files', async () => {
  const result = await dialog.showOpenDialog(mainWindow!, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'All Files', extensions: ['*'] },
      { name: 'Markdown', extensions: ['md'] },
      { name: 'Archives', extensions: ['zip'] }
    ]
  })
  return result.filePaths
})

// 读取文件内容
ipcMain.handle('read-file', async (_event, filePath: string) => {
  try {
    const content = fs.readFileSync(filePath, 'utf-8')
    return { success: true, content }
  } catch (error) {
    return { success: false, error: String(error) }
  }
})

// 读取文件为 Buffer (用于压缩包)
ipcMain.handle('read-file-buffer', async (_event, filePath: string) => {
  try {
    const buffer = fs.readFileSync(filePath)
    return { success: true, buffer: buffer.toString('base64') }
  } catch (error) {
    return { success: false, error: String(error) }
  }
})

// 写入文件
ipcMain.handle('write-file', async (_event, filePath: string, content: string) => {
  try {
    const dir = path.dirname(filePath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    fs.writeFileSync(filePath, content, 'utf-8')
    return { success: true }
  } catch (error) {
    return { success: false, error: String(error) }
  }
})

// 检查目录是否存在
ipcMain.handle('check-directory-exists', async (_event, dirPath: string) => {
  return fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory()
})

// 检查文件是否存在
ipcMain.handle('check-file-exists', async (_event, filePath: string) => {
  return fs.existsSync(filePath)
})

// 创建目录
ipcMain.handle('create-directory', async (_event, dirPath: string) => {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true })
    }
    return { success: true }
  } catch (error) {
    return { success: false, error: String(error) }
  }
})

// 复制文件/目录
ipcMain.handle('copy-directory', async (_event, src: string, dest: string) => {
  try {
    copyRecursive(src, dest)
    return { success: true }
  } catch (error) {
    return { success: false, error: String(error) }
  }
})

function copyRecursive(src: string, dest: string) {
  const stats = fs.statSync(src)
  if (stats.isDirectory()) {
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true })
    }
    const items = fs.readdirSync(src)
    for (const item of items) {
      copyRecursive(path.join(src, item), path.join(dest, item))
    }
  } else {
    const dir = path.dirname(dest)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    fs.copyFileSync(src, dest)
  }
}

// 获取目录内容
ipcMain.handle('read-directory', async (_event, dirPath: string) => {
  try {
    const items = fs.readdirSync(dirPath, { withFileTypes: true })
    const result = items.map(item => ({
      name: item.name,
      isDirectory: item.isDirectory(),
      path: path.join(dirPath, item.name)
    }))
    return { success: true, items: result }
  } catch (error) {
    return { success: false, error: String(error) }
  }
})

// 获取文件/目录的完整树结构
ipcMain.handle('get-file-tree', async (_event, rootPath: string) => {
  try {
    const tree = buildFileTree(rootPath)
    return { success: true, tree }
  } catch (error) {
    return { success: false, error: String(error) }
  }
})

interface FileTreeNode {
  name: string
  path: string
  isDirectory: boolean
  children?: FileTreeNode[]
}

function buildFileTree(rootPath: string): FileTreeNode {
  const stats = fs.statSync(rootPath)
  const name = path.basename(rootPath)
  
  if (stats.isDirectory()) {
    const items = fs.readdirSync(rootPath)
    const children = items
      .filter(item => !item.startsWith('.'))
      .map(item => buildFileTree(path.join(rootPath, item)))
    return { name, path: rootPath, isDirectory: true, children }
  } else {
    return { name, path: rootPath, isDirectory: false }
  }
}

// 写入环境变量到 shell 配置文件
ipcMain.handle('write-env-to-shell-config', async (_event, envVars: Record<string, string>, permanent: boolean) => {
  if (!permanent) {
    return { success: true, message: '临时环境变量将在启动命令中设置' }
  }

  try {
    const homeDir = os.homedir()
    const platform = process.platform
    
    let configFile: string
    let exportFormat: (key: string, value: string) => string
    
    if (platform === 'win32') {
      // Windows: 使用 PowerShell profile
      const profileDir = path.join(homeDir, 'Documents', 'WindowsPowerShell')
      if (!fs.existsSync(profileDir)) {
        fs.mkdirSync(profileDir, { recursive: true })
      }
      configFile = path.join(profileDir, 'Microsoft.PowerShell_profile.ps1')
      exportFormat = (key, value) => `$env:${key}="${value}"`
    } else {
      // macOS/Linux: 使用 .zshrc 或 .bashrc
      const shell = process.env.SHELL || '/bin/bash'
      if (shell.includes('zsh')) {
        configFile = path.join(homeDir, '.zshrc')
      } else {
        configFile = path.join(homeDir, '.bashrc')
      }
      exportFormat = (key, value) => `export ${key}="${value}"`
    }

    // 读取现有内容
    let existingContent = ''
    if (fs.existsSync(configFile)) {
      existingContent = fs.readFileSync(configFile, 'utf-8')
    }

    // 添加环境变量
    const marker = '# === Claude Code 配置 (由 Skills 安装助手添加) ==='
    const endMarker = '# === Claude Code 配置结束 ==='
    
    // 移除旧的配置
    const markerRegex = new RegExp(`${marker}[\\s\\S]*?${endMarker}\\n?`, 'g')
    existingContent = existingContent.replace(markerRegex, '')

    // 生成新配置
    const envLines = Object.entries(envVars).map(([key, value]) => exportFormat(key, value))
    const newConfig = `\n${marker}\n${envLines.join('\n')}\n${endMarker}\n`

    // 写入文件
    fs.writeFileSync(configFile, existingContent + newConfig, 'utf-8')

    return { success: true, configFile }
  } catch (error) {
    return { success: false, error: String(error) }
  }
})

// 在 Finder/Explorer 中显示文件
ipcMain.handle('show-in-folder', async (_event, filePath: string) => {
  shell.showItemInFolder(filePath)
})

// 打开外部链接
ipcMain.handle('open-external', async (_event, url: string) => {
  shell.openExternal(url)
})

// 解压 zip 文件到临时目录
ipcMain.handle('extract-zip-to-temp', async (_event, zipPath: string) => {
  try {
    const tempDir = path.join(os.tmpdir(), `skills-extract-${Date.now()}`)
    fs.mkdirSync(tempDir, { recursive: true })
    
    // 发送消息让渲染进程处理 zip 解压
    return { success: true, tempDir, zipPath }
  } catch (error) {
    return { success: false, error: String(error) }
  }
})

// 保存解压后的文件
ipcMain.handle('save-extracted-file', async (_event, destPath: string, content: string, isBase64: boolean) => {
  try {
    const dir = path.dirname(destPath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    
    if (isBase64) {
      fs.writeFileSync(destPath, Buffer.from(content, 'base64'))
    } else {
      fs.writeFileSync(destPath, content, 'utf-8')
    }
    return { success: true }
  } catch (error) {
    return { success: false, error: String(error) }
  }
})

// 删除临时目录
ipcMain.handle('remove-temp-directory', async (_event, dirPath: string) => {
  try {
    if (fs.existsSync(dirPath)) {
      fs.rmSync(dirPath, { recursive: true, force: true })
    }
    return { success: true }
  } catch (error) {
    return { success: false, error: String(error) }
  }
})
