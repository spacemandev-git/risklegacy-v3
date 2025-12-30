/**
 * Risk Legacy Game Server
 * 
 * Entry point for the Bun WebSocket server
 */

console.log('🎲 Risk Legacy Server starting...');

// Placeholder - will be implemented in Phase 1
const server = Bun.serve({
  port: process.env.PORT || 3000,
  fetch(req) {
    return new Response('Risk Legacy Server - WebSocket endpoint coming soon');
  },
});

console.log(`🎲 Risk Legacy Server running on port ${server.port}`);
