# 项目结构说明

## 完整目录结构

```
ai-code-tracker/
├── src/                          # 源代码目录
│   ├── extension.ts              # 插件入口文件
│   ├── core/                     # 核心逻辑模块
│   │   ├── rangeManager.ts       # 区间管理器
│   │   ├── sourceClassifier.ts   # 来源判定引擎
│   │   ├── eventAnalyzer.ts      # 事件分析器
│   │   └── types.ts              # 类型定义
│   ├── providers/                # VS Code Provider
│   │   ├── decorationProvider.ts # 高亮装饰提供者
│   │   ├── codeLensProvider.ts   # CodeLens 提供者
│   │   └── webviewProvider.ts    # 统计面板提供者
│   ├── persistence/              # 数据持久化
│   │   ├── localStore.ts         # 本地文件存储
│   │   └── remoteSync.ts         # 远程同步 (可选)
│   ├── commands/                 # 命令处理
│   │   ├── showStats.ts          # 显示统计命令
│   │   ├── toggleHighlight.ts    # 切换高亮命令
│   │   └── markSource.ts         # 标记来源命令
│   └── utils/                    # 工具函数
│       ├── logger.ts             # 日志工具
│       ├── config.ts             # 配置读取
│       └── stats.ts              # 统计计算
├── test/                         # 测试目录
│   ├── unit/                     # 单元测试
│   │   ├── rangeManager.test.ts
│   │   └── sourceClassifier.test.ts
│   └── integration/              # 集成测试
│       └── extension.test.ts
├── resources/                    # 资源文件
│   ├── icons/                    # 图标
│   │   ├── ai.svg
│   │   └── human.svg
│   └── webview/                  # Webview 静态资源
│       ├── stats.html
│       ├── stats.css
│       └── stats.js
├── .vscode/                      # VS Code 配置
│   ├── launch.json               # 调试配置
│   ├── tasks.json                # 任务配置
│   └── extensions.json           # 推荐插件
├── package.json                  # 插件清单
├── tsconfig.json                 # TypeScript 配置
├── .gitignore                    # Git 忽略文件
├── .eslintrc.json                # ESLint 配置
├── README.md                     # 项目说明
├── ARCHITECTURE.md               # 架构文档
├── CHECKLIST.md                  # 开发检查清单
└── CHANGELOG.md                  # 变更日志
```

---

## 核心模块详解

### 1. extension.ts (入口文件)

**职责**: 插件生命周期管理,事件注册,模块协调

```typescript
import * as vscode from 'vscode';
import { RangeManager } from './core/rangeManager';
import { SourceClassifier } from './core/sourceClassifier';
import { EventAnalyzer } from './core/eventAnalyzer';
import { DecorationProvider } from './providers/decorationProvider';
import { registerCommands } from './commands';

let rangeManager: RangeManager;
let sourceClassifier: SourceClassifier;
let eventAnalyzer: EventAnalyzer;
let decorationProvider: DecorationProvider;

export function activate(context: vscode.ExtensionContext) {
    // 初始化模块
    rangeManager = new RangeManager();
    sourceClassifier = new SourceClassifier();
    eventAnalyzer = new EventAnalyzer();
    decorationProvider = new DecorationProvider();

    // 注册事件监听
    context.subscriptions.push(
        vscode.workspace.onDidChangeTextDocument(onTextDocumentChange)
    );

    // 注册命令
    registerCommands(context, { rangeManager, decorationProvider });

    console.log('AI Code Tracker 已激活');
}

function onTextDocumentChange(event: vscode.TextDocumentChangeEvent) {
    // 委托给事件分析器处理
    eventAnalyzer.analyze(event, sourceClassifier, rangeManager);
    decorationProvider.refresh();
}

export function deactivate() {
    // 清理资源
}
```

### 2. core/rangeManager.ts (区间管理器)

**职责**: 维护文件元数据,执行区间更新算法

