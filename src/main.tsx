import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles/globals.css'
import { initMockElectronAPI } from './lib/mockElectronAPI'

// 仅在浏览器开发环境中初始化 mock API（Electron 环境会跳过）
initMockElectronAPI()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
