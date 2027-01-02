<script lang="ts">
	import { resolve } from '$app/paths';
	import InfoPage from '#lib/components/info/InfoPage.svelte';
	import PolicyContact from '#lib/components/privacy/PolicyContact.svelte';
	import PolicyFacts from '#lib/components/privacy/PolicyFacts.svelte';
	import PolicyList from '#lib/components/privacy/PolicyList.svelte';
	import PolicySection from '#lib/components/privacy/PolicySection.svelte';
	import ArrowIcon from '#lib/components/ui/ArrowIcon.svelte';
	import { backLinkClasses } from '#lib/components/ui/button.js';
	import Eyebrow from '#lib/components/ui/Eyebrow.svelte';
	import OrnamentRule from '#lib/components/ui/OrnamentRule.svelte';
	import { getPrivacyContact } from '#lib/env.js';

	const UPDATED_ISO = '2027-01-01';
	const UPDATED_LABEL = '1 gennaio 2027';
	const GARANTE_URL = 'https://www.garanteprivacy.it';

	const titles = {
		titolare: 'Chi è il titolare',
		dati: 'Quali dati sono trattati e perché',
		dispositivo: 'Cookie e dati nel tuo dispositivo',
		destinatari: 'A chi arrivano i dati',
		conservazione: 'Per quanto tempo sono conservati',
		diritti: 'I tuoi diritti'
	} as const;

	type SectionId = keyof typeof titles;

	const sectionIds = Object.keys(titles) as SectionId[];
	const contact = getPrivacyContact();

	const data = [
		{
			term: 'Account',
			detail:
				'Email, nome utente, nome, cognome e password, di cui si conserva solo un’impronta cifrata. Servono a farti accedere e a inviarti le email di verifica e di recupero della password. Base giuridica: esecuzione del servizio che hai richiesto (art. 6, par. 1, lett. b, GDPR). Senza questi dati non è possibile creare l’account.'
		},
		{
			term: 'Profilo e contenuti',
			detail:
				'Le impostazioni, se hai già visto il tutorial, i capitoli che hai completato e tutto ciò che scrivi o carichi: personaggi, storie, schede, diari, pagine, immagini e PDF. Servono a salvarli e a mostrarteli. Base giuridica: esecuzione del servizio (art. 6, par. 1, lett. b, GDPR).'
		},
		{
			term: 'Dati tecnici',
			detail:
				'Indirizzo IP, data e ora delle richieste e tipo di browser. Servono a far funzionare il servizio, a proteggerlo dagli abusi e a trovare i guasti. Base giuridica: legittimo interesse alla sicurezza del servizio (art. 6, par. 1, lett. f, GDPR).'
		},
		{
			term: 'Feedback',
			detail:
				'Il messaggio, l’email che indichi e gli eventuali screenshot. Solo se spunti la casella, anche i dati tecnici del dispositivo: browser e sistema, dimensione della finestra e nome generico della schermata da cui arrivi. Servono a risponderti e a migliorare l’app. Base giuridica: il tuo consenso (art. 6, par. 1, lett. a, GDPR).'
		}
	];

	const device = [
		{
			term: 'Sessione di accesso',
			detail:
				'I codici di accesso e i dati dell’account, mai la password. Solo se scegli «Ricordami» restano anche dopo aver chiuso il browser (localStorage), finché non esci; altrimenti fino alla chiusura della scheda (sessionStorage). Si cancellano con «Esci».'
		},
		{
			term: 'Tema',
			detail:
				'Il cookie lh-theme ricorda se hai scelto il tema chiaro o scuro. Dura un anno, che riparte quando cambi tema o rientri nell’app. Si cancella se scegli «Sistema».'
		},
		{
			term: 'Bozze delle pagine',
			detail:
				'Una copia della pagina che stai scrivendo (IndexedDB), per proteggere il testo se cade la connessione. Resta anche se chiudi il browser, così ritrovi il testo quando riapri il diario da qui. Si cancella quando la pagina è salvata o quando esci con «Esci»: se c’è testo non ancora salvato, prima viene chiesta conferma. Se vieni disconnesso per un errore può restare sul dispositivo finché non riapri quella pagina: non è una copia di sicurezza.'
		},
		{
			term: 'Pagine da risistemare',
			detail:
				'I numeri delle pagine di un diario che hanno ricevuto testo dalla pagina prima (localStorage), senza il loro contenuto. Servono a segnalarti le pagine da rivedere. Non hanno una scadenza: si cancellano quando apri quelle pagine o elimini l’account.'
		},
		{
			term: 'Tutorial',
			detail:
				'Solo se avvii un capitolo del tutorial: il punto a cui sei arrivato e il codice del tuo account (localStorage), per riprendere da lì. Non ha una scadenza: si cancella quando finisci il capitolo, esci dal tutorial o elimini l’account.'
		},
		{
			term: 'Note temporanee',
			detail:
				'La posizione nell’app, i messaggi da mostrarti e l’operazione da riprendere dopo una nuova richiesta della password (sessionStorage). Spariscono quando chiudi la scheda.'
		}
	];

	const providers = [
		{
			term: 'Supabase',
			detail: 'Accesso all’account e database, su server a Francoforte, in Germania.'
		},
		{
			term: 'Railway',
			detail:
				'Server dell’app, che si trova in California, negli Stati Uniti, e archivio di immagini, PDF e screenshot, in uno spazio ad Amsterdam, nei Paesi Bassi.'
		},
		{
			term: 'Google',
			detail: 'Invio delle email di servizio tramite Gmail.'
		},
		{
			term: 'GitHub',
			detail: 'Copie di sicurezza cifrate del database.'
		}
	];

	const retention = [
		'Account, profilo e contenuti: finché non li elimini o non elimini l’account. Nelle copie di sicurezza del database restano al massimo altri 15 giorni, poi la copia viene eliminata.',
		'Feedback: finché servono a risponderti e a migliorare l’app, o finché non ne chiedi la cancellazione. Anche questi restano nelle copie di sicurezza al massimo altri 15 giorni.',
		'Dati tecnici: per il tempo strettamente necessario alla sicurezza e al funzionamento del servizio.'
	];

	const rights = [
		'accedere ai tuoi dati, averne una copia e riceverli in un formato leggibile da un computer (portabilità): dal profilo, con «Scarica i miei dati», oppure scrivendo al titolare per ciò che il file non contiene;',
		'correggerli: nell’app o, per i dati dell’account, scrivendo al titolare;',
		'cancellarli: dal profilo, con «Elimina account», o scrivendo al titolare per i feedback;',
		'limitare il trattamento e opporti a quello basato sul legittimo interesse;',
		'revocare in ogni momento il consenso dato per un feedback, senza effetti su quanto fatto prima della revoca.'
	];
