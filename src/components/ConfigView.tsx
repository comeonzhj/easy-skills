import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  Settings,
  Copy,
  Check,
  FolderOpen,
  Save,
  AlertCircle
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { ModelConfig } from '@/types'
import {
  MODEL_PROVIDERS,
  generateEnvVars,
  generateTempLaunchCommandUnix,
  generateTempLaunchCommandWindows
} from '@/services/installer'
import { toast } from '@/hooks/useToast'

export function ConfigView() {
  const [platform, setPlatform] = useState<NodeJS.Platform>('darwin')
  const [selectedProvider, setSelectedProvider] = useState('moonshot')
  const [config, setConfig] = useState<ModelConfig>({
    baseUrl: MODEL_PROVIDERS[0].baseUrl,
    authToken: '',
    modelName: MODEL_PROVIDERS[0].defaultModel,
    opusModel: MODEL_PROVIDERS[0].defaultModel,
    sonnetModel: MODEL_PROVIDERS[0].defaultModel,
    haikuModel: MODEL_PROVIDERS[0].defaultModel,
    subagentModel: MODEL_PROVIDERS[0].defaultModel
  })
  const [projectPath, setProjectPath] = useState('')
  const [isPermanent, setIsPermanent] = useState(false)
  const [copied, setCopied] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    window.electronAPI.getPlatform().then(setPlatform)
  }, [])

  const handleProviderChange = (providerId: string) => {
    setSelectedProvider(providerId)
    const provider = MODEL_PROVIDERS.find(p => p.id === providerId)
    if (provider && provider.id !== 'custom') {
      setConfig(prev => ({
        ...prev,
        baseUrl: provider.baseUrl,
        modelName: provider.defaultModel,
        opusModel: provider.defaultModel,
        sonnetModel: provider.defaultModel,
        haikuModel: provider.defaultModel,
        subagentModel: provider.defaultModel
      }))
    }
  }

  const selectProjectPath = async () => {
    const path = await window.electronAPI.selectDirectory()
    if (path) {
      setProjectPath(path)
    }
  }

  const generateLaunchCommand = () => {
    if (!projectPath) {
      toast({
        title: '请选择项目路径',
        description: '需要先选择要启动 Claude Code 的项目目录',
        variant: 'destructive'
      })
      return ''
    }

    if (platform === 'win32') {
      return generateTempLaunchCommandWindows(config, projectPath)
    }
    return generateTempLaunchCommandUnix(config, projectPath)
  }

  const copyCommand = () => {
    const command = generateLaunchCommand()
    if (command) {
      navigator.clipboard.writeText(command)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      toast({
        title: '已复制',
        description: '启动命令已复制到剪贴板'
      })
    }
  }

  const saveConfig = async () => {
    if (!config.authToken) {
      toast({
        title: '请填写 API Key',
        description: 'API Key 是必填项',
        variant: 'destructive'
      })
      return
    }

    setIsSaving(true)

    try {
      if (isPermanent) {
        const envVars = generateEnvVars(config)
        const result = await window.electronAPI.writeEnvToShellConfig(envVars, true)

        if (result.success) {
          toast({
            title: '保存成功',
            description: `配置已写入 ${result.configFile}，重启终端后生效`,
            variant: 'success'
          })
        } else {
          throw new Error(result.error)
        }
      } else {
        toast({
          title: '配置已准备',
          description: '临时配置不会保存到文件，请复制启动命令使用',
        })
      }
    } catch (error) {
      toast({
        title: '保存失败',
        description: String(error),
        variant: 'destructive'
      })
    } finally {
      setIsSaving(false)
    }
  }

  const currentProvider = MODEL_PROVIDERS.find(p => p.id === selectedProvider)

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-2xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* 标题 */}
          <div className="flex items-center gap-3 mb-6">
            <Settings className="w-6 h-6 text-accent" />
            <h2 className="text-xl font-semibold">模型配置</h2>
          </div>

          {/* 提供商选择 */}
          <div className="bg-white rounded-lg border border-border p-5 space-y-4">
            <h3 className="font-medium">API 提供商</h3>
            <Select value={selectedProvider} onValueChange={handleProviderChange}>
              <SelectTrigger>
                <SelectValue placeholder="选择 API 提供商" />
              </SelectTrigger>
              <SelectContent>
                {MODEL_PROVIDERS.map(provider => (
                  <SelectItem key={provider.id} value={provider.id}>
                    <div className="flex flex-col">
                      <span>{provider.name}</span>
                      <span className="text-xs text-muted-foreground">{provider.description}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* API 配置 */}
          <div className="bg-white rounded-lg border border-border p-5 space-y-4">
            <h3 className="font-medium">API 配置</h3>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Base URL</Label>
                <Input
                  value={config.baseUrl}
                  onChange={(e) => setConfig(prev => ({ ...prev, baseUrl: e.target.value }))}
                  placeholder="https://api.example.com"
                  disabled={selectedProvider !== 'custom'}
                />
              </div>

              <div className="space-y-2">
                <Label>API Key / Auth Token <span className="text-destructive">*</span></Label>
                <Input
                  type="password"
                  value={config.authToken}
                  onChange={(e) => setConfig(prev => ({ ...prev, authToken: e.target.value }))}
                  placeholder="输入您的 API Key"
                />
              </div>

              <div className="space-y-2">
                <Label>模型名称</Label>
                {currentProvider && currentProvider.models.length > 0 ? (
                  <Select
                    value={config.modelName}
                    onValueChange={(v) => setConfig(prev => ({
                      ...prev,
                      modelName: v,
                      opusModel: v,
                      sonnetModel: v,
                      haikuModel: v,
                      subagentModel: v
                    }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {currentProvider.models.map(model => (
                        <SelectItem key={model} value={model}>{model}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={config.modelName}
                    onChange={(e) => {
                      const v = e.target.value
                      setConfig(prev => ({
                        ...prev,
                        modelName: v,
                        opusModel: v,
                        sonnetModel: v,
                        haikuModel: v,
                        subagentModel: v
                      }))
                    }}
                    placeholder="模型名称"
                  />
                )}
              </div>
            </div>
          </div>

          {/* 项目路径 */}
          <div className="bg-white rounded-lg border border-border p-5 space-y-4">
            <h3 className="font-medium">启动配置</h3>

            <div className="space-y-2">
              <Label>项目路径</Label>
              <div className="flex gap-2">
                <Input
                  value={projectPath}
                  onChange={(e) => setProjectPath(e.target.value)}
                  placeholder="选择要使用 Claude Code 的项目目录"
                  className="flex-1"
                />
                <Button variant="outline" onClick={selectProjectPath}>
                  <FolderOpen className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                Claude Code 将在此目录下运行，请勿选择根目录或敏感目录
              </p>
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="permanent"
                checked={isPermanent}
                onCheckedChange={(checked) => setIsPermanent(checked as boolean)}
              />
              <Label htmlFor="permanent" className="cursor-pointer text-sm">
                永久生效 (写入 shell 配置文件)
              </Label>
            </div>

            {isPermanent && (
              <p className="text-xs text-warning bg-warning/10 p-2 rounded">
                ⚠️ 永久配置将写入您的 shell 配置文件 ({platform === 'win32' ? 'PowerShell profile' : '.zshrc/.bashrc'})，重启终端后生效。
              </p>
            )}
          </div>

          {/* 启动命令预览 */}
          {projectPath && config.authToken && (
            <div className="bg-white rounded-lg border border-border p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">启动命令</h3>
                <Button variant="ghost" size="sm" onClick={copyCommand} className="gap-1">
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-success" />
                      已复制
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      复制
                    </>
                  )}
                </Button>
              </div>
              <div className="bg-foreground text-white rounded-lg p-4 terminal-output text-sm overflow-x-auto">
                {generateLaunchCommand()}
              </div>
              <p className="text-xs text-muted-foreground">
                在终端中执行此命令以使用配置的模型启动 Claude Code
              </p>
            </div>
          )}

          {/* 操作按钮 */}
          <div className="flex justify-end gap-3 pb-6">
            <Button variant="outline" onClick={saveConfig} disabled={isSaving} className="gap-2">
              <Save className="w-4 h-4" />
              {isPermanent ? '保存配置' : '确认配置'}
            </Button>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
