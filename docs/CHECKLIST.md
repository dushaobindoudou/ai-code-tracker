# 开发检查清单

## Phase 1: MVP 实现 (2-3 天)

### Day 1: 基础框架
- [ ] 创建 VS Code Extension 项目
  ```bash
  yo code
  # 选择 TypeScript, 命名为 ai-code-tracker
  ```
- [ ] 定义核心数据结构
  - [ ] `ProvenanceRange` 接口
  - [ ] `SourceType` 类型
  - [ ] `fileProvenanceMap` 全局 Map
- [ ] 实现基础的 `updateRanges` 算法
  - [ ] 单元测试: 插入操作
  - [ ] 单元测试: 删除操作
  - [ ] 单元测试: 区间合并
- [ ] 设置 Decoration 样式
  - [ ] human: 绿色半透明背景
  - [ ] ai: 红色半透明背景
  - [ ] unknown: 灰色半透明背景

### Day 2: 事件拦截与判定
- [ ] 监听 `onDidChangeTextDocument` 事件
  - [ ] 过滤非 file:// 协议
  - [ ] 倒序处理 contentChanges
- [ ] 实现基础判定规则
  - [ ] 单字符输入 → human
  - [ ] 长段插入 (>30 字符) → ai
  - [ ] 包含换行 → ai
  - [ ] 撤销/重做 → human
- [ ] 实时渲染功能
  - [ ] `renderDecorations` 函数
  - [ ] `onDidChangeActiveTextEditor` 监听
- [ ] 手动测试
  - [ ] 输入单个字符 → 绿色
  - [ ] 输入长文本 → 红色

### Day 3: 优化与调试
- [ ] 添加防抖渲染机制
  - [ ] 避免频繁 setDecorations
- [ ] 实现区间合并优化
  - [ ] pushOrMerge 辅助函数
- [ ] 添加统计命令
  - [ ] `aiCodeTracker.showStats` 命令
  - [ ] 计算百分比并显示通知
- [ ] 边界情况测试
  - [ ] 空文件
  - [ ] 文件开头/结尾编辑
  - [ ] 删除全部内容
- [ ] 性能测试
  - [ ] 1000 行代码文件
  - [ ] 连续快速输入

**MVP 完成标志**: 
✅ 能够基本区分手动输入和大段插入  
✅ 实时高亮显示  
✅ 显示统计数据

---

## Phase 2: Cursor 特化优化 (2-3 天)

### 命令拦截
- [ ] 研究 Cursor 的命令 ID
  - [ ] 打开 Cursor Keybindings (Cmd+K Cmd+S)
  - [ ] 搜索 "ai", "chat", "generate"
  - [ ] 记录所有相关命令 ID
- [ ] 尝试拦截 Cmd+K 命令
  ```typescript
  vscode.commands.registerCommand('cursor.ai.generate', ...)
  ```
- [ ] 实现 AI 窗口期机制
  - [ ] 命令触发时记录时间戳
  - [ ] 5 秒内的变更标记为 AI
- [ ] 测试验证
  - [ ] Cmd+K 生成代码 → 红色
  - [ ] Chat Apply → 红色

### 粘贴检测增强
- [ ] 监听粘贴命令
  ```typescript
  'editor.action.clipboardPasteAction'
  ```
- [ ] 设置 `isPasteAction` 标志位
- [ ] 50ms 后自动重置
- [ ] 测试验证
  - [ ] Cmd+V 粘贴大段代码 → 绿色

### 流式写入处理
- [ ] 添加时间窗口追踪
  ```typescript
  let lastChangeTime = 0;
  const STREAM_THRESHOLD = 50; // ms
  ```
- [ ] 检测连续高频变更
- [ ] 累计标记为单次 AI 生成
- [ ] 测试验证
  - [ ] Cursor 流式输出 → 整体红色

### Tab 键歧义处理
- [ ] 监听 Tab 键按下
  ```typescript
  vscode.window.onDidChangeTextEditorSelection
  ```
- [ ] 结合变更内容判断
  - [ ] 短字符无换行 → LSP 补全 (human)
  - [ ] 长字符有换行 → Ghost Text (ai)
