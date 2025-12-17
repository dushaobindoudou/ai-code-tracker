# Changelog

## [0.1.0] - 2024-01-XX

### Added
- ✅ 核心功能: 实时追踪代码来源 (AI/Human/Unknown)
- ✅ 区间管理器: 动态维护文件元数据区间
- ✅ 来源判定引擎: 基于启发式规则判断代码来源
- ✅ 高亮渲染: 绿色=人工,红色=AI,灰色=未知
- ✅ 统计命令: 显示 AI 代码占比
- ✅ 配置选项: 可自定义颜色、阈值等
- ✅ 单元测试: RangeManager、SourceClassifier、Stats 完整测试覆盖
- ✅ 错误处理: 数据验证、容错机制
- ✅ 性能优化: 防抖渲染、大文件降级

### Technical
- TypeScript 严格模式
- Vitest 测试框架
- ESLint + Prettier 代码规范

