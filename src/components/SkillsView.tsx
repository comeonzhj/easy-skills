import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Upload,
  Package,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Folder,
  FileText,
  Loader2,
  FolderOpen,
  Trash2,
  AlertCircle
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import type { SkillInfo, InstallRecord } from '@/types'
import {
  extractSkillsFromTree,
  extractSkillsFromZip,
  installSkill,
  getGlobalSkillsDir,
  getProjectSkillsDir,
  ensureSkillsDir,
  checkSkillsConflicts
} from '@/services/skills'
import { saveInstallRecord } from '@/components/SkillsManagerView'
import { toast } from '@/hooks/useToast'

interface ConflictInfo {
  skill: SkillInfo
  exists: boolean
}

export function SkillsView() {
  const [skills, setSkills] = useState<SkillInfo[]>([])
  const [selectedSkills, setSelectedSkills] = useState<Set<string>>(new Set())
  const [isLoading, setIsLoading] = useState(false)
  const [tempDir, setTempDir] = useState<string | null>(null)
  const [showInstallDialog, setShowInstallDialog] = useState(false)
  const [installScope, setInstallScope] = useState<'global' | 'project'>('global')
  const [projectPath, setProjectPath] = useState('')
  const [isInstalling, setIsInstalling] = useState(false)
  
  // 冲突检测相关状态
  const [showConflictDialog, setShowConflictDialog] = useState(false)
  const [conflicts, setConflicts] = useState<ConflictInfo[]>([])
  const [conflictAction, setConflictAction] = useState<'overwrite' | 'skip'>('skip')

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return

    setIsLoading(true)
    setSkills([])
    setSelectedSkills(new Set())

    try {
      // 清理之前的临时目录
      if (tempDir) {
        await window.electronAPI.removeTempDirectory(tempDir)
        setTempDir(null)
      }

      const allSkills: SkillInfo[] = []

      for (const file of acceptedFiles) {
        const filePath = (file as File & { path: string }).path

        if (file.name.endsWith('.zip')) {
          // 处理 zip 文件
          const result = await extractSkillsFromZip(filePath)
          allSkills.push(...result.skills)
          setTempDir(result.tempDir)
        } else if (file.name === 'SKILL.md') {
          // 处理单独的 SKILL.md 文件
          const treeResult = await window.electronAPI.getFileTree(filePath)
          if (treeResult.success && treeResult.tree) {
            const skills = await extractSkillsFromTree(treeResult.tree)
            allSkills.push(...skills)
          }
        } else {
          // 处理文件夹
          const treeResult = await window.electronAPI.getFileTree(filePath)
          if (treeResult.success && treeResult.tree) {
            const skills = await extractSkillsFromTree(treeResult.tree)
            allSkills.push(...skills)
          }
        }
      }

      setSkills(allSkills)

      // 自动选中所有有效的技能
      const validSkillIds = allSkills.filter(s => s.isValid).map(s => s.id)
      setSelectedSkills(new Set(validSkillIds))

      if (allSkills.length === 0) {
        toast({
          title: '未找到技能',
          description: '上传的文件中没有找到有效的 Skills 技能',
          variant: 'destructive'
        })
      } else {
        const validCount = allSkills.filter(s => s.isValid).length
        toast({
          title: '解析完成',
          description: `找到 ${allSkills.length} 个技能，其中 ${validCount} 个有效`,
        })
      }
    } catch (error) {
      console.error('处理文件失败:', error)
      toast({
        title: '处理失败',
        description: '无法解析上传的文件',
        variant: 'destructive'
      })
    } finally {
      setIsLoading(false)
    }
  }, [tempDir])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    noClick: false,
    noKeyboard: true,
  })

  const handleSelectDirectory = async () => {
    const dirPath = await window.electronAPI.selectDirectory()
    if (dirPath) {
      setIsLoading(true)
      try {
        const treeResult = await window.electronAPI.getFileTree(dirPath)
        if (treeResult.success && treeResult.tree) {
          const extractedSkills = await extractSkillsFromTree(treeResult.tree)
          setSkills(extractedSkills)

          const validSkillIds = extractedSkills.filter(s => s.isValid).map(s => s.id)
          setSelectedSkills(new Set(validSkillIds))

          if (extractedSkills.length === 0) {
            toast({
              title: '未找到技能',
              description: '选择的文件夹中没有找到有效的 Skills 技能',
              variant: 'destructive'
            })
          }
        }
      } catch (error) {
        console.error('读取目录失败:', error)
        toast({
          title: '读取失败',
          description: '无法读取选择的目录',
          variant: 'destructive'
        })
      } finally {
        setIsLoading(false)
      }
    }
  }

  const toggleSkillSelection = (skillId: string) => {
    const newSelected = new Set(selectedSkills)
    if (newSelected.has(skillId)) {
      newSelected.delete(skillId)
    } else {
      newSelected.add(skillId)
    }
    setSelectedSkills(newSelected)
  }

  const selectAllValid = () => {
    const validIds = skills.filter(s => s.isValid).map(s => s.id)
    setSelectedSkills(new Set(validIds))
  }

  const deselectAll = () => {
    setSelectedSkills(new Set())
  }

  const handleInstall = async () => {
    if (selectedSkills.size === 0) {
      toast({
        title: '请选择技能',
        description: '请至少选择一个要安装的技能',
        variant: 'destructive'
      })
      return
    }

    setShowInstallDialog(true)
  }

  const selectProjectPath = async () => {
    const path = await window.electronAPI.selectDirectory()
    if (path) {
      setProjectPath(path)
    }
  }

  const confirmInstall = async () => {
    if (installScope === 'project' && !projectPath) {
      toast({
        title: '请选择项目路径',
        description: '项目级安装需要选择项目目录',
        variant: 'destructive'
      })
      return
    }

    setIsInstalling(true)

    try {
      const targetDir = installScope === 'global'
        ? await getGlobalSkillsDir()
        : getProjectSkillsDir(projectPath)

      // 确保目录存在
      await ensureSkillsDir(targetDir)

      const selectedSkillList = skills.filter(s => selectedSkills.has(s.id))
      
      // 检查冲突
      const conflictResults = await checkSkillsConflicts(selectedSkillList, targetDir)
      const hasConflicts = conflictResults.some(r => r.exists)
      
      if (hasConflicts) {
        setConflicts(conflictResults)
        setShowInstallDialog(false)
        setShowConflictDialog(true)
        setIsInstalling(false)
        return
      }

      // 没有冲突，直接安装
      await performInstall(selectedSkillList, targetDir, false)
    } catch (error) {
      console.error('安装失败:', error)
      toast({
        title: '安装失败',
        description: String(error),
        variant: 'destructive'
      })
      setIsInstalling(false)
    }
  }

  const handleConflictResolution = async () => {
    setIsInstalling(true)
    setShowConflictDialog(false)

    try {
      const targetDir = installScope === 'global'
        ? await getGlobalSkillsDir()
        : getProjectSkillsDir(projectPath)

      // 根据用户选择过滤技能
      let skillsToInstall: SkillInfo[]
      const overwrite = conflictAction === 'overwrite'
      
      if (overwrite) {
        // 覆盖模式：安装所有选中的技能
        skillsToInstall = skills.filter(s => selectedSkills.has(s.id))
      } else {
        // 跳过模式：只安装不冲突的技能
        const nonConflictIds = conflicts
          .filter(c => !c.exists)
          .map(c => c.skill.id)
        skillsToInstall = skills.filter(s => selectedSkills.has(s.id) && nonConflictIds.includes(s.id))
      }

      await performInstall(skillsToInstall, targetDir, overwrite)
    } catch (error) {
      console.error('安装失败:', error)
      toast({
        title: '安装失败',
        description: String(error),
        variant: 'destructive'
      })
    } finally {
      setIsInstalling(false)
    }
  }

  const performInstall = async (skillsToInstall: SkillInfo[], targetDir: string, overwrite: boolean) => {
    let successCount = 0
    let failCount = 0
    let skippedCount = 0
    const installedSkillIds: string[] = []

    for (const skill of skillsToInstall) {
      const result = await installSkill(skill, targetDir, overwrite)
      if (result.success) {
        successCount++
        installedSkillIds.push(skill.id)
        
        // 保存安装记录
        const record: InstallRecord = {
          id: `record-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          skillName: skill.name,
          folderName: skill.folderName || skill.name,
          installPath: result.installedPath || `${targetDir}/${skill.folderName || skill.name}`,
          installedAt: Date.now(),
          scope: installScope
        }
        saveInstallRecord(record)
      } else if (result.error?.includes('已存在')) {
        skippedCount++
      } else {
        failCount++
        console.error(`安装 ${skill.name} 失败:`, result.error)
      }
    }

    if (successCount > 0) {
      let message = `成功安装 ${successCount} 个技能，你可以在 CC 中使用它了`
      if (skippedCount > 0) message += `，跳过 ${skippedCount} 个`
      if (failCount > 0) message += `，${failCount} 个失败`
      
      toast({
        title: '安装完成',
        description: message,
        variant: 'success'
      })
    } else if (skippedCount > 0) {
      toast({
        title: '安装跳过',
        description: `${skippedCount} 个技能因已存在被跳过`,
      })
    } else {
      toast({
        title: '安装失败',
        description: '所有技能安装均失败，请检查权限和路径',
        variant: 'destructive'
      })
    }

    // 只取消选中已安装成功的技能，保留列表
    const newSelected = new Set(selectedSkills)
    installedSkillIds.forEach(id => newSelected.delete(id))
    setSelectedSkills(newSelected)
    
    // 关闭对话框
    setShowInstallDialog(false)
    setIsInstalling(false)
  }

  const clearSkills = () => {
    setSkills([])
    setSelectedSkills(new Set())
    if (tempDir) {
      window.electronAPI.removeTempDirectory(tempDir)
      setTempDir(null)
    }
  }

  const validSkillsCount = skills.filter(s => s.isValid).length
  const selectedCount = selectedSkills.size
  const conflictCount = conflicts.filter(c => c.exists).length

  return (
    <div className="flex-1 flex flex-col p-6 min-h-0 overflow-y-auto">
      {/* 拖放区域 */}
      <div
        {...getRootProps()}
        className={`
          relative border-2 border-dashed rounded-lg p-8 mb-6 transition-all cursor-pointer flex-shrink-0
          ${isDragActive ? 'border-accent bg-accent/5' : 'border-border hover:border-accent/50'}
          ${isLoading ? 'pointer-events-none opacity-50' : ''}
        `}
      >
        <input {...getInputProps()} />
        <div className="flex flex-col items-center text-center">
          {isLoading ? (
            <>
              <Loader2 className="w-12 h-12 text-accent animate-spin mb-4" />
              <p className="text-lg font-medium">正在解析技能...</p>
            </>
          ) : isDragActive ? (
            <>
              <Upload className="w-12 h-12 text-accent mb-4" />
              <p className="text-lg font-medium">释放以导入技能</p>
            </>
          ) : (
            <>
              <Upload className="w-12 h-12 text-muted-foreground mb-4" />
              <p className="text-lg font-medium mb-2">拖放技能文件或文件夹到这里</p>
              <p className="text-sm text-muted-foreground mb-4">
                支持 zip 压缩包、SKILL.md 文件或包含技能的文件夹
              </p>
              <Button
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation()
                  handleSelectDirectory()
                }}
                className="gap-2"
              >
                <FolderOpen className="w-4 h-4" />
                选择文件夹
              </Button>
            </>
          )}
        </div>
      </div>

      {/* 技能列表 */}
      {skills.length > 0 && (
        <div className="flex-1 flex flex-col min-h-0">
          {/* 工具栏 */}
          <div className="flex items-center justify-between mb-4 flex-shrink-0">
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground">
                共 {skills.length} 个技能，{validSkillsCount} 个有效
              </span>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={selectAllValid}>
                  全选有效
                </Button>
                <Button variant="ghost" size="sm" onClick={deselectAll}>
                  取消全选
                </Button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={clearSkills} className="gap-1 text-destructive">
                <Trash2 className="w-4 h-4" />
                清空
              </Button>
              <Button
                onClick={handleInstall}
                disabled={selectedCount === 0}
                className="gap-2"
              >
                <Package className="w-4 h-4" />
                安装选中 ({selectedCount})
              </Button>
            </div>
          </div>

          {/* 技能卡片列表 */}
          <div className="flex-1 overflow-y-auto min-h-0">
            <div className="grid gap-3 pb-4">
              <AnimatePresence>
                {skills.map((skill, index) => (
                  <motion.div
                    key={skill.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ delay: index * 0.05 }}
                    className={`
                      skill-card bg-white rounded-lg border p-4 cursor-pointer
                      ${selectedSkills.has(skill.id) ? 'border-accent ring-1 ring-accent/20' : 'border-border'}
                      ${!skill.isValid ? 'opacity-60' : ''}
                    `}
                    onClick={() => skill.isValid && toggleSkillSelection(skill.id)}
                  >
                    <div className="flex items-start gap-3">
                      {skill.isValid ? (
                        <Checkbox
                          checked={selectedSkills.has(skill.id)}
                          onCheckedChange={() => toggleSkillSelection(skill.id)}
                          className="mt-1"
                        />
                      ) : (
                        <div className="w-4 h-4 mt-1">
                          {skill.hasSkillMd ? (
                            <AlertTriangle className="w-4 h-4 text-warning" />
                          ) : (
                            <XCircle className="w-4 h-4 text-destructive" />
                          )}
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-medium truncate">{skill.name}</h3>
                          {skill.folderName && skill.folderName !== skill.name && (
                            <span className="text-xs text-muted-foreground">({skill.folderName})</span>
                          )}
                          {skill.isValid && (
                            <CheckCircle className="w-4 h-4 text-success flex-shrink-0" />
                          )}
                        </div>

                        {skill.isValid ? (
                          <>
                            <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                              {skill.descriptionTranslated || skill.description || '暂无描述'}
                            </p>
                            {skill.bundledResources.length > 0 && (
                              <div className="flex items-center gap-1 flex-wrap">
                                <span className="text-xs text-muted-foreground">捆绑资源:</span>
                                {skill.bundledResources.map((resource, idx) => (
                                  <span
                                    key={idx}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-muted rounded text-xs"
                                  >
                                    <Folder className="w-3 h-3" />
                                    {resource}
                                  </span>
                                ))}
                              </div>
                            )}
                          </>
                        ) : (
                          <p className="text-sm text-destructive">
                            {skill.errorMessage}
                          </p>
                        )}
                      </div>

                      <FileText className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </div>
      )}

      {/* 空状态 */}
      {skills.length === 0 && !isLoading && (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center text-muted-foreground">
            <Package className="w-16 h-16 mx-auto mb-4 opacity-30" />
            <p>还没有导入任何技能</p>
            <p className="text-sm mt-1">拖放文件或点击上方区域开始</p>
          </div>
        </div>
      )}

      {/* 安装对话框 */}
      <Dialog open={showInstallDialog} onOpenChange={setShowInstallDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>安装技能</DialogTitle>
            <DialogDescription>
              选择技能的安装范围，全局安装将对所有项目生效。
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <RadioGroup value={installScope} onValueChange={(v) => setInstallScope(v as 'global' | 'project')}>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="global" id="global" />
                <Label htmlFor="global" className="cursor-pointer">
                  全局安装 (对所有项目有效)
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="project" id="project" />
                <Label htmlFor="project" className="cursor-pointer">
                  项目安装 (仅对指定项目有效)
                </Label>
              </div>
            </RadioGroup>

            {installScope === 'project' && (
              <div className="space-y-2">
                <Label>项目路径</Label>
                <div className="flex gap-2">
                  <Input
                    value={projectPath}
                    onChange={(e) => setProjectPath(e.target.value)}
                    placeholder="选择项目目录"
                    className="flex-1"
                  />
                  <Button variant="outline" onClick={selectProjectPath}>
                    <FolderOpen className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowInstallDialog(false)}>
              取消
            </Button>
            <Button onClick={confirmInstall} disabled={isInstalling}>
              {isInstalling ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  检测中...
                </>
              ) : (
                '确认安装'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 冲突处理对话框 */}
      <Dialog open={showConflictDialog} onOpenChange={setShowConflictDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-warning" />
              检测到技能冲突
            </DialogTitle>
            <DialogDescription>
              以下 {conflictCount} 个技能已存在于目标目录中，请选择处理方式：
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* 冲突技能列表 */}
            <div className="max-h-48 overflow-y-auto space-y-2">
              {conflicts.filter(c => c.exists).map((conflict) => (
                <div
                  key={conflict.skill.id}
                  className="flex items-center gap-2 p-2 bg-warning/10 rounded-md"
                >
                  <AlertTriangle className="w-4 h-4 text-warning flex-shrink-0" />
                  <span className="text-sm truncate">
                    {conflict.skill.name}
                    {conflict.skill.folderName && conflict.skill.folderName !== conflict.skill.name && (
                      <span className="text-muted-foreground"> ({conflict.skill.folderName})</span>
                    )}
                  </span>
                </div>
              ))}
            </div>

            {/* 处理方式选择 */}
            <RadioGroup value={conflictAction} onValueChange={(v) => setConflictAction(v as 'overwrite' | 'skip')}>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="overwrite" id="overwrite" />
                <Label htmlFor="overwrite" className="cursor-pointer">
                  覆盖已存在的技能
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="skip" id="skip" />
                <Label htmlFor="skip" className="cursor-pointer">
                  跳过已存在的技能，只安装新技能
                </Label>
              </div>
            </RadioGroup>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConflictDialog(false)}>
              取消
            </Button>
            <Button onClick={handleConflictResolution} disabled={isInstalling}>
              {isInstalling ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  安装中...
                </>
              ) : (
                '确认'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
