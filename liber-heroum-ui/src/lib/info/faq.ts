import { fillText, limitValues } from '#lib/limits/text.js';

export interface FaqItem {
	question: string;
	answer: string;
}

export interface FaqGroup {
	id: string;
	title: string;
	items: readonly FaqItem[];
}

const GROUPS: readonly FaqGroup[] = [
	{
		id: 'iniziare',
		title: 'Per cominciare',
		items: [
			{
				question: 'Che cos’è Liber Heroum?',
				answer:
					'È un diario per chi gioca di ruolo. Crei il tuo personaggio, gli rileghi un diario e racconti quello che gli succede, sessione dopo sessione. Si scrive su due pagine affiancate, che poi sfogli come quelle di un libro.'
			},
			{
				question: 'Devo pagare?',
				answer:
					'No, il piano gratuito basta per scrivere e non scade. Sto preparando anche un piano Premium per chi ha bisogno di più spazio: nella pagina Piani trovi il confronto.'
			},
			{
				question: 'Posso usarlo da telefono e da tablet?',
				answer:
					'Sì, dal browser e senza installare nulla. Sul telefono vedi una pagina alla volta, sugli schermi più grandi due affiancate.'
			},
			{
				question: 'Posso usarlo se faccio il master?',
				answer:
					'Certo. Quando crei un nuovo profilo scegli tra personaggio e master, e i diari funzionano allo stesso modo. Pensaci un attimo prima di confermare, perché dopo il tipo non si può cambiare.'
			}
		]
	},
	{
		id: 'scrivere',
		title: 'Scrivere',
		items: [
			{
				question: 'Quante pagine può avere un diario?',
				answer:
					'Fino a {maxPages}. Non devi aggiungerle tu: quando una pagina è piena, si apre la successiva.'
			},
			{
				question: 'Come si formatta il testo?',
				answer:
					'Con la barra sopra il libro. Ci trovi titoli, grassetto, corsivo, sottolineato, colore del testo, elenchi, citazioni, allineamento e linea di separazione.'
			},
			{
				question: 'Cosa succede se cade la connessione mentre scrivo?',
				answer:
					'Puoi continuare a scrivere sulla pagina aperta: l’app riprova a salvare da sola e lo fa appena torna la rete. Fino a quel momento non chiudere e non ricaricare il diario, altrimenti rischi di perdere le ultime modifiche. Quando leggi «Salvato» sei al sicuro.'
			},
			{
				question: 'Cosa succede se apro lo stesso diario su due dispositivi?',
				answer:
					'Puoi farlo. Se però la stessa pagina è stata modificata anche altrove, l’app si ferma prima di salvare e ti chiede quale versione tenere. L’altra viene sostituita, quindi dai un’occhiata prima di scegliere.'
			}
		]
	},
	{
		id: 'schede',
		title: 'Schede e file',
		items: [
			{
				question: 'Posso caricare la scheda del mio personaggio?',
				answer:
					'Sì, in PDF e fino a {maxSheetSize}. Apri il personaggio e vai in «Schede del personaggio». Quante puoi tenerne varia in base al piano: i numeri sono nella pagina Piani.'
			},
			{
				question: 'Posso compilare la scheda dentro l’app?',
				answer:
					'Sì, se il PDF ha dei campi compilabili. Le scansioni e alcuni moduli di vecchio tipo non li hanno, o usano un formato che l’app non legge: in quel caso la scheda non si può compilare.'
			},
			{
				question: 'Che file posso caricare come immagine?',
				answer:
					'PNG, JPEG o WebP. Vale per l’immagine del profilo, per quella dei personaggi e per le copertine dei diari.'
			}
		]
	},
	{
		id: 'dati',
		title: 'Account e dati',
		items: [
			{
				question: 'I miei diari sono privati?',
				answer:
					'Sì, nell’app li vedi solo tu. Oggi non c’è modo di condividerli con altri giocatori.'
			},
			{
				question: 'Posso esportare i miei dati?',
				answer:
					'Sì, quando vuoi. Nel profilo premi «Scarica i miei dati» e ricevi un file ZIP con storie e diari in PDF, le schede, le immagini e i pagamenti. Per sicurezza potrei chiederti di nuovo la password.'
			},
			{
				question: 'Come cambio l’email?',
				answer: 'Per ora dall’app non si può. Scrivimi dalla pagina Contatti e ci penso io.'
			},
			{
				question: 'Come elimino l’account?',
				answer:
					'Dal profilo, in fondo alla pagina. Vengono cancellati per sempre personaggi, storie, diari, schede e immagini, e non posso recuperarli nemmeno io. Se vuoi conservare qualcosa, scarica prima una copia dei tuoi dati.'
			}
		]
	},
	{
		id: 'piani',
		title: 'Piani',
		items: [
			{
				question: 'Cosa cambierà con Premium?',
				answer:
					'Avrai più spazio per immagini e PDF, più schede per personaggio e nessun limite al numero di personaggi e diari. Prezzo e funzioni extra sono ancora da definire: la pagina Piani riporta quello che è previsto oggi.'
			},
			{
				question: 'Cosa resta gratis?',
				answer:
					'Scrivere i diari, segnare le parole chiave e caricare e compilare le schede. Ci sono dei limiti sul numero di personaggi, diari e schede e sullo spazio per i file: li trovi tutti nella pagina Piani.'
			},
			{
				question: 'Cosa succede se raggiungo un limite?',
				answer:
					'Quello che hai già creato resta al suo posto e puoi continuare a scriverci. Per aggiungere altro devi prima eliminare qualcosa che non ti serve più.'
			}
		]
	}
];

export function fillFaq(groups: readonly FaqGroup[], values = limitValues()): FaqGroup[] {
	return groups.map((group) => ({
		...group,
		items: group.items.map((item) => ({
			question: fillText(item.question, values),
			answer: fillText(item.answer, values)
		}))
	}));
}

export function currentFaq(): FaqGroup[] {
	return fillFaq(GROUPS);
}

function normalize(text: string): string {
	return text
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase()
		.trim();
}

export function filterFaq(groups: readonly FaqGroup[], query: string): FaqGroup[] {
	const needle = normalize(query);
	if (needle === '') {
		return [...groups];
	}
	return groups
		.map((group) => ({
			...group,
			items: group.items.filter((item) =>
				normalize(`${item.question} ${item.answer}`).includes(needle)
			)
		}))
		.filter((group) => group.items.length > 0);
}
