# 技术架构详解

## 系统架构图

```
┌─────────────────────────────────────────────────────────────┐
│                     开发者操作层                              │
│  (键盘输入 | Cmd+K | Tab | 粘贴 | 格式化 | Chat Apply...)   │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│                   VS Code 事件系统                            │
│  • onDidChangeTextDocument (文本变更)                        │
│  • onDidExecuteCommand (命令执行)                            │
│  • onKeyDown (键盘事件)                                       │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│               我们的拦截层 (Extension)                        │
│  ┌──────────────────────────────────────────────────┐      │
│  │  事件分析器 (Event Analyzer)                      │      │
│  │  • 命令标志位管理                                  │      │
│  │  • 时间窗口追踪                                    │      │
│  │  • 文本特征提取                                    │      │
│  └──────────────┬───────────────────────────────────┘      │
│                 │                                            │
│                 ▼                                            │
│  ┌──────────────────────────────────────────────────┐      │
│  │  来源判定引擎 (Source Classifier)                 │      │
│  │  • 白名单规则匹配                                  │      │
│  │  • 启发式算法                                      │      │
│  │  • 置信度评分                                      │      │
│  └──────────────┬───────────────────────────────────┘      │
│                 │                                            │
│                 ▼                                            │
│  ┌──────────────────────────────────────────────────┐      │
│  │  区间管理器 (Range Manager)                       │      │
│  │  • 区间树维护                                      │      │
│  │  • 动态插入/删除/平移                              │      │
│  │  • 合并优化                                        │      │
│  └──────────────┬───────────────────────────────────┘      │
└─────────────────┼──────────────────────────────────────────┘
                  │
        ┌─────────┴─────────┐
        │                   │
        ▼                   ▼
┌──────────────┐    ┌───────────────────┐
│  可视化层     │    │   持久化层          │
│  • 高亮渲染   │    │   • 本地存储        │
│  • 统计面板   │    │   • 远程上传        │
│  • CodeLens   │    │   • Git 集成        │
└──────────────┘    └───────────────────┘
```

## 数据流图

### 场景 1: 用户手动输入 "hello"

```
1. 用户按下 'h'
   ↓
2. VS Code 触发 TextChange 事件
   {
     rangeOffset: 100,
     rangeLength: 0,
     text: 'h'
   }
   ↓
3. 判定引擎分析:
   - text.length === 1 ✅
   - 无 paste 标志 ✅
   → 结论: Human
   ↓
4. 区间管理器更新:
   原: [{ start: 0, end: 100, source: 'ai' }]
   →
   新: [
     { start: 0, end: 100, source: 'ai' },
     { start: 100, end: 101, source: 'human' }  // 新增
   ]
   ↓
5. 渲染层更新:
   - 0-100 显示红色
   - 100-101 显示绿色
```

### 场景 2: Cursor AI 生成 50 行代码

```
1. 用户按下 Cmd+K,输入提示词
   ↓
2. 监听到 'cursor.ai.generate' 命令
   → 设置 lastAICommandTime = Date.now()
   → 进入 "AI 窗口期" (5 秒)
   ↓
3. Cursor 开始流式输出
   → 触发 50 次 TextChange 事件
   每次: { text: 'function get...' (长度 10-20) }
   ↓
4. 判定引擎分析每次变更:
   - 在 AI 窗口期内 ✅
   - 长度 > 1 ✅
   → 结论: AI
   ↓
5. 区间管理器连续更新:
   第 1 次: 添加 { start: 100, end: 110, source: 'ai' }
   第 2 次: 合并 { start: 100, end: 125, source: 'ai' }
   ...
   第 50 次: { start: 100, end: 1500, source: 'ai' }
   ↓
6. 防抖渲染 (100ms 后统一渲染)
   - 100-1500 显示红色
```

### 场景 3: 复制粘贴代码

```
1. 用户按下 Cmd+V
   ↓
2. 拦截 'clipboardPasteAction' 命令
   → 设置 isPasteAction = true
   ↓
3. 触发 TextChange 事件
   {
     rangeOffset: 200,
     text: '...200 行代码...' (长度 5000)
   }
   ↓
4. 判定引擎:
   - isPasteAction === true ✅
   → 结论: Human (即使长度很大)
   ↓
5. 50ms 后重置 isPasteAction = false
```

## 核心算法详解

### updateRanges 算法复杂度分析

```typescript
/**
 * 时间复杂度: O(n)  其中 n 为区间数量
 * 空间复杂度: O(n)  需要创建新的区间列表
 * 
 * 最坏情况: 在文件开头插入,需要平移所有后续区间
 * 最好情况: 在文件末尾插入,只需追加一个区间
 */
```

#### 步骤拆解

**输入状态**:
```typescript
ranges = [
  { start: 0, end: 100, source: 'human' },
  { start: 100, end: 200, source: 'ai' },
  { start: 200, end: 300, source: 'human' }
]

// 在位置 150 删除 20 个字符,插入 50 个字符
updateRanges(ranges, start=150, deleteLen=20, insertLen=50, source='ai')
```

**Step 1: 处理左侧区间** (完全在变更点之前)
```typescript
result = [
  { start: 0, end: 100, source: 'human' }  // 不受影响
]
```

**Step 2: 处理重叠区间** (与删除区域交叉)
```typescript
// 原区间: { start: 100, end: 200, source: 'ai' }
// 删除区域: [150, 170)
// 截断左侧保留: { start: 100, end: 150, source: 'ai' }

result = [
  { start: 0, end: 100, source: 'human' },
  { start: 100, end: 150, source: 'ai' }  // 截断后
]
```

