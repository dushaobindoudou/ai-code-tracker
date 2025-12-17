# 快速开始 - 5 分钟上手

## 第一步: 创建项目 (1 分钟)

```bash
# 安装脚手架 (如果还没有)
npm install -g yo generator-code

# 创建项目
yo code
```

**选择配置**:
- 类型: `New Extension (TypeScript)`
- 名称: `ai-code-tracker`
- 标识符: `ai-code-tracker`
- 描述: `Track AI-generated code in real-time`
- Git: `Yes`
- 包管理器: `pnpm`

```bash
cd ai-code-tracker
pnpm install
```

---

## 第二步: 复制核心代码 (2 分钟)

### 1. 创建 `src/extension.ts`

```typescript
import * as vscode from 'vscode';

// 类型定义
type SourceType = 'human' | 'ai' | 'unknown';
interface ProvenanceRange {
    start: number;
    end: number;
    source: SourceType;
}

// 全局状态
const fileRanges = new Map<string, ProvenanceRange[]>();

// 样式
const styles = {
    human: vscode.window.createTextEditorDecorationType({
        backgroundColor: 'rgba(0, 255, 0, 0.1)'
    }),
    ai: vscode.window.createTextEditorDecorationType({
        backgroundColor: 'rgba(255, 0, 0, 0.15)'
    })
};

export function activate(context: vscode.ExtensionContext) {
    console.log('AI Code Tracker 已激活');

    // 监听文本变更
    vscode.workspace.onDidChangeTextDocument(event => {
        if (event.document.uri.scheme !== 'file') return;

        const uri = event.document.uri.toString();
        let ranges = fileRanges.get(uri) || [];

        // 初始化
        if (ranges.length === 0 && event.document.getText().length > 0) {
            ranges = [{ start: 0, end: event.document.getText().length, source: 'unknown' }];
        }

        // 处理每个变更
        const sorted = [...event.contentChanges].sort((a, b) => b.rangeOffset - a.rangeOffset);
        
        for (const change of sorted) {
            // 简单判定: 单字符 = human, 长段 = ai
            const source: SourceType = change.text.length === 1 ? 'human' : 
                                        change.text.length > 30 ? 'ai' : 
                                        'unknown';

            ranges = updateRanges(
                ranges, 
                change.rangeOffset, 
                change.rangeLength, 
                change.text.length, 
                source
            );
        }

        fileRanges.set(uri, ranges);

        // 渲染
        const editor = vscode.window.activeTextEditor;
        if (editor && editor.document.uri.toString() === uri) {
            render(editor, ranges);
        }
    });

    // 切换编辑器时刷新
    vscode.window.onDidChangeActiveTextEditor(editor => {
        if (editor) {
            const ranges = fileRanges.get(editor.document.uri.toString()) || [];
            render(editor, ranges);
        }
    });

    // 统计命令
    context.subscriptions.push(
        vscode.commands.registerCommand('aiCodeTracker.showStats', () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor) return;

            const ranges = fileRanges.get(editor.document.uri.toString()) || [];
            const stats = calculateStats(ranges);
            
            vscode.window.showInformationMessage(
                `AI: ${stats.ai}% | Human: ${stats.human}% | Unknown: ${stats.unknown}%`
            );
        })
    );
}

// 区间更新算法
function updateRanges(
    ranges: ProvenanceRange[],
    start: number,
    deleteLen: number,
    insertLen: number,
    source: SourceType
): ProvenanceRange[] {
    const result: ProvenanceRange[] = [];
    const shift = insertLen - deleteLen;
    const deleteEnd = start + deleteLen;

    // 1. 保留左侧区间
    for (const r of ranges) {
        if (r.end <= start) {
            result.push(r);
        } else if (r.start < start) {
            result.push({ ...r, end: start });
        }
    }

    // 2. 插入新区间
    if (insertLen > 0) {
        const last = result[result.length - 1];
        if (last && last.source === source && last.end === start) {
            last.end += insertLen;
        } else {
            result.push({ start, end: start + insertLen, source });
        }
    }

    // 3. 平移右侧区间
    for (const r of ranges) {
        if (r.start >= deleteEnd) {
            const last = result[result.length - 1];
            const newStart = r.start + shift;
            const newEnd = r.end + shift;
            
            if (last && last.source === r.source && last.end === newStart) {
                last.end = newEnd;
            } else {
                result.push({ start: newStart, end: newEnd, source: r.source });
            }
        }
    }

    return result;
}

// 渲染高亮
function render(editor: vscode.TextEditor, ranges: ProvenanceRange[]) {
    const humanRanges: vscode.Range[] = [];
    const aiRanges: vscode.Range[] = [];

    ranges.forEach(r => {
        const range = new vscode.Range(
            editor.document.positionAt(r.start),
            editor.document.positionAt(r.end)
        );
        
        if (r.source === 'human') humanRanges.push(range);
        else if (r.source === 'ai') aiRanges.push(range);
    });

    editor.setDecorations(styles.human, humanRanges);
    editor.setDecorations(styles.ai, aiRanges);
}

// 统计计算
function calculateStats(ranges: ProvenanceRange[]) {
    let total = 0;
    const counts = { human: 0, ai: 0, unknown: 0 };

    ranges.forEach(r => {
        const len = r.end - r.start;
        total += len;
        counts[r.source] += len;
    });

    if (total === 0) return { human: 0, ai: 0, unknown: 0 };

    return {
        human: Math.round((counts.human / total) * 100),
        ai: Math.round((counts.ai / total) * 100),
        unknown: Math.round((counts.unknown / total) * 100)
    };
}

export function deactivate() {}
```

