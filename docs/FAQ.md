# 常见问题与最佳实践

## 常见问题

### Q1: 为什么选择"过程拦截"而不是"代码静态分析"?

**A:** 静态分析的主要问题:
1. **不够实时**: 需要等待提交或保存后才能分析
2. **准确率低**: AI 生成的代码和人工代码在语法特征上很难区分
3. **需要大量训练数据**: 机器学习模型需要持续训练和维护
4. **无法处理重构**: 代码被复制、移动后会失去原始来源信息

过程拦截的优势:
- ✅ 实时性: 边写边记录
- ✅ 准确性: 基于操作事实而非代码特征
- ✅ 低成本: 不需要机器学习基础设施

---

### Q2: 插件会影响编辑器性能吗?

**A:** 经过优化后,影响极小:
- **内存占用**: 每个文件约 5-10KB 元数据
- **CPU 消耗**: 单次变更处理 < 1ms
- **感知延迟**: 1000 行代码文件编辑无感知

优化措施:
```typescript
// 1. 防抖渲染
setTimeout(() => render(), 100);

// 2. 大文件降级
if (docLength > 1_000_000) return;

// 3. 区间合并
pushOrMerge(ranges, start, end, source);
```

---

### Q3: 如何处理误判?

**A:** 三层保障机制:

**第一层: 保守判定**
- 默认倾向 `human` 而非 `ai`
- 模糊地带标记为 `unknown` 而非强制分类

**第二层: 人工修正**
```typescript
// 点击 CodeLens "❓ 标记来源"
vscode.window.showQuickPick(['AI 生成', '人工编写'])
```

**第三层: 配置调整**
```json
{
  "aiCodeTracker.strictMode": false,  // 宽松模式,减少误判
  "aiCodeTracker.largeInsertThreshold": 50  // 调高阈值
}
```

---

### Q4: 元数据如何跨团队共享?

**A:** 三种方案:

#### 方案 1: Git 共享 (推荐)
```bash
# 将 .provenance.json 提交到 Git
git add *.provenance.json
git commit -m "Add provenance metadata"
```

**.gitattributes 配置**:
```
*.provenance.json merge=union  # 自动合并,避免冲突
```

#### 方案 2: 本地团队共享
```bash
# 在 .cursor/settings.json 配置共享目录
{
  "aiCodeTracker.sharedMetaPath": "/shared/project/metadata/"
}
```

#### 方案 3: 云端同步
```typescript
// 定期上传到团队服务器
fetch('https://api.company.com/code-stats', {
    method: 'POST',
    body: JSON.stringify(stats)
});
```

---

### Q5: Git pull 下来的代码为什么是 unknown?

**A:** 这是当前的技术限制:
- 插件只能追踪**激活后**的操作
- 从磁盘读取的代码无法知道原始来源

**解决方案**:
1. **如果有元数据文件**: 自动加载 `.provenance.json`
2. **如果没有**: 可以配置为默认 `human` 或 `unknown`
3. **未来方案**: Git hook 集成,在 commit 时记录来源

---

### Q6: 如何确定 Cursor 的 AI 命令 ID?

**A:** 三种方法:

#### 方法 1: 查看 Keybindings
```bash
# 在 Cursor 中
Cmd+K Cmd+S → 搜索 "ai" / "chat" / "generate"
```

#### 方法 2: Developer Tools
```javascript
// Help > Toggle Developer Tools
// Console 中执行:
await vscode.commands.getCommands()
// 筛选包含 'cursor', 'ai', 'chat' 的命令
```

#### 方法 3: 监听所有命令 (调试用)
```typescript
const allCommands = await vscode.commands.getCommands();
allCommands.forEach(cmd => {
    if (cmd.includes('ai') || cmd.includes('cursor') || cmd.includes('chat')) {
        console.log(cmd);
    }
});
```

**已知的可能命令 ID**:
- `cursor.ai.generate`
- `cursor.ai.apply`
- `aichat.applyInEditor`
- `workbench.action.chat.open`

---

### Q7: 粘贴操作为什么有时候被误判为 AI?

**A:** 问题原因:
- VS Code 的 `clipboardPasteAction` 命令拦截不稳定
- 有些粘贴操作不会触发该命令

**解决方案**:

#### 方案 A: 强制绑定快捷键
```json
// package.json
{
  "keybindings": [{
    "command": "aiCodeTracker.paste",
    "key": "ctrl+v",
    "mac": "cmd+v",
    "when": "editorTextFocus"
  }]
}
```

```typescript
// 自定义粘贴命令
vscode.commands.registerCommand('aiCodeTracker.paste', async () => {
    isPasteAction = true;
    await vscode.commands.executeCommand('editor.action.clipboardPasteAction');
    setTimeout(() => isPasteAction = false, 100);
});
```

#### 方案 B: 降低误判影响
```typescript
// 粘贴通常是大段文本但无 AI 窗口期
if (insertLen > 100 && !isInAIWindow()) {
    source = 'unknown';  // 标记为灰色而非红色
}
```