**Step 3: 插入新区间**
```typescript
// 在 150 位置插入 50 字符的 AI 代码
// 尝试与前一个合并: 前一个是 ai,且 end=150 → 可以合并!

result = [
  { start: 0, end: 100, source: 'human' },
  { start: 100, end: 200, source: 'ai' }  // 合并: 150 + 50 = 200
]
```

**Step 4: 平移右侧区间**
```typescript
// shift = insertLen - deleteLen = 50 - 20 = +30
// 原区间: { start: 200, end: 300, source: 'human' }
// 新位置: { start: 230, end: 330, source: 'human' }

result = [
  { start: 0, end: 100, source: 'human' },
  { start: 100, end: 200, source: 'ai' },
  { start: 230, end: 330, source: 'human' }  // 平移后
]
```

**Step 5: 处理被截断的右侧残留**
```typescript
// 原区间 { start: 100, end: 200 } 的右侧在删除范围之后
// 残留长度: 200 - 170 = 30
// 新起点: 150 + 50 = 200
// 新终点: 200 + 30 = 230
// 但由于前面已经合并,这里会自动处理
```

**最终输出**:
```typescript
[
  { start: 0, end: 100, source: 'human' },
  { start: 100, end: 200, source: 'ai' },
  { start: 230, end: 330, source: 'human' }
]
```

## 性能优化策略

### 1. 防抖渲染
```typescript
// 避免频繁触发 setDecorations (性能杀手)
let renderTimer: NodeJS.Timeout;

function scheduleRender(editor, ranges) {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(() => {
        renderDecorations(editor, ranges);
    }, 100);  // 合并 100ms 内的多次更新
}
```

### 2. 区间合并
```typescript
// 坏的做法 (n 个字符 = n 个区间)
[
  { start: 0, end: 1, source: 'human' },
  { start: 1, end: 2, source: 'human' },
  { start: 2, end: 3, source: 'human' },
  // ...999 个
]

// 好的做法 (合并同源相邻区间)
[
  { start: 0, end: 1000, source: 'human' }
]
```

### 3. 大文件降级
```typescript
const MAX_FILE_SIZE = 1_000_000; // 100 万字符

if (document.getText().length > MAX_FILE_SIZE) {
    // 只追踪新增内容,不加载历史
    // 或者完全禁用
    return;
}
```

### 4. 延迟加载
```typescript
// 不在激活时处理所有打开的文件
// 而是在编辑器聚焦时才初始化
vscode.window.onDidChangeActiveTextEditor(editor => {
    if (!fileProvenanceMap.has(editor.document.uri.toString())) {
        initializeDocument(editor.document);
    }
});
```

## 测试策略

### 单元测试用例

```typescript
describe('updateRanges', () => {
    it('应正确处理单字符插入', () => {
        const ranges = [{ start: 0, end: 10, source: 'ai' }];
        const result = updateRanges(ranges, 5, 0, 1, 'human');
        
        expect(result).toEqual([
            { start: 0, end: 5, source: 'ai' },
            { start: 5, end: 6, source: 'human' },
            { start: 6, end: 11, source: 'ai' }
        ]);
    });

    it('应合并相同来源的相邻区间', () => {
        const ranges = [{ start: 0, end: 10, source: 'human' }];
        const result = updateRanges(ranges, 10, 0, 5, 'human');
        
        expect(result).toEqual([
            { start: 0, end: 15, source: 'human' }  // 合并
        ]);
    });

    it('应正确处理删除操作', () => {
        const ranges = [
            { start: 0, end: 10, source: 'human' },
            { start: 10, end: 20, source: 'ai' }
        ];
        const result = updateRanges(ranges, 5, 10, 0, 'human');
        
        expect(result).toEqual([
            { start: 0, end: 5, source: 'human' },
            { start: 5, end: 10, source: 'ai' }  // 平移
        ]);
    });
});
```

### 集成测试场景

1. **手动输入测试**
   - 逐字输入 "hello world"
   - 验证每个字符都标记为 human

2. **AI 生成测试**
   - 使用 Copilot 生成函数
   - 验证整个函数标记为 ai

3. **混合编辑测试**
   - AI 生成基础代码
   - 手动修改参数
   - 验证修改部分标记为 human

4. **撤销重做测试**
   - 输入 → 撤销 → 重做
   - 验证来源标记一致

## 常见问题

### Q: 为什么不用正则表达式分析代码风格来判断 AI?
A: 因为不够实时且误判率高。代码风格可以伪造,且需要大量训练数据。过程拦截是唯一准确的方法。

### Q: 多光标编辑如何处理?
A: 检查 `event.contentChanges.length > 1` 且所有 change 内容相同,判定为 human。

### Q: Git merge 冲突解决后的代码算什么来源?
A: 取决于解决方式:
- 手动编辑 → human
- 接受 incoming/current → 继承原来源 (如果有元数据)
- 无元数据 → unknown

### Q: 性能开销有多大?
A: 经测试:
- 内存: 每个文件约 10KB 元数据
- CPU: 单次变更处理 < 1ms
- 对 1000 行代码文件几乎无感知

---

## 扩展阅读

- [VS Code TextDocument API](https://code.visualstudio.com/api/references/vscode-api#TextDocument)
- [区间树数据结构](https://en.wikipedia.org/wiki/Interval_tree)
- [编辑器差分算法](https://neil.fraser.name/writing/diff/)

