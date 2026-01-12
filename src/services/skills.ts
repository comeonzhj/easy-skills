import * as yaml from 'js-yaml'
import JSZip from 'jszip'
import type { SkillInfo, SkillYamlMeta, FileTreeNode } from '@/types'
import { translateToChineseAPI, isChineseText } from './translate'

// 解析 SKILL.md 文件的 YAML 前置元数据
export function parseSkillYaml(content: string): { meta: SkillYamlMeta | null; body: string } {
  const lines = content.split('\n')
  let inYaml = false
  let yamlLines: string[] = []
  let bodyStartIndex = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    
    if (i === 0 && line === '---') {
      inYaml = true
      continue
    }
    
    if (inYaml && line === '---') {
      bodyStartIndex = i + 1
      break
    }
    
    if (inYaml) {
      yamlLines.push(lines[i])
    }
  }

  if (yamlLines.length === 0) {
    return { meta: null, body: content }
  }

  try {
    const meta = yaml.load(yamlLines.join('\n')) as SkillYamlMeta
    const body = lines.slice(bodyStartIndex).join('\n')
    return { meta, body }
  } catch {
    return { meta: null, body: content }
  }
}

// 验证技能元数据是否完整
export function validateSkillMeta(meta: SkillYamlMeta | null): { valid: boolean; errors: string[] } {
  const errors: string[] = []
  
  if (!meta) {
    errors.push('缺少 YAML 元数据')
    return { valid: false, errors }
  }
  
  if (!meta.name) {
    errors.push('缺少必需的 name 字段')
  }
  
  if (!meta.description) {
    errors.push('缺少必需的 description 字段')
  }
  
  return { valid: errors.length === 0, errors }
}