---

### Q8: 如何禁用某些文件类型的追踪?

**A:** 配置文件白名单/黑名单:

```json
{
  "aiCodeTracker.excludePatterns": [
    "**/*.min.js",
    "**/*.map",
    "**/dist/**",
    "**/node_modules/**"
  ],
  "aiCodeTracker.includePatterns": [
    "**/*.ts",
    "**/*.tsx",
    "**/*.js",
    "**/*.jsx",
    "**/*.py"
  ]
}
```

```typescript
// 在 extension.ts 中检查
function shouldTrack(document: vscode.TextDocument): boolean {
    const config = vscode.workspace.getConfiguration('aiCodeTracker');
    const excludes = config.get<string[]>('excludePatterns', []);
    
    for (const pattern of excludes) {
        if (minimatch(document.uri.fsPath, pattern)) {
            return false;
        }
    }
    return true;
}
```

---

### Q9: 区间数据损坏怎么办?

**A:** 内置自我修复机制:

```typescript
function validateRanges(ranges: ProvenanceRange[], docLength: number): boolean {
    // 检查 1: 区间是否越界
    if (ranges.some(r => r.end > docLength)) {
        return false;
    }
    
    // 检查 2: 区间是否有重叠
    for (let i = 0; i < ranges.length - 1; i++) {
        if (ranges[i].end > ranges[i + 1].start) {
            return false;
        }
    }
    
    // 检查 3: 是否有间隙
    for (let i = 0; i < ranges.length - 1; i++) {
        if (ranges[i].end !== ranges[i + 1].start) {
            return false;
        }
    }
    
    return true;
}

// 使用
if (!validateRanges(ranges, docLength)) {
    logger.error('Range data corrupted, resetting...');
    rangeManager.clearFile(uri);
    rangeManager.initFile(uri, docLength);
}
```

---

### Q10: 如何导出统计报告?

**A:** 多种导出格式:

#### CSV 格式
```typescript
function exportCSV(stats: FileStats[]): string {
    const rows = ['File,Total Lines,AI Lines,Human Lines,AI %'];
    
    stats.forEach(s => {
        rows.push(`${s.file},${s.total},${s.ai},${s.human},${s.aiPercent}`);
    });
    
    return rows.join('\n');
}
```

#### Markdown 格式
```typescript
function exportMarkdown(stats: FileStats[]): string {
    let md = '# AI Code Statistics\n\n';
    md += '| File | Total | AI | Human | AI % |\n';
    md += '|------|-------|----|----|------|\n';
    
    stats.forEach(s => {
        md += `| ${s.file} | ${s.total} | ${s.ai} | ${s.human} | ${s.aiPercent}% |\n`;
    });
    
    return md;
}
```

#### JSON 格式
```typescript
function exportJSON(stats: FileStats[]): string {
    return JSON.stringify({
        generatedAt: new Date().toISOString(),
        project: vscode.workspace.name,
        files: stats
    }, null, 2);
}
```

---

## 最佳实践

### 1. 团队使用规范

#### 规范 A: 统一配置
创建 `.vscode/settings.json` 提交到 Git:
```json
{
  "aiCodeTracker.enableHighlight": true,
  "aiCodeTracker.humanColor": "rgba(0, 200, 0, 0.1)",
  "aiCodeTracker.aiColor": "rgba(200, 0, 0, 0.1)",
  "aiCodeTracker.persistMetadata": true
}
```

#### 规范 B: 定期审查
```bash
# 每周生成统计报告
# Cmd+Shift+P > AI Tracker: Export Report
```

#### 规范 C: 代码审查时关注
```markdown
# PR 模板中增加:
- [ ] AI 生成代码已人工审查
- [ ] AI 代码占比 < 50% (关键模块)
```

---

### 2. 个人学习建议

#### 观察自己的 AI 依赖度
```bash
# 每天结束时查看统计
Cmd+Shift+A

# 目标:
# Week 1: 了解当前依赖度
# Week 2-4: 尝试降低 AI 使用,提升理解深度
# Week 5+: 平衡使用 AI 提效和深度学习
```

#### 主动标记重要代码
```typescript
// 对于核心算法,主动标记为 human 确保认真思考
// 使用快捷键 Cmd+Shift+M 标记当前行
```

---

### 3. 性能优化建议

#### 针对大型项目
```json
{
  "aiCodeTracker.maxFileSize": 500000,  // 500KB
  "aiCodeTracker.debounceMs": 200,      // 延迟渲染
  "aiCodeTracker.enableInLargeFiles": false
}
```

#### 内存占用控制
```typescript
// 定期清理不活跃文件的元数据
setInterval(() => {
    const activeUris = new Set(
        vscode.window.visibleTextEditors.map(e => e.document.uri.toString())
    );
    
    for (const [uri] of fileProvenanceMap) {
        if (!activeUris.has(uri)) {
            // 保存到磁盘后清除内存
            persistToDisk(uri);
            fileProvenanceMap.delete(uri);
        }
    }
}, 60000);  // 每分钟清理一次
```