```typescript
import { ProvenanceRange, SourceType } from './types';

export class RangeManager {
    private fileRanges = new Map<string, ProvenanceRange[]>();

    /**
     * 获取文件的区间列表
     */
    getRanges(uri: string): ProvenanceRange[] {
        return this.fileRanges.get(uri) || [];
    }

    /**
     * 更新区间
     */
    updateRanges(
        uri: string,
        start: number,
        deleteLen: number,
        insertLen: number,
        source: SourceType
    ): void {
        const ranges = this.getRanges(uri);
        const updated = this.computeUpdate(ranges, start, deleteLen, insertLen, source);
        this.fileRanges.set(uri, updated);
    }

    /**
     * 核心算法: 计算更新后的区间
     */
    private computeUpdate(
        ranges: ProvenanceRange[],
        start: number,
        deleteLen: number,
        insertLen: number,
        source: SourceType
    ): ProvenanceRange[] {
        // 算法实现 (见 README.md)
        // ...
    }

    /**
     * 初始化文件
     */
    initFile(uri: string, length: number): void {
        if (!this.fileRanges.has(uri)) {
            this.fileRanges.set(uri, [
                { start: 0, end: length, source: 'unknown' }
            ]);
        }
    }

    /**
     * 清除文件数据
     */
    clearFile(uri: string): void {
        this.fileRanges.delete(uri);
    }
}
```

### 3. core/sourceClassifier.ts (来源判定引擎)

**职责**: 分析文本变更,判断代码来源

```typescript
import * as vscode from 'vscode';
import { SourceType } from './types';

export class SourceClassifier {
    private isPasteActive = false;
    private lastAICommandTime = 0;

    /**
     * 判定单次变更的来源
     */
    classify(
        change: vscode.TextDocumentContentChangeEvent,
        event: vscode.TextDocumentChangeEvent
    ): SourceType {
        // 规则 1: 撤销/重做
        if (this.isUndoRedo(event)) {
            return 'human';
        }

        // 规则 2: 单字符输入
        if (this.isSingleChar(change) && !this.isPasteActive) {
            return 'human';
        }

        // 规则 3: 粘贴
        if (this.isPasteActive) {
            return 'human';
        }

        // 规则 4: AI 窗口期
        if (this.isInAIWindow()) {
            return 'ai';
        }

        // 规则 5: 多光标
        if (this.isMultiCursor(event)) {
            return 'human';
        }

        // 规则 6: 短字符串 LSP 补全
        if (this.isLikelyCompletion(change)) {
            return 'human';
        }

        // 规则 7: 长段插入或包含换行
        if (this.isLargeInsert(change)) {
            return 'unknown'; // 模糊地带
        }

        return 'human'; // 默认倾向 human
    }

    /**
     * 设置粘贴状态
     */
    setPasteActive(): void {
        this.isPasteActive = true;
        setTimeout(() => this.isPasteActive = false, 50);
    }

    /**
     * 记录 AI 命令触发
     */
    recordAICommand(): void {
        this.lastAICommandTime = Date.now();
    }

    // 私有辅助方法
    private isUndoRedo(event: vscode.TextDocumentChangeEvent): boolean {
        return event.reason === vscode.TextDocumentChangeReason.Undo ||
               event.reason === vscode.TextDocumentChangeReason.Redo;
    }

    private isSingleChar(change: vscode.TextDocumentContentChangeEvent): boolean {
        return change.text.length === 1;
    }

    private isInAIWindow(): boolean {
        return Date.now() - this.lastAICommandTime < 5000;
    }

    private isMultiCursor(event: vscode.TextDocumentChangeEvent): boolean {
        const changes = event.contentChanges;
        return changes.length > 1 && 
               changes.every(c => c.text === changes[0].text);
    }

    private isLikelyCompletion(change: vscode.TextDocumentContentChangeEvent): boolean {
        return !change.text.includes('\n') && 
               change.text.length < 30;
    }

    private isLargeInsert(change: vscode.TextDocumentContentChangeEvent): boolean {
        return change.text.length > 30 || 
               change.text.includes('\n');
    }
}
```

### 4. core/eventAnalyzer.ts (事件分析器)

**职责**: 处理 VS Code 事件,协调分类器和管理器

