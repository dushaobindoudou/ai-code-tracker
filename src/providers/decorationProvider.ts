import * as vscode from 'vscode';
import { ProvenanceRange } from '../core/types';
import { RangeManager } from '../core/rangeManager';

/**
 * 高亮装饰提供者
 * 负责管理编辑器高亮样式
 */
export class DecorationProvider {
    private humanDecoration!: vscode.TextEditorDecorationType;
    private aiDecoration!: vscode.TextEditorDecorationType;
    private unknownDecoration!: vscode.TextEditorDecorationType;
    private enabled = true;
    private renderTimer: NodeJS.Timeout | null = null;
    private readonly config: vscode.WorkspaceConfiguration;

    constructor(private rangeManager: RangeManager) {
        this.config = vscode.workspace.getConfiguration('aiCodeTracker');
        this.createDecorations();
        
        // 监听配置变化
        vscode.workspace.onDidChangeConfiguration(() => {
            this.dispose();
            this.createDecorations();
        });
    }

    /**
     * 创建装饰样式
     */
    private createDecorations(): void {
        const humanColor = this.config.get<string>('humanColor', 'rgba(0, 255, 0, 0.1)');
        const aiColor = this.config.get<string>('aiColor', 'rgba(255, 0, 0, 0.15)');
        const unknownColor = this.config.get<string>('unknownColor', 'rgba(128, 128, 128, 0.1)');

        this.humanDecoration = vscode.window.createTextEditorDecorationType({
            backgroundColor: humanColor,
            overviewRulerColor: humanColor,
            overviewRulerLane: vscode.OverviewRulerLane.Right
        });

        this.aiDecoration = vscode.window.createTextEditorDecorationType({
            backgroundColor: aiColor,
            overviewRulerColor: aiColor,
            overviewRulerLane: vscode.OverviewRulerLane.Right
        });

        this.unknownDecoration = vscode.window.createTextEditorDecorationType({
            backgroundColor: unknownColor,
            overviewRulerColor: unknownColor,
            overviewRulerLane: vscode.OverviewRulerLane.Right
        });
    }

    /**
     * 刷新当前编辑器的高亮
     */
    refresh(): void {
        if (!this.enabled) {
            return;
        }

        // 防抖渲染
        if (this.renderTimer) {
            clearTimeout(this.renderTimer);
        }

        this.renderTimer = setTimeout(() => {
            this.doRender();
        }, 100);
    }

    /**
     * 执行渲染
     */
    private doRender(): void {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            return;
        }

        const uri = editor.document.uri.toString();
        if (editor.document.uri.scheme !== 'file') {
            return;
        }

        const ranges = this.rangeManager.getRanges(uri);
        this.render(editor, ranges);
    }

    /**
     * 渲染高亮
     */
    private render(editor: vscode.TextEditor, ranges: ProvenanceRange[]): void {
        const humanRanges: vscode.Range[] = [];
        const aiRanges: vscode.Range[] = [];
        const unknownRanges: vscode.Range[] = [];

        const docLength = editor.document.getText().length;

        ranges.forEach(r => {
            // 安全检查: 防止越界
            if (r.start >= docLength) {
                return;
            }

            const end = Math.min(r.end, docLength);
            const startPos = editor.document.positionAt(r.start);
            const endPos = editor.document.positionAt(end);
            const range = new vscode.Range(startPos, endPos);

            if (r.source === 'human') {
                humanRanges.push(range);
            } else if (r.source === 'ai') {
                aiRanges.push(range);
            } else {
                unknownRanges.push(range);
            }
        });

        editor.setDecorations(this.humanDecoration, humanRanges);
        editor.setDecorations(this.aiDecoration, aiRanges);
        editor.setDecorations(this.unknownDecoration, unknownRanges);
    }

    /**
     * 切换高亮开关
     */
    toggle(): void {
        this.enabled = !this.enabled;
        
        if (!this.enabled) {
            // 清除所有高亮
            const editor = vscode.window.activeTextEditor;
            if (editor) {
                editor.setDecorations(this.humanDecoration, []);
                editor.setDecorations(this.aiDecoration, []);
                editor.setDecorations(this.unknownDecoration, []);
            }
        } else {
            // 重新渲染
            this.refresh();
        }
    }

    /**
     * 检查是否启用
     */
    isEnabled(): boolean {
        return this.enabled;
    }

    /**
     * 清理资源
     */
    dispose(): void {
        if (this.renderTimer) {
            clearTimeout(this.renderTimer);
        }

        this.humanDecoration.dispose();
        this.aiDecoration.dispose();
        this.unknownDecoration.dispose();
    }
}

