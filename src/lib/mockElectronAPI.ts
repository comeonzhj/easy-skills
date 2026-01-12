// 开发环境的 mock electronAPI
// 仅用于浏览器中的开发预览

import type { ElectronAPI } from '@/types/electron'

const mockElectronAPI: ElectronAPI = {
  getPlatform: async () => 'darwin' as NodeJS.Platform,
  getHomeDir: async () => '/Users/demo',
  
  checkClaudeCodeInstalled: async () => false,
  checkNodejsInstalled: async () => ({ installed: false, version: null }),
  checkFnmInstalled: async () => ({ installed: false, version: null }),
  checkNvmInstalled: async () => false,
  
  executeCommand: async (_command: string, _options?: { shell?: string }) => ({
    success: false,
    stdout: '',
    stderr: '浏览器环境中无法执行命令',
    code: 1
  }),
  cancelCommand: async () => false,
  onCommandOutput: (_callback: (output: string) => void) => () => {},
  
  selectDirectory: async () => null,
  selectFiles: async () => [],
  
  readFile: async (_filePath: string) => ({
    success: false,
    error: '浏览器环境中无法读取文件'
  }),
  readFileBuffer: async (_filePath: string) => ({
    success: false,
    error: '浏览器环境中无法读取文件'
  }),
  writeFile: async (_filePath: string, _content: string) => ({
    success: false,
    error: '浏览器环境中无法写入文件'
  }),
  checkDirectoryExists: async (_dirPath: string) => false,
  checkFileExists: async (_filePath: string) => false,
  createDirectory: async (_dirPath: string) => ({
    success: false,
    error: '浏览器环境中无法创建目录'
  }),
  copyDirectory: async (_src: string, _dest: string) => ({
    success: false,
    error: '浏览器环境中无法复制目录'
  }),
  readDirectory: async (_dirPath: string) => ({
    success: false,
    error: '浏览器环境中无法读取目录'
  }),
  getFileTree: async (_rootPath: string) => ({
    success: false,
    error: '浏览器环境中无法获取文件树'
  }),
  
  writeEnvToShellConfig: async (_envVars: Record<string, string>, _permanent: boolean) => ({
    success: false,
    error: '浏览器环境中无法写入配置'
  }),
  
  showInFolder: async (_filePath: string) => {},
  openExternal: async (_url: string) => {},
  
  extractZipToTemp: async (_zipPath: string) => ({
    success: false,
    error: '浏览器环境中无法解压文件'
  }),
  saveExtractedFile: async (_destPath: string, _content: string, _isBase64: boolean) => ({
    success: false,
    error: '浏览器环境中无法保存文件'
  }),
  removeTempDirectory: async (_dirPath: string) => ({
    success: false,
    error: '浏览器环境中无法删除目录'
  }),
}

// 检查是否在 Electron 环境中
function isElectron(): boolean {
  // 检查 userAgent 中是否包含 Electron
  if (typeof navigator !== 'undefined' && navigator.userAgent.includes('Electron')) {
    return true
  }
  // 检查 window.process 是否存在（Electron 特有）
  if (typeof window !== 'undefined' && (window as any).process?.type) {
    return true
  }
  return false
}

// 在浏览器环境中注入 mock API（仅用于浏览器开发，不在 Electron 中生效）
export function initMockElectronAPI() {
  // 只在非 Electron 环境且没有 electronAPI 时注入 mock
  if (typeof window !== 'undefined' && !isElectron() && !window.electronAPI) {
    window.electronAPI = mockElectronAPI
    console.log('[Dev] 使用 mock electronAPI (浏览器开发模式)')
  }
}

export { mockElectronAPI }
