<script lang="ts">
	// Home page - Landing screen
</script>

<svelte:head>
	<title>Risk Legacy - World Domination Awaits</title>
</svelte:head>

<div class="flex flex-col items-center justify-center min-h-[calc(100vh-8rem)] px-4">
	<!-- Hero section -->
	<div class="text-center max-w-3xl mx-auto">
		<h1 class="heading-display text-5xl sm:text-6xl md:text-7xl text-risk-gold-400 mb-4">
			Risk Legacy
		</h1>
		<p class="text-xl sm:text-2xl text-gray-300 mb-8">
			The world is a dangerous place. Every decision matters. Every battle leaves its mark.
		</p>
		<p class="text-gray-400 mb-12 max-w-xl mx-auto">
			Play the digital version of the groundbreaking legacy board game where your choices permanently
			alter the game board. Form alliances, wage wars, and shape the future of the world.
		</p>

		<div class="flex flex-col sm:flex-row gap-4 justify-center">
			<a href="/lobbies" class="btn-primary text-lg px-8 py-3"> Find a Game </a>
			<a href="/campaigns" class="btn-gold text-lg px-8 py-3"> Start a Campaign </a>
		</div>
	</div>

	<!-- Feature highlights -->
	<div class="grid grid-cols-1 md:grid-cols-3 gap-6 mt-16 max-w-5xl mx-auto px-4">
		<div class="card p-6 text-center">
			<div class="text-4xl mb-4">🎲</div>
			<h3 class="heading-display text-lg text-risk-blue-400 mb-2">Real-Time Combat</h3>
			<p class="text-gray-400 text-sm">
				Roll dice in intense battles with animated combat and strategic decisions.
			</p>
		</div>

		<div class="card p-6 text-center">
			<div class="text-4xl mb-4">📜</div>
			<h3 class="heading-display text-lg text-risk-blue-400 mb-2">Legacy System</h3>
			<p class="text-gray-400 text-sm">
				Your victories and defeats permanently alter the game world across sessions.
			</p>
		</div>

		<div class="card p-6 text-center">
			<div class="text-4xl mb-4">🤝</div>
			<h3 class="heading-display text-lg text-risk-blue-400 mb-2">Multiplayer</h3>
			<p class="text-gray-400 text-sm">
				Play with friends online with real-time synchronization and spectator mode.
			</p>
		</div>
	</div>

	<!-- Faction showcase (teaser) -->
	<div class="mt-16 text-center">
		<h2 class="heading-display text-2xl text-gray-300 mb-6">Choose Your Faction</h2>
		<div class="flex flex-wrap justify-center gap-4">
			<div
				class="w-16 h-16 rounded-full bg-faction-die-mechaniker flex items-center justify-center"
				title="Die Mechaniker"
			>
				⚙️
			</div>
			<div
				class="w-16 h-16 rounded-full bg-faction-saharan-republic flex items-center justify-center"
				title="Saharan Republic"
			>
				☀️
			</div>
			<div
				class="w-16 h-16 rounded-full bg-faction-khan-industries flex items-center justify-center"
				title="Khan Industries"
			>
				💎
			</div>
			<div
				class="w-16 h-16 rounded-full bg-faction-enclave-of-bear flex items-center justify-center"
				title="Enclave of the Bear"
			>
				🐻
			</div>
			<div
				class="w-16 h-16 rounded-full bg-faction-imperial-balkania flex items-center justify-center"
				title="Imperial Balkania"
			>
				👑
			</div>
		</div>
	</div>
</div>