```typescript
import * as vscode from 'vscode';
import { SourceClassifier } from './sourceClassifier';
import { RangeManager } from './rangeManager';

export class EventAnalyzer {
    analyze(
        event: vscode.TextDocumentChangeEvent,
        classifier: SourceClassifier,
        manager: RangeManager
    ): void {
        const uri = event.document.uri.toString();

        // 过滤非文件
        if (event.document.uri.scheme !== 'file') {
            return;
        }

        // 初始化
        manager.initFile(uri, event.document.getText().length);

        // 倒序处理变更
        const sorted = [...event.contentChanges].sort(
            (a, b) => b.rangeOffset - a.rangeOffset
        );

        for (const change of sorted) {
            // 判定来源
            const source = classifier.classify(change, event);

            // 更新区间
            manager.updateRanges(
                uri,
                change.rangeOffset,
                change.rangeLength,
                change.text.length,
                source
            );
        }
    }
}
```

### 5. providers/decorationProvider.ts (高亮装饰提供者)

**职责**: 管理编辑器高亮样式

```typescript
import * as vscode from 'vscode';
import { RangeManager } from '../core/rangeManager';

export class DecorationProvider {
    private humanDecoration: vscode.TextEditorDecorationType;
    private aiDecoration: vscode.TextEditorDecorationType;
    private unknownDecoration: vscode.TextEditorDecorationType;

    constructor(private rangeManager: RangeManager) {
        this.humanDecoration = vscode.window.createTextEditorDecorationType({
            backgroundColor: 'rgba(0, 255, 0, 0.1)'
        });
        this.aiDecoration = vscode.window.createTextEditorDecorationType({
            backgroundColor: 'rgba(255, 0, 0, 0.15)'
        });
        this.unknownDecoration = vscode.window.createTextEditorDecorationType({
            backgroundColor: 'rgba(128, 128, 128, 0.1)'
        });
    }

    refresh(): void {
        const editor = vscode.window.activeTextEditor;
        if (!editor) return;

        const ranges = this.rangeManager.getRanges(editor.document.uri.toString());
        this.render(editor, ranges);
    }

    private render(editor: vscode.TextEditor, ranges: ProvenanceRange[]): void {
        const humanRanges: vscode.Range[] = [];
        const aiRanges: vscode.Range[] = [];
        const unknownRanges: vscode.Range[] = [];

        ranges.forEach(r => {
            const range = new vscode.Range(
                editor.document.positionAt(r.start),
                editor.document.positionAt(r.end)
            );

            if (r.source === 'human') humanRanges.push(range);
            else if (r.source === 'ai') aiRanges.push(range);
            else unknownRanges.push(range);
        });

        editor.setDecorations(this.humanDecoration, humanRanges);
        editor.setDecorations(this.aiDecoration, aiRanges);
        editor.setDecorations(this.unknownDecoration, unknownRanges);
    }

    dispose(): void {
        this.humanDecoration.dispose();
        this.aiDecoration.dispose();
        this.unknownDecoration.dispose();
    }
}
```

### 6. commands/showStats.ts (统计命令)

**职责**: 显示代码来源统计

```typescript
import * as vscode from 'vscode';
import { RangeManager } from '../core/rangeManager';
import { calculateStats } from '../utils/stats';

export function registerShowStatsCommand(
    context: vscode.ExtensionContext,
    rangeManager: RangeManager
): void {
    const command = vscode.commands.registerCommand(
        'aiCodeTracker.showStats',
        () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor) {
                vscode.window.showWarningMessage('请先打开一个文件');
                return;
            }

            const ranges = rangeManager.getRanges(
                editor.document.uri.toString()
            );
            const stats = calculateStats(ranges);

            vscode.window.showInformationMessage(
                `AI: ${stats.ai}% | Human: ${stats.human}% | Unknown: ${stats.unknown}%`
            );
        }
    );

    context.subscriptions.push(command);
}
```

---

## 数据流示例

### 场景: 用户输入 "hello"

```
1. 用户按下 'h'
   ↓
2. VS Code 触发事件
   onDidChangeTextDocument(event)
   ↓
3. extension.ts 接收
   onTextDocumentChange(event)
   ↓
4. 委托给 EventAnalyzer
   eventAnalyzer.analyze(event, classifier, manager)
   ↓
5. EventAnalyzer 调用 SourceClassifier
   source = classifier.classify(change, event)
   返回: 'human'
   ↓
6. EventAnalyzer 调用 RangeManager
   manager.updateRanges(uri, 0, 0, 1, 'human')
   ↓
7. RangeManager 更新内部数据
   fileRanges.set(uri, [{ start: 0, end: 1, source: 'human' }])
   ↓
8. DecorationProvider 刷新渲染
   decorationProvider.refresh()
   ↓
9. 编辑器显示绿色高亮
```

