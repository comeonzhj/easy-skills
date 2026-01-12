import { Download, Settings, FolderOpen, CheckCircle, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AppView } from '@/types'

interface HeaderProps {
  currentView: AppView
  onViewChange: (view: AppView) => void
  claudeCodeInstalled: boolean
}

export function Header({ currentView, onViewChange, claudeCodeInstalled }: HeaderProps) {
  return (
    <header className="drag-region bg-white border-b border-border flex flex-col">
      {/* macOS 红绿灯按钮占位区 */}
      <div className="h-8 flex-shrink-0" />
      
      {/* 主标题栏 */}
      <div className="h-12 flex items-center justify-between px-4">
        <div className="flex items-center gap-3 no-drag">
          <img 
            src="/icons.png" 
            alt="Easy Skills" 
            className="w-8 h-8 rounded-lg object-cover"
            onError={(e) => {
              // 图片加载失败时显示默认图标
              e.currentTarget.style.display = 'none'
            }}
          />
          <h1 className="text-lg font-semibold text-foreground">Skills 安装助手</h1>
        </div>
        
        <div className="flex items-center gap-1 no-drag">
          {/* 安装 CC */}
          <Button
            variant={currentView === 'setup' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => onViewChange('setup')}
            className="gap-1.5 text-xs"
          >
            {claudeCodeInstalled ? (
              <CheckCircle className="w-3.5 h-3.5 text-success" />
            ) : (
              <XCircle className="w-3.5 h-3.5 text-destructive" />
            )}
            安装 CC
          </Button>
          
          {/* 模型配置 */}
          <Button
            variant={currentView === 'config' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => onViewChange('config')}
            className="gap-1.5 text-xs"
          >
            <Settings className="w-3.5 h-3.5" />
            模型配置
          </Button>
          
          {/* 安装技能 */}
          <Button
            variant={currentView === 'install-skills' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => onViewChange('install-skills')}
            className="gap-1.5 text-xs"
          >
            <Download className="w-3.5 h-3.5" />
            安装技能
          </Button>
          
          {/* 技能管理 */}
          <Button
            variant={currentView === 'manage-skills' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => onViewChange('manage-skills')}
            className="gap-1.5 text-xs"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            技能管理
          </Button>
        </div>
      </div>
    </header>
  )
}
