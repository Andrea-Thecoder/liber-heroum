const KILOBYTE = 1024;
const MEGABYTE = KILOBYTE * 1024;
const GIGABYTE = MEGABYTE * 1024;

function decimal(value: number): string {
	return new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 }).format(value);
}

export function formatBytes(bytes: number): string {
	if (bytes >= GIGABYTE) {
		return `${decimal(bytes / GIGABYTE)} GB`;
	}
	if (bytes >= MEGABYTE) {
		return `${decimal(bytes / MEGABYTE)} MB`;
	}
	if (bytes >= KILOBYTE) {
		return `${decimal(bytes / KILOBYTE)} KB`;
	}
	return `${String(bytes)} byte`;
}

export function storageLabel(used: number, limit: number): string {
	return `${formatBytes(used)} di ${formatBytes(limit)}`;
}