// 从文件树中提取技能信息
export async function extractSkillsFromTree(tree: FileTreeNode): Promise<SkillInfo[]> {
  const skills: SkillInfo[] = []
  
  async function findSkills(node: FileTreeNode, parentPath: string = '') {
    if (!node.isDirectory) {
      // 如果是单独的 SKILL.md 文件
      if (node.name === 'SKILL.md') {
        const result = await window.electronAPI.readFile(node.path)
        
        if (result.success && result.content) {
          const { meta } = parseSkillYaml(result.content)
          const validation = validateSkillMeta(meta)
          
          // 获取技能所在的目录路径
          const skillDirPath = parentPath || node.path.replace(/\/SKILL\.md$/, '').replace(/\\SKILL\.md$/, '')
          
          // 获取目录名作为技能文件夹名
          const dirName = skillDirPath.split(/[/\\]/).pop() || meta?.name || 'skill'
          
          // 获取同级的捆绑资源
          let bundledResources: string[] = []
          if (parentPath) {
            const parentResult = await window.electronAPI.readDirectory(parentPath)
            if (parentResult.success && parentResult.items) {
              bundledResources = parentResult.items
                .filter(item => item.name !== 'SKILL.md')
                .map(item => item.name)
            }
          }
          
          const skill: SkillInfo = {
            id: `skill-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            name: meta?.name || dirName,
            folderName: dirName, // 存储文件夹名，用于安装时作为目标目录名
            description: meta?.description || '',
            originalDescription: meta?.description,
            path: parentPath || skillDirPath, // 确保指向目录而不是文件
            skillMdPath: node.path, // 保存 SKILL.md 的实际路径
            hasSkillMd: true,
            isValid: validation.valid,
            errorMessage: validation.errors.join('; '),
            bundledResources
          }
          
          // 如果描述不是中文，翻译它
          if (skill.description && !isChineseText(skill.description)) {
            skill.descriptionTranslated = await translateToChineseAPI(skill.description)
          }
          
          skills.push(skill)
        }
      }
      return
    }
    
    // 如果是目录，检查是否包含 SKILL.md
    const hasSkillMd = node.children?.some(child => child.name === 'SKILL.md')
    
    if (hasSkillMd) {
      const skillMdNode = node.children!.find(child => child.name === 'SKILL.md')!
      const result = await window.electronAPI.readFile(skillMdNode.path)
      
      if (result.success && result.content) {
        const { meta } = parseSkillYaml(result.content)
        const validation = validateSkillMeta(meta)
        
        // 获取捆绑资源
        const bundledResources = node.children!
          .filter(child => child.name !== 'SKILL.md')
          .map(child => child.name)
        
        const skill: SkillInfo = {
          id: `skill-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          name: meta?.name || node.name,
          folderName: node.name, // 存储文件夹名
          description: meta?.description || '',
          originalDescription: meta?.description,
          path: node.path, // 目录路径
          skillMdPath: skillMdNode.path, // SKILL.md 路径
          hasSkillMd: true,
          isValid: validation.valid,
          errorMessage: validation.errors.join('; '),
          bundledResources
        }
        
        // 如果描述不是中文，翻译它
        if (skill.description && !isChineseText(skill.description)) {
          skill.descriptionTranslated = await translateToChineseAPI(skill.description)
        }
        
        skills.push(skill)
      }
    } else {
      // 如果目录不包含 SKILL.md，检查是否有子目录包含
      const hasSubSkills = node.children?.some(child => 
        child.isDirectory && child.children?.some(subChild => subChild.name === 'SKILL.md')
      )
      
      if (!hasSubSkills && node.children?.length) {
        // 这个目录没有 SKILL.md，标记为无效
        skills.push({
          id: `skill-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          name: node.name,
          folderName: node.name,
          description: '',
          path: node.path,
          hasSkillMd: false,
          isValid: false,
          errorMessage: '无 SKILL.md 文件',
          bundledResources: []
        })
      }
      
      // 继续递归检查子目录
      if (node.children) {
        for (const child of node.children) {
          await findSkills(child, child.path)
        }
      }
    }
  }
  
  await findSkills(tree)
  return skills
}

// 从 zip 文件提取技能
export async function extractSkillsFromZip(zipPath: string): Promise<{ skills: SkillInfo[]; tempDir: string }> {
  // 读取 zip 文件
  const result = await window.electronAPI.readFileBuffer(zipPath)
  if (!result.success || !result.buffer) {
    throw new Error('无法读取压缩文件')
  }
  
  // 解压到临时目录
  const extractResult = await window.electronAPI.extractZipToTemp(zipPath)
  if (!extractResult.success || !extractResult.tempDir) {
    throw new Error('无法创建临时目录')
  }
  
  const tempDir = extractResult.tempDir
  
  // 解压 zip
  const zip = await JSZip.loadAsync(Buffer.from(result.buffer, 'base64'))
  
  // 保存所有文件到临时目录
  const files = Object.keys(zip.files)
  for (const filename of files) {
    const file = zip.files[filename]
    if (!file.dir) {
      const content = await file.async('base64')
      const destPath = `${tempDir}/${filename}`
      await window.electronAPI.saveExtractedFile(destPath, content, true)
    }
  }
  
  // 获取文件树并提取技能
  const treeResult = await window.electronAPI.getFileTree(tempDir)
  if (!treeResult.success || !treeResult.tree) {
    throw new Error('无法读取解压后的文件')
  }
  
  const skills = await extractSkillsFromTree(treeResult.tree)
  
  return { skills, tempDir }
}

// 检查技能是否已存在（冲突检测）
export async function checkSkillExists(targetDir: string, folderName: string): Promise<boolean> {
  const skillPath = `${targetDir}/${folderName}`
  return window.electronAPI.checkDirectoryExists(skillPath)
}

// 批量检查技能冲突
export async function checkSkillsConflicts(
  skills: SkillInfo[],
  targetDir: string
): Promise<{ skill: SkillInfo; exists: boolean }[]> {
  const results = await Promise.all(
    skills.map(async (skill) => {
      const folderName = skill.folderName || skill.name
      const exists = await checkSkillExists(targetDir, folderName)
      return { skill, exists }
    })
  )
  return results
}

// 安装技能到指定目录
export async function installSkill(
  skill: SkillInfo,
  targetDir: string,
  overwrite: boolean = false
): Promise<{ success: boolean; error?: string; installedPath?: string }> {
  try {
    // 确保目标目录存在
    await window.electronAPI.createDirectory(targetDir)
    
    // 使用文件夹名称作为目标目录名
    const folderName = skill.folderName || skill.name
    const skillTargetDir = `${targetDir}/${folderName}`
    
    // 检查是否已存在
    const exists = await window.electronAPI.checkDirectoryExists(skillTargetDir)
    if (exists && !overwrite) {
      return { success: false, error: `技能 "${folderName}" 已存在` }
    }
    
    // 如果覆盖，先删除旧目录
    if (exists && overwrite) {
      await window.electronAPI.removeTempDirectory(skillTargetDir)
    }
    
    // 检查源路径是文件还是目录
    const sourceIsDir = await window.electronAPI.checkDirectoryExists(skill.path)
    
    if (sourceIsDir) {
      // 源是目录，直接复制整个目录
      const copyResult = await window.electronAPI.copyDirectory(skill.path, skillTargetDir)
      if (!copyResult.success) {
        return { success: false, error: copyResult.error || '复制文件失败' }
      }
    } else {
      // 源是单个 SKILL.md 文件，创建目录并复制文件
      await window.electronAPI.createDirectory(skillTargetDir)
      
      // 读取 SKILL.md 内容并写入目标
      const fileResult = await window.electronAPI.readFile(skill.skillMdPath || skill.path)
      if (!fileResult.success || !fileResult.content) {
        return { success: false, error: '无法读取 SKILL.md 文件' }
      }
      
      const writeResult = await window.electronAPI.writeFile(
        `${skillTargetDir}/SKILL.md`,
        fileResult.content
      )
      if (!writeResult.success) {
        return { success: false, error: writeResult.error || '写入文件失败' }
      }
    }
    
    return { success: true, installedPath: skillTargetDir }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

// 获取全局技能目录
export async function getGlobalSkillsDir(): Promise<string> {
  const homeDir = await window.electronAPI.getHomeDir()
  return `${homeDir}/.claude/skills`
}

// 获取项目技能目录
export function getProjectSkillsDir(projectPath: string): string {
  return `${projectPath}/.claude/skills`
}

// 检查技能目录是否存在
export async function checkSkillsDirExists(path: string): Promise<boolean> {
  return window.electronAPI.checkDirectoryExists(path)
}

// 确保技能目录存在
export async function ensureSkillsDir(path: string): Promise<void> {
  await window.electronAPI.createDirectory(path)
}
