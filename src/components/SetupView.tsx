import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle, XCircle, Loader2, Terminal, Play, AlertTriangle, FolderOpen, ExternalLink, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import type { InstallStep, DetectionResult } from '@/types'
import {
  detectEnvironment,
  getInstallStepsMac,
  getInstallStepsWindows,
  MAC_LINUX_COMMANDS,
  WINDOWS_COMMANDS,
  getNodejsDownloadInfo
} from '@/services/installer'
import { toast } from '@/hooks/useToast'

interface SetupViewProps {
  onSetupComplete: () => void
}

export function SetupView({ onSetupComplete }: SetupViewProps) {
  const [isChecking, setIsChecking] = useState(true)
  const [detection, setDetection] = useState<DetectionResult | null>(null)
  const [platform, setPlatform] = useState<NodeJS.Platform>('darwin')
  const [installSteps, setInstallSteps] = useState<InstallStep[]>([])
  const [isInstalling, setIsInstalling] = useState(false)
  const [, setCurrentStepIndex] = useState(-1)
  const [terminalOutput, setTerminalOutput] = useState<string[]>([])
  const [showPathDialog, setShowPathDialog] = useState(false)
  const [experiencePath, setExperiencePath] = useState('')
  const [showNodejsHelp, setShowNodejsHelp] = useState(false)
  const [installError, setInstallError] = useState<string | null>(null)
  const terminalRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    checkEnvironment()
  }, [])

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight
    }
  }, [terminalOutput])

  const checkEnvironment = async () => {
    setIsChecking(true)
    setInstallError(null)
    try {
      const platformResult = await window.electronAPI.getPlatform()
      setPlatform(platformResult)

      const result = await detectEnvironment()
      setDetection(result)

      // 根据是否已有 Node.js 设置安装步骤
      if (platformResult === 'win32') {
        setInstallSteps(getInstallStepsWindows(result.nodejs.installed))
      } else {
        setInstallSteps(getInstallStepsMac(result.nodejs.installed))
      }

      // 如果已经安装了 Claude Code，提示选择体验路径
      if (result.claudeCode) {
        setShowPathDialog(true)
      }
    } catch (error) {
      console.error('检测环境失败:', error)
      toast({
        title: '检测失败',
        description: '无法检测系统环境，请重试',
        variant: 'destructive'
      })
    } finally {
      setIsChecking(false)
    }
  }

  const startInstallation = async () => {
    setIsInstalling(true)
    setTerminalOutput([])
    setInstallError(null)

    const commands = platform === 'win32' ? WINDOWS_COMMANDS : MAC_LINUX_COMMANDS
    const shellOption = platform === 'win32' ? 'powershell.exe' : '/bin/bash'

    // 监听命令输出
    const cleanup = window.electronAPI.onCommandOutput((output) => {
      setTerminalOutput(prev => [...prev, output])
    })

    let hasError = false

    for (let i = 0; i < installSteps.length; i++) {
      const step = installSteps[i]
      setCurrentStepIndex(i)

      // 更新步骤状态为运行中
      setInstallSteps(prev => prev.map((s, idx) =>
        idx === i ? { ...s, status: 'running' } : s
      ))

      setTerminalOutput(prev => [...prev, `\n>>> ${step.title}\n`])

      try {
        const command = commands[step.id as keyof typeof commands]
        if (command) {
          const result = await window.electronAPI.executeCommand(command, { shell: shellOption })

          if (result.success || result.code === 0) {
            setInstallSteps(prev => prev.map((s, idx) =>
              idx === i ? { ...s, status: 'success' } : s
            ))
          } else {
            // Node.js 安装失败时，检查是否已经安装
            if (step.id === 'install-node') {
              const detection = await detectEnvironment()
              if (detection.nodejs.installed) {
                setInstallSteps(prev => prev.map((s, idx) =>
                  idx === i ? { ...s, status: 'success' } : s
                ))
                continue
              }
              
              // Node.js 安装失败，显示手动下载帮助
              setShowNodejsHelp(true)
              setInstallError('Node.js 自动安装失败，请尝试手动下载安装。')
            }

            // npm prefix 配置失败不影响后续
            if (step.id === 'setup-npm-prefix') {
              setInstallSteps(prev => prev.map((s, idx) =>
                idx === i ? { ...s, status: 'success' } : s
              ))
              continue
            }

            setInstallSteps(prev => prev.map((s, idx) =>
              idx === i ? { ...s, status: 'error', errorMessage: result.stderr || '安装失败' } : s
            ))

            // 如果是 Claude Code 安装失败，检查是否是权限问题
            if (step.id === 'install-claude-code' && result.stderr?.includes('EACCES')) {
              setInstallError('npm 权限问题，请确保已正确配置 npm 全局安装路径，或尝试重新打开终端后再试。')
            }

            hasError = true
            break
          }
        }
      } catch (error) {
        setInstallSteps(prev => prev.map((s, idx) =>
          idx === i ? { ...s, status: 'error', errorMessage: String(error) } : s
        ))
        hasError = true
        break
      }
    }

    cleanup()

    // 等待一小段时间让环境变量生效
    await new Promise(resolve => setTimeout(resolve, 1000))

    // 检查安装结果（多次尝试，因为检测可能需要时间）
    let finalDetection = await detectEnvironment()
    
    // 如果第一次检测不到，再等待并重试
    if (!finalDetection.claudeCode && !hasError) {
      setTerminalOutput(prev => [...prev, '\n正在验证安装结果...\n'])
      await new Promise(resolve => setTimeout(resolve, 2000))
      finalDetection = await detectEnvironment()
    }
    
    setDetection(finalDetection)

    if (finalDetection.claudeCode) {
      toast({
        title: '安装成功',
        description: 'Claude Code 已成功安装！请重新打开终端使用 claude 命令。',
        variant: 'success'
      })
      setShowPathDialog(true)
    } else if (!hasError) {
      // 所有步骤都成功但检测不到，可能是 PATH 还没生效
      toast({
        title: '安装完成',
        description: '安装已完成，请重新打开终端后使用 claude 命令。点击"刷新"按钮重新检测。',
        variant: 'default'
      })
      setInstallError('安装已完成，但当前终端环境可能尚未更新。请重新打开终端后使用 claude 命令，或点击上方"刷新"按钮重新检测。')
    } else {
      toast({
        title: '安装未完成',
        description: '部分步骤安装失败，请查看错误信息',
        variant: 'destructive'
      })
    }

    setIsInstalling(false)
  }

  const handlePathConfirm = async () => {
    if (!experiencePath) {
      toast({
        title: '请选择路径',
        description: '请选择一个非根目录的体验路径',
        variant: 'destructive'
      })
      return
    }

    // 检查路径是否为根目录
    const homeDir = await window.electronAPI.getHomeDir()
    if (experiencePath === '/' || experiencePath === homeDir) {
      toast({
        title: '路径不安全',
        description: '请选择一个子目录作为体验路径，不要使用根目录或用户主目录',
        variant: 'destructive'
      })
      return
    }

    // 确保目录存在
    await window.electronAPI.createDirectory(experiencePath)

    setShowPathDialog(false)
    onSetupComplete()
  }

  const selectExperiencePath = async () => {
    const path = await window.electronAPI.selectDirectory()
    if (path) {
      setExperiencePath(path)
    }
  }

  const openNodejsDownload = () => {
    const info = getNodejsDownloadInfo(platform, 'arm64')
    window.electronAPI.openExternal(info.url)
  }

  const progress = installSteps.length > 0
    ? (installSteps.filter(s => s.status === 'success').length / installSteps.length) * 100
    : 0

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 overflow-y-auto">
      <AnimatePresence mode="wait">
        {isChecking ? (
          <motion.div
            key="checking"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="text-center"
          >
            <Loader2 className="w-12 h-12 text-accent animate-spin mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">正在检测系统环境...</h2>
            <p className="text-muted-foreground">请稍候</p>
          </motion.div>
        ) : detection?.claudeCode ? (
          <motion.div
            key="installed"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="text-center max-w-md"
          >
            <CheckCircle className="w-16 h-16 text-success mx-auto mb-4" />
            <h2 className="text-2xl font-semibold mb-2">Claude Code 已安装</h2>
            <p className="text-muted-foreground mb-6">
              检测到系统已安装 Claude Code，可以直接开始使用技能管理功能。
            </p>
            <Button onClick={() => setShowPathDialog(true)} size="lg">
              开始使用
            </Button>
          </motion.div>
        ) : (
          <motion.div
            key="setup"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full max-w-2xl"
          >
            <div className="text-center mb-8">
              <h2 className="text-2xl font-semibold mb-2">安装 Claude Code</h2>
              <p className="text-muted-foreground">
                检测到您的系统尚未安装 Claude Code，点击下方按钮开始安装。
              </p>
            </div>

            {/* 环境检测结果 */}
            <div className="bg-white rounded-lg border border-border p-4 mb-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-medium">环境检测</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={checkEnvironment}
                  disabled={isChecking}
                  className="gap-1"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
                  刷新
                </Button>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm">Node.js</span>
                  <span className="flex items-center gap-2 text-sm">
                    {detection?.nodejs.installed ? (
                      <>
                        <CheckCircle className="w-4 h-4 text-success" />
                        <span className="text-success">{detection.nodejs.version}</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-muted-foreground" />
                        <span className="text-muted-foreground">未安装</span>
                        <Button
                          variant="link"
                          size="sm"
                          className="text-xs h-auto p-0 text-accent"
                          onClick={openNodejsDownload}
                        >
                          手动下载
                          <ExternalLink className="w-3 h-3 ml-1" />
                        </Button>
                      </>
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Claude Code</span>
                  <span className="flex items-center gap-2 text-sm">
                    <XCircle className="w-4 h-4 text-muted-foreground" />
                    <span className="text-muted-foreground">未安装</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Node.js 手动下载提示 */}
            {showNodejsHelp && !detection?.nodejs.installed && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="bg-warning/10 border border-warning/30 rounded-lg p-4 mb-6"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <h4 className="font-medium text-warning mb-1">Node.js 需要手动安装</h4>
                    <p className="text-sm text-muted-foreground mb-3">
                      自动安装失败，请点击下方按钮下载 Node.js 安装包，安装完成后点击"刷新"重新检测。
                    </p>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={openNodejsDownload}
                        className="gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        下载 Node.js (国内镜像)
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={checkEnvironment}
                        className="gap-1"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        刷新检测
                      </Button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* 错误提示 */}
            {installError && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 mb-6"
              >
                <div className="flex items-start gap-3">
                  <XCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <h4 className="font-medium text-destructive mb-1">安装遇到问题</h4>
                    <p className="text-sm text-muted-foreground">{installError}</p>
                  </div>
                </div>
              </motion.div>
            )}

            {/* 安装步骤 */}
            {isInstalling && (
              <div className="mb-6">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">安装进度</span>
                  <span className="text-sm text-muted-foreground">{Math.round(progress)}%</span>
                </div>
                <Progress value={progress} className="mb-4" />

                <div className="space-y-2">
                  {installSteps.map((step, index) => (
                    <motion.div
                      key={step.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className={`flex items-center gap-3 p-3 rounded-md ${
                        step.status === 'running' ? 'bg-accent/5' :
                        step.status === 'success' ? 'bg-success/5' :
                        step.status === 'error' ? 'bg-destructive/5' :
                        'bg-muted/50'
                      }`}
                    >
                      {step.status === 'pending' && (
                        <div className="w-5 h-5 rounded-full border-2 border-muted-foreground/30" />
                      )}
                      {step.status === 'running' && (
                        <Loader2 className="w-5 h-5 text-accent animate-spin" />
                      )}
                      {step.status === 'success' && (
                        <CheckCircle className="w-5 h-5 text-success" />
                      )}
                      {step.status === 'error' && (
                        <XCircle className="w-5 h-5 text-destructive" />
                      )}
                      <div className="flex-1">
                        <p className="text-sm font-medium">{step.title}</p>
                        {step.status === 'error' && step.errorMessage && (
                          <p className="text-xs text-destructive mt-1 line-clamp-2">{step.errorMessage}</p>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* 终端输出 */}
            {terminalOutput.length > 0 && (
              <div className="mb-6">
                <div className="flex items-center gap-2 mb-2">
                  <Terminal className="w-4 h-4" />
                  <span className="text-sm font-medium">终端输出</span>
                </div>
                <div
                  ref={terminalRef}
                  className="bg-foreground text-white rounded-lg p-4 h-48 overflow-y-auto terminal-output font-mono text-xs"
                >
                  {terminalOutput.map((line, index) => (
                    <pre key={index} className="whitespace-pre-wrap break-all">{line}</pre>
                  ))}
                </div>
              </div>
            )}

            {/* 操作按钮 */}
            <div className="flex justify-center gap-4">
              {!isInstalling && (
                <Button onClick={startInstallation} size="lg" className="gap-2">
                  <Play className="w-4 h-4" />
                  开始安装
                </Button>
              )}
              {isInstalling && (
                <Button
                  variant="outline"
                  onClick={() => window.electronAPI.cancelCommand()}
                >
                  取消安装
                </Button>
              )}
            </div>

            {/* 安装说明 */}
            <div className="mt-8 p-4 bg-muted/30 rounded-lg">
              <h4 className="text-sm font-medium mb-2">安装说明</h4>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>• 所有下载均使用国内镜像 (npmmirror.com)，无需科学上网</li>
                <li>• npm 全局包将安装到用户目录 (~/.npm-global)，无需 sudo 权限</li>
                <li>• 如遇安装问题，可尝试手动下载 Node.js 后重试</li>
                <li>• 安装完成后，需要<strong>重新打开终端</strong>才能使用 claude 命令</li>
              </ul>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 体验路径选择对话框 */}
      <Dialog open={showPathDialog} onOpenChange={setShowPathDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-warning" />
              选择体验路径
            </DialogTitle>
            <DialogDescription className="text-left space-y-2 pt-2">
              <p>
                在终端使用 <code className="bg-muted px-1 py-0.5 rounded text-sm">claude</code> 命令会在当前路径打开 Claude Code。
                为了安全起见，<strong>强烈建议</strong>在非根目录下使用。
              </p>
              <p className="text-warning">
                ⚠️ 在根目录或用户主目录使用 Claude Code 可能会带来风险，因为它将获得该目录下所有文件的读写权限。
              </p>
              <p>
                请选择一个专门用于 Claude Code 的工作目录（如 <code className="bg-muted px-1 py-0.5 rounded text-sm">~/projects</code>）。
              </p>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>体验路径</Label>
              <div className="flex gap-2">
                <Input
                  value={experiencePath}
                  onChange={(e) => setExperiencePath(e.target.value)}
                  placeholder="选择或输入工作目录路径"
                  className="flex-1"
                />
                <Button variant="outline" onClick={selectExperiencePath}>
                  <FolderOpen className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowPathDialog(false)
              onSetupComplete()
            }}>
              跳过
            </Button>
            <Button onClick={handlePathConfirm}>
              确认
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
