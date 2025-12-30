# Risk Legacy v3 - Implementation Plan

> **Progress Tracking**: Each module has a status marker `[ ]` (pending), `[~]` (in progress), or `[x]` (completed).
> Mark the final task of each module as completed when the module is done.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Phase 0: Monorepo Setup](#phase-0-monorepo-setup)
3. [Phase 1: Server Package](#phase-1-server-package)
4. [Phase 2: Client-Web Package](#phase-2-client-web-package)
5. [Phase 3: Client-AI Package](#phase-3-client-ai-package)
6. [Appendix: Data Models](#appendix-data-models)

---

## Project Overview

### Architecture Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Monorepo Tool | Bun Workspaces | Native, fast, zero-config |
| Authentication | JWT Tokens | Stateless, works for web + AI clients |
| API Protocol | WebSocket-only | Simpler state sync, real-time first |
| Database | PostgreSQL + Prisma 7.2.0 | Type-safe, migrations, great DX |
| Pack Loading | Pre-load all content | Faster runtime, simpler logic |
| Web Framework | Svelte 5 + SvelteKit | Modern, reactive, SSR support |
| Game Renderer | PixiJS 8.x | High-performance 2D canvas |

### Package Structure

```
risklegacy-v3/
├── packages/
│   ├── server/           # Bun + WebSocket + Prisma
│   ├── client-web/       # SvelteKit + PixiJS
│   ├── client-ai/        # Headless client + RAG (future)
│   └── shared/           # Types, validation, game logic
├── assets/               # Game assets (existing)
├── reference/            # Documentation (existing)
├── docker-compose.yml    # PostgreSQL for dev
└── Plan.md               # This file
```

---

## Phase 0: Monorepo Setup

**Goal**: Establish project infrastructure with Bun workspaces, shared types, and development tooling.

### Module 0.1: Initialize Bun Workspace [x]

**Context Needed**: None (fresh start)

**Tasks**:
1. Initialize git repository
2. Create root `package.json` with workspace configuration
3. Create `bunfig.toml` for Bun settings
4. Setup base TypeScript configuration (`tsconfig.base.json`)
5. Create package directories: `packages/server`, `packages/client-web`, `packages/shared`
6. Add root scripts: `dev`, `build`, `test`, `lint`

**Files to Create**:
- `package.json` (root workspace config)
- `bunfig.toml`
- `tsconfig.base.json`
- `.gitignore`
- `packages/shared/package.json`
- `packages/shared/tsconfig.json`
- `packages/server/package.json`
- `packages/server/tsconfig.json`
- `packages/client-web/package.json`
- `packages/client-web/tsconfig.json`

**Verification**: `bun install` succeeds, all workspaces recognized

---

### Module 0.2: Docker + PostgreSQL Setup [x]

**Context Needed**: Module 0.1 complete

**Tasks**:
1. Create `docker-compose.yml` with PostgreSQL 16
2. Add volume for data persistence
3. Create `.env.example` with database URL template
4. Add health check configuration
5. Document database connection in README or Plan

**Files to Create**:
- `docker-compose.yml`
- `.env.example`

**Verification**: `docker-compose up -d` starts Postgres, can connect via `psql`

---

### Module 0.3: Shared Package - Core Types [x]

**Context Needed**: Module 0.1 complete

**Tasks**:
1. Define game entity types (Territory, Continent, Faction, Player, etc.)
2. Define WebSocket message types (client→server, server→client)
3. Define game state types (GameState, TurnPhase, CombatState)
4. Define API types (auth, lobby, game actions)
5. Export all types from package index

**Files to Create**:
- `packages/shared/src/index.ts`
- `packages/shared/src/types/entities.ts`
- `packages/shared/src/types/messages.ts`
- `packages/shared/src/types/game-state.ts`
- `packages/shared/src/types/api.ts`

**Key Types**:
```typescript
// Core entities
Territory, Continent, Faction, Player, City, Scar, Power

// Game state
GameState, TurnPhase, CombatState, LobbyState

// Messages
WSMessage, ClientMessage, ServerMessage
ActionType: 'RECRUIT' | 'ATTACK' | 'MANEUVER' | 'END_TURN' | etc.
```

**Verification**: Types compile, can be imported by other packages

---

### Module 0.4: Shared Package - Game Logic [x]

**Context Needed**: Module 0.3 complete

**Tasks**:
1. Implement board topology loader (parse JSON)
2. Implement adjacency validator
3. Implement troop recruitment calculator
4. Implement combat resolver (dice logic)
5. Implement victory condition checker
6. Add unit tests for all game logic

**Files to Create**:
- `packages/shared/src/logic/board.ts`
- `packages/shared/src/logic/recruitment.ts`
- `packages/shared/src/logic/combat.ts`
- `packages/shared/src/logic/victory.ts`
- `packages/shared/src/logic/index.ts`
- `packages/shared/tests/*.test.ts`

**Key Functions**:
```typescript
loadBoardTopology(version: 'original' | 'advanced'): Board
isAdjacent(from: TerritoryId, to: TerritoryId): boolean
calculateRecruitment(player: Player, board: Board): number
resolveCombat(attacker: DiceRoll, defender: DiceRoll): CombatResult
checkVictory(player: Player, gameState: GameState): boolean
```

**Verification**: All unit tests pass, logic matches rules in `reference/risklegacy/`

---

### Module 0.5: Asset Loader Utilities [x]

**Context Needed**: Module 0.3 complete

**Tasks**:
1. Create YAML parser for deck/card files
2. Create pack loader that pre-loads all unlocks
3. Create asset manifest type definitions
4. Validate all existing YAML files parse correctly
5. Export asset loading utilities

**Files to Create**:
- `packages/shared/src/assets/pack-loader.ts`
- `packages/shared/src/assets/yaml-parser.ts`
- `packages/shared/src/assets/types.ts`
- `packages/shared/src/assets/index.ts`

**Key Functions**:
```typescript
loadAllPacks(): PackRegistry
getPack(packId: string): Pack
getCard(namespace: string): Card
getFaction(factionId: string): Faction
```

**Verification**: All 7 packs load without errors, can query any card by namespace

---

## Phase 1: Server Package

**Goal**: Build the game server with authentication, lobby management, game state management, and WebSocket communication.

### Module 1.1: Prisma Schema + Database [ ]

**Context Needed**: Module 0.2 complete, Module 0.3 types for reference

**Tasks**:
1. Initialize Prisma in server package
2. Define User model (email, passwordHash, stats)
3. Define Campaign model (legacy state, board modifications)
4. Define Game model (campaign link, players, state, history)
5. Define GameMove model (for AI RAG historical logs)
6. Define Lobby model (configuration, players, chat)
7. Run initial migration
8. Create seed script with test data

**Files to Create**:
- `packages/server/prisma/schema.prisma`
- `packages/server/prisma/seed.ts`
- `packages/server/src/db/client.ts`

**Schema Overview**:
```prisma
model User {
  id, email, passwordHash, createdAt
  gamesPlayed, gamesWon
  namedContinents, foundedCities
}

model Campaign {
  id, name, createdAt
  boardVersion, unlockedPacks[]
  boardModifications (JSON - scars, cities, names)
  games Game[]
}

model Game {
  id, campaignId, status, createdAt
  players GamePlayer[]
  currentState (JSON)
  moves GameMove[]
}

model GameMove {
  id, gameId, playerId, moveNumber
  actionType, actionData (JSON)
  timestamp
  // For AI RAG: who did what to whom
}

model Lobby {
  id, hostId, campaignId
  settings (JSON), players[], chatMessages[]
}
```

**Verification**: `bunx prisma migrate dev` succeeds, seed data loads

---

### Module 1.2: Authentication System [ ]

**Context Needed**: Module 1.1 complete

**Tasks**:
1. Implement password hashing with Bun's native crypto
2. Implement JWT token generation and verification
3. Create auth service (register, login, refresh, verify)
4. Create auth middleware for WebSocket connections
5. Add rate limiting for auth endpoints

**Files to Create**:
- `packages/server/src/auth/password.ts`
- `packages/server/src/auth/jwt.ts`
- `packages/server/src/auth/service.ts`
- `packages/server/src/auth/middleware.ts`

**Key Functions**:
```typescript
hashPassword(password: string): Promise<string>
verifyPassword(password: string, hash: string): Promise<boolean>
generateToken(userId: string): string
verifyToken(token: string): TokenPayload | null
```

**Verification**: Can register user, login, receive JWT, use JWT for WS auth

---

### Module 1.3: WebSocket Server Foundation [ ]

**Context Needed**: Module 1.2 complete, Module 0.3 message types

**Tasks**:
1. Setup Bun native WebSocket server
2. Implement connection manager (track connected clients)
3. Implement message router (parse incoming, dispatch to handlers)
4. Implement room system (lobbies, games, spectators)
5. Add heartbeat/ping-pong for connection health
6. Add reconnection support with session tokens

**Files to Create**:
- `packages/server/src/ws/server.ts`
- `packages/server/src/ws/connection-manager.ts`
- `packages/server/src/ws/message-router.ts`
- `packages/server/src/ws/rooms.ts`
- `packages/server/src/index.ts` (main entry)

**Key Classes**:
```typescript
class ConnectionManager {
  addConnection(ws, userId)
  removeConnection(ws)
  getConnectionsByUser(userId)
  broadcast(room, message)
}

class MessageRouter {
  register(messageType, handler)
  dispatch(ws, message)
}
```

**Verification**: Can connect via WebSocket, authenticate, join rooms, receive broadcasts

---

### Module 1.4: Lobby System [ ]

**Context Needed**: Module 1.3 complete

**Tasks**:
1. Implement lobby creation (host selects campaign, settings)
2. Implement lobby discovery (list open lobbies)
3. Implement join/leave lobby
4. Implement lobby chat
5. Implement ready state and game start trigger
6. Implement spectator slots

**Files to Create**:
- `packages/server/src/lobby/service.ts`
- `packages/server/src/lobby/handlers.ts`
- `packages/server/src/lobby/types.ts`

**Message Types**:
```typescript
// Client → Server
CREATE_LOBBY, JOIN_LOBBY, LEAVE_LOBBY
SET_READY, SEND_CHAT, START_GAME
JOIN_AS_SPECTATOR

// Server → Client
LOBBY_CREATED, LOBBY_UPDATED, LOBBY_LIST
CHAT_MESSAGE, GAME_STARTING
```

**Verification**: Full lobby flow works - create, join, chat, ready, start

---

### Module 1.5: Campaign Management [ ]

**Context Needed**: Module 1.1 complete

**Tasks**:
1. Implement campaign creation with board version selection
2. Implement campaign state loading (modifications, unlocks)
3. Implement pack unlock logic (check conditions, unlock packs)
4. Implement board modification application (scars, cities, names)
5. Implement campaign history/stats view

**Files to Create**:
- `packages/server/src/campaign/service.ts`
- `packages/server/src/campaign/handlers.ts`
- `packages/server/src/campaign/unlock-checker.ts`

**Key Functions**:
```typescript
createCampaign(name, boardVersion): Campaign
loadCampaignState(campaignId): CampaignState
checkUnlockConditions(campaign, game): UnlockEvent[]
applyBoardModification(campaign, modification): void
```

**Verification**: Can create campaign, track unlocks, persist modifications across games

---

### Module 1.6: Game State Machine [ ]

**Context Needed**: Module 0.4 game logic, Module 1.3 WebSocket

**Tasks**:
1. Implement game initialization (from lobby config)
2. Implement turn phase state machine
3. Implement action validators (can player do this action?)
4. Implement action executors (apply action to state)
5. Implement state snapshots for reconnection
6. Implement spectator state sync

**Files to Create**:
- `packages/server/src/game/state-machine.ts`
- `packages/server/src/game/validators.ts`
- `packages/server/src/game/executors.ts`
- `packages/server/src/game/service.ts`

**State Machine Phases**:
```
SETUP → FACTION_SELECT → STARTING_POSITION → 
PLAYING (RECRUIT → ATTACK → MANEUVER → END_TURN) →
GAME_OVER → POST_GAME_LEGACY
```

**Key Functions**:
```typescript
initializeGame(lobby): GameState
validateAction(gameState, playerId, action): ValidationResult
executeAction(gameState, action): GameState
getStateForPlayer(gameState, playerId): PlayerView
getStateForSpectator(gameState): SpectatorView
```

**Verification**: Can play through a complete game turn cycle

---

### Module 1.7: Combat System [ ]

**Context Needed**: Module 1.6 complete, Module 0.4 combat logic

**Tasks**:
1. Implement attack declaration and validation
2. Implement dice rolling with Bun crypto randomness
3. Implement combat resolution (apply casualties)
4. Implement territory capture logic
5. Implement missile usage in combat
6. Handle faction powers that affect combat

**Files to Create**:
- `packages/server/src/game/combat/service.ts`
- `packages/server/src/game/combat/dice.ts`
- `packages/server/src/game/combat/powers.ts`

**Message Flow**:
```
DECLARE_ATTACK → ATTACK_DECLARED (to all)
SELECT_DICE → (server rolls) → DICE_ROLLED (to all)
→ COMBAT_RESOLVED (casualties applied)
→ TERRITORY_CAPTURED (if applicable)
```

**Verification**: Full combat sequence works, all faction powers applied correctly

---

### Module 1.8: Post-Game Legacy System [ ]

**Context Needed**: Module 1.6, Module 1.5 complete

**Tasks**:
1. Implement victory detection and game end trigger
2. Implement winner rewards (major bonuses)
3. Implement non-winner rewards (minor bonuses)
4. Implement board modification UI prompts
5. Persist changes to campaign
6. Check and trigger pack unlocks

**Files to Create**:
- `packages/server/src/game/legacy/service.ts`
- `packages/server/src/game/legacy/rewards.ts`
- `packages/server/src/game/legacy/handlers.ts`

**Winner Options** (Major Bonuses):
- Found a Major City
- Name a continent (+1 troop bonus for controller)
- Destroy a territory card
- Cancel a scar
- Add/remove continent bonus

**Non-Winner Options** (Minor Bonuses):
- Found a Minor City
- Add resource to a territory

**Verification**: Complete game through post-game, verify campaign persistence

---

### Module 1.9: Move Logging for AI RAG [ ]

**Context Needed**: Module 1.6 complete

**Tasks**:
1. Implement move logging middleware
2. Capture rich context per move (board state snapshot, player intent)
3. Store player-to-player interactions (attacks, alliances implied)
4. Index moves for efficient RAG queries
5. Implement query API for AI client

**Files to Create**:
- `packages/server/src/history/logger.ts`
- `packages/server/src/history/query.ts`
- `packages/server/src/history/types.ts`

**Log Entry Structure**:
```typescript
interface MoveLog {
  gameId: string
  moveNumber: number
  playerId: string
  playerFaction: string
  actionType: string
  targetPlayerId?: string  // For attacks
  targetTerritory?: string
  outcome: 'success' | 'failure'
  boardStateBefore: BoardSnapshot
  boardStateAfter: BoardSnapshot
  timestamp: Date
}
```

**Verification**: All moves logged, can query player history across campaigns

---

### Module 1.10: Server Integration Tests [ ]

**Context Needed**: All server modules complete

**Tasks**:
1. Create test utilities (mock WebSocket, test database)
2. Write auth flow integration tests
3. Write lobby flow integration tests
4. Write full game flow integration test
5. Write campaign persistence tests
6. Add CI configuration

**Files to Create**:
- `packages/server/tests/setup.ts`
- `packages/server/tests/auth.test.ts`
- `packages/server/tests/lobby.test.ts`
- `packages/server/tests/game.test.ts`
- `packages/server/tests/campaign.test.ts`

**Verification**: All tests pass, can run `bun test` in server package

---

## Phase 2: Client-Web Package

**Goal**: Build the web client with Svelte 5, SvelteKit, and PixiJS for the game board.

### Module 2.1: SvelteKit Project Setup [ ]

**Context Needed**: Module 0.1 monorepo setup

**Tasks**:
1. Initialize SvelteKit project with Svelte 5
2. Configure TypeScript with shared package
3. Setup Tailwind CSS for UI components
4. Configure Vite for PixiJS compatibility
5. Setup environment variables for API URL

**Files to Create**:
- `packages/client-web/svelte.config.js`
- `packages/client-web/vite.config.ts`
- `packages/client-web/tailwind.config.js`
- `packages/client-web/src/app.html`
- `packages/client-web/src/app.css`

**Verification**: `bun run dev` starts SvelteKit, can import shared types

---

### Module 2.2: WebSocket Client [ ]

**Context Needed**: Module 2.1 complete, Module 0.3 message types

**Tasks**:
1. Create WebSocket connection manager (Svelte store)
2. Implement reconnection logic with exponential backoff
3. Implement message serialization/deserialization
4. Create typed message handlers
5. Implement connection status UI

**Files to Create**:
- `packages/client-web/src/lib/ws/client.ts`
- `packages/client-web/src/lib/ws/store.ts`
- `packages/client-web/src/lib/ws/handlers.ts`
- `packages/client-web/src/lib/ws/types.ts`

**Store Shape**:
```typescript
interface WSStore {
  status: 'connecting' | 'connected' | 'disconnected'
  send(message: ClientMessage): void
  subscribe(type: string, handler: Function): Unsubscribe
}
```

**Verification**: Can connect to server, send/receive messages, handles disconnection

---

### Module 2.3: Authentication UI [ ]

**Context Needed**: Module 2.2 complete

**Tasks**:
1. Create login page with form validation
2. Create registration page
3. Implement JWT storage (httpOnly cookie or secure storage)
4. Create auth store with user state
5. Implement protected route guards
6. Add logout functionality

**Files to Create**:
- `packages/client-web/src/routes/login/+page.svelte`
- `packages/client-web/src/routes/register/+page.svelte`
- `packages/client-web/src/lib/stores/auth.ts`
- `packages/client-web/src/lib/components/AuthGuard.svelte`

**Verification**: Full auth flow works, protected routes redirect to login

---

### Module 2.4: Lobby UI [ ]

**Context Needed**: Module 2.3 complete

**Tasks**:
1. Create lobby list page (browse/search)
2. Create lobby creation modal
3. Create lobby room page (players, chat, settings)
4. Implement ready toggle and game start
5. Add spectator join option
6. Mobile-responsive layouts

**Files to Create**:
- `packages/client-web/src/routes/lobbies/+page.svelte`
- `packages/client-web/src/routes/lobby/[id]/+page.svelte`
- `packages/client-web/src/lib/components/lobby/LobbyList.svelte`
- `packages/client-web/src/lib/components/lobby/LobbyRoom.svelte`
- `packages/client-web/src/lib/components/lobby/Chat.svelte`
- `packages/client-web/src/lib/components/lobby/CreateLobbyModal.svelte`

**Verification**: Can create lobby, join, chat, ready up, start game

---

### Module 2.5: PixiJS Integration [ ]

**Context Needed**: Module 2.1 complete

**Tasks**:
1. Setup PixiJS 8 with Svelte 5 lifecycle
2. Create responsive canvas container
3. Implement viewport controls (pan, zoom)
4. Handle resize events for mobile
5. Setup asset loading with progress indicator
6. Implement render loop with Svelte reactivity

**Files to Create**:
- `packages/client-web/src/lib/pixi/setup.ts`
- `packages/client-web/src/lib/pixi/viewport.ts`
- `packages/client-web/src/lib/pixi/assets.ts`
- `packages/client-web/src/lib/components/game/PixiCanvas.svelte`

**Key Considerations**:
- Use `reference/pixi/` documentation
- Svelte 5 `$effect` for reactive updates
- Proper cleanup on component destroy
- Mobile touch support for pan/zoom

**Verification**: Board image renders, can pan/zoom, responsive on mobile

---

### Module 2.6: Game Board Renderer [ ]

**Context Needed**: Module 2.5 complete, board topology from assets

**Tasks**:
1. Load board image as background sprite
2. Create territory overlay system (clickable regions)
3. Render troop counts on territories
4. Render cities, scars, and marks
5. Implement territory highlighting (selection, hover, valid targets)
6. Render HQ markers and faction indicators

**Files to Create**:
- `packages/client-web/src/lib/pixi/board/BoardRenderer.ts`
- `packages/client-web/src/lib/pixi/board/TerritoryLayer.ts`
- `packages/client-web/src/lib/pixi/board/TroopRenderer.ts`
- `packages/client-web/src/lib/pixi/board/MarkerRenderer.ts`

**Territory Interaction**:
```typescript
// Click territory → emit event
// Hover territory → highlight if valid target
// Selected territory → show connections
```

**Verification**: Full board renders with territories clickable, troops visible

---

### Module 2.7: Game UI Components [ ]

**Context Needed**: Module 2.6 complete

**Tasks**:
1. Create turn phase indicator
2. Create player list sidebar (faction, troops, stars)
3. Create action buttons (recruit, attack, maneuver, end turn)
4. Create troop placement UI
5. Create attack/maneuver UI (select source, target)
6. Mobile-friendly button layouts

**Files to Create**:
- `packages/client-web/src/lib/components/game/TurnIndicator.svelte`
- `packages/client-web/src/lib/components/game/PlayerList.svelte`
- `packages/client-web/src/lib/components/game/ActionBar.svelte`
- `packages/client-web/src/lib/components/game/TroopPlacer.svelte`
- `packages/client-web/src/lib/components/game/AttackUI.svelte`

**Verification**: Can interact with game state through UI components

---

### Module 2.8: Combat UI [ ]

**Context Needed**: Module 2.7 complete

**Tasks**:
1. Create dice rolling animation
2. Create combat modal with attacker/defender display
3. Show dice selection UI
4. Animate casualties
5. Show territory capture animation
6. Handle missile usage UI

**Files to Create**:
- `packages/client-web/src/lib/components/game/combat/CombatModal.svelte`
- `packages/client-web/src/lib/components/game/combat/DiceRoller.svelte`
- `packages/client-web/src/lib/components/game/combat/CasualtyDisplay.svelte`
- `packages/client-web/src/lib/pixi/effects/DiceAnimation.ts`

**Verification**: Full combat flow with animations

---

### Module 2.9: Game State Sync [ ]

**Context Needed**: Module 2.2, 2.6, 2.7 complete

**Tasks**:
1. Create game state store (Svelte 5 runes)
2. Sync state from WebSocket updates
3. Handle optimistic updates for actions
4. Handle state reconciliation on reconnect
5. Implement spectator view mode

**Files to Create**:
- `packages/client-web/src/lib/stores/game.ts`
- `packages/client-web/src/lib/stores/spectator.ts`
- `packages/client-web/src/routes/game/[id]/+page.svelte`
- `packages/client-web/src/routes/spectate/[id]/+page.svelte`

**Store Shape**:
```typescript
interface GameStore {
  gameState: GameState
  myPlayerId: string | null  // null for spectators
  selectedTerritory: TerritoryId | null
  validActions: Action[]
  isMyTurn: boolean
}
```

**Verification**: Full game playable, spectator can watch, reconnection works

---

### Module 2.10: Post-Game Legacy UI [ ]

**Context Needed**: Module 2.9 complete

**Tasks**:
1. Create victory celebration screen
2. Create reward selection UI (winner vs non-winner)
3. Create board modification interface
4. Show pack unlock animations
5. Display updated campaign state

**Files to Create**:
- `packages/client-web/src/lib/components/game/VictoryScreen.svelte`
- `packages/client-web/src/lib/components/game/legacy/RewardSelector.svelte`
- `packages/client-web/src/lib/components/game/legacy/BoardModifier.svelte`
- `packages/client-web/src/lib/components/game/legacy/PackUnlock.svelte`

**Verification**: Complete game shows legacy options, modifications persist

---

### Module 2.11: Campaign Management UI [ ]

**Context Needed**: Module 2.3 complete

**Tasks**:
1. Create campaign list/dashboard page
2. Create campaign creation wizard
3. Display campaign history and stats
4. Show board modifications visualization
5. Show unlocked packs

**Files to Create**:
- `packages/client-web/src/routes/campaigns/+page.svelte`
- `packages/client-web/src/routes/campaign/[id]/+page.svelte`
- `packages/client-web/src/lib/components/campaign/CampaignCard.svelte`
- `packages/client-web/src/lib/components/campaign/CreateCampaign.svelte`
- `packages/client-web/src/lib/components/campaign/CampaignHistory.svelte`

**Verification**: Can create campaigns, view history, see modifications

---

### Module 2.12: Polish & Mobile Optimization [ ]

**Context Needed**: All 2.x modules complete

**Tasks**:
1. Add sound effects (dice, combat, victory)
2. Add haptic feedback on mobile
3. Optimize PixiJS for mobile performance
4. Add offline indicator and graceful degradation
5. Implement service worker for asset caching
6. Cross-browser testing

**Files to Create**:
- `packages/client-web/src/lib/audio/sounds.ts`
- `packages/client-web/src/service-worker.ts`
- `packages/client-web/static/manifest.json`

**Verification**: Smooth experience on mobile, assets cached, sounds working

---

## Phase 3: Client-AI Package

**Goal**: Build a headless AI client with RAG capabilities for "emotional" gameplay.

> **Note**: This phase is designed for future implementation. Modules are outlined but may need refinement based on AI capabilities available at implementation time.

### Module 3.1: Headless Client Setup [ ]

**Context Needed**: Server complete (Phase 1)

**Tasks**:
1. Initialize package with Bun
2. Setup WebSocket client (reuse shared logic)
3. Implement authentication flow
4. Create game state observer
5. Implement action sender

**Files to Create**:
- `packages/client-ai/package.json`
- `packages/client-ai/src/client.ts`
- `packages/client-ai/src/observer.ts`
- `packages/client-ai/src/actor.ts`

**Verification**: Can connect, authenticate, observe game state, send moves

---

### Module 3.2: RAG System Setup [ ]

**Context Needed**: Module 3.1 complete, Module 1.9 (move logging)

**Tasks**:
1. Setup vector database (likely local ChromaDB or similar)
2. Implement move history embeddings
3. Create query interface for player interactions
4. Index historical games per player

**Files to Create**:
- `packages/client-ai/src/rag/database.ts`
- `packages/client-ai/src/rag/embeddings.ts`
- `packages/client-ai/src/rag/query.ts`

**Query Examples**:
- "What did Player X do to me in previous games?"
- "Has Player Y ever betrayed an alliance?"
- "Which territories does Player Z always target?"

**Verification**: Can query historical interactions, relevant results returned

---

### Module 3.3: AI Decision Engine [ ]

**Context Needed**: Module 3.2 complete

**Tasks**:
1. Create game state analyzer
2. Implement strategic evaluation (territory value, threat assessment)
3. Integrate RAG for "emotional" decisions
4. Create action generator
5. Implement personality system (aggressive, defensive, vengeful)

**Files to Create**:
- `packages/client-ai/src/ai/analyzer.ts`
- `packages/client-ai/src/ai/strategy.ts`
- `packages/client-ai/src/ai/personality.ts`
- `packages/client-ai/src/ai/decision.ts`

**Decision Flow**:
```
GameState → Analyze → Query RAG → Apply Personality → Generate Actions → Execute
```

**Verification**: AI makes reasonable moves, shows "memory" of past interactions

---

### Module 3.4: AI Harness & Testing [ ]

**Context Needed**: Module 3.3 complete

**Tasks**:
1. Create simulation runner (AI vs AI)
2. Implement performance metrics
3. Create logging and replay system
4. Build configuration interface for personalities
5. Integration tests with real server

**Files to Create**:
- `packages/client-ai/src/harness/runner.ts`
- `packages/client-ai/src/harness/metrics.ts`
- `packages/client-ai/src/harness/replay.ts`
- `packages/client-ai/tests/*.test.ts`

**Verification**: Can run AI games, analyze performance, replay games

---

## Appendix: Data Models

### Board Topology (from assets)
```json
{
  "version": "original",
  "continents": [
    {
      "id": "north-america",
      "name": "North America",
      "bonus": 5,
      "territories": ["alaska", "northwest-territory", ...]
    }
  ],
  "territories": [
    {
      "id": "north-america-alaska",
      "name": "Alaska",
      "continent": "north-america",
      "adjacentTo": ["northwest-territory", "alberta", "kamchatka"]
    }
  ]
}
```

### Game State Shape
```typescript
interface GameState {
  id: string
  campaignId: string
  phase: GamePhase
  turn: number
  currentPlayerId: string
  turnPhase: TurnPhase
  
  board: {
    territories: Map<TerritoryId, TerritoryState>
    continents: Map<ContinentId, ContinentState>
  }
  
  players: Map<PlayerId, PlayerState>
  
  combat?: CombatState
  
  history: Move[]
}

interface TerritoryState {
  id: TerritoryId
  ownerId: PlayerId | null
  troops: number
  city?: City
  scar?: Scar
  hq?: { playerId: PlayerId }
}

interface PlayerState {
  id: PlayerId
  faction: Faction
  troops: number
  stars: number
  cards: Card[]
  missiles: number
  isEliminated: boolean
}
```

### WebSocket Message Format
```typescript
interface WSMessage {
  type: string
  payload: unknown
  timestamp: number
  messageId: string
}

// Client → Server
type ClientMessage = 
  | { type: 'AUTH', payload: { token: string } }
  | { type: 'JOIN_LOBBY', payload: { lobbyId: string } }
  | { type: 'GAME_ACTION', payload: GameAction }
  | { type: 'CHAT', payload: { message: string } }

// Server → Client  
type ServerMessage =
  | { type: 'AUTH_SUCCESS', payload: { userId: string } }
  | { type: 'GAME_STATE', payload: GameState }
  | { type: 'ACTION_RESULT', payload: ActionResult }
  | { type: 'ERROR', payload: { code: string, message: string } }
```

---

## Module Completion Checklist

### Phase 0: Monorepo Setup
- [x] 0.1: Initialize Bun Workspace
- [x] 0.2: Docker + PostgreSQL Setup
- [x] 0.3: Shared Package - Core Types
- [x] 0.4: Shared Package - Game Logic
- [x] 0.5: Asset Loader Utilities

### Phase 1: Server Package
- [ ] 1.1: Prisma Schema + Database
- [ ] 1.2: Authentication System
- [ ] 1.3: WebSocket Server Foundation
- [ ] 1.4: Lobby System
- [ ] 1.5: Campaign Management
- [ ] 1.6: Game State Machine
- [ ] 1.7: Combat System
- [ ] 1.8: Post-Game Legacy System
- [ ] 1.9: Move Logging for AI RAG
- [ ] 1.10: Server Integration Tests

### Phase 2: Client-Web Package
- [ ] 2.1: SvelteKit Project Setup
- [ ] 2.2: WebSocket Client
- [ ] 2.3: Authentication UI
- [ ] 2.4: Lobby UI
- [ ] 2.5: PixiJS Integration
- [ ] 2.6: Game Board Renderer
- [ ] 2.7: Game UI Components
- [ ] 2.8: Combat UI
- [ ] 2.9: Game State Sync
- [ ] 2.10: Post-Game Legacy UI
- [ ] 2.11: Campaign Management UI
- [ ] 2.12: Polish & Mobile Optimization

### Phase 3: Client-AI Package
- [ ] 3.1: Headless Client Setup
- [ ] 3.2: RAG System Setup
- [ ] 3.3: AI Decision Engine
- [ ] 3.4: AI Harness & Testing

---

*Last Updated: 2025-12-30*
