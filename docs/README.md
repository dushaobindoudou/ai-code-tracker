# AI 代码溯源统计插件 - 技术实现指南

## 项目概述

### 核心目标
开发一个 VS Code/Cursor 插件,实时追踪并统计代码库中每一行代码的来源:
- **AI 生成**: 通过 Copilot、Cursor AI、Chat Apply 等生成的代码
- **人工编写**: 开发者手动输入、复制粘贴、IDE 工具生成的代码

### 应用场景
- 团队效能分析: 量化 AI 对开发效率的提升
- 代码审查辅助: 快速识别 AI 生成代码，加强审查
- 合规性追踪: 满足某些场景下对代码来源的审计要求
- 个人学习分析: 了解自己的 AI 依赖程度

---

## 技术方案设计

### 1. 核心思路: 工程化拦截

不同于事后的静态分析，本方案采用**过程拦截**策略:

```
开发者操作 → VS Code API 事件 → 拦截分析 → 元数据标记 → 实时可视化
```

**关键优势**:
- ✅ 实时性: 无需等待提交或保存
- ✅ 准确性: 基于操作过程而非代码特征
- ✅ 无侵入: 开发者无感知，不改变工作流
- ✅ 细粒度: 可以精确到字符级别

### 2. 数据结构设计

#### 元数据区间 (Provenance Range)
使用区间树结构维护每个文件的代码来源:

```typescript
interface ProvenanceRange {
    start: number;      // 起始偏移量 (字符级)
    end: number;        // 结束偏移量 (左闭右开)
    source: SourceType; // 来源类型
}

type SourceType = 'human' | 'ai' | 'unknown';
```

#### 全局状态管理
```typescript
// 文件 URI -> 区间列表的映射
const fileProvenanceMap = new Map<string, ProvenanceRange[]>();
```

**示例**: 一个文件的元数据可能是:
```
[
  { start: 0, end: 120, source: 'human' },    // 前 120 字符是手写的
  { start: 120, end: 350, source: 'ai' },     // 中间 230 字符是 AI 生成
  { start: 350, end: 500, source: 'human' }   // 最后 150 字符又是手写的
]
```

### 3. 核心算法: 动态区间更新

当文本发生变更时,需要:
1. **判定来源**: 分析本次变更是 AI 还是人类操作
2. **切除旧区间**: 删除被覆盖的部分
3. **插入新区间**: 添加新内容的元数据
4. **平移后续区间**: 调整后面所有代码的坐标
5. **合并同类项**: 优化相邻的同源区间

```typescript
function updateRanges(
    ranges: ProvenanceRange[],
    start: number,        // 变更位置
    deleteLen: number,    // 删除长度
    insertLen: number,    // 插入长度
    newSource: SourceType // 新内容来源
): ProvenanceRange[]
```

---

## Cursor 环境的特殊挑战

由于 Cursor 是 VS Code 的 Hard Fork,AI 功能是原生集成的,存在以下特殊挑战:

### 挑战 1: 流式写入 (Streaming Edits)
**现象**: Cursor 的 Cmd+K 和 Chat Apply 采用流式输出,会触发几十上百次微小的连续 `TextChange` 事件。

**误判风险**: 可能被误判为"极快的手速"。

**解决方案**: 
- 引入时间窗口防抖机制
- 如果 100ms 内连续发生非键盘触发的变动且累计超过阈值 → 判定为 AI 流式生成
- 将整个时间段的字符归并为 AI 来源

### 挑战 2: Tab 键的歧义
Tab 键在 Cursor 中有**两种完全不同的行为**:

| 场景 | 表现 | 来源判定 |
|-----|------|---------|
| **LSP 补全** | 从下拉列表选词 (`useState`) | ✅ Human/Tool |
| **Ghost Text** | 接受灰色的 AI 预测代码 | ❌ AI |

**关键难点**: VS Code API 无法直接区分这两种情况。

**解决思路**:
```typescript
if (按下 Tab 键) {
    if (SuggestWidget 可见) → Human (LSP 补全)
    else if (文本大量增加 || 包含换行) → AI (Ghost Text)
    else → Human (可能是制表符)
}
```

### 挑战 3: 影子工作区 (Shadow Workspace)
Cursor 后台运行影子工作区做索引,可能污染统计数据。

**解决方案**: 严格过滤 `event.document.uri.scheme`,只统计 `file://` 协议且在可见编辑器中的文件。

---

## 来源判定规则 (白名单策略)

