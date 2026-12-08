<script lang="ts">
	import type { FourierRelease } from '#data/fourier';
	let { release, label }: { release: FourierRelease; label: string } = $props();
</script>

<a class="score-button" href={release.url} download={release.filename}>
	{label} {release.name} <span aria-hidden="true">↓</span>
</a>
