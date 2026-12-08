<script lang="ts">
	import Shell from '#components/Shell';
	import Seo from '#components/Seo';
	import Image from '#components/Image';
	import EmphasizedText from '#components/EmphasizedText';
	import Audio from '#components/Audio';
	import ScoreDemo from '#components/ScoreDemo';
	import Video from '#components/Video';
	import ListeningLinks from '#components/ListeningLinks';
	import SpotifyPlayer from '#components/SpotifyPlayer';
	import { media, externalLink } from '#lib/media';
	import { workCreditNames } from '#lib/catalog';
	import WorkMetadata from '#components/WorkMetadata';
	import FourierDownload from '#components/FourierDownload';
	let { data } = $props();
	const copy = $derived(data.copy);
	const work = $derived(data.work);
	const creditNames = $derived(workCreditNames(work));
	const score = $derived(media(work.score) || externalLink(work.score));
	const primary = $derived(work.scoreFiles?.[0]);
	const showScoreFiles = $derived(work.scoreFiles && primary && (
		work.scoreFiles.length > 1 || primary.part === 'part' || primary.title !== work.title ||
		!creditNames.includes(primary.composer)
	));
</script>

{#snippet scoreActions(url: string | undefined, title: string, audio: string | undefined)}
	{#if url}
		<a class="score-button" href={url} target="_blank" rel="noopener noreferrer" aria-label={`${copy.work.score}: ${title} — ${copy.scores.newTab}`}>{copy.work.score} <span aria-hidden="true">↗</span></a>
	{/if}
	{#if media(audio)}
		<a class="score-button demo-download" href={media(audio)} download aria-label={`${copy.scores.downloadDemo}: ${title}`}>
			{copy.scores.downloadDemo} <span aria-hidden="true">↓</span>
		</a>
	{/if}
{/snippet}

{#snippet description()}
	<p><EmphasizedText text={work.description} /></p>
	{#each work.details as paragraph}<p>{paragraph}</p>{/each}
{/snippet}

<Seo lang={data.lang} {work} />
<Shell lang={data.lang} {copy} slug={work.slug}>
	<main id="main" class="container work-detail" tabindex="-1">
		<a
			class="detail-back"
			href={`/${data.lang}/#${work.kind === 'software' ? 'tools' : work.score ? 'scores' : 'releases'}`}
			>← {copy.detail.back}</a
		>
		<h1>{work.title}</h1>
		<WorkMetadata {work} {copy} />
		{#if work.kind === 'software'}
		<div class="detail-layout software-detail">
			<div class="detail-prose">
				{@render description()}
				{#if data.fourierRelease}
					<p>{copy.fourier.format}</p>
					<div class="album-links"><FourierDownload release={data.fourierRelease} label={copy.fourier.download} /></div>
				{/if}
			</div>
			<Image file={work.image} alt={work.imageAlt} width={work.width} height={work.height} className="detail-image" />
			<section class="detail-prose fourier-manual" aria-labelledby="fourier-manual-heading">
				<h2 class="catalogue-subheading" id="fourier-manual-heading">{copy.fourier.manual.title}</h2>
				<ol>
					{#each copy.fourier.manual.steps as step}<li>{step}</li>{/each}
				</ol>
			</section>
		</div>
		{:else}
		<div class="detail-layout">
			{#if work.image}<div class="detail-artwork">
					<Image
						file={work.image}
						alt={`${work.score ? copy.scores.preview : work.kind === 'album' ? copy.releases.artwork : copy.media.still}: ${work.title}`}
						className={work.kind === 'album' ?
							'album-cover'
						:	work.score ? 'score-page' : 'detail-image'}
						eager
						square={work.kind === 'album'}
						width={work.score ? 595 : 640}
						height={work.score ? 842 : 400}
					/>
				</div>{/if}
			<div class="detail-prose">
				{@render description()}
				<div class="album-links">
					<ListeningLinks
						links={work.links}
						title={work.title}
						listenLabel={copy.releases.listen}
					/>
					{#if work.score && !showScoreFiles}{@render scoreActions(score, work.title, work.audio)}{/if}
				</div>
				<SpotifyPlayer
					url={work.links.find(link => link.platform === 'spotify')
						?.url}
					title={work.title}
					{copy}
				/>
				{#if showScoreFiles && work.scoreFiles}
					<section class="score-files" id="score-files" aria-labelledby="score-files-heading">
						<h2 class="catalogue-subheading" id="score-files-heading">{copy.scores.title}</h2>
						<ul>
							{#each work.scoreFiles as file (file.file)}
								<li>
									<h3>{file.title}</h3>
									<p class="detail-meta">
										{#if !creditNames.includes(file.composer)}{file.composer} · {/if}
										{copy.scores[file.part]}{file.instrument ? ` (${file.instrument})` : ''} ·
										{file.pages} {file.pages === 1 ? copy.scores.page : copy.scores.pages}
									</p>
									<div class="album-links">{@render scoreActions(media(file.file), file.title, file.recording)}</div>
									{#if file.recording}<ScoreDemo file={file.recording} title={file.title} {copy} />{/if}
								</li>
							{/each}
						</ul>
					</section>
				{:else if work.audio && work.score}
					<ScoreDemo file={work.audio} title={work.title} {copy} />
				{:else if work.audio}<div
						class="detail-audio"
					>
						<Audio
							file={work.audio}
							label={`${copy.media.listen} ${work.title}`}
							forthcoming={copy.media.recording}
						/>
					</div>{/if}
				{#if work.video}<Video
						file={work.video}
						label={`${work.title} — ${copy.media.videoLabel}`}
						unsupported={copy.media.unsupported}
						>{#snippet fallback()}<p>
								{copy.media.video}
							</p>{/snippet}</Video
					>{/if}
				{#if work.tracks}<details class="album-details">
						<summary>{copy.releases.tracks}</summary>
						<ol>
							{#each work.tracks as track}<li>{track}</li>{/each}
						</ol>
					</details>{/if}
			</div>
		</div>
		{/if}
	</main>
</Shell>

<style>
	.software-detail { grid-template-columns: minmax(0, 1050px); }
	.software-detail .detail-prose { max-width: 68ch; }
	.fourier-manual ol { padding-inline-start: 1.5em; }
	.fourier-manual li + li { margin-top: var(--space-inline); }
	.score-files { margin-top: var(--space-text); }
	.score-files ul { display: grid; gap: var(--space-text); list-style: none; padding: 0; }
	.score-files h3 { font-weight: 500; }
</style>
