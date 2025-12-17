import * as vscode from 'vscode';
import { RangeManager } from './core/rangeManager';
import { SourceClassifier } from './core/sourceClassifier';
import { EventAnalyzer } from './core/eventAnalyzer';
import { DecorationProvider } from './providers/decorationProvider';
import { ProvenanceCodeLensProvider } from './providers/codeLensProvider';
import { LocalStore } from './persistence/localStore';
import { registerCommands } from './commands';
import { Logger } from './utils/logger';

let rangeManager: RangeManager;
let sourceClassifier: SourceClassifier;
let eventAnalyzer: EventAnalyzer;
let decorationProvider: DecorationProvider;
let localStore: LocalStore;

/**
 * 插件激活
 */
export function activate(context: vscode.ExtensionContext): void {
    Logger.initialize();
    Logger.info('AI Code Tracker 正在激活...');

    try {
        // 初始化模块
        rangeManager = new RangeManager();
        sourceClassifier = new SourceClassifier();
        eventAnalyzer = new EventAnalyzer();
        decorationProvider = new DecorationProvider(rangeManager);
        localStore = new LocalStore();

        // 加载已存在的元数据 (异步执行)
        loadExistingMetadata().catch(err => {
            Logger.error('加载元数据失败', err);
        });

        // 注册事件监听
        context.subscriptions.push(
            vscode.workspace.onDidChangeTextDocument(async event => {
                try {
                    eventAnalyzer.analyze(event, sourceClassifier, rangeManager);
                    decorationProvider.refresh();
                    
                    // 保存元数据 (防抖)
                    const uri = event.document.uri.toString();
                    const ranges = rangeManager.getRanges(uri);
                    await localStore.save(uri, ranges);
                } catch (error) {
                    Logger.error('处理文档变更时出错', error);
                }
            })
        );

        // 文件保存时保存元数据
        context.subscriptions.push(
            vscode.workspace.onDidSaveTextDocument(async document => {
                try {
                    const uri = document.uri.toString();
                    if (document.uri.scheme === 'file') {
                        const ranges = rangeManager.getRanges(uri);
                        await localStore.save(uri, ranges);
                    }
                } catch (error) {
                    Logger.error('保存元数据时出错', error);
                }
            })
        );

        // 切换编辑器时刷新
        context.subscriptions.push(
            vscode.window.onDidChangeActiveTextEditor(async editor => {
                if (editor && editor.document.uri.scheme === 'file') {
                    // 尝试加载元数据
                    const uri = editor.document.uri.toString();
                    const ranges = await localStore.load(uri);
                    if (ranges && ranges.length > 0) {
                        // 恢复元数据
                        (rangeManager as any).fileRanges.set(uri, ranges);
                    }
                    decorationProvider.refresh();
                }
            })
        );

        // 注册命令
        registerCommands(context, rangeManager, decorationProvider, sourceClassifier);

        // 注册 CodeLens Provider
        const codeLensProvider = new ProvenanceCodeLensProvider(rangeManager);
        context.subscriptions.push(
            vscode.languages.registerCodeLensProvider('*', codeLensProvider)
        );

        Logger.info('AI Code Tracker 已激活');
        vscode.window.showInformationMessage('AI Code Tracker 已激活');
    } catch (error) {
        Logger.error('激活插件时出错', error);
        vscode.window.showErrorMessage('AI Code Tracker 激活失败');
    }
}

/**
 * 插件停用
 */
/**
 * 加载已存在的元数据
 */
async function loadExistingMetadata(): Promise<void> {
    const openDocuments = vscode.workspace.textDocuments;
    for (const doc of openDocuments) {
        if (doc.uri.scheme === 'file') {
            const uri = doc.uri.toString();
            const ranges = await localStore.load(uri);
            if (ranges && ranges.length > 0) {
                (rangeManager as any).fileRanges.set(uri, ranges);
            }
        }
    }
}

export function deactivate(): void {
    Logger.info('AI Code Tracker 正在停用...');
    decorationProvider?.dispose();
    Logger.dispose();
}

