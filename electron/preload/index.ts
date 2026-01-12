import { contextBridge, ipcRenderer } from 'electron'

// 暴露给渲染进程的 API
contextBridge.exposeInMainWorld('electronAPI', {
  // 平台信息
  getPlatform: () => ipcRenderer.invoke('get-platform'),
  getHomeDir: () => ipcRenderer.invoke('get-home-dir'),
  
  // Claude Code 检测
  checkClaudeCodeInstalled: () => ipcRenderer.invoke('check-claude-code-installed'),
  checkNodejsInstalled: () => ipcRenderer.invoke('check-nodejs-installed'),
  checkFnmInstalled: () => ipcRenderer.invoke('check-fnm-installed'),
  checkNvmInstalled: () => ipcRenderer.invoke('check-nvm-installed'),
  
  // 命令执行
  executeCommand: (command: string, options?: { shell?: string }) => 
    ipcRenderer.invoke('execute-command', command, options),
  cancelCommand: () => ipcRenderer.invoke('cancel-command'),
  onCommandOutput: (callback: (output: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, output: string) => callback(output)
    ipcRenderer.on('command-output', listener)
    return () => ipcRenderer.removeListener('command-output', listener)
  },
  
  // 文件选择
  selectDirectory: () => ipcRenderer.invoke('select-directory'),
  selectFiles: () => ipcRenderer.invoke('select-files'),
  
  // 文件操作
  readFile: (filePath: string) => ipcRenderer.invoke('read-file', filePath),
  readFileBuffer: (filePath: string) => ipcRenderer.invoke('read-file-buffer', filePath),
  writeFile: (filePath: string, content: string) => ipcRenderer.invoke('write-file', filePath, content),
  checkDirectoryExists: (dirPath: string) => ipcRenderer.invoke('check-directory-exists', dirPath),
  checkFileExists: (filePath: string) => ipcRenderer.invoke('check-file-exists', filePath),
  createDirectory: (dirPath: string) => ipcRenderer.invoke('create-directory', dirPath),
  copyDirectory: (src: string, dest: string) => ipcRenderer.invoke('copy-directory', src, dest),
  readDirectory: (dirPath: string) => ipcRenderer.invoke('read-directory', dirPath),
  getFileTree: (rootPath: string) => ipcRenderer.invoke('get-file-tree', rootPath),
  
  // 环境变量配置
  writeEnvToShellConfig: (envVars: Record<string, string>, permanent: boolean) => 
    ipcRenderer.invoke('write-env-to-shell-config', envVars, permanent),
  
  // 系统操作
  showInFolder: (filePath: string) => ipcRenderer.invoke('show-in-folder', filePath),
  openExternal: (url: string) => ipcRenderer.invoke('open-external', url),
  
  // Zip 处理
  extractZipToTemp: (zipPath: string) => ipcRenderer.invoke('extract-zip-to-temp', zipPath),
  saveExtractedFile: (destPath: string, content: string, isBase64: boolean) => 
    ipcRenderer.invoke('save-extracted-file', destPath, content, isBase64),
  removeTempDirectory: (dirPath: string) => ipcRenderer.invoke('remove-temp-directory', dirPath),
})

// 类型声明
declare global {
  interface Window {
    electronAPI: {
      getPlatform: () => Promise<NodeJS.Platform>
      getHomeDir: () => Promise<string>
      checkClaudeCodeInstalled: () => Promise<boolean>
      checkNodejsInstalled: () => Promise<{ installed: boolean; version: string | null }>
      checkFnmInstalled: () => Promise<{ installed: boolean; version: string | null }>
      checkNvmInstalled: () => Promise<boolean>
      executeCommand: (command: string, options?: { shell?: string }) => Promise<{
        success: boolean
        stdout: string
        stderr: string
        code?: number
      }>
      cancelCommand: () => Promise<boolean>
      onCommandOutput: (callback: (output: string) => void) => () => void
      selectDirectory: () => Promise<string | null>
      selectFiles: () => Promise<string[]>
      readFile: (filePath: string) => Promise<{ success: boolean; content?: string; error?: string }>
      readFileBuffer: (filePath: string) => Promise<{ success: boolean; buffer?: string; error?: string }>
      writeFile: (filePath: string, content: string) => Promise<{ success: boolean; error?: string }>
      checkDirectoryExists: (dirPath: string) => Promise<boolean>
      checkFileExists: (filePath: string) => Promise<boolean>
      createDirectory: (dirPath: string) => Promise<{ success: boolean; error?: string }>
      copyDirectory: (src: string, dest: string) => Promise<{ success: boolean; error?: string }>
      readDirectory: (dirPath: string) => Promise<{
        success: boolean
        items?: Array<{ name: string; isDirectory: boolean; path: string }>
        error?: string
      }>
      getFileTree: (rootPath: string) => Promise<{
        success: boolean
        tree?: FileTreeNode
        error?: string
      }>
      writeEnvToShellConfig: (envVars: Record<string, string>, permanent: boolean) => Promise<{
        success: boolean
        configFile?: string
        message?: string
        error?: string
      }>
      showInFolder: (filePath: string) => Promise<void>
      openExternal: (url: string) => Promise<void>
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
  }

  interface FileTreeNode {
    name: string
    path: string
    isDirectory: boolean
    children?: FileTreeNode[]
  }
}
