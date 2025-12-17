# Cursor 配置说明

本目录包含 Cursor IDE 的配置文件和自定义命令。

## 文件结构

```
.cursor/
├── README.md           # 本文件
└── commands/           # 自定义命令
    ├── test.md         # 运行测试
    ├── test-watch.md   # 监听模式测试
    ├── compile.md      # 编译项目
    ├── watch.md        # 监听模式编译
    ├── lint.md         # 代码检查
    ├── format.md       # 代码格式化
    ├── coverage.md     # 测试覆盖率
    └── build.md        # 完整构建
```

## 使用方法

### 在 Cursor 中使用命令

1. **通过命令面板**:
   - 按 `Cmd+Shift+P` (Mac) 或 `Ctrl+Shift+P` (Windows/Linux)
   - 输入命令名称，如 "运行测试" 或 "编译"

2. **通过 @ 符号**:
   - 在聊天中输入 `@test` 运行测试
   - 输入 `@compile` 编译项目
   - 输入 `@format` 格式化代码

3. **通过自然语言**:
   - 直接说 "运行测试"
   - 直接说 "编译项目"
   - 直接说 "格式化代码"

## 可用命令

| 命令 | 说明 | 快捷键 |
|------|------|--------|
| `@test` / `运行测试` | 运行单元测试 | - |
| `@test-watch` / `监听测试` | 监听模式运行测试 | - |
| `@compile` / `编译` | 编译 TypeScript | - |
| `@watch` / `监听编译` | 监听模式编译 | - |
| `@lint` / `代码检查` | ESLint 检查 | - |
| `@format` / `格式化` | Prettier 格式化 | - |
| `@coverage` / `覆盖率` | 生成测试覆盖率报告 | - |
| `@build` / `构建` | 完整构建（检查+编译+测试） | - |

## 项目规则

项目根目录的 `.cursorrules` 文件包含了详细的开发规范和约定，包括：
- 代码风格规范
- 命名约定
- VS Code API 使用规范
- 测试要求
- 性能要求

请在使用 AI 辅助开发时遵循这些规则。

