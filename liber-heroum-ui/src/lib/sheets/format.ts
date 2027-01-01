import { siteLimits } from '#lib/limits/limits.svelte.js';
import { fillText } from '#lib/limits/text.js';

export const SHEET_NOT_PDF = 'Il file non è un PDF: scegli un file con estensione .pdf.';

export function formatDate(iso: string | null | undefined): string {
	if (iso === null || iso === undefined) {
		return '';
	}
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) {
		return '';
	}
	return new Intl.DateTimeFormat('it-IT', {
		day: 'numeric',
		month: 'long',
		year: 'numeric'
	}).format(date);
}

export function isPdf(file: File): boolean {
	return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

export function checkSheetFile(file: File): string | null {
	if (!isPdf(file)) {
		return SHEET_NOT_PDF;
	}
	if (file.size > siteLimits.value.upload.maxFileBytes) {
		return fillText('Il file pesa troppo: il limite è {maxSheetSize}.');
	}
	return null;
}