采用**"除非明确知道是 Human,否则标记为 AI"**的保守策略:

### ✅ 明确的 Human/Tool 来源

| 操作类型 | 特征 | 拦截方法 |
|---------|------|----------|
| **键盘单字输入** | `text.length === 1` 且无粘贴标志 | TextChange 特征 |
| **复制粘贴** | 触发 `clipboardPasteAction` 命令 | 命令监听 + 标志位 |
| **多光标编辑** | 多个 change 内容完全相同 | TextChange 特征 |
| **撤销/重做** | `event.reason === Undo/Redo` | TextChange 属性 |
| **LSP 补全** | 短字符串 (<30) 且无换行 | TextChange 特征 |
| **Snippet 插入** | 包含占位符跳转 | 命令监听 |
| **格式化工具** | `formatDocument` 命令 | 命令监听 |
| **重构操作** | `Rename Symbol` 等命令 | 命令监听 |
| **查找替换** | 批量相同替换 | TextChange 模式 |

### ❌ 判定为 AI 的情况
- 长段插入 (>30 字符) 且包含换行
- 未捕获到任何 Human 操作信号的大段变更
- 在"AI 生成窗口期"内的所有变更 (见下节)

### ⚠️ 灰色地带 (Unknown)
对于无法确定的情况,**不要强行分类**,标记为 `unknown`,在 UI 上用灰色显示。

---

## MVP 代码实现

### 项目初始化
```bash
# 安装 VS Code Extension 脚手架
npm install -g yo generator-code

# 创建项目
yo code

# 选择:
# - TypeScript
# - 输入插件名称: ai-code-tracker
```

### 核心代码: extension.ts