---

### 4. 数据安全建议

#### 敏感项目配置
```json
{
  "aiCodeTracker.persistMetadata": false,  // 不保存元数据
  "aiCodeTracker.remoteSync": false,       // 不上传云端
  "aiCodeTracker.logLevel": "error"        // 最小化日志
}
```

#### .gitignore 配置
```
# 如果不想共享元数据
*.provenance.json

# 插件日志
.vscode/ai-tracker.log
```

---

### 5. 调试技巧

#### 开启详细日志
```typescript
// 在 extension.ts 中
const logger = vscode.window.createOutputChannel('AI Tracker Debug');

function logChange(change: vscode.TextDocumentContentChangeEvent, source: SourceType) {
    logger.appendLine(`[${new Date().toISOString()}]`);
    logger.appendLine(`  Text: "${change.text.substring(0, 20)}..."`);
    logger.appendLine(`  Length: ${change.text.length}`);
    logger.appendLine(`  Source: ${source}`);
    logger.appendLine('---');
}
```

#### 查看区间状态
```typescript
// 注册诊断命令
vscode.commands.registerCommand('aiCodeTracker.diagnose', () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) return;
    
    const ranges = rangeManager.getRanges(editor.document.uri.toString());
    console.table(ranges);
    
    // 检查完整性
    const isValid = validateRanges(ranges, editor.document.getText().length);
    vscode.window.showInformationMessage(`数据完整性: ${isValid ? '✅' : '❌'}`);
});
```

---

### 6. 测试策略

#### 单元测试覆盖
```typescript
// 必须测试的边界情况
describe('Edge Cases', () => {
    it('空文件插入', () => { /* ... */ });
    it('文件开头插入', () => { /* ... */ });
    it('文件结尾插入', () => { /* ... */ });
    it('删除全部内容', () => { /* ... */ });
    it('替换全部内容', () => { /* ... */ });
    it('极长字符串插入', () => { /* ... */ });
    it('连续快速插入', () => { /* ... */ });
});
```

#### 集成测试场景
```typescript
// test/integration/realworld.test.ts
describe('Real World Scenarios', () => {
    it('AI 生成函数后手动修改参数', async () => {
        // 1. 模拟 AI 生成
        await simulateAIGeneration('function test() { return 1; }');
        
        // 2. 模拟手动修改
        await typeText('2');
        
        // 3. 验证元数据
        const ranges = getRanges();
        expect(ranges[0].source).toBe('ai');
        expect(ranges[1].source).toBe('human');
    });
});
```

---

### 7. 扩展开发建议

#### 插件架构设计原则
1. **单一职责**: 每个模块只做一件事
2. **依赖注入**: 便于测试和替换
3. **事件驱动**: 松耦合,易扩展
4. **容错设计**: 任何模块失败不影响核心功能

#### 未来扩展方向
```typescript
// 1. AST 级别追踪
class ASTProvenance {
    trackFunction(name: string, source: SourceType) { }
    trackClass(name: string, source: SourceType) { }
}

// 2. AI 内容指纹
class AIFingerprint {
    analyze(code: string): { isAI: boolean, confidence: number } { }
}

// 3. 团队 Dashboard
class TeamDashboard {
    aggregateStats(team: string[]): TeamStats { }
    showTrends(period: 'week' | 'month') { }
}
```

---

## 故障排除

### 问题: 插件无法激活
**症状**: 安装后没有任何反应

**检查步骤**:
1. 查看输出面板: `View > Output > AI Tracker`
2. 检查 `package.json` 的 `activationEvents`
3. 查看 VS Code 开发者工具 Console

**常见原因**:
- TypeScript 编译错误
- 依赖包未安装
- 权限问题

---

### 问题: 高亮显示错位
**症状**: 红绿色块位置不对

**原因**: 区间数据与文档内容不同步

**解决**:
```typescript
// 运行诊断命令
Cmd+Shift+P > AI Tracker: Diagnose

// 如果数据损坏,重置
Cmd+Shift+P > AI Tracker: Reset Current File
```

---

### 问题: 内存占用过高
**症状**: 编辑器卡顿,内存 > 500MB

**排查**:
```typescript
// 检查文件数量
console.log(fileProvenanceMap.size);

// 检查单个文件的区间数
const ranges = rangeManager.getRanges(uri);
console.log(ranges.length);
```

**解决**:
- 启用自动清理不活跃文件
- 降低渲染频率
- 排除大文件

---

## 参考资源

- [VS Code Extension API](https://code.visualstudio.com/api)
- [TypeScript 官方文档](https://www.typescriptlang.org/docs/)
- [区间树算法](https://en.wikipedia.org/wiki/Interval_tree)
- [编辑器 Diff 算法](https://neil.fraser.name/writing/diff/)

---

如有其他问题,欢迎提 Issue: [GitHub Issues](https://github.com/your-repo/issues)

