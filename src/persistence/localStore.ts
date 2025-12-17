import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { ProvenanceRange } from '../core/types';

/**
 * 本地文件存储
 * 负责元数据的持久化和加载
 */
export class LocalStore {
    private readonly config: vscode.WorkspaceConfiguration;

    constructor() {
        this.config = vscode.workspace.getConfiguration('aiCodeTracker');
    }

    /**
     * 获取元数据文件路径
     */
    private getMetaFilePath(documentUri: vscode.Uri): string {
        const filePath = documentUri.fsPath;
        return `${filePath}.provenance.json`;
    }

    /**
     * 保存元数据到文件
     */
    async save(uri: string, ranges: ProvenanceRange[]): Promise<void> {
        const persistEnabled = this.config.get<boolean>('persistMetadata', true);
        if (!persistEnabled) {
            return;
        }

        try {
            const documentUri = vscode.Uri.parse(uri);
            const metaFilePath = this.getMetaFilePath(documentUri);

            const data = {
                version: '1.0',
                uri: uri,
                ranges: ranges,
                updatedAt: new Date().toISOString()
            };

            await fs.promises.writeFile(
                metaFilePath,
                JSON.stringify(data, null, 2),
                'utf8'
            );
        } catch (error) {
            console.error('[LocalStore] Failed to save metadata:', error);
        }
    }

    /**
     * 从文件加载元数据
     */
    async load(uri: string): Promise<ProvenanceRange[] | null> {
        try {
            const documentUri = vscode.Uri.parse(uri);
            const metaFilePath = this.getMetaFilePath(documentUri);

            if (!fs.existsSync(metaFilePath)) {
                return null;
            }

            const content = await fs.promises.readFile(metaFilePath, 'utf8');
            const data = JSON.parse(content);

            // 验证数据格式
            if (data.version && data.ranges && Array.isArray(data.ranges)) {
                return data.ranges as ProvenanceRange[];
            }

            return null;
        } catch (error) {
            console.error('[LocalStore] Failed to load metadata:', error);
            return null;
        }
    }

    /**
     * 删除元数据文件
     */
    async delete(uri: string): Promise<void> {
        try {
            const documentUri = vscode.Uri.parse(uri);
            const metaFilePath = this.getMetaFilePath(documentUri);

            if (fs.existsSync(metaFilePath)) {
                await fs.promises.unlink(metaFilePath);
            }
        } catch (error) {
            console.error('[LocalStore] Failed to delete metadata:', error);
        }
    }

    /**
     * 检查元数据文件是否存在
     */
    exists(uri: string): boolean {
        try {
            const documentUri = vscode.Uri.parse(uri);
            const metaFilePath = this.getMetaFilePath(documentUri);
            return fs.existsSync(metaFilePath);
        } catch {
            return false;
        }
    }
}

