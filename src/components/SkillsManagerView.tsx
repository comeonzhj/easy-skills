import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  History,
  Globe,
  RefreshCw,
  Folder,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Loader2,
  Trash2,
  FolderOpen
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import type { SkillInfo, InstallRecord } from '@/types'
import { getGlobalSkillsDir, parseSkillYaml, validateSkillMeta } from '@/services/skills'
import { toast } from '@/hooks/useToast'

type TabType = 'history' | 'global'

// 从 localStorage 获取安装记录
function getInstallRecords(): InstallRecord[] {
  try {
    const records = localStorage.getItem('skill-install-records')
    return records ? JSON.parse(records) : []
  } catch {
    return []
  }
}

// 保存安装记录到 localStorage
export function saveInstallRecord(record: InstallRecord) {
  const records = getInstallRecords()
  records.unshift(record)
  // 只保留最近 100 条记录
  const trimmed = records.slice(0, 100)
  localStorage.setItem('skill-install-records', JSON.stringify(trimmed))
}

// 删除安装记录
function removeInstallRecord(id: string) {
  const records = getInstallRecords()
  const filtered = records.filter(r => r.id !== id)
  localStorage.setItem('skill-install-records', JSON.stringify(filtered))
}

export function SkillsManagerView() {
  const [activeTab, setActiveTab] = useState<TabType>('history')
  const [installRecords, setInstallRecords] = useState<InstallRecord[]>([])
  const [globalSkills, setGlobalSkills] = useState<SkillInfo[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [selectedRecord, setSelectedRecord] = useState<InstallRecord | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // 加载安装记录
  useEffect(() => {
    setInstallRecords(getInstallRecords())
  }, [])

  // 加载全局技能
  const loadGlobalSkills = useCallback(async () => {
    setIsLoading(true)
    try {
      const globalDir = await getGlobalSkillsDir()
      const exists = await window.electronAPI.checkDirectoryExists(globalDir)
      
      if (!exists) {
        setGlobalSkills([])
        toast({
          title: '全局技能目录不存在',
          description: `未找到 ${globalDir}`,
        })
        return
      }

      const treeResult = await window.electronAPI.getFileTree(globalDir)
      if (treeResult.success && treeResult.tree) {
        // 获取全局目录下的直接子目录作为技能
        const skills: SkillInfo[] = []
        
        if (treeResult.tree.children) {
          for (const child of treeResult.tree.children) {
            if (child.isDirectory) {
              // 检查子目录是否包含 SKILL.md
              const hasSkillMd = child.children?.some(c => c.name === 'SKILL.md')
              
              if (hasSkillMd) {
                const skillMdNode = child.children!.find(c => c.name === 'SKILL.md')!
                const fileResult = await window.electronAPI.readFile(skillMdNode.path)
                
                if (fileResult.success && fileResult.content) {
                  // 解析 SKILL.md 获取元数据
                  const { meta } = parseSkillYaml(fileResult.content)
                  const validation = validateSkillMeta(meta)
                  
                  const bundledResources = child.children!
                    .filter(c => c.name !== 'SKILL.md')
                    .map(c => c.name)
                  
                  skills.push({
                    id: `global-${child.name}`,
                    name: meta?.name || child.name,
                    folderName: child.name,
                    description: meta?.description || '',
                    path: child.path,
                    skillMdPath: skillMdNode.path,
                    hasSkillMd: true,
                    isValid: validation.valid,
                    errorMessage: validation.errors.join('; '),
                    bundledResources
                  })
                }
              } else {
                // 没有 SKILL.md 的目录
                skills.push({
                  id: `global-${child.name}`,
                  name: child.name,
                  folderName: child.name,
                  description: '',
                  path: child.path,
                  hasSkillMd: false,
                  isValid: false,
                  errorMessage: '无 SKILL.md 文件',
                  bundledResources: []
                })
              }
            }
          }
        }
        
        setGlobalSkills(skills)
        
        if (skills.length === 0) {
          toast({
            title: '未找到技能',
            description: '全局技能目录中没有技能',
          })
        } else {
          toast({
            title: '加载完成',
            description: `找到 ${skills.length} 个全局技能`,
          })
        }
      }
    } catch (error) {
      console.error('加载全局技能失败:', error)
      toast({
        title: '加载失败',
        description: '无法读取全局技能目录',
        variant: 'destructive'
      })
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 切换到全局技能 Tab 时自动加载
  useEffect(() => {
    if (activeTab === 'global' && globalSkills.length === 0) {
      loadGlobalSkills()
    }
  }, [activeTab, globalSkills.length, loadGlobalSkills])

  // 在 Finder 中打开路径
  const openInFinder = async (path: string) => {
    await window.electronAPI.showInFolder(path)
  }

  // 删除安装记录
  const handleDeleteRecord = (record: InstallRecord) => {
    setSelectedRecord(record)
    setShowDeleteDialog(true)
  }

  const confirmDeleteRecord = async () => {
    if (!selectedRecord) return
    
    setIsDeleting(true)
    try {
      // 从记录中删除
      removeInstallRecord(selectedRecord.id)
      setInstallRecords(getInstallRecords())
      
      toast({
        title: '已删除记录',
        description: `已从历史记录中移除 "${selectedRecord.skillName}"`,
      })
    } finally {
      setIsDeleting(false)
      setShowDeleteDialog(false)
      setSelectedRecord(null)
    }
  }

  // 格式化时间
  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp)
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  return (
    <div className="flex-1 flex flex-col p-6 min-h-0">
      {/* Tab 切换 */}
      <div className="flex items-center gap-2 mb-6 flex-shrink-0">
        <Button
          variant={activeTab === 'history' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('history')}
          className="gap-2"
        >
          <History className="w-4 h-4" />
          安装历史
        </Button>
        <Button
          variant={activeTab === 'global' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('global')}
          className="gap-2"
        >
          <Globe className="w-4 h-4" />
          全局技能
        </Button>
        
        {activeTab === 'global' && (
          <Button
            variant="ghost"
            size="sm"
            onClick={loadGlobalSkills}
            disabled={isLoading}
            className="gap-2 ml-auto"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            刷新
          </Button>
        )}
      </div>

      {/* Tab 内容 */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <AnimatePresence mode="wait">
          {activeTab === 'history' && (
            <motion.div
              key="history"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-3"
            >
              {installRecords.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                  <History className="w-16 h-16 mb-4 opacity-30" />
                  <p>暂无安装记录</p>
                  <p className="text-sm mt-1">安装技能后会在这里显示</p>
                </div>
              ) : (
                installRecords.map((record, index) => (
                  <motion.div
                    key={record.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.03 }}
                    className="bg-white rounded-lg border border-border p-4"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-medium truncate">{record.skillName}</h3>
                          <span className={`text-xs px-2 py-0.5 rounded ${
                            record.scope === 'global' 
                              ? 'bg-accent/10 text-accent' 
                              : 'bg-muted text-muted-foreground'
                          }`}>
                            {record.scope === 'global' ? '全局' : '项目'}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground truncate mb-1">
                          {record.installPath}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatTime(record.installedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 ml-4">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openInFinder(record.installPath)}
                          className="h-8 w-8 p-0"
                        >
                          <FolderOpen className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteRecord(record)}
                          className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </motion.div>
          )}

          {activeTab === 'global' && (
            <motion.div
              key="global"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-3"
            >
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-16">
                  <Loader2 className="w-12 h-12 text-accent animate-spin mb-4" />
                  <p className="text-muted-foreground">正在加载全局技能...</p>
                </div>
              ) : globalSkills.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                  <Globe className="w-16 h-16 mb-4 opacity-30" />
                  <p>暂无全局技能</p>
                  <p className="text-sm mt-1">安装技能时选择"全局安装"</p>
                </div>
              ) : (
                globalSkills.map((skill, index) => (
                  <motion.div
                    key={skill.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.03 }}
                    className={`bg-white rounded-lg border p-4 ${
                      skill.isValid ? 'border-border' : 'border-border opacity-60'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-5 h-5 mt-0.5">
                        {skill.isValid ? (
                          <CheckCircle className="w-5 h-5 text-success" />
                        ) : skill.hasSkillMd ? (
                          <AlertTriangle className="w-5 h-5 text-warning" />
                        ) : (
                          <XCircle className="w-5 h-5 text-destructive" />
                        )}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-medium truncate">{skill.name}</h3>
                          {skill.folderName && skill.folderName !== skill.name && (
                            <span className="text-xs text-muted-foreground">({skill.folderName})</span>
                          )}
                        </div>
                        
                        {skill.isValid ? (
                          <>
                            <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                              {skill.description || '暂无描述'}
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
                      
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openInFinder(skill.path)}
                        className="h-8 w-8 p-0 flex-shrink-0"
                      >
                        <FolderOpen className="w-4 h-4" />
                      </Button>
                    </div>
                  </motion.div>
                ))
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 删除确认对话框 */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>删除安装记录</DialogTitle>
            <DialogDescription>
              确定要从历史记录中删除 "{selectedRecord?.skillName}" 吗？
              <br />
              <span className="text-muted-foreground text-xs">
                注意：这只会删除安装记录，不会删除已安装的技能文件。
              </span>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
              取消
            </Button>
            <Button 
              variant="destructive" 
              onClick={confirmDeleteRecord}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  删除中...
                </>
              ) : (
                '确认删除'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
