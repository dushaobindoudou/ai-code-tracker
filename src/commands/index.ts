import * as vscode from 'vscode';
import { RangeManager } from '../core/rangeManager';
import { DecorationProvider } from '../providers/decorationProvider';
import { SourceClassifier } from '../core/sourceClassifier';
import { registerShowStatsCommand } from './showStats';
import { registerToggleHighlightCommand } from './toggleHighlight';
import { registerResetFileCommand } from './resetFile';
import { registerMarkSourceCommand } from './markSource';
import { StatsWebviewProvider } from '../providers/webviewProvider';

/**
 * 注册所有命令
 */
export function registerCommands(
    context: vscode.ExtensionContext,
    rangeManager: RangeManager,
    decorationProvider: DecorationProvider,
    sourceClassifier: SourceClassifier
): void {
    registerShowStatsCommand(context, rangeManager);
    registerToggleHighlightCommand(context, decorationProvider);
    registerResetFileCommand(context, rangeManager, decorationProvider);
    registerMarkSourceCommand(context, rangeManager, decorationProvider);

    // 注册统计面板命令
    const statsPanelCommand = vscode.commands.registerCommand(
        'aiCodeTracker.showStatsPanel',
        () => {
            StatsWebviewProvider.createOrShow(context, rangeManager);
        }
    );
    context.subscriptions.push(statsPanelCommand);

    // 尝试拦截粘贴命令
    const pasteCommand = vscode.commands.registerCommand(
        'editor.action.clipboardPasteAction',
        async () => {
            sourceClassifier.setPasteActive();
            // 执行原生命令
            await vscode.commands.executeCommand('default:editor.action.clipboardPasteAction');
        }
    );
    context.subscriptions.push(pasteCommand);

    // 尝试监听 Tab 键 (用于区分 LSP 补全和 Ghost Text)
    const tabCommand = vscode.commands.registerCommand('type', async args => {
        if (args && args.text === '\t') {
            sourceClassifier.recordTabKey();
        }
        // 执行原生命令
        await vscode.commands.executeCommand('default:type', args);
    });
    context.subscriptions.push(tabCommand);

    // 尝试监听可能的 AI 命令 (Cursor/Copilot)
    const aiCommands = [
        'cursor.ai.generate',
        'cursor.ai.apply',
        'aichat.applycode',
        'github.copilot.acceptInlineCompletion'
    ];

    aiCommands.forEach(cmd => {
        try {
            const aiCommand = vscode.commands.registerCommand(cmd, async (...args) => {
                sourceClassifier.recordAICommand();
                // 执行原生命令
                try {
                    await vscode.commands.executeCommand(`default:${cmd}`, ...args);
                } catch {
                    // 如果 default 前缀不存在,尝试直接执行
                    await vscode.commands.executeCommand(cmd, ...args);
                }
            });
            context.subscriptions.push(aiCommand);
        } catch (error) {
            // 命令可能不存在,忽略错误
            console.log(`无法拦截命令: ${cmd}`);
        }
    });
}

