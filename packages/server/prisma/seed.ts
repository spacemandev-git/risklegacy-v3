/**
 * Database Seed Script
 * 
 * Seeds the database with test data for development and testing.
 * Run with: bun run db:seed
 */

import { PrismaClient } from '../src/generated/prisma/index.js';
import type { LobbySettings, BoardModification, CampaignFactionState } from '@risklegacy/shared';
import { hashPassword } from '../src/auth/password.js';

const prisma = new PrismaClient();

// Default test password - will be hashed with Argon2id
const TEST_PASSWORD = 'password123';

/**
 * Test users for development
 */
const testUserData = [
  {
    email: 'alice@example.com',
    username: 'Alice',
    gamesPlayed: 5,
    gamesWon: 2,
  },
  {
    email: 'bob@example.com',
    username: 'Bob',
    gamesPlayed: 5,
    gamesWon: 1,
  },
  {
    email: 'charlie@example.com',
    username: 'Charlie',
    gamesPlayed: 4,
    gamesWon: 1,
  },
  {
    email: 'diana@example.com',
    username: 'Diana',
    gamesPlayed: 3,
    gamesWon: 1,
  },
  {
    email: 'eve@example.com',
    username: 'Eve',
    gamesPlayed: 2,
    gamesWon: 0,
  },
];

/**
 * Sample faction states for a campaign that has played a few games
 */
const sampleFactionStates: CampaignFactionState[] = [
  {
    factionId: 'khan',
    chosenPower: 'khan-power-1',
    earnedPowers: [],
  },
  {
    factionId: 'enclave',
    chosenPower: 'enclave-power-2',
    earnedPowers: ['enclave-earned-1'],
  },
];

/**
 * Sample board modifications from previous games
 */
const sampleModifications: BoardModification[] = [
  {
    type: 'city',
    territoryId: 'north-america-eastern-us',
    city: {
      type: 'major',
      name: 'New Yorkia',
      population: 2,
    },
    gameNumber: 1,
  },
  {
    type: 'continent_name',
    continentId: 'europe',
    name: 'The Old Realm',
    namedBy: '', // Will be filled with actual user ID
    gameNumber: 2,
  },
  {
    type: 'scar',
    territoryId: 'asia-yakutsk',
    scar: {
      id: 'bunker',
      name: 'Bunker',
      description: '+1 to defense dice',
      effect: { type: 'bunker' },
    },
    gameNumber: 3,
  },
];

/**
 * Default lobby settings
 */
const defaultLobbySettings: LobbySettings = {
  maxPlayers: 4,
  allowSpectators: true,
  maxSpectators: 5,
  turnTimeLimit: 300, // 5 minutes
  boardVersion: 'original',
  isPrivate: false,
};

