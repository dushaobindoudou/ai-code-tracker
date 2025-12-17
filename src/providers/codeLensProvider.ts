import * as vscode from 'vscode';
import { RangeManager } from '../core/rangeManager';
import { ProvenanceRange } from '../core/types';

/**
 * CodeLens Provider
 * 在 unknown 区间显示标记来源的选项
 */
export class ProvenanceCodeLensProvider implements vscode.CodeLensProvider {
    constructor(private rangeManager: RangeManager) {}

    provideCodeLenses(
        document: vscode.TextDocument,
        _token: vscode.CancellationToken
    ): vscode.ProviderResult<vscode.CodeLens[]> {
        const lenses: vscode.CodeLens[] = [];
        const uri = document.uri.toString();

        if (document.uri.scheme !== 'file') {
            return lenses;
        }

        const ranges = this.rangeManager.getRanges(uri);
        const docLength = document.getText().length;

        // 为每个 unknown 区间创建 CodeLens
        ranges.forEach(range => {
            if (range.source === 'unknown' && range.end - range.start > 10) {
                // 只对长度大于 10 的 unknown 区间显示
                const startPos = document.positionAt(range.start);
                const endPos = document.positionAt(Math.min(range.end, docLength));
                
                const lens = new vscode.CodeLens(
                    new vscode.Range(startPos, endPos),
                    {
                        title: '❓ 标记来源',
                        command: 'aiCodeTracker.markSource',
                        arguments: [uri, range]
                    }
                );

                lenses.push(lens);
            }
        });

        return lenses;
    }
}

