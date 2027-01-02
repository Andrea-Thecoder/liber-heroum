export const TOUR_ANCHORS = [
	'new-character',
	'characters-full',
	'character-card',
	'open-character',
	'player-card',
	'open-player',
	'character-tabs',
	'open-sheets',
	'new-diary',
	'diary-card',
	'open-diary',
	'diary-page',
	'page-text',
	'page-saved',
	'page-bookmark',
	'page-scrubber',
	'editor-toolbar',
	'keyword-tool',
	'diary-keywords',
	'save-status',
	'story-box',
	'open-story',
	'story-page',
	'story-text',
	'edit-story',
	'finish-story',
	'story-pdf',
	'new-sheet',
	'sheet-card',
	'profile-summary',
	'profile-storage',
	'profile-export',
	'settings-general',
	'settings-writing',
	'settings-look',
	'account-menu',
	'open-settings'
] as const;

export type TourAnchor = (typeof TOUR_ANCHORS)[number];

export type ChapterHome = '/(app)/characters' | '/(app)/profile';

export type TutorialRoute =
	| ChapterHome
	| '/(app)/settings'
	| '/(app)/characters/[characterId]'
	| '/(app)/characters/[characterId]/background'
	| '/(app)/characters/[characterId]/sheets'
	| '/(app)/diaries/[diaryId]';

export type Advance = { by: 'button' } | { by: 'route' } | { by: TourAnchor };

export interface TutorialStep {
	id: string;
	route: TutorialRoute;
	anchor: TourAnchor;
	beside?: TourAnchor;
	allow: readonly TourAnchor[];
	title: string;
	text: string;
	advance: Advance;
	setup?: true;
	doing?: true;
	full?: TourAnchor;
}

export interface TutorialChapter {
	id: string;
	title: string;
	summary: string;
	home: ChapterHome;
	steps: readonly TutorialStep[];
}

export const TUTORIAL_HOME = '/(app)/characters' satisfies ChapterHome;

const CREATE_CHARACTER: TutorialStep = {
	id: 'create-character',
	route: '/(app)/characters',
	anchor: 'new-character',
	allow: ['new-character'],
	title: 'Crea il tuo personaggio',
	text: 'Premi qui e dagli un nome: ritratto, campagna e colore li puoi aggiungere anche dopo. Il piano gratuito ne permette fino a {freeMaxCharacters}: il numero varia in base al piano.',
	advance: { by: 'character-card' },
	full: 'characters-full',
	doing: true
};

const OPEN_CHARACTER: TutorialStep = {
	id: 'open-character',
	route: '/(app)/characters',
	anchor: 'character-card',
	allow: ['open-character'],
	title: 'Entra nei suoi diari',
	text: 'Ogni personaggio ha la sua scheda. Premi «Apri i diari» per vedere quello che gli appartiene.',
	advance: { by: 'route' },
	doing: true
};

const CREATE_DIARY: TutorialStep = {
	id: 'create-diary',
	route: '/(app)/characters/[characterId]',
	anchor: 'new-diary',
	allow: ['new-diary'],
	title: 'Rilega il primo diario',
	text: 'Premi qui e scegli un titolo. La copertina è facoltativa e la cambi quando vuoi.',
	advance: { by: 'diary-card' },
	doing: true
};

const OPEN_DIARY: TutorialStep = {
	id: 'open-diary',
	route: '/(app)/characters/[characterId]',
	anchor: 'diary-card',
	allow: ['open-diary'],
	title: 'Apri il diario',
	text: 'Premi «Apri il diario»: ti aspetta la prima pagina.',
	advance: { by: 'route' },
	doing: true
};

