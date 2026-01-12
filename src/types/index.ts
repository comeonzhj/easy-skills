// 技能信息
export interface SkillInfo {
  id: string
  name: string
  folderName?: string // 技能文件夹名，用于安装时作为目标目录名
  description: string
  descriptionTranslated?: string
  path: string // 技能目录路径
  skillMdPath?: string // SKILL.md 文件的路径
  hasSkillMd: boolean
  isValid: boolean
  errorMessage?: string
  bundledResources: string[]
  originalDescription?: string
}

// 技能 YAML 元数据
export interface SkillYamlMeta {
  name?: string
  description?: string
  [key: string]: unknown
}

// 文件树节点
export interface FileTreeNode {
  name: string
  path: string
  isDirectory: boolean
  children?: FileTreeNode[]
}

// 安装状态
export type InstallStatus = 'idle' | 'checking' | 'installing' | 'success' | 'error'

// 安装步骤
export interface InstallStep {
  id: string
  title: string
  description: string
  status: 'pending' | 'running' | 'success' | 'error' | 'skipped'
  errorMessage?: string
}

// 模型配置
export interface ModelConfig {
  baseUrl: string
  authToken: string
  modelName: string
  opusModel: string
  sonnetModel: string
  haikuModel: string
  subagentModel: string
}

// 预设模型提供商
export interface ModelProvider {
  id: string
  name: string
  baseUrl: string
  defaultModel: string
  models: string[]
  description: string
}

// 技能安装选项
export interface SkillInstallOptions {
  scope: 'global' | 'project'
  projectPath?: string
}

// 应用状态
export type AppView = 'setup' | 'config' | 'install-skills' | 'manage-skills'

// 安装记录
export interface InstallRecord {
  id: string
  skillName: string
  folderName: string
  installPath: string
  installedAt: number
  scope: 'global' | 'project'
}

// 检测结果
export interface DetectionResult {
  nodejs: {
    installed: boolean
    version: string | null
  }
  fnm: {
    installed: boolean
    version: string | null
  }
  claudeCode: boolean
}
