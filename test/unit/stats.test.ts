import { describe, it, expect } from 'vitest';
import { calculateStats } from '../../src/utils/stats';
import { ProvenanceRange } from '../../src/core/types';

describe('calculateStats', () => {
    it('应正确计算空区间', () => {
        const ranges: ProvenanceRange[] = [];
        const stats = calculateStats(ranges);
        
        expect(stats.total).toBe(0);
        expect(stats.human).toBe(0);
        expect(stats.ai).toBe(0);
        expect(stats.unknown).toBe(0);
        expect(stats.humanPercent).toBe(0);
        expect(stats.aiPercent).toBe(0);
        expect(stats.unknownPercent).toBe(0);
    });

    it('应正确计算单一来源', () => {
        const ranges: ProvenanceRange[] = [
            { start: 0, end: 100, source: 'human' }
        ];
        const stats = calculateStats(ranges);
        
        expect(stats.total).toBe(100);
        expect(stats.human).toBe(100);
        expect(stats.ai).toBe(0);
        expect(stats.unknown).toBe(0);
        expect(stats.humanPercent).toBe(100);
        expect(stats.aiPercent).toBe(0);
        expect(stats.unknownPercent).toBe(0);
    });

    it('应正确计算混合来源', () => {
        const ranges: ProvenanceRange[] = [
            { start: 0, end: 50, source: 'human' },
            { start: 50, end: 80, source: 'ai' },
            { start: 80, end: 100, source: 'unknown' }
        ];
        const stats = calculateStats(ranges);
        
        expect(stats.total).toBe(100);
        expect(stats.human).toBe(50);
        expect(stats.ai).toBe(30);
        expect(stats.unknown).toBe(20);
        expect(stats.humanPercent).toBe(50);
        expect(stats.aiPercent).toBe(30);
        expect(stats.unknownPercent).toBe(20);
    });

    it('应正确四舍五入百分比', () => {
        const ranges: ProvenanceRange[] = [
            { start: 0, end: 33, source: 'human' },
            { start: 33, end: 66, source: 'ai' },
            { start: 66, end: 100, source: 'unknown' }
        ];
        const stats = calculateStats(ranges);
        
        // 33/100 = 33%, 33/100 = 33%, 34/100 = 34%
        expect(stats.humanPercent).toBe(33);
        expect(stats.aiPercent).toBe(33);
        expect(stats.unknownPercent).toBe(34);
        // 总和应该接近 100
        expect(stats.humanPercent + stats.aiPercent + stats.unknownPercent).toBe(100);
    });

    it('应正确处理多个区间', () => {
        const ranges: ProvenanceRange[] = [
            { start: 0, end: 10, source: 'human' },
            { start: 10, end: 20, source: 'ai' },
            { start: 20, end: 30, source: 'human' },
            { start: 30, end: 40, source: 'ai' }
        ];
        const stats = calculateStats(ranges);
        
        expect(stats.total).toBe(40);
        expect(stats.human).toBe(20);
        expect(stats.ai).toBe(20);
        expect(stats.unknown).toBe(0);
        expect(stats.humanPercent).toBe(50);
        expect(stats.aiPercent).toBe(50);
    });
});