async function main() {
  console.log('🌱 Starting database seed...');

  // Clear existing data (in reverse dependency order)
  console.log('🧹 Clearing existing data...');
  await prisma.chatMessage.deleteMany();
  await prisma.lobbyPlayer.deleteMany();
  await prisma.gameMove.deleteMany();
  await prisma.gamePlayer.deleteMany();
  await prisma.lobby.deleteMany();
  await prisma.game.deleteMany();
  await prisma.boardSignature.deleteMany();
  await prisma.campaign.deleteMany();
  await prisma.user.deleteMany();

  // Create test users with hashed passwords
  console.log('👥 Creating test users...');
  console.log('   Hashing passwords with Argon2id...');
  const passwordHash = await hashPassword(TEST_PASSWORD);
  
  const users = await Promise.all(
    testUserData.map((user) =>
      prisma.user.create({
        data: {
          ...user,
          passwordHash,
        },
      })
    )
  );
  console.log(`   Created ${users.length} users`);

  const [alice, bob, charlie, diana, eve] = users;

  // Create a new campaign
  console.log('🏰 Creating test campaign (fresh start)...');
  const freshCampaign = await prisma.campaign.create({
    data: {
      name: 'Fresh Start Campaign',
      boardVersion: 'original',
      gamesPlayed: 0,
      unlockedPacks: [],
      modifications: [],
      factionStates: [],
    },
  });
  console.log(`   Created campaign: ${freshCampaign.name}`);

  // Create a campaign with some history
  console.log('🏰 Creating test campaign (with history)...');
  const historyCampaign = await prisma.campaign.create({
    data: {
      name: 'Veterans Campaign',
      boardVersion: 'original',
      gamesPlayed: 3,
      unlockedPacks: ['pack-1', 'pack-2'],
      modifications: sampleModifications.map(mod => {
        if (mod.type === 'continent_name') {
          return { ...mod, namedBy: alice.id };
        }
        return mod;
      }),
      factionStates: sampleFactionStates,
    },
  });
  console.log(`   Created campaign: ${historyCampaign.name}`);

  // Add board signatures (winners)
  console.log('✍️ Adding board signatures...');
  await prisma.boardSignature.createMany({
    data: [
      { campaignId: historyCampaign.id, userId: alice.id, signCount: 2 },
      { campaignId: historyCampaign.id, userId: bob.id, signCount: 1 },
    ],
  });

  // Create a waiting lobby
  console.log('🚪 Creating test lobby...');
  const lobby = await prisma.lobby.create({
    data: {
      hostId: alice.id,
      campaignId: freshCampaign.id,
      status: 'WAITING',
      settings: defaultLobbySettings,
    },
  });

  // Add players to lobby
  await prisma.lobbyPlayer.createMany({
    data: [
      { lobbyId: lobby.id, userId: alice.id, isReady: true, isSpectator: false },
      { lobbyId: lobby.id, userId: bob.id, isReady: true, isSpectator: false },
      { lobbyId: lobby.id, userId: charlie.id, isReady: false, isSpectator: false },
      { lobbyId: lobby.id, userId: eve.id, isReady: false, isSpectator: true },
    ],
  });

  // Add some chat messages
  await prisma.chatMessage.createMany({
    data: [
      { lobbyId: lobby.id, userId: alice.id, message: 'Welcome everyone!', isSystem: false },
      { lobbyId: lobby.id, userId: bob.id, message: 'Ready to conquer!', isSystem: false },
      { lobbyId: lobby.id, userId: null, message: 'Charlie has joined the lobby', isSystem: true },
    ],
  });
  console.log(`   Created lobby with ${4} players`);

  // Create a completed game with history
  console.log('🎮 Creating completed game with move history...');
  const completedGame = await prisma.game.create({
    data: {
      campaignId: historyCampaign.id,
      status: 'COMPLETED',
      gameNumber: 1,
      winnerId: alice.id,
      startedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 1 week ago
      endedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000), // 2 hours later
      currentState: {}, // Simplified - would contain full GameState
      initialState: {},
    },
  });

  // Add game players
  await prisma.gamePlayer.createMany({
    data: [
      { gameId: completedGame.id, userId: alice.id, factionId: 'khan', color: '#ff0000', turnOrder: 0, isWinner: true, finalStars: 4 },
      { gameId: completedGame.id, userId: bob.id, factionId: 'enclave', color: '#00ff00', turnOrder: 1, isWinner: false, finalStars: 2 },
      { gameId: completedGame.id, userId: charlie.id, factionId: 'balkania', color: '#0000ff', turnOrder: 2, isWinner: false, isEliminated: true, finalStars: 0 },
      { gameId: completedGame.id, userId: diana.id, factionId: 'saharan', color: '#ffff00', turnOrder: 3, isWinner: false, finalStars: 1 },
    ],
  });

  // Add sample game moves for AI RAG
  const sampleMoves = [
    {
      gameId: completedGame.id,
      playerId: alice.id,
      moveNumber: 1,
      turnNumber: 1,
      actionType: 'recruit',
      actionData: { placements: [{ territoryId: 'north-america-eastern-us', troops: 3 }] },
      success: true,
      context: { playerStars: 0, playerTerritories: 5, playerTotalTroops: 15, turnNumber: 1, playersRemaining: 4, isLateGame: false },
    },
    {
      gameId: completedGame.id,
      playerId: alice.id,
      moveNumber: 2,
      turnNumber: 1,
      actionType: 'attack',
      actionData: { from: 'north-america-eastern-us', to: 'north-america-central-america', diceCount: 3 },
      targetPlayerId: bob.id,
      targetTerritory: 'north-america-central-america',
      success: true,
      outcome: 'territory_captured',
      context: { playerStars: 0, targetStars: 0, playerTerritories: 5, targetTerritories: 4, playerTotalTroops: 18, targetTotalTroops: 12, turnNumber: 1, playersRemaining: 4, isLateGame: false },
    },
    {
      gameId: completedGame.id,
      playerId: bob.id,
      moveNumber: 3,
      turnNumber: 1,
      actionType: 'recruit',
      actionData: { placements: [{ territoryId: 'south-america-brazil', troops: 4 }] },
      success: true,
      context: { playerStars: 0, playerTerritories: 3, playerTotalTroops: 10, turnNumber: 1, playersRemaining: 4, isLateGame: false },
    },
  ];

  await prisma.gameMove.createMany({
    data: sampleMoves,
  });
  console.log(`   Created game with ${sampleMoves.length} moves`);

  // Create an in-progress game
  console.log('🎮 Creating in-progress game...');
  const inProgressGame = await prisma.game.create({
    data: {
      campaignId: historyCampaign.id,
      status: 'PLAYING',
      gameNumber: 4,
      startedAt: new Date(Date.now() - 30 * 60 * 1000), // 30 minutes ago
      currentState: {
        phase: 'playing',
        turnPhase: 'attack',
        turnNumber: 3,
        currentPlayerId: bob.id,
      },
      initialState: {},
    },
  });

  await prisma.gamePlayer.createMany({
    data: [
      { gameId: inProgressGame.id, userId: alice.id, factionId: 'khan', color: '#ff0000', turnOrder: 0 },
      { gameId: inProgressGame.id, userId: bob.id, factionId: 'enclave', color: '#00ff00', turnOrder: 1 },
      { gameId: inProgressGame.id, userId: diana.id, factionId: 'saharan', color: '#ffff00', turnOrder: 2 },
    ],
  });
  console.log(`   Created in-progress game`);

  console.log('');
  console.log('✅ Database seed completed successfully!');
  console.log('');
  console.log('📊 Summary:');
  console.log(`   Users: ${users.length}`);
  console.log(`   Campaigns: 2`);
  console.log(`   Games: 2`);
  console.log(`   Lobbies: 1`);
  console.log('');
  console.log('🔑 Test credentials (all users have the same password):');
  console.log('   Email: alice@example.com (or bob/charlie/diana/eve)');
  console.log('   Password: password123');
  console.log('   (Properly hashed with Argon2id)');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
