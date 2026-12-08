<script lang="ts">
	import type { Copy } from '#locales';
	import { workCreditNames, type Work } from '#lib/catalog';
	let { work, copy, className = 'detail-meta' }: {
		work: Work; copy: Copy; className?: string;
	} = $props();
</script>

<p class={className}>
	<span class="detail-meta-group" title={work.credits?.map(credit => `${credit.name} (${credit.role})`).join(', ')}>
		{workCreditNames(work).join(', ')}<span aria-hidden="true">·</span>
	</span>
	{#if !work.score && work.year}
		<span class="detail-meta-group"><time datetime={String(work.year)}>{work.year}</time><span aria-hidden="true">·</span></span>
	{/if}
	{#if work.score && work.scorePages}
		<span class="detail-meta-group">{work.genres}<span aria-hidden="true">·</span></span>
		<span>{work.scorePages} {work.scorePages === 1 ? copy.scores.page : copy.scores.pages}</span>
	{:else}
		<span>{work.genres}</span>
	{/if}
</p>
