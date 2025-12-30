<script lang="ts">
	import { page } from '$app/stores';
</script>

<svelte:head>
	<title>Error - Risk Legacy</title>
</svelte:head>

<div class="flex flex-col items-center justify-center min-h-[calc(100vh-8rem)] px-4 text-center">
	<div class="text-6xl mb-4">⚠️</div>
	<h1 class="heading-display text-4xl text-risk-red-500 mb-4">
		{$page.status}
	</h1>
	<p class="text-xl text-gray-300 mb-8">
		{$page.error?.message || 'Something went wrong'}
	</p>
	<a href="/" class="btn-primary"> Return Home </a>
</div>
