import { ProvenanceRange, Stats } from '../core/types';

/**
 * 文件统计信息
 */
export interface FileStats {
    /** 文件路径 */
    file: string;
    /** 统计信息 */
    stats: Stats;
}

/**
 * 计算统计信息
 * @param ranges 区间列表
 * @returns 统计信息
 */
export function calculateStats(ranges: ProvenanceRange[]): Stats {
    let total = 0;
    const counts = { human: 0, ai: 0, unknown: 0 };

    ranges.forEach(r => {
        const len = r.end - r.start;
        total += len;
        counts[r.source] += len;
    });

    if (total === 0) {
        return {
            total: 0,
            human: 0,
            ai: 0,
            unknown: 0,
            humanPercent: 0,
            aiPercent: 0,
            unknownPercent: 0
        };
    }

    return {
        total,
        human: counts.human,
        ai: counts.ai,
        unknown: counts.unknown,
        humanPercent: Math.round((counts.human / total) * 100),
        aiPercent: Math.round((counts.ai / total) * 100),
        unknownPercent: Math.round((counts.unknown / total) * 100)
    };
}

