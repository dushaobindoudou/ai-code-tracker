import * as vscode from 'vscode';
import { SourceType } from './types';

/**
 * 来源判定引擎
 * 基于启发式规则和确定性信号判断代码来源
 */
export class SourceClassifier {
    private isPasteActive = false;
    private lastAICommandTime = 0;
    private lastChangeTime = 0;
    private streamBuffer = 0;
    private lastTabTime = 0;
    private readonly config: vscode.WorkspaceConfiguration;

    constructor() {
        this.config = vscode.workspace.getConfiguration('aiCodeTracker');
    }

    /**
     * 判定单次变更的来源
     * @param change 文本变更
     * @param event 文档变更事件
     * @returns 来源类型
     */
    classify(
        change: vscode.TextDocumentContentChangeEvent,
        event: vscode.TextDocumentChangeEvent
    ): SourceType {
        const insertLen = change.text.length;
        const deleteLen = change.rangeLength;
        const text = change.text;
        const now = Date.now();

        // 规则 1: 撤销/重做
        if (this.isUndoRedo(event)) {
            return 'human';
        }

        // 规则 2: 单字符输入 (最强特征)
        if (insertLen === 1 && !this.isPasteActive) {
            this.lastChangeTime = now;
            return 'human';
        }

        // 规则 3: 粘贴操作
        if (this.isPasteActive) {
            this.isPasteActive = false; // 重置标志位
            return 'human';
        }

        // 规则 4: 多光标编辑
        if (this.isMultiCursor(event)) {
            return 'human';
        }

        // 规则 5: 纯删除操作
        if (insertLen === 0 && deleteLen > 0) {
            return 'human';
        }

        // 规则 6: AI 窗口期内的变更
        const aiWindowDuration = this.config.get<number>('aiWindowDuration', 5000);
        if (this.isInAIWindow(aiWindowDuration)) {
            // 在 AI 窗口期内,且是插入操作
            if (insertLen > 0) {
                return 'ai';
            }
        }

        // 规则 7: 流式写入检测
        const timeSinceLastChange = now - this.lastChangeTime;
        const STREAM_THRESHOLD = 50; // ms
        if (timeSinceLastChange < STREAM_THRESHOLD && insertLen > 1) {
            // 极短时间内连续发生非单字输入 -> 可能是 AI 流式生成
            this.streamBuffer += insertLen;
            this.lastChangeTime = now;
            
            // 如果累计超过阈值,判定为 AI
            if (this.streamBuffer > 100) {
                this.streamBuffer = 0;
                return 'ai';
            }
        } else {
            this.streamBuffer = 0;
        }

        this.lastChangeTime = now;

        // 规则 8: Tab 键处理 (区分 LSP 补全和 Ghost Text)
        const timeSinceTab = now - this.lastTabTime;
        if (timeSinceTab < 100) {
            // Tab 键按下后 100ms 内的变更
            if (!text.includes('\n') && insertLen < 30) {
                // 短字符串无换行 -> LSP 补全 (human)
                return 'human';
            } else if (text.includes('\n') || insertLen > 50) {
                // 长字符串或包含换行 -> Ghost Text (ai)
                return 'ai';
            }
        }

        // 规则 9: 短字符串 LSP 补全 (弱判定)
        const largeInsertThreshold = this.config.get<number>('largeInsertThreshold', 30);
        if (!text.includes('\n') && insertLen < largeInsertThreshold) {
            return 'human';
        }

        // 规则 10: 长段插入或包含换行 (模糊地带)
        if (insertLen > largeInsertThreshold || text.includes('\n')) {
            // 如果没有明确的 AI 信号,标记为 unknown
            return 'unknown';
        }

        // 默认倾向 human
        return 'human';
    }

    /**
     * 设置粘贴状态
     */
    setPasteActive(): void {
        this.isPasteActive = true;
        // 50ms 后自动重置
        setTimeout(() => {
            this.isPasteActive = false;
        }, 50);
    }

    /**
     * 记录 AI 命令触发
     */
    recordAICommand(): void {
        this.lastAICommandTime = Date.now();
    }

    /**
     * 记录 Tab 键按下
     */
    recordTabKey(): void {
        this.lastTabTime = Date.now();
    }

    /**
     * 检查是否在 AI 窗口期内
     */
    private isInAIWindow(duration: number): boolean {
        return Date.now() - this.lastAICommandTime < duration;
    }

    /**
     * 检查是否是撤销/重做
     */
    private isUndoRedo(event: vscode.TextDocumentChangeEvent): boolean {
        return event.reason === vscode.TextDocumentChangeReason.Undo ||
               event.reason === vscode.TextDocumentChangeReason.Redo;
    }

    /**
     * 检查是否是多光标编辑
     */
    private isMultiCursor(event: vscode.TextDocumentChangeEvent): boolean {
        const changes = event.contentChanges;
        if (changes.length <= 1) {
            return false;
        }

        // 检查所有变更内容是否相同
        const firstText = changes[0].text;
        return changes.every(c => c.text === firstText && c.text.length <= 1);
    }
}

