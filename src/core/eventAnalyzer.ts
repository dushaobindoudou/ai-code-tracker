import * as vscode from 'vscode';
import { RangeManager } from './rangeManager';
import { SourceClassifier } from './sourceClassifier';

/**
 * 事件分析器
 * 处理 VS Code 事件,协调分类器和管理器
 */
export class EventAnalyzer {
    private readonly maxFileSize: number;

    constructor() {
        const config = vscode.workspace.getConfiguration('aiCodeTracker');
        this.maxFileSize = config.get<number>('maxFileSize', 1000000);
    }

    /**
     * 分析文档变更事件
     * @param event 文档变更事件
     * @param classifier 来源分类器
     * @param manager 区间管理器
     */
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

        // 检查文件大小
        const docLength = event.document.getText().length;
        if (docLength > this.maxFileSize) {
            return; // 跳过超大文件
        }

        // 初始化文件
        manager.initFile(uri, docLength);

        // 验证现有数据
        if (!manager.validateRanges(uri, docLength)) {
            // 数据损坏,重置
            manager.clearFile(uri);
            manager.initFile(uri, docLength);
        }

        // 倒序处理变更 (保持坐标正确性)
        const sorted = [...event.contentChanges].sort(
            (a, b) => b.rangeOffset - a.rangeOffset
        );

        for (const change of sorted) {
            try {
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
            } catch (error) {
                // 记录错误但不中断处理
                console.error('[AI Code Tracker] Error processing change:', error);
            }
        }
    }
}