- [ ] 测试验证
  - [ ] `conso` + Tab → 绿色
  - [ ] 空行 + Tab (接受 AI 建议) → 红色

**Phase 2 完成标志**:
✅ 能准确识别 Cursor 的 AI 生成操作  
✅ 粘贴不会误判为 AI  
✅ Tab 补全和 Ghost Text 区分正确

---

## Phase 3: 数据持久化 (1-2 天)

### 本地存储
- [ ] 实现文件保存时导出元数据
  ```typescript
  vscode.workspace.onDidSaveTextDocument
  ```
- [ ] 生成 `.provenance.json` 文件
  ```json
  {
    "version": "1.0",
    "ranges": [...]
  }
  ```
- [ ] 文件打开时加载元数据
- [ ] 添加配置项
  - [ ] 是否自动保存元数据
  - [ ] 是否加入 .gitignore
- [ ] 测试验证
  - [ ] 关闭重开 VS Code
  - [ ] 高亮保持一致

### Git 集成 (可选)
- [ ] 在 commit 前自动更新元数据
- [ ] 提供 `.gitattributes` 配置模板
  ```
  *.provenance.json merge=union
  ```
- [ ] 实现元数据合并策略

### 远程同步 (可选)
- [ ] 设计后端 API
  ```
  POST /api/stats
  {
    "developer": "username",
    "files": [...]
  }
  ```
- [ ] 实现定期上传功能
- [ ] 添加隐私控制选项

**Phase 3 完成标志**:
✅ 数据可以跨会话保留  
✅ 可选的团队共享机制

---

## Phase 4: 用户体验增强 (2-3 天)

### 人工修正 UI
- [ ] 实现 CodeLens Provider
  ```typescript
  vscode.languages.registerCodeLensProvider
  ```
- [ ] 在 unknown 区间显示 "❓ 标记来源"
- [ ] 注册标记命令
  - [ ] 显示快速选择菜单
  - [ ] 更新元数据
  - [ ] 刷新渲染
- [ ] 测试验证
  - [ ] 点击问号 → 弹出选项
  - [ ] 选择后颜色变化

### 统计面板
- [ ] 创建 Webview Panel
  ```typescript
  vscode.window.createWebviewPanel
  ```
- [ ] 显示详细统计
  - [ ] 总行数 / AI 行数 / Human 行数
  - [ ] 百分比环形图
  - [ ] 按文件分组
- [ ] 导出报告功能
  - [ ] CSV 格式
  - [ ] Markdown 格式

### 配置选项
- [ ] 添加 `package.json` 配置
  ```json
  "configuration": {
    "properties": {
      "aiCodeTracker.enableHighlight": {
        "type": "boolean",
        "default": true
      },
      "aiCodeTracker.humanColor": {
        "type": "string",
        "default": "rgba(0, 255, 0, 0.1)"
      }
    }
  }
  ```
- [ ] 实现配置读取
- [ ] 动态应用配置

### 快捷键
- [ ] 显示统计: `Cmd+Shift+A`
- [ ] 切换高亮: `Cmd+Shift+H`
- [ ] 标记当前行: `Cmd+Shift+M`

**Phase 4 完成标志**:
✅ 用户可以手动修正误判  
✅ 提供清晰的统计面板  
✅ 高度可配置

---

## Phase 5: 生产就绪 (2-3 天)

### 性能优化
- [ ] 大文件自动降级
  ```typescript
  if (docLength > 1_000_000) return;
  ```
- [ ] 内存使用监控
- [ ] 长时间运行测试 (8 小时)
- [ ] 压力测试
  - [ ] 10 个文件同时编辑
  - [ ] 100 MB 代码库

### 错误处理
- [ ] 添加全局 try-catch
- [ ] 记录详细日志
  ```typescript
  const outputChannel = vscode.window.createOutputChannel('AI Tracker');
  outputChannel.appendLine('[ERROR] ...');
  ```
- [ ] 降级处理
  - [ ] 区间数据损坏时重置
  - [ ] API 调用失败时跳过

### 单元测试
- [ ] updateRanges 覆盖率 100%
- [ ] calculateStats 测试
- [ ] 边界条件测试
- [ ] 运行 `pnpm test`