```typescript
import * as vscode from 'vscode';

// --- 类型定义 ---
type SourceType = 'human' | 'ai' | 'unknown';

interface ProvenanceRange {
    start: number;
    end: number;
    source: SourceType;
}

// --- 全局状态 ---
const fileProvenanceMap = new Map<string, ProvenanceRange[]>();

// 命令标志位
let isPasteAction = false;
let isUndoRedoAction = false;
let lastAICommandTime = 0; // AI 命令触发时间

// --- 样式定义 ---
const styles = {
    human: vscode.window.createTextEditorDecorationType({
        backgroundColor: 'rgba(0, 255, 0, 0.1)',
        overviewRulerColor: 'rgba(0, 255, 0, 0.5)',
        overviewRulerLane: vscode.OverviewRulerLane.Right
    }),
    ai: vscode.window.createTextEditorDecorationType({
        backgroundColor: 'rgba(255, 0, 0, 0.15)',
        overviewRulerColor: 'rgba(255, 0, 0, 0.5)',
        overviewRulerLane: vscode.OverviewRulerLane.Right
    }),
    unknown: vscode.window.createTextEditorDecorationType({
        backgroundColor: 'rgba(128, 128, 128, 0.1)',
        overviewRulerColor: 'rgba(128, 128, 128, 0.3)',
        overviewRulerLane: vscode.OverviewRulerLane.Right
    })
};

export function activate(context: vscode.ExtensionContext) {
    console.log('AI Code Tracker 已激活 (Cursor 优化版)');

    // 1. 监听文本变更 (核心拦截器)
    vscode.workspace.onDidChangeTextDocument(event => {
        const uri = event.document.uri.toString();
        
        // 过滤非代码文件
        if (event.document.uri.scheme !== 'file') return;

        // 初始化元数据
        let ranges = fileProvenanceMap.get(uri) || [];
        if (ranges.length === 0 && event.document.getText().length > 0) {
            ranges.push({ 
                start: 0, 
                end: event.document.getText().length, 
                source: 'unknown' 
            });
        }

        // 倒序处理变更 (保持坐标正确性)
        const sortedChanges = event.contentChanges.sort(
            (a, b) => b.rangeOffset - a.rangeOffset
        );

        for (const change of sortedChanges) {
            const start = change.rangeOffset;
            const deleteLen = change.rangeLength;
            const insertLen = change.text.length;
            const text = change.text;

            // --- 来源判定核心逻辑 ---
            let source: SourceType = 'ai'; // 默认假设是 AI

            // 规则 1: 撤销/重做
            if (event.reason === vscode.TextDocumentChangeReason.Undo || 
                event.reason === vscode.TextDocumentChangeReason.Redo) {
                source = 'human';
            }
            // 规则 2: 单字符输入
            else if (insertLen === 1 && !isPasteAction) {
                source = 'human';
            }
            // 规则 3: 粘贴操作
            else if (isPasteAction) {
                source = 'human';
            }
            // 规则 4: 多光标编辑
            else if (event.contentChanges.length > 1 && 
                     event.contentChanges.every(c => c.text === text)) {
                source = 'human';
            }
            // 规则 5: 纯删除
            else if (insertLen === 0 && deleteLen > 0) {
                source = 'human';
            }
            // 规则 6: 短字符串插入 (可能是 LSP 补全)
            else if (!text.includes('\n') && insertLen < 30) {
                source = 'human';
            }
            // 规则 7: AI 生成窗口期
            else if (Date.now() - lastAICommandTime < 5000) {
                source = 'ai'; // 5 秒内明确标记为 AI
            }
            // 规则 8: 其他长段插入
            else if (insertLen > 30 || text.includes('\n')) {
                // 这里是模糊地带,可以标记为 unknown
                source = 'unknown'; 
            }

            // 更新区间
            ranges = updateRanges(ranges, start, deleteLen, insertLen, source);
        }

        fileProvenanceMap.set(uri, ranges);

        // 实时渲染
        const editor = vscode.window.activeTextEditor;
        if (editor && editor.document.uri.toString() === uri) {
            renderDecorations(editor, ranges);
        }
    });

    // 2. 切换编辑器时刷新
    vscode.window.onDidChangeActiveTextEditor(editor => {
        if (editor && editor.document.uri.scheme === 'file') {
            const ranges = fileProvenanceMap.get(
                editor.document.uri.toString()
            ) || [];
            renderDecorations(editor, ranges);
        }
    });

    // 3. 注册统计命令
    context.subscriptions.push(
        vscode.commands.registerCommand('aiCodeTracker.showStats', () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor) return;

            const ranges = fileProvenanceMap.get(
                editor.document.uri.toString()
            ) || [];
            
            const stats = calculateStats(ranges);
            vscode.window.showInformationMessage(
                `AI: ${stats.ai}% | Human: ${stats.human}% | Unknown: ${stats.unknown}%`
            );
        })
    );
}

/**
 * 区间更新算法
 */
function updateRanges(
    ranges: ProvenanceRange[],
    start: number,
    deleteLen: number,
    insertLen: number,
    newSource: SourceType
): ProvenanceRange[] {
    const result: ProvenanceRange[] = [];
    const shift = insertLen - deleteLen;
    const deleteEnd = start + deleteLen;

    // 1. 处理变更点之前的区间
    for (const range of ranges) {
        if (range.end <= start) {
            result.push(range);
        } else if (range.start >= deleteEnd) {
            continue; // 稍后处理
        } else {
            // 重叠区间,保留左半部分
            if (range.start < start) {
                result.push({ ...range, end: start });
            }
        }
    }

    // 2. 插入新区间
    if (insertLen > 0) {
        const prev = result[result.length - 1];
        if (prev && prev.source === newSource && prev.end === start) {
            prev.end += insertLen; // 合并
        } else {
            result.push({ start, end: start + insertLen, source: newSource });
        }
    }

    // 3. 平移后续区间
    for (const range of ranges) {
        if (range.start >= deleteEnd) {
            pushOrMerge(result, range.start + shift, range.end + shift, range.source);
        } else if (range.end > deleteEnd) {
            // 右侧残留部分
            const remainingLen = range.end - deleteEnd;
            pushOrMerge(result, start + insertLen, start + insertLen + remainingLen, range.source);
        }
    }

    return result;
}

function pushOrMerge(
    ranges: ProvenanceRange[], 
    start: number, 
    end: number, 
    source: SourceType
) {
    if (start >= end) return;
    const last = ranges[ranges.length - 1];
    if (last && last.source === source && last.end === start) {
        last.end = end;
    } else {
        ranges.push({ start, end, source });
    }
}

/**
 * 渲染高亮
 */
function renderDecorations(
    editor: vscode.TextEditor, 
    ranges: ProvenanceRange[]
) {
    const humanRanges: vscode.Range[] = [];
    const aiRanges: vscode.Range[] = [];
    const unknownRanges: vscode.Range[] = [];

    const docLen = editor.document.getText().length;

    ranges.forEach(r => {
        if (r.start >= docLen) return;
        const end = Math.min(r.end, docLen);

        const startPos = editor.document.positionAt(r.start);
        const endPos = editor.document.positionAt(end);
        const range = new vscode.Range(startPos, endPos);

        if (r.source === 'human') humanRanges.push(range);
        else if (r.source === 'ai') aiRanges.push(range);
        else unknownRanges.push(range);
    });

    editor.setDecorations(styles.human, humanRanges);
    editor.setDecorations(styles.ai, aiRanges);
    editor.setDecorations(styles.unknown, unknownRanges);
}

/**
 * 统计百分比
 */
function calculateStats(ranges: ProvenanceRange[]) {
    let totalLen = 0;
    const counts = { human: 0, ai: 0, unknown: 0 };

    ranges.forEach(r => {
        const len = r.end - r.start;
        totalLen += len;
        counts[r.source] += len;
    });

    if (totalLen === 0) return { human: 0, ai: 0, unknown: 0 };

    return {
        human: Math.round((counts.human / totalLen) * 100),
        ai: Math.round((counts.ai / totalLen) * 100),
        unknown: Math.round((counts.unknown / totalLen) * 100)
    };
}

export function deactivate() {}
```

