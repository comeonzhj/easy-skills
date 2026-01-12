// Electron API 全局类型声明

export interface FileTreeNode {
  name: string
  path: string
  isDirectory: boolean
  children?: FileTreeNode[]
}

export interface DirectoryItem {
  name: string
  isDirectory: boolean
  path: string
}

export interface ElectronAPI {
  // 平台信息
  getPlatform: () => Promise<NodeJS.Platform>
  getHomeDir: () => Promise<string>

  // Claude Code 检测
  checkClaudeCodeInstalled: () => Promise<boolean>
  checkNodejsInstalled: () => Promise<{ installed: boolean; version: string | null }>
  checkFnmInstalled: () => Promise<{ installed: boolean; version: string | null }>
  checkNvmInstalled: () => Promise<boolean>

  // 命令执行
  executeCommand: (command: string, options?: { shell?: string }) => Promise<{
    success: boolean
    stdout: string
    stderr: string
    code?: number
  }>
  cancelCommand: () => Promise<boolean>
  onCommandOutput: (callback: (output: string) => void) => () => void

  // 文件选择
  selectDirectory: () => Promise<string | null>
  selectFiles: () => Promise<string[]>

  // 文件操作
  readFile: (filePath: string) => Promise<{ success: boolean; content?: string; error?: string }>
  readFileBuffer: (filePath: string) => Promise<{ success: boolean; buffer?: string; error?: string }>
  writeFile: (filePath: string, content: string) => Promise<{ success: boolean; error?: string }>
  checkDirectoryExists: (dirPath: string) => Promise<boolean>
  checkFileExists: (filePath: string) => Promise<boolean>
  createDirectory: (dirPath: string) => Promise<{ success: boolean; error?: string }>
  copyDirectory: (src: string, dest: string) => Promise<{ success: boolean; error?: string }>
  readDirectory: (dirPath: string) => Promise<{
    success: boolean
    items?: DirectoryItem[]
    error?: string
  }>
  getFileTree: (rootPath: string) => Promise<{
    success: boolean
    tree?: FileTreeNode
    error?: string
  }>

  // 环境变量配置
  writeEnvToShellConfig: (envVars: Record<string, string>, permanent: boolean) => Promise<{
    success: boolean
    configFile?: string
    message?: string
    error?: string
  }>

  // 系统操作
  showInFolder: (filePath: string) => Promise<void>
  openExternal: (url: string) => Promise<void>

  // Zip 处理
  extractZipToTemp: (zipPath: string) => Promise<{
    success: boolean
    tempDir?: string
    zipPath?: string
    error?: string
  }>
  saveExtractedFile: (destPath: string, content: string, isBase64: boolean) => Promise<{
    success: boolean
    error?: string
  }>
  removeTempDirectory: (dirPath: string) => Promise<{ success: boolean; error?: string }>
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
