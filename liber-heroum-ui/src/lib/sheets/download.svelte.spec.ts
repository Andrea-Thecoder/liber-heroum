import { describe, expect, it, onTestFinished } from 'vitest';
import { startDownload } from './download.js';

describe('startDownload', () => {
	it('downloads the file with the name given and leaves nothing on the page', () => {
		const started: { url: string; name: string }[] = [];
		const record = (event: MouseEvent): void => {
			const link = event.target as HTMLAnchorElement;
			started.push({ url: link.href, name: link.download });
			event.preventDefault();
		};
		document.addEventListener('click', record);
		onTestFinished(() => {
			document.removeEventListener('click', record);
		});

		startDownload('https://files.test/alira', 'alira.pdf');

		expect(started).toEqual([{ url: 'https://files.test/alira', name: 'alira.pdf' }]);
		expect(document.querySelector('a[download]')).toBeNull();
	});
});
