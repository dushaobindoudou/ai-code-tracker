import * as vscode from 'vscode';

/**
 * 日志工具
 */
export class Logger {
    private static outputChannel: vscode.OutputChannel | null = null;

    /**
     * 初始化日志通道
     */
    static initialize(): void {
        if (!this.outputChannel) {
            this.outputChannel = vscode.window.createOutputChannel('AI Code Tracker');
        }
    }

    /**
     * 记录信息
     */
    static info(message: string): void {
        this.log('INFO', message);
    }

    /**
     * 记录警告
     */
    static warn(message: string): void {
        this.log('WARN', message);
    }

    /**
     * 记录错误
     */
    static error(message: string, error?: unknown): void {
        this.log('ERROR', message);
        if (error) {
            this.log('ERROR', String(error));
        }
    }

    /**
     * 记录调试信息
     */
    static debug(message: string): void {
        const config = vscode.workspace.getConfiguration('aiCodeTracker');
        if (config.get<boolean>('debug', false)) {
            this.log('DEBUG', message);
        }
    }

    /**
     * 内部日志方法
     */
    private static log(level: string, message: string): void {
        if (!this.outputChannel) {
            this.initialize();
        }

        const timestamp = new Date().toISOString();
        const logMessage = `[${timestamp}] [${level}] ${message}`;
        
        this.outputChannel?.appendLine(logMessage);
        console.log(logMessage);
    }

    /**
     * 显示日志面板
     */
    static show(): void {
        this.outputChannel?.show();
    }

    /**
     * 清理资源
     */
    static dispose(): void {
        this.outputChannel?.dispose();
        this.outputChannel = null;
    }
}

