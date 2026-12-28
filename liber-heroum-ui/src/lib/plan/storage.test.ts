import { describe, expect, it } from 'vitest';
import { formatBytes, storageLabel } from './storage.js';

describe('formatBytes', () => {
	it.each<[number, string]>([
		[0, '0 byte'],
		[512, '512 byte'],
		[2048, '2 KB'],
		[13002342, '12,4 MB'],
		[104857600, '100 MB'],
		[5368709120, '5 GB'],
		[1288490189, '1,2 GB']
	])('writes %i bytes as %s', (bytes, text) => {
		expect(formatBytes(bytes)).toBe(text);
	});
});

describe('storageLabel', () => {
	it('says how much is used out of the limit', () => {
		expect(storageLabel(13002342, 104857600)).toBe('12,4 MB di 100 MB');
	});
});
