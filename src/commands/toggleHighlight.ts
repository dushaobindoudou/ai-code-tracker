import * as vscode from 'vscode';
import { DecorationProvider } from '../providers/decorationProvider';

/**
 * 注册切换高亮命令
 */
export function registerToggleHighlightCommand(
    context: vscode.ExtensionContext,
    decorationProvider: DecorationProvider
): void {
    const command = vscode.commands.registerCommand(
        'aiCodeTracker.toggleHighlight',
        () => {
            decorationProvider.toggle();
            const status = decorationProvider.isEnabled() ? '已启用' : '已禁用';
            vscode.window.showInformationMessage(`AI Code Tracker 高亮: ${status}`);
        }
    );

    context.subscriptions.push(command);
}