export const FIRST_STEPS: TutorialChapter = {
	id: 'first-steps',
	title: 'Primi passi',
	summary: 'Crei un personaggio, gli apri un diario e scrivi la prima riga.',
	home: '/(app)/characters',
	steps: [
		CREATE_CHARACTER,
		OPEN_CHARACTER,
		{
			id: 'character-tabs',
			route: '/(app)/characters/[characterId]',
			anchor: 'character-tabs',
			allow: [],
			title: 'Le sezioni del personaggio',
			text: 'Ogni personaggio ha i suoi diari e le sue schede di gioco in PDF, fino a {maxSheetSize} per file. Quanti puoi averne varia in base al piano. Ora restiamo sui diari.',
			advance: { by: 'button' }
		},
		CREATE_DIARY,
		OPEN_DIARY,
		{
			id: 'write',
			route: '/(app)/diaries/[diaryId]',
			anchor: 'diary-page',
			allow: ['page-text'],
			title: 'Scrivi la prima riga',
			text: 'Premi sulla pagina e scrivi, o incolla un testo già pronto: quando la pagina è piena il testo continua da solo in quella dopo, fino a {maxPages|pagina|pagine} per diario.',
			advance: { by: 'button' }
		},
		{
			id: 'format',
			route: '/(app)/diaries/[diaryId]',
			anchor: 'editor-toolbar',
			allow: ['editor-toolbar', 'page-text'],
			title: 'Dai forma al testo',
			text: 'Titoli, grassetto, colori ed elenchi sono nella barra dell’editor. Premi sulla pagina e i tasti si accendono.',
			advance: { by: 'button' }
		},
		{
			id: 'save',
			route: '/(app)/diaries/[diaryId]',
			anchor: 'save-status',
			allow: ['save-status'],
			title: 'Controlla il salvataggio',
			text: 'Il testo si salva da solo dopo una breve pausa, e accanto a «Salva» vedi a che punto è. Se spegni il salvataggio automatico nelle impostazioni, usa quel tasto.',
			advance: { by: 'button' }
		},
		{
			id: 'finish',
			route: '/(app)/diaries/[diaryId]',
			anchor: 'account-menu',
			allow: [],
			title: 'Ora tocca a te',
			text: 'In questo menu, alla voce «Guida», trovi gli altri capitoli: li avvii quando ti servono.',
			advance: { by: 'button' }
		}
	]
};

const DIARY: TutorialChapter = {
	id: 'diary',
	title: 'Il diario',
	summary: 'Segnalibro e parole chiave: come ritrovare quello che hai scritto.',
	home: '/(app)/characters',
	steps: [
		{ ...CREATE_CHARACTER, setup: true },
		{ ...OPEN_CHARACTER, setup: true },
		{ ...CREATE_DIARY, setup: true },
		{
			...OPEN_DIARY,
			text: 'Premi «Apri il diario»: gli strumenti che vediamo ora stanno tutti lì.',
			setup: true
		},
		{
			id: 'write',
			route: '/(app)/diaries/[diaryId]',
			anchor: 'diary-page',
			beside: 'save-status',
			allow: ['page-text', 'save-status'],
			title: 'Scrivi qualche parola',
			text: 'Scrivi una riga e aspetta il salvataggio, o premi «Salva»: poi andiamo avanti da soli.',
			advance: { by: 'page-saved' },
			setup: true,
			doing: true
		},
		{
			id: 'bookmark',
			route: '/(app)/diaries/[diaryId]',
			anchor: 'page-bookmark',
			allow: ['page-bookmark'],
			title: 'Il segnalibro',
			text: 'Premi il nastro per lasciare il segno: la prossima volta il diario si apre da questa pagina.',
			advance: { by: 'button' }
		},
		{
			id: 'keyword',
			route: '/(app)/diaries/[diaryId]',
			anchor: 'diary-page',
			beside: 'keyword-tool',
			allow: ['keyword-tool', 'page-text'],
			title: 'Le parole chiave',
			text: 'Seleziona una parola nella pagina e premi la chiave nella barra: resta segnata e la potrai cercare. Fino a {maxKeywordsPerPage} per pagina.',
			advance: { by: 'button' }
		},
		{
			id: 'keyword-list',
			route: '/(app)/diaries/[diaryId]',
			anchor: 'diary-keywords',
			allow: ['diary-keywords'],
			title: 'Ritrova le parole chiave',
			text: 'Apri l’elenco sotto il libro: accanto a ogni parola segnata ci sono le sue pagine. Premi un numero per andarci.',
			advance: { by: 'button' }
		},
		{
			id: 'scrub',
			route: '/(app)/diaries/[diaryId]',
			anchor: 'page-scrubber',
			allow: ['page-scrubber'],
			title: 'Sfoglia le pagine',
			text: 'Trascina il cerchietto sotto il libro per andare lontano. Per girare una pagina sola premi l’angolo piegato del libro.',
			advance: { by: 'button' }
		}
	]
};

