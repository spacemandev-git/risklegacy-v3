/**
 * Risk Legacy Game Server
 * 
 * Entry point for the Bun WebSocket server.
 * Initializes database connection, authentication, and WebSocket server.
 */

import 'dotenv/config';
import { prisma, testConnection } from './db/client.js';
import { startServer, getServerStats } from './ws/index.js';
import { registerLobbyHandlers } from './lobby/index.js';
import { registerCampaignHandlers } from './campaign/index.js';
import { registerGameHandlers, registerCombatHandlers } from './game/index.js';

console.log('🎲 Risk Legacy Server starting...');

// Environment configuration
const PORT = parseInt(process.env.PORT || '3000', 10);
const NODE_ENV = process.env.NODE_ENV || 'development';

/**
 * Initialize and start the server
 */
async function main() {
  try {
    // Test database connection
    console.log('📦 Connecting to database...');
    const dbConnected = await testConnection();
    if (!dbConnected) {
      console.error('❌ Failed to connect to database');
      process.exit(1);
    }
    console.log('✅ Database connected');

    // Register module handlers
    console.log('📋 Registering message handlers...');
    registerLobbyHandlers();
    registerCampaignHandlers();
    registerGameHandlers();
    registerCombatHandlers();

    // Start WebSocket server
    console.log('🌐 Starting WebSocket server...');
    startServer({
      port: PORT,
      requireAuthOnConnect: false,
      heartbeat: {
        enabled: true,
        interval: 30000,  // 30 seconds
        timeout: 90000,   // 90 seconds
      },
    });

    // Log server info
    console.log('');
    console.log('═══════════════════════════════════════════════');
    console.log('🎲 Risk Legacy Server Ready');
    console.log('═══════════════════════════════════════════════');
    console.log(`   Environment: ${NODE_ENV}`);
    console.log(`   Port: ${PORT}`);
    console.log(`   WebSocket: ws://localhost:${PORT}/ws`);
    console.log(`   Health: http://localhost:${PORT}/health`);
    console.log('═══════════════════════════════════════════════');
    console.log('');

    // Graceful shutdown handler
    const shutdown = async (signal: string) => {
      console.log(`\n${signal} received, shutting down gracefully...`);
      
      const stats = getServerStats();
      console.log(`Active connections: ${stats.connections.totalConnections}`);
      
      await prisma.$disconnect();
      console.log('Database disconnected');
      
      process.exit(0);
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Start the server
main();
