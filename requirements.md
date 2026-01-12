# skills 安装助手

## 基本信息

产品名称：skills 安装助手

产品概述：帮助用户一键安装 Claude Code 、配置 API Key、安装下载的 skills 文件包。

## 产品功能和交互

### Claude Code 安装

Claude Code 是一个运行在终端的 CLI 编程工具，它的终端安装方法如下：

#### MacOS 和 Linux
```bash
# MacOS 和 Linux 上安装 nodejs
curl -fsSL https://fnm.vercel.app/install | bash
 
# 新开一个terminal，让 fnm 生效
fnm install 24.3.0
fnm default 24.3.0
fnm use 24.3.0
 
# 安装 claude-code
npm install -g @anthropic-ai/claude-code --registry=https://registry.npmmirror.com
 
# 初始化配置
node --eval "
    const homeDir = os.homedir(); 
    const filePath = path.join(homeDir, '.claude.json');
    if (fs.existsSync(filePath)) {
        const content = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        fs.writeFileSync(filePath,JSON.stringify({ ...content, hasCompletedOnboarding: true }, 2), 'utf-8');
    } else {
        fs.writeFileSync(filePath,JSON.stringify({ hasCompletedOnboarding: true }), null, 'utf-8');
    }"
```

#### Windows
```bash
# 打开 windows 终端中的 powershell 终端
# windows 上安装 nodejs
# 右键按 Windows 按钮，点击「终端」
 
# 然后依次执行下面的
winget install OpenJS.NodeJS
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
 
# 然后关闭终端窗口，新开一个终端窗口
 
# 安装 claude-code
npm install -g @anthropic-ai/claude-code --registry=https://registry.npmmirror.com
 
# 初始化配置
node --eval "
    const homeDir = os.homedir(); 
    const filePath = path.join(homeDir, '.claude.json');
    if (fs.existsSync(filePath)) {
        const content = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        fs.writeFileSync(filePath,JSON.stringify({ ...content, hasCompletedOnboarding: true }, 2), 'utf-8');
    } else {
        fs.writeFileSync(filePath,JSON.stringify({ hasCompletedOnboarding: true }), null, 'utf-8');
    }"
```

### 模型配置

配置中国模型的方法（以kimi-k2-thinking-turbo为例）

#### MacOS 和 Linux
```bash
# Linux/macOS 启动高速版 kimi-k2-thinking-turbo 模型
export ANTHROPIC_BASE_URL=https://api.moonshot.cn/anthropic
export ANTHROPIC_AUTH_TOKEN=${YOUR_MOONSHOT_API_KEY}
export ANTHROPIC_MODEL=kimi-k2-thinking-turbo
export ANTHROPIC_DEFAULT_OPUS_MODEL=kimi-k2-thinking-turbo
export ANTHROPIC_DEFAULT_SONNET_MODEL=kimi-k2-thinking-turbo
export ANTHROPIC_DEFAULT_HAIKU_MODEL=kimi-k2-thinking-turbo
export CLAUDE_CODE_SUBAGENT_MODEL=kimi-k2-thinking-turbo 

```

#### Windows
```bash
# Windows Powershell 启动高速版 kimi-k2-thinking-turbo 模型
$env:ANTHROPIC_BASE_URL="https://api.moonshot.cn/anthropic";
$env:ANTHROPIC_AUTH_TOKEN="YOUR_MOONSHOT_API_KEY"
$env:ANTHROPIC_MODEL="kimi-k2-thinking-turbo"
$env:ANTHROPIC_DEFAULT_OPUS_MODEL="kimi-k2-thinking-turbo"
$env:ANTHROPIC_DEFAULT_SONNET_MODEL="kimi-k2-thinking-turbo"
$env:ANTHROPIC_DEFAULT_HAIKU_MODEL="kimi-k2-thinking-turbo"
$env:CLAUDE_CODE_SUBAGENT_MODEL="kimi-k2-thinking-turbo"
```


### 安装 Skills 

Skills 是 Claude Code 内置的功能，可以通过在根目录或者项目路径下创建`/skills`文件夹—>创建或导入技能文件的形式为 Claude Code 提供预设技能。

一个 Skills 技能的文件包结构如下：

```
skill-name/
├── SKILL.md (必需)
│   ├── YAML 前置元数据 (必需)
│   │   ├── name: (必需)
│   │   └── description: (必需)
│   └── Markdown 说明 (必需)
└── 捆绑资源 (可选，文件名可能为其他)
    ├── scripts/  - 一般用来存放脚本代码
    ├── references/  - 一般用来存放文档资料
    └── assets/
```