### 2. 更新 `package.json`

在 `"contributes"` 中添加:

```json
{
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
  }
}
```

---

## 第三步: 运行测试 (1 分钟)

```bash
# 编译
pnpm run compile

# 启动调试 (或按 F5)
# 会自动打开一个新的 VS Code 窗口
```

在新窗口中:

1. **创建新文件** `test.js`
2. **慢慢输入** `hello` → 应该显示**绿色背景**
3. **复制一大段代码粘贴** → 可能显示**红色背景**
4. **按 `Cmd+Shift+A`** → 查看统计

---

## 第四步: 优化判定规则 (1 分钟)

现在你已经有了一个可运行的 MVP！

### 改进点 1: 识别粘贴
```typescript
let isPaste = false;

// 在 activate 中添加
vscode.workspace.onDidTextDocumentChange(e => {
    // 检查是否是粘贴 (简单方式)
    if (e.contentChanges[0]?.text.length > 100) {
        // 可能是粘贴,暂时标记为 unknown 而非 ai
    }
});
```

### 改进点 2: 识别 Cursor AI
```typescript
// 记录最近是否使用了 AI 命令
let lastAITime = 0;

// 尝试监听 Cursor 命令 (需要找到正确的命令 ID)
try {
    vscode.commands.registerCommand('cursor.ai.generate', () => {
        lastAITime = Date.now();
    });
} catch (e) {
    // 命令可能不存在
}

// 在判定中使用
if (Date.now() - lastAITime < 5000 && change.text.length > 10) {
    source = 'ai'; // 5 秒内的大段变更 = AI
}
```

---

## 效果演示

### ✅ 正确识别人工输入
```javascript
// 你慢慢输入:
function hello() {
    return "world";
}
```
**结果**: 全部绿色 ✅

### ✅ 正确识别 AI 生成
```javascript
// 使用 Copilot/Cursor 生成:
function calculateFactorial(n) {
    if (n === 0) return 1;
    return n * calculateFactorial(n - 1);
}
```
**结果**: 全部红色 ✅

### ⚠️ 混合编辑
```javascript
// AI 生成了基础函数
function sum(a, b) {
    return a + b;
}

// 你手动修改参数名
function sum(x, y) {  // <- 这行部分变绿
    return x + y;
}
```
**结果**: 大部分红色,修改处绿色 ✅

---

## 下一步

### 阅读完整文档
- 📖 [README.md](./README.md) - 完整技术方案
- 🏗️ [ARCHITECTURE.md](./ARCHITECTURE.md) - 架构详解
- ✅ [CHECKLIST.md](./CHECKLIST.md) - 开发清单
- 🏢 [PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md) - 项目结构
- ❓ [FAQ.md](./FAQ.md) - 常见问题

### 增强功能
1. **数据持久化**: 让数据在关闭 VS Code 后保留
2. **人工修正**: 添加 UI 让用户可以修正误判
3. **统计面板**: 创建可视化的统计图表
4. **团队共享**: 支持元数据跨团队共享

### 参与贡献
- 🐛 报告 Bug: [Issues](https://github.com/your-repo/issues)
- 💡 提出建议: [Discussions](https://github.com/your-repo/discussions)
- 🔧 提交 PR: [Pull Requests](https://github.com/your-repo/pulls)

---

## 常见第一次运行问题

### Q: 按 F5 后报错 "Cannot find module"
```bash
# 确保已安装依赖
pnpm install

# 确保已编译
pnpm run compile
```

### Q: 插件没有激活
检查 `package.json` 中的 `activationEvents`:
```json
{
  "activationEvents": ["onStartupFinished"]
}
```

### Q: 没有看到高亮
1. 确保文件是 `file://` 协议 (不是 Output 面板等)
2. 尝试输入一些字符触发变更
3. 检查 Developer Tools Console 是否有错误

### Q: 如何调试
```typescript
// 在代码中添加日志
console.log('Source:', source);
console.log('Ranges:', ranges);

// 在 VS Code 中:
// Help > Toggle Developer Tools > Console
```

---

## 获取帮助

- 💬 QQ 群: xxxxx
- 📧 Email: support@example.com
- 🌐 官网: https://example.com

---

**恭喜! 你已经成功运行了一个 AI 代码追踪插件!** 🎉

现在开始根据 [CHECKLIST.md](./CHECKLIST.md) 逐步完善功能吧!

