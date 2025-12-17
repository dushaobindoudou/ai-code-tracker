import { ProvenanceRange, SourceType } from './types';

/**
 * 区间管理器
 * 负责维护文件的元数据区间,执行区间更新算法
 */
export class RangeManager {
    private fileRanges = new Map<string, ProvenanceRange[]>();

    /**
     * 获取文件的区间列表
     */
    getRanges(uri: string): ProvenanceRange[] {
        return this.fileRanges.get(uri) || [];
    }

    /**
     * 更新区间
     * @param uri 文件 URI
     * @param start 变更起始位置
     * @param deleteLen 删除长度
     * @param insertLen 插入长度
     * @param source 新内容来源
     */
    updateRanges(
        uri: string,
        start: number,
        deleteLen: number,
        insertLen: number,
        source: SourceType
    ): void {
        const ranges = this.getRanges(uri);
        const updated = this.computeUpdate(ranges, start, deleteLen, insertLen, source);
        this.fileRanges.set(uri, updated);
    }

    /**
     * 初始化文件
     * @param uri 文件 URI
     * @param length 文件长度
     */
    initFile(uri: string, length: number): void {
        if (!this.fileRanges.has(uri) && length > 0) {
            this.fileRanges.set(uri, [
                { start: 0, end: length, source: 'unknown' }
            ]);
        }
    }

    /**
     * 清除文件数据
     * @param uri 文件 URI
     */
    clearFile(uri: string): void {
        this.fileRanges.delete(uri);
    }

    /**
     * 验证区间数据完整性
     * @param uri 文件 URI
     * @param docLength 文档长度
     * @returns 是否有效
     */
    validateRanges(uri: string, docLength: number): boolean {
        const ranges = this.getRanges(uri);
        
        // 检查是否越界
        if (ranges.some(r => r.end > docLength || r.start < 0)) {
            return false;
        }

        // 检查是否有重叠或间隙
        for (let i = 0; i < ranges.length; i++) {
            const current = ranges[i];
            
            // 检查区间有效性
            if (current.start >= current.end) {
                return false;
            }

            // 检查与前一个区间的关系
            if (i > 0) {
                const prev = ranges[i - 1];
                if (prev.end > current.start) {
                    return false; // 重叠
                }
                if (prev.end < current.start) {
                    return false; // 有间隙
                }
            }
        }

        // 检查是否覆盖整个文档
        if (ranges.length > 0) {
            const first = ranges[0];
            const last = ranges[ranges.length - 1];
            if (first.start !== 0 || last.end !== docLength) {
                return false;
            }
        }

        return true;
    }

    /**
     * 核心算法: 计算更新后的区间
     * 
     * 算法步骤:
     * 1. 保留变更点之前的区间
     * 2. 处理重叠区间 (截断)
     * 3. 插入新区间
     * 4. 平移后续区间
     * 5. 合并相邻的同源区间
     */
    private computeUpdate(
        ranges: ProvenanceRange[],
        start: number,
        deleteLen: number,
        insertLen: number,
        newSource: SourceType
    ): ProvenanceRange[] {
        const result: ProvenanceRange[] = [];
        const shift = insertLen - deleteLen; // 整体偏移量
        const deleteEnd = start + deleteLen;

        // 1. 处理变更点之前的区间 (Before)
        for (const range of ranges) {
            if (range.end <= start) {
                // 完全在变更点之前: 保留
                result.push(range);
            } else if (range.start < start) {
                // 左侧有重叠: 保留左半部分
                result.push({ ...range, end: start });
            }
        }

        // 2. 插入新区间 (Insert)
        if (insertLen > 0) {
            // 尝试与前一个区间合并
            const prev = result[result.length - 1];
            if (prev && prev.source === newSource && prev.end === start) {
                prev.end += insertLen;
            } else {
                result.push({ start, end: start + insertLen, source: newSource });
            }
        }

        // 3. 处理并平移后续区间 (After)
        for (const range of ranges) {
            if (range.start >= deleteEnd) {
                // 完全在删除范围之后: 平移
                const newStart = range.start + shift;
                const newEnd = range.end + shift;
                this.pushOrMerge(result, newStart, newEnd, range.source);
            } else if (range.end > deleteEnd) {
                // 右侧有残留: 保留右半部分并平移
                const remainingLen = range.end - deleteEnd;
                const newStart = start + insertLen;
                const newEnd = newStart + remainingLen;
                this.pushOrMerge(result, newStart, newEnd, range.source);
            }
        }

        return result;
    }

    /**
     * 辅助函数: 推入新区间或与最后一个合并
     */
    private pushOrMerge(
        ranges: ProvenanceRange[],
        start: number,
        end: number,
        source: SourceType
    ): void {
        if (start >= end) return;

        const last = ranges[ranges.length - 1];
        if (last && last.source === source && last.end === start) {
            // 可以合并
            last.end = end;
        } else {
            // 推入新区间
            ranges.push({ start, end, source });
        }
    }
}