### package.json 配置

```json
{
  "name": "ai-code-tracker",
  "displayName": "AI Code Tracker",
  "description": "实时追踪并统计 AI 生成的代码",
  "version": "0.1.0",
  "engines": {
    "vscode": "^1.85.0"
  },
  "categories": ["Other"],
  "activationEvents": ["onStartupFinished"],
  "main": "./out/extension.js",
  "contributes": {
    "commands": [
      {
        "command": "aiCodeTracker.showStats",
        "title": "AI Tracker: 显示统计"
      }
    ],
    "keybindings": [
      {
        "command": "aiCodeTracker.showStats",
        "key": "ctrl+shift+a",
        "mac": "cmd+shift+a"
      }
    ]
  },
  "scripts": {
    "vscode:prepublish": "pnpm run compile",
    "compile": "tsc -p ./",
    "watch": "tsc -watch -p ./"
  },
  "devDependencies": {
    "@types/vscode": "^1.85.0",
    "@types/node": "^20.x",
    "typescript": "^5.3.0"
  }
}
```

### 运行测试
```bash
# 编译
pnpm install
pnpm run compile

# 按 F5 启动调试
# 在新窗口中:
# 1. 手动输入代码 → 应显示绿色
# 2. 使用 Cursor AI 生成代码 → 应显示红色
# 3. 按 Cmd+Shift+A 查看统计
```

---

## 高级优化方案

### 方案 1: 命令拦截 (提高准确性)

通过监听 AI 相关命令,建立"确定性证据链":

```typescript
// 监听 Cursor 的 AI 命令
const aiCommands = [
    'cursor.ai.generate',
    'cursor.ai.apply',
    'aichat.applycode'
];

aiCommands.forEach(cmd => {
    try {
        vscode.commands.registerCommand(cmd, async (...args) => {
            // 标记进入 AI 生成窗口期
            lastAICommandTime = Date.now();
            
            // 执行原命令
            return await vscode.commands.executeCommand(`default:${cmd}`, ...args);
        });
    } catch (e) {
        // 命令可能不存在或无法拦截
        console.log(`无法拦截命令: ${cmd}`);
    }
});
```

**注意**: 需要通过 Cursor 的 Keybindings 反查实际的命令 ID。

### 方案 2: 数据持久化 (跨会话追踪)

当前数据只存在内存中,关闭编辑器后丢失。改进方案:

#### 方案 2.1: 本地文件存储
```typescript
// 在文件保存时,同步保存元数据
vscode.workspace.onDidSaveTextDocument(document => {
    const uri = document.uri.toString();
    const ranges = fileProvenanceMap.get(uri);
    
    if (ranges) {
        const metaPath = document.uri.fsPath + '.provenance.json';
        fs.writeFileSync(metaPath, JSON.stringify(ranges, null, 2));
    }
});

// 在文件打开时,加载元数据
vscode.workspace.onDidOpenTextDocument(document => {
    const metaPath = document.uri.fsPath + '.provenance.json';
    if (fs.existsSync(metaPath)) {
        const ranges = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        fileProvenanceMap.set(document.uri.toString(), ranges);
    }
});
```

**建议**: 将 `.provenance.json` 加入 `.gitignore`,或根据团队需求决定是否共享。

#### 方案 2.2: 后端服务聚合
```typescript
// 定期上传统计数据到团队服务器
setInterval(() => {
    const stats = aggregateAllStats();
    fetch('https://your-backend.com/api/stats', {
        method: 'POST',
        body: JSON.stringify({
            developer: os.userInfo().username,
            timestamp: Date.now(),
            data: stats
        })
    });
}, 60000); // 每分钟上传一次
```

