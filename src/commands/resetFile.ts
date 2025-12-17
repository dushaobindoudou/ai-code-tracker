import * as vscode from 'vscode';
import { RangeManager } from '../core/rangeManager';
import { DecorationProvider } from '../providers/decorationProvider';

/**
 * 注册重置文件命令
 */
export function registerResetFileCommand(
    context: vscode.ExtensionContext,
    rangeManager: RangeManager,
    decorationProvider: DecorationProvider
): void {
    const command = vscode.commands.registerCommand(
        'aiCodeTracker.resetFile',
        async () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor) {
                vscode.window.showWarningMessage('请先打开一个文件');
                return;
            }

            const uri = editor.document.uri.toString();
            const confirmed = await vscode.window.showWarningMessage(
                '确定要重置当前文件的追踪数据吗?',
                { modal: true },
                '确定'
            );

            if (confirmed === '确定') {
                rangeManager.clearFile(uri);
                const docLength = editor.document.getText().length;
                rangeManager.initFile(uri, docLength);
                decorationProvider.refresh();
                vscode.window.showInformationMessage('文件追踪数据已重置');
            }
        }
    );

    context.subscriptions.push(command);
}