const STORY: TutorialChapter = {
	id: 'story',
	title: 'La storia',
	summary: 'Racconti chi è il tuo personaggio e la scarichi in PDF.',
	home: '/(app)/characters',
	steps: [
		{
			...CREATE_CHARACTER,
			text: 'La storia appartiene a un personaggio: il master non ce l’ha. Premi qui e creane uno.',
			advance: { by: 'player-card' },
			setup: true
		},
		{
			...OPEN_CHARACTER,
			anchor: 'player-card',
			allow: ['open-player'],
			title: 'Scegli un personaggio',
			text: 'Premi «Apri i diari»: la sua storia sta nella stessa pagina.',
			setup: true
		},
		{
			id: 'open-story',
			route: '/(app)/characters/[characterId]',
			anchor: 'story-box',
			allow: ['open-story'],
			title: 'La sua storia',
			text: 'Ogni personaggio ne ha una sola, diversa dai diari: chi era prima dell’avventura. Si apre dal riquadro sopra i diari.',
			advance: { by: 'route' }
		},
		{
			id: 'edit',
			route: '/(app)/characters/[characterId]/background',
			anchor: 'edit-story',
			allow: ['edit-story'],
			title: 'Si apre in lettura',
			text: 'Così la rileggi senza toccarla per sbaglio. Premi «Modifica» per scrivere.',
			advance: { by: 'finish-story' }
		},
		{
			id: 'write',
			route: '/(app)/characters/[characterId]/background',
			anchor: 'story-page',
			allow: ['story-text'],
			title: 'Un solo rotolo',
			text: 'Qui non ci sono pagine: scrivi di seguito, fino a {maxBackgroundChars} caratteri. Il testo si salva come nei diari.',
			advance: { by: 'button' }
		},
		{
			id: 'finish-writing',
			route: '/(app)/characters/[characterId]/background',
			anchor: 'finish-story',
			allow: ['finish-story'],
			title: 'Quando hai finito',
			text: 'Premi «Fatto»: il testo viene salvato e torni alla lettura.',
			advance: { by: 'edit-story' }
		},
		{
			id: 'pdf',
			route: '/(app)/characters/[characterId]/background',
			anchor: 'story-pdf',
			allow: [],
			title: 'Portala al tavolo',
			text: '«Scarica PDF» ti dà la storia da stampare o da mandare al master. Il tasto si accende appena c’è del testo.',
			advance: { by: 'button' }
		}
	]
};

