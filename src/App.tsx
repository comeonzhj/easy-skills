import { useState, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Header } from '@/components/Header'
import { SetupView } from '@/components/SetupView'
import { SkillsView } from '@/components/SkillsView'
import { ConfigView } from '@/components/ConfigView'
import { SkillsManagerView } from '@/components/SkillsManagerView'
import { Toaster } from '@/components/ui/toaster'
import type { AppView } from '@/types'
import { detectEnvironment } from '@/services/installer'

function App() {
  const [isLoading, setIsLoading] = useState(true)
  const [claudeCodeInstalled, setClaudeCodeInstalled] = useState(false)
  const [currentView, setCurrentView] = useState<AppView>('install-skills')

  useEffect(() => {
    checkClaudeCode()
  }, [])

  const checkClaudeCode = async () => {
    try {
      const detection = await detectEnvironment()
      setClaudeCodeInstalled(detection.claudeCode)
      
      // 默认进入安装技能页面
      if (currentView === 'setup' && detection.claudeCode) {
        setCurrentView('install-skills')
      }
    } catch (error) {
      console.error('检测失败:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSetupComplete = () => {
    setClaudeCodeInstalled(true)
    setCurrentView('install-skills')
  }

  const handleViewChange = (view: AppView) => {
    setCurrentView(view)
  }

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center"
        >
          <img 
            src="/icons.png" 
            alt="Easy Skills" 
            className="w-16 h-16 mx-auto mb-4 rounded-xl object-cover"
            onError={(e) => {
              e.currentTarget.style.display = 'none'
            }}
          />
          <p className="text-muted-foreground">正在启动...</p>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-background">
      <Header
        currentView={currentView}
        onViewChange={handleViewChange}
        claudeCodeInstalled={claudeCodeInstalled}
      />
      
      <main className="flex-1 flex flex-col min-h-0">
        <AnimatePresence mode="wait">
          {currentView === 'setup' && (
            <motion.div
              key="setup"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="flex-1 flex flex-col min-h-0 overflow-hidden"
            >
              <SetupView onSetupComplete={handleSetupComplete} />
            </motion.div>
          )}
          
          {currentView === 'config' && (
            <motion.div
              key="config"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="flex-1 flex flex-col min-h-0 overflow-hidden"
            >
              <ConfigView />
            </motion.div>
          )}
          
          {currentView === 'install-skills' && (
            <motion.div
              key="install-skills"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="flex-1 flex flex-col min-h-0 overflow-hidden"
            >
              <SkillsView />
            </motion.div>
          )}
          
          {currentView === 'manage-skills' && (
            <motion.div
              key="manage-skills"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="flex-1 flex flex-col min-h-0 overflow-hidden"
            >
              <SkillsManagerView />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
      
      <Toaster />
    </div>
  )
}

export default App
