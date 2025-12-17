import * as vscode from 'vscode';
import { RangeManager } from '../core/rangeManager';
import { calculateStats } from '../utils/stats';
import type { FileStats } from '../utils/stats';

/**
 * 统计面板 Webview Provider
 */
export class StatsWebviewProvider {
    private static currentPanel: vscode.WebviewPanel | undefined;

    /**
     * 创建或显示统计面板
     */
    static createOrShow(
        context: vscode.ExtensionContext,
        rangeManager: RangeManager
    ): void {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        // 如果面板已存在，显示它
        if (this.currentPanel) {
            this.currentPanel.reveal(column);
            this.updateContent(rangeManager);
            return;
        }

        // 创建新面板
        const panel = vscode.window.createWebviewPanel(
            'aiCodeTrackerStats',
            'AI Code Tracker 统计',
            column || vscode.ViewColumn.One,
            {
                enableScripts: true,
                retainContextWhenHidden: true
            }
        );

        this.currentPanel = panel;
        this.updateContent(rangeManager);

        // 面板关闭时清理
        panel.onDidDispose(() => {
            this.currentPanel = undefined;
        });
    }

    /**
     * 更新面板内容
     */
    private static updateContent(rangeManager: RangeManager): void {
        if (!this.currentPanel) {
            return;
        }

        const stats = this.collectAllStats(rangeManager);
        const html = this.generateHTML(stats);

        this.currentPanel.webview.html = html;
    }

    /**
     * 收集所有文件的统计信息
     */
    private static collectAllStats(rangeManager: RangeManager): FileStats[] {
        const fileStats: FileStats[] = [];
        const openDocuments = vscode.workspace.textDocuments;

        for (const doc of openDocuments) {
            if (doc.uri.scheme === 'file') {
                const uri = doc.uri.toString();
                const ranges = rangeManager.getRanges(uri);
                const stats = calculateStats(ranges);

                if (stats.total > 0) {
                    fileStats.push({
                        file: doc.fileName,
                        stats
                    });
                }
            }
        }

        return fileStats;
    }

    /**
     * 生成 HTML 内容
     */
    private static generateHTML(stats: FileStats[]): string {
        if (stats.length === 0) {
            return `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        body { font-family: var(--vscode-font-family); padding: 20px; }
                        .empty { text-align: center; color: var(--vscode-descriptionForeground); }
                    </style>
                </head>
                <body>
                    <div class="empty">暂无统计数据</div>
                </body>
                </html>
            `;
        }

        const totalStats = stats.reduce((acc, file) => {
            acc.total += file.stats.total;
            acc.human += file.stats.human;
            acc.ai += file.stats.ai;
            acc.unknown += file.stats.unknown;
            return acc;
        }, { total: 0, human: 0, ai: 0, unknown: 0 });

        const totalHumanPercent = totalStats.total > 0
            ? Math.round((totalStats.human / totalStats.total) * 100)
            : 0;
        const totalAiPercent = totalStats.total > 0
            ? Math.round((totalStats.ai / totalStats.total) * 100)
            : 0;
        const totalUnknownPercent = totalStats.total > 0
            ? Math.round((totalStats.unknown / totalStats.total) * 100)
            : 0;

        const fileRows = stats.map(file => `
            <tr>
                <td>${file.file}</td>
                <td>${file.stats.total}</td>
                <td>${file.stats.human} (${file.stats.humanPercent}%)</td>
                <td>${file.stats.ai} (${file.stats.aiPercent}%)</td>
                <td>${file.stats.unknown} (${file.stats.unknownPercent}%)</td>
            </tr>
        `).join('');

        return `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <style>
                    body {
                        font-family: var(--vscode-font-family);
                        padding: 20px;
                        color: var(--vscode-foreground);
                    }
                    h1 { margin-top: 0; }
                    .summary {
                        background: var(--vscode-editor-background);
                        padding: 15px;
                        border-radius: 5px;
                        margin-bottom: 20px;
                    }
                    .summary-item {
                        margin: 10px 0;
                    }
                    .bar {
                        height: 20px;
                        border-radius: 3px;
                        margin: 5px 0;
                        display: flex;
                    }
                    .bar-human { background: rgba(0, 255, 0, 0.3); }
                    .bar-ai { background: rgba(255, 0, 0, 0.3); }
                    .bar-unknown { background: rgba(128, 128, 128, 0.3); }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                    }
                    th, td {
                        padding: 8px;
                        text-align: left;
                        border-bottom: 1px solid var(--vscode-panel-border);
                    }
                    th {
                        background: var(--vscode-editor-background);
                        font-weight: bold;
                    }
                </style>
            </head>
            <body>
                <h1>AI Code Tracker 统计</h1>
                
                <div class="summary">
                    <h2>总计</h2>
                    <div class="summary-item">
                        <strong>总字符数:</strong> ${totalStats.total.toLocaleString()}
                    </div>
                    <div class="summary-item">
                        <strong>人工编写:</strong> ${totalStats.human.toLocaleString()} (${totalHumanPercent}%)
                        <div class="bar bar-human" style="width: ${totalHumanPercent}%"></div>
                    </div>
                    <div class="summary-item">
                        <strong>AI 生成:</strong> ${totalStats.ai.toLocaleString()} (${totalAiPercent}%)
                        <div class="bar bar-ai" style="width: ${totalAiPercent}%"></div>
                    </div>
                    <div class="summary-item">
                        <strong>未知来源:</strong> ${totalStats.unknown.toLocaleString()} (${totalUnknownPercent}%)
                        <div class="bar bar-unknown" style="width: ${totalUnknownPercent}%"></div>
                    </div>
                </div>

                <h2>按文件统计</h2>
                <table>
                    <thead>
                        <tr>
                            <th>文件</th>
                            <th>总字符</th>
                            <th>人工编写</th>
                            <th>AI 生成</th>
                            <th>未知来源</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${fileRows}
                    </tbody>
                </table>
            </body>
            </html>
        `;
    }
}

