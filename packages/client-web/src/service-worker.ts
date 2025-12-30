/// <reference lib="webworker" />

declare const self: ServiceWorkerGlobalScope;

import { build, files, version } from '$service-worker';

// Create a unique cache name for this deployment
const CACHE_NAME = `risk-legacy-cache-${version}`;

// Assets to cache immediately on install
const ASSETS = [
	...build, // Svelte app bundle
	...files // Static assets
];

// Cache strategies
const CACHE_FIRST_PATTERNS = [
	/\.(?:png|jpg|jpeg|svg|gif|webp|ico)$/,
	/\.(?:woff2?|ttf|otf|eot)$/,
	/\.(?:mp3|wav|ogg)$/
];

const NETWORK_FIRST_PATTERNS = [
	/\/api\//,
	/\/ws\//
];

// Install event - cache assets
self.addEventListener('install', (event: ExtendableEvent) => {
	event.waitUntil(
		caches.open(CACHE_NAME).then((cache) => {
			return cache.addAll(ASSETS);
		}).then(() => {
			// Take over immediately
			return self.skipWaiting();
		})
	);
});

// Activate event - clean up old caches
self.addEventListener('activate', (event: ExtendableEvent) => {
	event.waitUntil(
		caches.keys().then((cacheNames) => {
			return Promise.all(
				cacheNames
					.filter((name) => name.startsWith('risk-legacy-cache-') && name !== CACHE_NAME)
					.map((name) => caches.delete(name))
			);
		}).then(() => {
			// Start controlling all clients immediately
			return self.clients.claim();
		})
	);
});

// Fetch event - serve from cache or network
self.addEventListener('fetch', (event: FetchEvent) => {
	const url = new URL(event.request.url);

	// Skip non-GET requests
	if (event.request.method !== 'GET') return;

	// Skip WebSocket requests
	if (url.protocol === 'ws:' || url.protocol === 'wss:') return;

	// Skip API requests (network only)
	if (NETWORK_FIRST_PATTERNS.some((pattern) => pattern.test(url.pathname))) {
		event.respondWith(networkFirst(event.request));
		return;
	}

	// Cache-first for static assets
	if (CACHE_FIRST_PATTERNS.some((pattern) => pattern.test(url.pathname))) {
		event.respondWith(cacheFirst(event.request));
		return;
	}

	// Stale-while-revalidate for everything else
	event.respondWith(staleWhileRevalidate(event.request));
});

/**
 * Cache-first strategy
 * Good for static assets that rarely change
 */
async function cacheFirst(request: Request): Promise<Response> {
	const cachedResponse = await caches.match(request);
	if (cachedResponse) {
		return cachedResponse;
	}

	try {
		const networkResponse = await fetch(request);
		if (networkResponse.ok) {
			const cache = await caches.open(CACHE_NAME);
			cache.put(request, networkResponse.clone());
		}
		return networkResponse;
	} catch {
		return new Response('Offline', { status: 503 });
	}
}

/**
 * Network-first strategy
 * Good for dynamic content that must be fresh
 */
async function networkFirst(request: Request): Promise<Response> {
	try {
		const networkResponse = await fetch(request);
		if (networkResponse.ok) {
			const cache = await caches.open(CACHE_NAME);
			cache.put(request, networkResponse.clone());
		}
		return networkResponse;
	} catch {
		const cachedResponse = await caches.match(request);
		if (cachedResponse) {
			return cachedResponse;
		}
		return new Response('Offline', { status: 503 });
	}
}

/**
 * Stale-while-revalidate strategy
 * Good for content that can be slightly stale
 */
async function staleWhileRevalidate(request: Request): Promise<Response> {
	const cachedResponse = await caches.match(request);

	// Start network request in background
	const networkPromise = fetch(request).then((response) => {
		if (response.ok) {
			caches.open(CACHE_NAME).then((cache) => {
				cache.put(request, response.clone());
			});
		}
		return response;
	}).catch(() => null);

	// Return cached response immediately if available
	if (cachedResponse) {
		// Update cache in background
		networkPromise;
		return cachedResponse;
	}

	// Wait for network if no cache
	const networkResponse = await networkPromise;
	if (networkResponse) {
		return networkResponse;
	}

	return new Response('Offline', { status: 503 });
}

// Handle messages from the main thread
self.addEventListener('message', (event: ExtendableMessageEvent) => {
	if (event.data === 'SKIP_WAITING') {
		self.skipWaiting();
	}
});

// Push notification support (for future use)
self.addEventListener('push', (event: PushEvent) => {
	if (!event.data) return;

	const data = event.data.json();

	event.waitUntil(
		self.registration.showNotification(data.title || 'Risk Legacy', {
			body: data.body,
			icon: '/icons/icon-192.png',
			badge: '/icons/badge-72.png',
			tag: data.tag || 'default',
			data: data.data
		})
	);
});

// Handle notification clicks
self.addEventListener('notificationclick', (event: NotificationEvent) => {
	event.notification.close();

	const data = event.notification.data;
	const url = data?.url || '/';

	event.waitUntil(
		self.clients.matchAll({ type: 'window' }).then((clients) => {
			// Focus existing window if available
			for (const client of clients) {
				if (client.url === url && 'focus' in client) {
					return client.focus();
				}
			}
			// Open new window
			if (self.clients.openWindow) {
				return self.clients.openWindow(url);
			}
		})
	);
});
