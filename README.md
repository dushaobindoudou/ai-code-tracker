# AI Code Tracker

实时追踪并统计代码中 AI 生成和人工编写的部分。

## 功能特性

- ✅ **实时追踪**: 监听代码变更,自动标记来源
- ✅ **可视化高亮**: 绿色=人工,红色=AI,灰色=未知
- ✅ **统计分析**: 实时计算 AI 代码占比
- ✅ **数据持久化**: 元数据可跨会话保留
- ✅ **Cursor 优化**: 针对 Cursor AI 的特殊优化

## 快速开始

### 安装

```bash
# 克隆项目
git clone <repo>
cd ai-code-tracker

# 安装依赖
pnpm install

# 编译
pnpm run compile
```

### 调试

1. 在 VS Code 中打开项目
2. 按 `F5` 启动调试
3. 在新窗口中测试插件

### 使用

- **查看统计**: `Cmd+Shift+A` (Mac) 或 `Ctrl+Shift+A` (Windows/Linux)
- **切换高亮**: `Cmd+Shift+H` (Mac) 或 `Ctrl+Shift+H` (Windows/Linux)
- **重置文件**: 命令面板 → `AI Tracker: 重置当前文件`

## 配置选项

在 `settings.json` 中配置:

```json
{
  "aiCodeTracker.enableHighlight": true,
  "aiCodeTracker.humanColor": "rgba(0, 255, 0, 0.1)",
  "aiCodeTracker.aiColor": "rgba(255, 0, 0, 0.15)",
  "aiCodeTracker.largeInsertThreshold": 30,
  "aiCodeTracker.maxFileSize": 1000000
}
```

## 开发

### 运行测试

```bash
# 运行所有测试
pnpm test

# 监听模式
pnpm test:watch

# 覆盖率报告
pnpm test:coverage
```

### 代码规范

```bash
# Lint
pnpm run lint

# 格式化
pnpm run format
```

## 许可证

MIT License

