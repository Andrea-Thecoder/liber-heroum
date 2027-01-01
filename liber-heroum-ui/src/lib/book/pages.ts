import type { JSONContent } from '@tiptap/core';
import type { ApiClient } from '#lib/api/client.js';
import { describeApiError } from '#lib/api/client.js';
import type { components } from '#lib/api/schema.js';
import { titlesFromHeadings } from './title.js';

export type PageDto = components['schemas']['BaseDiaryPageDTO'];

export const PAGES_PER_SPREAD = 2;
const NOT_FOUND = 404;
const REQUEST_TIMEOUT = 408;
const TOO_MANY_REQUESTS = 429;

export const MISSING_PAGE_MESSAGE =
	'Questa pagina è stata eliminata altrove: copia il testo se ti serve e ricarica il diario.';

export interface DiaryPageData {
	id: string;
	pageNumber: number;
	content: JSONContent;
	version: number;
}

export interface SpreadData {
	pages: DiaryPageData[];
	totalPages: number;
}

export class ConflictError extends Error {}

export class MissingPageError extends Error {}

export class RejectedPageError extends Error {}

function isRejected(status: number): boolean {
	return (
		status >= 400 && status < 500 && status !== REQUEST_TIMEOUT && status !== TOO_MANY_REQUESTS
	);
}

export function emptyDoc(): JSONContent {
	return { type: 'doc', content: [{ type: 'paragraph' }] };
}

export function hasText(node: JSONContent | undefined): boolean {
	if (node === undefined) {
		return false;
	}
	if (node.type === 'text') {
		return (node.text ?? '').trim() !== '';
	}
	return (node.content ?? []).some((child) => hasText(child));
}

function sameValue(a: unknown, b: unknown): boolean {
	if (a === b) {
		return true;
	}
	if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
		return false;
	}
	if (Array.isArray(a) !== Array.isArray(b)) {
		return false;
	}
	const left = Object.entries(a).filter(([, value]) => value !== undefined);
	const right = new Map<string, unknown>(
		Object.entries(b).filter(([, value]) => value !== undefined)
	);
	return (
		left.length === right.size &&
		left.every(([key, value]) => right.has(key) && sameValue(value, right.get(key)))
	);
}

export function sameContent(a: JSONContent, b: JSONContent): boolean {
	return sameValue(a, b);
}

function canonical(value: unknown): unknown {
	if (Array.isArray(value)) {
		return value.map((item) => canonical(item));
	}
	if (typeof value !== 'object' || value === null) {
		return value;
	}
	return Object.entries(value)
		.filter(([, item]) => item !== undefined)
		.sort(([a], [b]) => (a < b ? -1 : 1))
		.map(([key, item]) => [key, canonical(item)]);
}

const HASH_SEED = 5381n;
const HASH_FACTOR = 1_099_511_628_211n;

export function fingerprint(content: JSONContent): string {
	const text = JSON.stringify(canonical(content));
	let hash = HASH_SEED;
	for (let index = 0; index < text.length; index += 1) {
		hash = BigInt.asUintN(64, (hash ^ BigInt(text.charCodeAt(index))) * HASH_FACTOR);
	}
	return `${String(text.length)}:${hash.toString(36)}`;
}

function normalize(dto: PageDto): DiaryPageData | null {
	if (dto.id === undefined || dto.pageNumber === undefined) {
		return null;
	}
	const content: JSONContent = dto.content ?? {};
	return {
		id: dto.id,
		pageNumber: dto.pageNumber,
		version: dto.version ?? 0,
		content: content.type === 'doc' ? titlesFromHeadings(content) : emptyDoc()
	};
}

export async function fetchSpread(
	api: ApiClient,
	diaryId: string,
	spread: number
): Promise<SpreadData> {
	const { data, error } = await api.GET('/diaries/{diaryId}/pages', {
		params: { path: { diaryId }, query: { page: String(spread) } }
	});
	if (data === undefined) {
		throw new Error(describeApiError(error, 'Non riesco a caricare le pagine del diario.'));
	}
	const pages = (data.list ?? [])
		.map((dto) => normalize(dto))
		.filter((page): page is DiaryPageData => page !== null);
	return { pages, totalPages: data.totalRows ?? 0 };
}

export async function deletePage(api: ApiClient, id: string): Promise<void> {
	const { error, response } = await api.DELETE('/pages/{id}', { params: { path: { id } } });
	if (!response.ok && response.status !== NOT_FOUND) {
		throw new Error(describeApiError(error, 'Non riesco a eliminare la pagina.'));
	}
}

export async function updatePage(
	api: ApiClient,
	id: string,
	content: JSONContent,
	version: number
): Promise<DiaryPageData> {
	const { data, error, response } = await api.PUT('/pages/{id}', {
		params: { path: { id } },
		body: { content, version }
	});
	const page = data === undefined ? null : normalize(data);
	if (page === null) {
		throw saveError(response.status, describeApiError(error, 'Non riesco a salvare la pagina.'));
	}
	return page;
}

export interface PagesToSave {
	pageCount: number;
	updated: { id: string; content: JSONContent; version: number; moved: boolean }[];
	added: { content: JSONContent }[];
}

export async function savePages(
	api: ApiClient,
	diaryId: string,
	pages: PagesToSave
): Promise<DiaryPageData[]> {
	const { data, error, response } = await api.PATCH('/diaries/{diaryId}/pages', {
		params: { path: { diaryId } },
		body: pages
	});
	const saved = (data ?? []).map((dto) => normalize(dto)).filter((page) => page !== null);
	if (saved.length !== pages.updated.length + pages.added.length) {
		throw saveError(response.status, describeApiError(error, 'Non riesco a salvare le pagine.'));
	}
	return saved;
}

function saveError(status: number, message: string): Error {
	if (status === 409) {
		return new ConflictError(message);
	}
	if (status === NOT_FOUND) {
		return new MissingPageError(MISSING_PAGE_MESSAGE);
	}
	return isRejected(status) ? new RejectedPageError(message) : new Error(message);
}