const SHEETS: TutorialChapter = {
	id: 'sheets',
	title: 'Le schede',
	summary: 'Tieni le schede di gioco in PDF accanto ai diari e le compili qui.',
	home: '/(app)/characters',
	steps: [
		{ ...CREATE_CHARACTER, setup: true },
		{
			...OPEN_CHARACTER,
			text: 'Premi «Apri i diari»: le schede stanno nella stessa pagina.',
			setup: true
		},
		{
			id: 'open-sheets',
			route: '/(app)/characters/[characterId]',
			anchor: 'open-sheets',
			allow: ['open-sheets'],
			title: 'Passa alle schede',
			text: 'Apri la sezione «Schede»: ogni personaggio ha le sue.',
			advance: { by: 'route' }
		},
		{
			id: 'upload',
			route: '/(app)/characters/[characterId]/sheets',
			anchor: 'new-sheet',
			allow: ['new-sheet'],
			title: 'Carica un PDF',
			text: 'Scegli la scheda dal tuo dispositivo, fino a {maxSheetSize}. Nel piano gratuito ogni personaggio ha {freeMaxSheets|scheda|schede}: il numero varia in base al piano.',
			advance: { by: 'sheet-card' }
		},
		{
			id: 'use',
			route: '/(app)/characters/[characterId]/sheets',
			anchor: 'sheet-card',
			allow: [],
			title: 'Usa la scheda',
			text: '«Apri» mostra la scheda: se il PDF ha dei campi li compili e li salvi da qui. La freccia la scarica, la penna cambia titolo o file.',
			advance: { by: 'button' }
		}
	]
};

const ACCOUNT: TutorialChapter = {
	id: 'account',
	title: 'Account',
	summary: 'Profilo, spazio, copia dei dati e impostazioni di scrittura.',
	home: '/(app)/profile',
	steps: [
		{
			id: 'profile',
			route: '/(app)/profile',
			anchor: 'profile-summary',
			allow: [],
			title: 'Il tuo profilo',
			text: 'Qui vedi il nome e il piano. Con la penna cambi l’immagine.',
			advance: { by: 'button' }
		},
		{
			id: 'storage',
			route: '/(app)/profile',
			anchor: 'profile-storage',
			allow: [],
			title: 'Lo spazio',
			text: 'Contano solo immagini e PDF, non il testo. Il piano gratuito ha {freeStorage}: lo spazio varia in base al piano.',
			advance: { by: 'button' }
		},
		{
			id: 'export',
			route: '/(app)/profile',
			anchor: 'profile-export',
			allow: [],
			title: 'I tuoi dati restano tuoi',
			text: 'Quando vuoi scarichi una copia di quello che hai scritto e caricato, in un file ZIP.',
			advance: { by: 'button' }
		},
		{
			id: 'open-menu',
			route: '/(app)/profile',
			anchor: 'account-menu',
			allow: ['account-menu'],
			title: 'Andiamo alle impostazioni',
			text: 'Premi qui per aprire il menu.',
			advance: { by: 'open-settings' },
			doing: true
		},
		{
			id: 'open-settings',
			route: '/(app)/profile',
			anchor: 'open-settings',
			allow: ['open-settings'],
			title: 'Andiamo alle impostazioni',
			text: 'Premi «Impostazioni».',
			advance: { by: 'route' },
			doing: true
		},
		{
			id: 'general',
			route: '/(app)/settings',
			anchor: 'settings-general',
			allow: [],
			title: 'Il salvataggio automatico',
			text: 'Decidi se il testo si salva da solo e dopo quanti secondi di pausa.',
			advance: { by: 'button' }
		},
		{
			id: 'writing',
			route: '/(app)/settings',
			anchor: 'settings-writing',
			allow: [],
			title: 'Come si legge la pagina',
			text: 'Carattere, dimensione e interlinea valgono per tutti i diari. Un diario può averne di suoi.',
			advance: { by: 'button' }
		},
		{
			id: 'look',
			route: '/(app)/settings',
			anchor: 'settings-look',
			allow: [],
			title: 'L’aspetto',
			text: 'Tema chiaro o scuro, effetto sfoglio e animazioni. Quando cambi qualcosa compare in basso il tasto per salvare.',
			advance: { by: 'button' }
		}
	]
};

export const TUTORIAL_CHAPTERS: readonly TutorialChapter[] = [
	FIRST_STEPS,
	DIARY,
	STORY,
	SHEETS,
	ACCOUNT
];
