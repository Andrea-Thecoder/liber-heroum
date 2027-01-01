import type { JSONContent } from '@tiptap/core';
import { hasText, sameContent } from './pages.js';

export interface Draft {
	diaryId: string;
	page: number;
	pageId: string | null;
	baseVersion: number;
	content: JSONContent;
	savedAt: number;
	tied?: boolean;
	moved?: boolean;
	overflow?: JSONContent[];
	sent?: string[];
}

export interface DraftStore {
	list: (diaryId: string) => Promise<Draft[]>;
	put: (draft: Draft) => Promise<void>;
	remove: (diaryId: string, page: number) => Promise<void>;
}

export interface ServerPage {
	id: string | null;
	content: JSONContent;
	version: number;
}

export type DraftVerdict = 'apply' | 'drop' | 'wait' | 'search' | 'conflict';

export function judgeDraft(
	draft: Draft,
	server: ServerPage | undefined,
	total: number
): DraftVerdict {
	if (server !== undefined) {
		if (server.id !== draft.pageId) {
			return draft.pageId === null ? 'drop' : 'search';
		}
		if (draft.pageId === null || sameContent(draft.content, server.content)) {
			return 'drop';
		}
		return draft.baseVersion < server.version ? 'conflict' : 'apply';
	}
	if (draft.pageId === null && draft.page > total) {
		return hasText(draft.content) ? 'apply' : 'drop';
	}
	return draft.page <= total ? 'wait' : 'search';
}

function keyOf(diaryId: string, page: number): string {
	return `${diaryId}:${String(page)}`;
}

export function createMemoryDraftStore(): DraftStore {
	const rows = new Map<string, Draft>();
	return {
		list: (diaryId) =>
			Promise.resolve([...rows.values()].filter((draft) => draft.diaryId === diaryId)),
		put: (draft) => {
			rows.set(keyOf(draft.diaryId, draft.page), draft);
			return Promise.resolve();
		},
		remove: (diaryId, page) => {
			rows.delete(keyOf(diaryId, page));
			return Promise.resolve();
		}
	};
}

const DATABASE = 'liber-heroum-drafts';
const STORE = 'drafts';
const BY_DIARY = 'diaryId';

let connection: Promise<IDBDatabase> | undefined;

function connect(): Promise<IDBDatabase> {
	connection ??= new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDB.open(DATABASE, 1);
		request.onupgradeneeded = () => {
			const store = request.result.createObjectStore(STORE, { keyPath: 'key' });
			store.createIndex(BY_DIARY, 'diaryId');
		};
		request.onsuccess = () => {
			const database = request.result;
			database.onclose = () => {
				connection = undefined;
			};
			database.onversionchange = () => {
				database.close();
				connection = undefined;
			};
			resolve(database);
		};
		request.onerror = () => {
			connection = undefined;
			reject(request.error ?? new Error('IndexedDB non disponibile'));
		};
	});
	return connection;
}

function requested<T>(request: IDBRequest<T>): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		request.onsuccess = () => {
			resolve(request.result);
		};
		request.onerror = () => {
			reject(request.error ?? new Error('Lettura della bozza non riuscita'));
		};
	});
}

function completed(transaction: IDBTransaction): Promise<void> {
	return new Promise<void>((resolve, reject) => {
		transaction.oncomplete = () => {
			resolve();
		};
		transaction.onerror = () => {
			reject(transaction.error ?? new Error('Salvataggio della bozza non riuscito'));
		};
		transaction.onabort = () => {
			reject(transaction.error ?? new Error('Salvataggio della bozza annullato'));
		};
	});
}

function isDraft(value: unknown): value is Draft {
	if (typeof value !== 'object' || value === null) {
		return false;
	}
	const row = value as Record<string, unknown>;
	return (
		typeof row['diaryId'] === 'string' &&
		typeof row['page'] === 'number' &&
		(row['pageId'] === null || typeof row['pageId'] === 'string') &&
		typeof row['baseVersion'] === 'number' &&
		typeof row['content'] === 'object' &&
		row['content'] !== null &&
		typeof row['savedAt'] === 'number' &&
		(row['overflow'] === undefined || Array.isArray(row['overflow'])) &&
		(row['sent'] === undefined || Array.isArray(row['sent']))
	);
}

function withoutKey(row: Draft): Draft {
	return {
		diaryId: row.diaryId,
		page: row.page,
		pageId: row.pageId,
		baseVersion: row.baseVersion,
		content: row.content,
		savedAt: row.savedAt,
		...(row.tied === true ? { tied: true } : {}),
		...(row.moved === true ? { moved: true } : {}),
		...(row.overflow === undefined ? {} : { overflow: row.overflow }),
		...(row.sent === undefined ? {} : { sent: row.sent })
	};
}

export function createDraftStore(): DraftStore {
	if (typeof indexedDB === 'undefined') {
		return createMemoryDraftStore();
	}
	return {
		list: async (diaryId) => {
			const database = await connect();
			const rows: unknown[] = await requested(
				database.transaction(STORE).objectStore(STORE).index(BY_DIARY).getAll(diaryId)
			);
			return rows.filter(isDraft).map(withoutKey);
		},
		put: async (draft) => {
			const database = await connect();
			const transaction = database.transaction(STORE, 'readwrite');
			transaction.objectStore(STORE).put({ ...draft, key: keyOf(draft.diaryId, draft.page) });
			await completed(transaction);
		},
		remove: async (diaryId, page) => {
			const database = await connect();
			const transaction = database.transaction(STORE, 'readwrite');
			transaction.objectStore(STORE).delete(keyOf(diaryId, page));
			await completed(transaction);
		}
	};
}

function lockName(diaryId: string): string {
	return `${DATABASE}:${diaryId}`;
}

export function holdDrafts(diaryId: string): () => void {
	let release = (): void => undefined;
	if ('locks' in navigator) {
		const closed = new Promise<void>((resolve) => {
			release = resolve;
		});
		navigator.locks
			.request(lockName(diaryId), { mode: 'shared' }, () => closed)
			.catch(() => undefined);
	}
	return release;
}

async function openElsewhere(diaryId: string): Promise<boolean> {
	if (!('locks' in navigator)) {
		return false;
	}
	const { held = [] } = await navigator.locks.query();
	return held.some((lock) => lock.name === lockName(diaryId));
}

export async function loadDrafts(
	diaryId: string,
	store: DraftStore = createDraftStore()
): Promise<Draft[]> {
	try {
		return (await openElsewhere(diaryId)) ? [] : await store.list(diaryId);
	} catch {
		return [];
	}
}

export async function countDrafts(): Promise<number> {
	if (typeof indexedDB === 'undefined') {
		return 0;
	}
	try {
		const database = await connect();
		return await requested(database.transaction(STORE).objectStore(STORE).count());
	} catch {
		return 0;
	}
}

export async function clearAllDrafts(): Promise<void> {
	if (typeof indexedDB === 'undefined') {
		return;
	}
	try {
		const database = await connect();
		const transaction = database.transaction(STORE, 'readwrite');
		transaction.objectStore(STORE).clear();
		await completed(transaction);
	} catch {
		return;
	}
}
