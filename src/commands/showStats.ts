import * as vscode from 'vscode';
import { RangeManager } from '../core/rangeManager';
import { calculateStats } from '../utils/stats';

/**
 * 注册显示统计命令
 */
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

            const uri = editor.document.uri.toString();
            if (editor.document.uri.scheme !== 'file') {
                vscode.window.showWarningMessage('只能统计文件类型的文档');
                return;
            }

            const ranges = rangeManager.getRanges(uri);
            const stats = calculateStats(ranges);

            const message = `AI: ${stats.aiPercent}% (${stats.ai} 字符) | ` +
                          `Human: ${stats.humanPercent}% (${stats.human} 字符) | ` +
                          `Unknown: ${stats.unknownPercent}% (${stats.unknown} 字符)`;

            vscode.window.showInformationMessage(message);
        }
    );

    context.subscriptions.push(command);
}

