<script lang="ts">
	import { emphasisPattern } from '#lib/emphasis';
	let { text }: { text: string } = $props();
	const parts = $derived(text.split(emphasisPattern));
</script>

{#each parts as part, index}{#if index % 2}<em>{part}</em>{:else}{part}{/if}{/each}
