/**
 * 代码来源类型
 */
export type SourceType = 'human' | 'ai' | 'unknown';

/**
 * 元数据区间
 * 表示文件中一段连续代码的来源信息
 */
export interface ProvenanceRange {
    /** 起始偏移量 (字符级, 左闭) */
    start: number;
    /** 结束偏移量 (字符级, 右开) */
    end: number;
    /** 来源类型 */
    source: SourceType;
}

/**
 * 统计信息
 */
export interface Stats {
    /** 总字符数 */
    total: number;
    /** 人工编写字符数 */
    human: number;
    /** AI 生成字符数 */
    ai: number;
    /** 未知来源字符数 */
    unknown: number;
    /** 人工编写百分比 */
    humanPercent: number;
    /** AI 生成百分比 */
    aiPercent: number;
    /** 未知来源百分比 */
    unknownPercent: number;
}

/**
 * 文件统计信息
 */
export interface FileStats {
    /** 文件路径 */
    file: string;
    /** 统计信息 */
    stats: Stats;
}

