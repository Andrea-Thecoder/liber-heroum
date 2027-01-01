import { describe, expect, it } from 'vitest';
import { fillText } from './text.js';

describe('fillText', () => {
	it('writes the value in place of its name', () => {
		const text = fillText('Un PDF fino a {maxSheetSize}.', { maxSheetSize: '100 MB' });

		expect(text).toBe('Un PDF fino a 100 MB.');
	});

	it.each([
		[1, '1 scheda'],
		[4, '4 schede'],
		[50000, '50.000 schede']
	])('writes %d with the right word', (maxSheets, expected) => {
		const text = fillText('{maxSheets|scheda|schede}', { maxSheets });

		expect(text).toBe(expected);
	});

	it('refuses a name that does not exist', () => {
		expect(() => fillText('Fino a {maxDragons}')).toThrow('Segnaposto sconosciuto: maxDragons');
	});
});
