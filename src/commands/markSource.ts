import * as vscode from 'vscode';
import { RangeManager } from '../core/rangeManager';
import { DecorationProvider } from '../providers/decorationProvider';
import { ProvenanceRange, SourceType } from '../core/types';

/**
 * 注册标记来源命令
 */
export function registerMarkSourceCommand(
    context: vscode.ExtensionContext,
    rangeManager: RangeManager,
    decorationProvider: DecorationProvider
): void {
    const command = vscode.commands.registerCommand(
        'aiCodeTracker.markSource',
        async (uri: string, range: ProvenanceRange) => {
            const choice = await vscode.window.showQuickPick(
                [
                    { label: '🤖 AI 生成', value: 'ai' as SourceType },
                    { label: '✍️ 人工编写', value: 'human' as SourceType },
                    { label: '❌ 取消', value: null }
                ],
                {
                    placeHolder: '请选择这段代码的来源'
                }
            );

            if (!choice || choice.value === null) {
                return;
            }

            // 更新区间来源
            const ranges = rangeManager.getRanges(uri);
            const updated = ranges.map(r => {
                if (r.start === range.start && r.end === range.end) {
                    return { ...r, source: choice.value };
                }
                return r;
            });

            // 合并相邻的同源区间
            const merged = mergeAdjacentRanges(updated);
            (rangeManager as any).fileRanges.set(uri, merged);

            // 刷新渲染
            decorationProvider.refresh();

            vscode.window.showInformationMessage(
                `已标记为: ${choice.label}`
            );
        }
    );

    context.subscriptions.push(command);
}

/**
 * 合并相邻的同源区间
 */
function mergeAdjacentRanges(ranges: ProvenanceRange[]): ProvenanceRange[] {
    if (ranges.length === 0) {
        return [];
    }

    const result: ProvenanceRange[] = [ranges[0]];

    for (let i = 1; i < ranges.length; i++) {
        const current = ranges[i];
        const last = result[result.length - 1];

        if (last.source === current.source && last.end === current.start) {
            // 可以合并
            last.end = current.end;
        } else {
            result.push(current);
        }
    }

    return result;
}