Skills 技能可以通过以下两种方式安装：
    1. 全局有效，把技能文件存放在`~/.claude/skills/`
    2. 项目有效，把技能文件放在`project/.claude/skills/`

用户可能会下载一系列关于 Skills 的压缩包，但他们并不知道如何配置安装。

帮助他们快速配置技能是我们应用的核心功能，它的基本交互如下：
    1. 用户可能上传一个文件、多个文件或一个压缩包
    2. 解压压缩包或者读取文件的内容，识别包含的技能
    3. 通过技能 `SKILL.md` 文档的 YAML 元数据为用户展示他们导入的技能包中所包含的技能（如果 description 为非中文调用大模型 API 帮用户翻译，稍后给出 API 和 Key）
    4. 如果提交的技能包结构不完备给出用户提示
    5. 如果用户提交了多个技能包，允许让用户勾选某个配置到 Claude Code，弹窗提问选择全局有效还是项目有效，后者则需要用户选择项目路径。
    6. 先检查是否已经存在`.claude/skills/` 文件，如果存在则直接使用，没有则创建一个。

应该先识别用户上传文件目录结构，根据目录结构解析其中包含的 Skills，如用户上传的文件目录为：

   ```
   obsidian-skills/
   ├── skill-1/
   ├── skill-2/
   │   ├── SKILL.md
   ├── skill-3/
   │   ├── SKILL.md
   │   ├── scripts/
   ├── skill-4/
   │   ├── SKILL.md -YAML不完整
       └── assets/ 
   ```

则应解析为：
    - skill-1 无`SKILL.md`文件；
    - skill-2 功能描述（基于description）；
    - skill-3 功能描述+包含的捆绑资源文件名；
    - skill-4 `SKILL.md`结构错误。

建议的功能实现逻辑：
    1. 读取用户上传的文件树
    2. 以`SKILL.md`作为识别特征，往上层文件分析获取技能名称+同级捆绑资源识别

用户可能会只拖拽一个`SKILL.md`文档进来，读取其中的元数据，解析技能名称后创建文件夹，确保符合 Skills 的文件逻辑后再配置到对应目录下。

### 功能交互

打开应用时检测Claude Code的安装状态（前端有提示交互，显示在检测什么、是否已安装），未安装则显示安装 ClaudeCode 界面；已安装则直接进入安装 Skills 界面。

因为安装 Skills 才是我们应用的核心能力，配置 Claude Code 基本只会被使用一次，我建议把它作为一个首次启动检测+提醒，之后以按钮形式手动触发而不是常驻显示在主界面上

应用中让用户通过可视化填写表单的方式，帮助用完成一键安装和配置。

以上示例的模型配置方式是临时的，仅在当前项目路径下有效。配置时提供一个可选项，询问是否期望永久生效。

PS. 在终端使用`claude` 指令后会在当前终端的路径中打开 Claude Code 应用，但这是存在风险的，Claude Code 直接拿到根目录的终端权限对新手来说很危险，所以在用户首次安装时，引导他选择一个非根目录的体验路径，给出为什么这么做的提示以及未来应该如何做。


## 视觉和 UI

1. Skills 安装作为主界面
2. 采用shadcn/ui极简风格，明亮主题，`#D97757`作为点缀色
3. 禁止使用蓝色、紫色及两种颜色的渐变过度
4. 禁止使用左侧边框阴影或者带颜色的样式
5. App 的图标使用`/public/icons.png`

## 翻译 API 请求和响应示例
请求示例：
Key 直接写死在程序中就好了
```
curl --request POST \
  --url https://open.bigmodel.cn/api/paas/v4/chat/completions \
  --header 'Authorization: Bearer 8003d76858a22c4eee349d9d1ea43475.O920nX9j8HcbVfaD' \
  --header 'Content-Type: application/json' \
  --data '
{
  "model": "glm-4.5-flash",
  "messages": [
    {
      "role": "user",
      "content": "写一首关于春天的诗。"
    }
  ],
  "thinking": {
    "type": "disabled"
  }
}
'
```
返回示例：
```
{
  "id": "<string>",
  "request_id": "<string>",
  "created": 123,
  "model": "<string>",
  "choices": [
    {
      "index": 123,
      "message": {
        "role": "assistant",
        "content": "<string>"
      },
      "finish_reason": "<string>"
    }
  ],
  "usage": {
    "prompt_tokens": 123,
    "completion_tokens": 123,
    "prompt_tokens_details": {
      "cached_tokens": 123
    },
    "total_tokens": 123
  }
}
```