### 文档完善
- [ ] README.md
  - [ ] 安装说明
  - [ ] 使用示例
  - [ ] 配置选项
- [ ] CHANGELOG.md
- [ ] LICENSE
- [ ] 贡献指南

### 打包发布
- [ ] 更新 package.json
  - [ ] version, description, repository
- [ ] 生成 .vsix 包
  ```bash
  vsce package
  ```
- [ ] 发布到 Marketplace (可选)
  ```bash
  vsce publish
  ```

**Phase 5 完成标志**:
✅ 性能稳定,无明显卡顿  
✅ 错误不会导致崩溃  
✅ 测试覆盖率 > 80%  
✅ 文档完整

---

## 质量检查清单

### 功能完整性
- [ ] 能识别至少 5 种 Human 操作
- [ ] 能识别至少 3 种 AI 操作
- [ ] 误判率 < 10% (自测)
- [ ] 支持数据持久化
- [ ] 提供统计报告

### 性能标准
- [ ] 1000 行文件编辑无明显延迟 (< 100ms)
- [ ] 内存占用 < 100MB
- [ ] CPU 占用 < 5%
- [ ] 支持至少 10 个文件同时追踪

### 用户体验
- [ ] 安装后自动激活
- [ ] 高亮不影响代码阅读
- [ ] 快捷键不冲突
- [ ] 提供清晰的使用提示

### 代码质量
- [ ] TypeScript 无 any 类型 (除必要情况)
- [ ] 函数长度 < 50 行
- [ ] 模块职责单一
- [ ] 有详细的注释

### 兼容性
- [ ] VS Code 1.85.0+
- [ ] Cursor 最新版
- [ ] Windows / macOS / Linux

---

## 已知问题与解决方案

### 问题 1: 粘贴命令无法拦截
**现象**: `registerCommand('paste')` 不生效  
**解决**: 在 `package.json` 中声明 keybinding
```json
"keybindings": [{
  "command": "aiCodeTracker.paste",
  "key": "ctrl+v",
  "mac": "cmd+v",
  "when": "editorTextFocus"
}]
```

### 问题 2: Cursor 命令 ID 不确定
**现象**: 找不到 Cursor 的 AI 命令  
**解决**: 
1. 打开 Cursor DevTools (Help > Toggle Developer Tools)
2. 执行 AI 操作时观察 Console 输出
3. 或使用 `vscode.commands.getCommands()` 列出所有命令

### 问题 3: 区间数据偶尔错乱
**现象**: 高亮位置不对  
**解决**: 
1. 添加数据校验函数
2. 检测到错误时重置该文件的元数据
3. 记录日志便于调试

### 问题 4: 大文件卡顿
**现象**: 编辑 10MB 文件时 UI 冻结  
**解决**: 
1. 限制单个文件最大追踪大小
2. 使用 Web Worker 计算区间 (if supported)
3. 降低渲染频率

---

## 提交前最终检查

### 代码提交
- [ ] 格式化代码 `pnpm run format`
- [ ] Lint 检查通过 `pnpm run lint`
- [ ] 所有测试通过 `pnpm test`
- [ ] 删除 console.log (保留必要日志)
- [ ] 更新版本号

### Git 操作
- [ ] Commit message 清晰
  ```
  feat: 实现基础的代码来源追踪
  fix: 修复粘贴误判问题
  docs: 更新 README
  ```
- [ ] 创建有意义的 Git tag
  ```bash
  git tag -a v0.1.0 -m "MVP 版本"
  ```

### 发布准备
- [ ] 截图 / GIF 演示
- [ ] 准备发布说明
- [ ] 通知测试用户

---

## 进度追踪模板

```markdown
## 本周进度 (Week 1)
- [x] 完成 MVP 基础框架
- [x] 实现单字符判定
- [ ] Cursor 命令拦截 (进行中)
- [ ] 粘贴检测 (待开始)

## 遇到的问题
1. updateRanges 算法在删除重叠区间时有 Bug
   - 解决: 增加单元测试,修正边界判断

## 下周计划
- [ ] 完成 Phase 2 所有任务
- [ ] 开始数据持久化开发
```

---

使用这个检查清单,逐项完成,确保不遗漏关键步骤!