</script>

<svelte:head>
	<title>Privacy - Liber Heroum</title>
	<meta
		name="description"
		content="Quali dati raccoglie Liber Heroum, perché, per quanto tempo li conserva e come puoi controllarli."
	/>
</svelte:head>

<InfoPage
	eyebrow="Informativa sulla privacy"
	title="Trattamento dei dati personali"
	lead="L’informativa prevista dall’articolo 13 del GDPR: quali dati sono trattati, perché, per quanto tempo e quali diritti hai."
>
	{#snippet extra()}
		<p class="m-0 text-[17px] text-soft">
			Ultimo aggiornamento: <time datetime={UPDATED_ISO}>{UPDATED_LABEL}</time>
		</p>
	{/snippet}
	<div class="mx-auto flex max-w-[44rem] flex-col gap-10">
		<nav aria-label="Indice della pagina">
			<Eyebrow class="text-label">In questa pagina</Eyebrow>
			<ol class="m-0 mt-2 flex list-none flex-col p-0">
				{#each sectionIds as id, index (id)}
					<li class="border-t border-(color:--rule) first:border-t-0">
						<a
							href={`#${id}`}
							class="flex min-h-[44px] items-center gap-3 text-ink no-underline hover:opacity-80"
						>
							<span class="w-6 flex-none font-label text-[14px] text-label">{index + 1}</span>
							{titles[id]}
						</a>
					</li>
				{/each}
			</ol>
		</nav>

		<PolicySection id="titolare" title={titles.titolare}>
			<p class="m-0">
				Il titolare del trattamento è indicato di seguito. Per qualsiasi richiesta sui tuoi dati
				scrivi a questo recapito:
			</p>
			<PolicyContact {contact} />
		</PolicySection>

		<PolicySection id="dati" title={titles.dati}>
			<PolicyFacts items={data} />
			<p class="m-0">
				Il servizio è riservato a chi ha almeno 14 anni; sotto questa età serve l’autorizzazione di
				un genitore o di chi ne fa le veci.
			</p>
		</PolicySection>

		<PolicySection id="dispositivo" title={titles.dispositivo}>
			<p class="m-0">
				Sono usati solo strumenti tecnici o di preferenza, che non richiedono il tuo consenso. Non
				ci sono cookie di profilazione né strumenti di analisi.
			</p>
			<PolicyFacts items={device} />
		</PolicySection>

		<PolicySection id="destinatari" title={titles.destinatari}>
			<p class="m-0">
				I tuoi dati non vengono venduti. Li trattano per conto del titolare (art. 28 GDPR) solo i
				fornitori che fanno funzionare il servizio:
			</p>
			<PolicyFacts items={providers} />
			<p class="m-0">
				I dati sono conservati nell’Unione europea e negli Stati Uniti. I trasferimenti fuori
				dall’Unione si basano sulle clausole contrattuali standard approvate dalla Commissione
				europea. Puoi chiederne una copia al titolare.
			</p>
		</PolicySection>

		<PolicySection id="conservazione" title={titles.conservazione}>
			<PolicyList items={retention} />
		</PolicySection>

		<PolicySection id="diritti" title={titles.diritti}>
			<p class="m-0">Hai il diritto di:</p>
			<PolicyList items={rights} />
			<p class="m-0">
				Puoi anche presentare reclamo al
				<a
					href={GARANTE_URL}
					target="_blank"
					rel="noopener noreferrer"
					class="text-ink underline underline-offset-4"
				>
					Garante per la protezione dei dati personali
				</a>.
			</p>
		</PolicySection>

		<OrnamentRule />

		<a href={resolve('/')} class={backLinkClasses}>
			<ArrowIcon direction="left" size={18} />
			Torna alla home
		</a>
	</div>
</InfoPage>
