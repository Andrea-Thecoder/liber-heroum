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
					'È un diario online per chi gioca di ruolo. Crei un personaggio, apri un diario e scrivi ciò che accade in ogni sessione. Le pagine si sfogliano come quelle di un libro.'
			},
			{
				question: 'Devo pagare?',
				answer:
					'No. Liber Heroum ha un piano gratuito, che esisterà per sempre. È in preparazione anche un piano Premium con più spazio, non ancora attivo. Il confronto è nella pagina Piani.'
			},
			{
				question: 'Posso usarlo da telefono e da tablet?',
				answer:
					'Sì, dal browser e senza installare nulla. Sul telefono vedi una pagina alla volta, sugli schermi più grandi due affiancate.'
			},
			{
				question: 'Posso usarlo se faccio il master?',
				answer:
					'Sì, Liber Heroum è pensato anche per i master. Con lo stesso account puoi creare sia personaggi sia master e usarli insieme, ciascuno con i propri diari. Gli strumenti dedicati ai master, come la gestione delle campagne, arriveranno in seguito.'
			}
		]
	},
	{
		id: 'scrivere',
		title: 'Scrivere',
		items: [
			{
				question: 'Quanti diari posso avere?',
				answer:
					'Con il piano gratuito puoi creare fino a {freeMaxCharacters|profilo|profili} tra personaggi e master, ciascuno con un massimo di {freeMaxDiaries|diario|diari}. Ogni diario contiene fino a {maxPages|pagina|pagine}. Con il piano Premium, non ancora attivo, il numero di diari sarà illimitato.'
			},
			{
				question: 'Come si formatta il testo?',
				answer:
					'Con la barra sopra il libro. Ci trovi titoli, grassetto, corsivo, sottolineato, colore del testo, elenchi, citazioni, allineamento e linea di separazione.'
			},
			{
				question: 'Cosa succede se cade la connessione mentre scrivo?',
				answer:
					'Puoi continuare a scrivere sulla pagina aperta: il salvataggio riprende al ritorno della rete. Il testo non ancora salvato resta conservato sul dispositivo anche se chiudi il browser e viene recuperato quando riapri il diario dallo stesso browser. Viene invece eliminato se esci dall’account o cancelli i dati del browser. L’indicatore «Salvato» conferma che il testo è stato registrato online.'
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
					'Sì, in PDF fino a {maxSheetSize}. Apri il personaggio e vai in «Schede». Il numero massimo dipende dal piano. I PDF con campi compilabili si possono modificare direttamente nell’app. Le scansioni e alcuni moduli meno recenti si possono solo leggere.'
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
					'Sì. Dal profilo, «Scarica i miei dati» crea un file ZIP con storie e diari in PDF, schede, immagini e pagamenti.'
			},
			{
				question: 'Come elimino l’account?',
				answer:
					'Dal profilo, in fondo alla pagina. Personaggi, storie, diari, schede e immagini vengono eliminati definitivamente. Prima di procedere puoi scaricare una copia dei dati.'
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
					'Più spazio per immagini e PDF, più schede per personaggio, personaggi e diari illimitati. Il prezzo e le altre funzioni sono da definire.'
			},
			{
				question: 'Cosa succede se raggiungo un limite?',
				answer:
					'I contenuti esistenti restano disponibili e modificabili. Per aggiungerne altri devi prima eliminarne alcuni.'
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