---

## 测试结构

### 单元测试示例

```typescript
// test/unit/rangeManager.test.ts
import { describe, it, expect } from 'vitest';
import { RangeManager } from '../../src/core/rangeManager';

describe('RangeManager', () => {
    it('应正确初始化文件', () => {
        const manager = new RangeManager();
        manager.initFile('file:///test.ts', 100);
        
        const ranges = manager.getRanges('file:///test.ts');
        expect(ranges).toEqual([
            { start: 0, end: 100, source: 'unknown' }
        ]);
    });

    it('应正确处理单字符插入', () => {
        const manager = new RangeManager();
        manager.initFile('file:///test.ts', 10);
        manager.updateRanges('file:///test.ts', 5, 0, 1, 'human');

        const ranges = manager.getRanges('file:///test.ts');
        expect(ranges.length).toBe(3);
        expect(ranges[1]).toEqual({ start: 5, end: 6, source: 'human' });
    });
});
```

---

## 配置文件示例

### package.json (关键部分)

```json
{
  "name": "ai-code-tracker",
  "displayName": "AI Code Tracker",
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
      },
      {
        "command": "aiCodeTracker.toggleHighlight",
        "title": "AI Tracker: 切换高亮"
      }
    ],
    "configuration": {
      "title": "AI Code Tracker",
      "properties": {
        "aiCodeTracker.enableHighlight": {
          "type": "boolean",
          "default": true,
          "description": "是否启用实时高亮"
        },
        "aiCodeTracker.humanColor": {
          "type": "string",
          "default": "rgba(0, 255, 0, 0.1)",
          "description": "人工代码高亮颜色"
        },
        "aiCodeTracker.aiColor": {
          "type": "string",
          "default": "rgba(255, 0, 0, 0.15)",
          "description": "AI 代码高亮颜色"
        }
      }
    },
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
    "watch": "tsc -watch -p ./",
    "test": "vitest"
  },
  "devDependencies": {
    "@types/vscode": "^1.85.0",
    "@types/node": "^20.x",
    "typescript": "^5.3.0",
    "vitest": "^1.0.0"
  }
}
```

### tsconfig.json

```json
{
  "compilerOptions": {
    "module": "commonjs",
    "target": "ES2020",
    "outDir": "out",
    "lib": ["ES2020"],
    "sourceMap": true,
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true
  },
  "exclude": ["node_modules", ".vscode-test"]
}
```

---

## 开发工作流

### 1. 本地开发
```bash
# 克隆项目
git clone <repo>
cd ai-code-tracker

# 安装依赖
pnpm install

# 启动监听编译
pnpm run watch

# 在 VS Code 中按 F5 启动调试
```

### 2. 运行测试
```bash
# 运行所有测试
pnpm test

# 监听模式
pnpm test --watch

# 覆盖率报告
pnpm test --coverage
```

### 3. 打包发布
```bash
# 编译生产版本
pnpm run vscode:prepublish

# 打包 .vsix
pnpm vsce package

# 发布到 Marketplace
pnpm vsce publish
```

---

## 代码规范

### 命名约定
- **类名**: PascalCase (RangeManager)
- **函数/变量**: camelCase (getRanges)
- **常量**: UPPER_SNAKE_CASE (MAX_FILE_SIZE)
- **接口**: PascalCase 且通常不加 I 前缀 (ProvenanceRange)

### 文件组织
- 每个类一个文件
- 相关功能放在同一目录
- index.ts 用于导出公共 API

### 注释规范
```typescript
/**
 * 更新指定文件的区间数据
 * 
 * @param uri 文件 URI
 * @param start 变更起始位置
 * @param deleteLen 删除长度
 * @param insertLen 插入长度
 * @param source 来源类型
 */
updateRanges(uri: string, start: number, ...): void {
    // 实现
}
```

---

这个项目结构确保了代码的可维护性、可测试性和可扩展性!

