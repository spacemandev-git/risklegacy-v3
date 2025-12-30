/**
 * Prisma Database Client
 * 
 * Singleton pattern for the Prisma client to ensure only one instance
 * is created across the application lifecycle.
 */

import { PrismaClient } from '../generated/prisma/index.js';

// Declare global type for the Prisma client
declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

/**
 * Create a new Prisma client instance with logging configuration
 */
function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' 
      ? ['query', 'info', 'warn', 'error']
      : ['error'],
  });
}

/**
 * Singleton Prisma client instance
 * In development, we store it in global to prevent hot-reload from creating multiple instances
 */
export const prisma = globalThis.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalThis.prisma = prisma;
}

/**
 * Gracefully disconnect from the database
 */
export async function disconnectDB(): Promise<void> {
  await prisma.$disconnect();
}

/**
 * Test database connection
 */
export async function testConnection(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    console.error('Database connection failed:', error);
    return false;
  }
}

export default prisma;
