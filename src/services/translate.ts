// 翻译服务 - 使用智谱 AI API（可选功能）
// 如需启用翻译功能，请在项目根目录创建 .env 文件，添加：
// VITE_TRANSLATE_API_KEY=你的智谱AI API Key
// 获取 API Key: https://open.bigmodel.cn/

const API_URL = 'https://open.bigmodel.cn/api/paas/v4/chat/completions'

// 从环境变量获取 API Key（可选）
const API_KEY = import.meta.env.VITE_TRANSLATE_API_KEY || ''

// 检查翻译服务是否可用
export function isTranslateAvailable(): boolean {
  return !!API_KEY
}

// 检测文本是否为中文
export function isChineseText(text: string): boolean {
  // 中文字符正则
  const chineseRegex = /[\u4e00-\u9fa5]/g
  const matches = text.match(chineseRegex) || []
  // 如果中文字符占比超过 30%，认为是中文文本
  return matches.length / text.length > 0.3
}

// 翻译文本到中文
export async function translateToChineseAPI(text: string): Promise<string> {
  // 如果没有配置 API Key，直接返回原文
  if (!API_KEY) {
    return text
  }

  if (!text || isChineseText(text)) {
    return text
  }

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'glm-4-flash',
        messages: [
          {
            role: 'system',
            content: '你是一个专业的翻译助手。请将用户提供的文本翻译成简体中文，保持原文的格式和语义。只输出翻译结果，不要添加任何解释。'
          },
          {
            role: 'user',
            content: text
          }
        ],
        thinking: {
          type: 'disabled'
        }
      })
    })

    if (!response.ok) {
      throw new Error(`翻译请求失败: ${response.status}`)
    }

    const data = await response.json()
    const translatedText = data.choices?.[0]?.message?.content

    if (!translatedText) {
      throw new Error('翻译结果为空')
    }

    return translatedText.trim()
  } catch (error) {
    console.error('翻译错误:', error)
    // 返回原文
    return text
  }
}

// 批量翻译
export async function batchTranslate(texts: string[]): Promise<Map<string, string>> {
  const results = new Map<string, string>()
  
  // 如果没有配置 API Key，直接返回原文映射
  if (!API_KEY) {
    texts.forEach(text => {
      if (text) {
        results.set(text, text)
      }
    })
    return results
  }
  
  // 过滤出需要翻译的文本
  const toTranslate = texts.filter(text => text && !isChineseText(text))
  
  // 并行翻译（限制并发数为 3）
  const concurrencyLimit = 3
  for (let i = 0; i < toTranslate.length; i += concurrencyLimit) {
    const batch = toTranslate.slice(i, i + concurrencyLimit)
    const translations = await Promise.all(
      batch.map(text => translateToChineseAPI(text))
    )
    batch.forEach((text, index) => {
      results.set(text, translations[index])
    })
  }

  // 中文文本直接返回原文
  texts.forEach(text => {
    if (text && isChineseText(text) && !results.has(text)) {
      results.set(text, text)
    }
  })

  return results
}