### 方案 3: 人工修正 UI (解决信任危机)

增加交互式修正功能:

```typescript
// 在行号旁显示来源图标
class ProvenanceCodeLensProvider implements vscode.CodeLensProvider {
    provideCodeLenses(document: vscode.TextDocument): vscode.CodeLens[] {
        const ranges = fileProvenanceMap.get(document.uri.toString()) || [];
        const lenses: vscode.CodeLens[] = [];

        ranges.forEach(r => {
            if (r.source === 'unknown') {
                const range = new vscode.Range(
                    document.positionAt(r.start),
                    document.positionAt(r.end)
                );
                
                lenses.push(new vscode.CodeLens(range, {
                    title: '❓ 来源未知 - 点击标记',
                    command: 'aiCodeTracker.markSource',
                    arguments: [document.uri, r]
                }));
            }
        });

        return lenses;
    }
}

// 注册 CodeLens
context.subscriptions.push(
    vscode.languages.registerCodeLensProvider('*', new ProvenanceCodeLensProvider())
);

// 注册标记命令
vscode.commands.registerCommand('aiCodeTracker.markSource', async (uri, range) => {
    const choice = await vscode.window.showQuickPick(['AI 生成', '人工编写'], {
        placeHolder: '请选择这段代码的来源'
    });
    
    if (choice) {
        range.source = choice === 'AI 生成' ? 'ai' : 'human';
        // 触发重新渲染
        const editor = vscode.window.activeTextEditor;
        if (editor) renderDecorations(editor, fileProvenanceMap.get(uri.toString()) || []);
    }
});
```

### 方案 4: 性能优化

对于大文件,实时计算可能导致卡顿:

```typescript
// 使用防抖,延迟渲染
let renderTimer: NodeJS.Timeout | null = null;

function scheduleRender(editor: vscode.TextEditor, ranges: ProvenanceRange[]) {
    if (renderTimer) clearTimeout(renderTimer);
    
    renderTimer = setTimeout(() => {
        renderDecorations(editor, ranges);
    }, 100); // 100ms 防抖
}

// 对超大文件禁用实时追踪
if (document.getText().length > 1000000) { // 100 万字符
    console.log('文件过大,跳过追踪');
    return;
}
```

---

## CTO 级评审标准

如果要将此项目推广到整个团队,需要达到以下标准:

### ✅ 数据可信度
- [ ] 误判率 < 5%
- [ ] 提供人工修正机制
- [ ] 明确区分"确定"和"推测"

### ✅ 数据持久性
- [ ] 支持跨会话保留
- [ ] 可选的团队共享机制
- [ ] Git 集成 (元数据跟随代码)

### ✅ 性能要求
- [ ] 不影响正常编码体验
- [ ] 大文件自动降级
- [ ] 内存占用 < 100MB

### ✅ 可维护性
- [ ] 模块化设计
- [ ] 单元测试覆盖 > 80%
- [ ] 详细的日志输出

### ✅ 用户体验
- [ ] 可配置的高亮颜色
- [ ] 一键开关追踪功能
- [ ] 清晰的统计报告导出

---

## 已知局限性与未来展望

### 当前局限
1. **无法追溯历史代码**: 只能追踪插件激活后的新增代码
2. **Git 拉取代码为 Unknown**: 从远程拉取的代码无法判定来源
3. **依赖 Cursor 行为稳定性**: Cursor 版本更新可能导致判定失效
4. **跨文件重构**: 大规模重构操作可能干扰判定

### 未来优化方向
1. **Git 集成**: 
   - 元数据随 commit 提交
   - 在 PR 中显示 AI 代码占比

---

## 快速开始

```bash
# 1. 克隆并安装
git clone <your-repo>
cd ai-code-tracker
pnpm install

# 2. 开发调试
pnpm run watch  # 自动编译
# 按 F5 启动调试

# 3. 打包发布
pnpm run vscode:prepublish
vsce package
```

---

## 贡献指南

欢迎提交 Issue 和 PR,重点关注:
- 🐛 误判案例 (附上复现步骤)
- 💡 新的判定规则建议
- 🚀 性能优化方案
- 📊 统计报告增强

---

## 许可证
MIT License

---

**注意**: 本项目为实验性质,不保证 100% 准确。建议仅用于参考,不应作为绩效考核的唯一依据。

