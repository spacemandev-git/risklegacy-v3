-- CreateEnum
CREATE TYPE "game_status" AS ENUM ('WAITING', 'SETUP', 'FACTION_SELECT', 'STARTING_POSITION', 'PLAYING', 'GAME_OVER', 'POST_GAME', 'COMPLETED', 'ABANDONED');

-- CreateEnum
CREATE TYPE "lobby_status" AS ENUM ('WAITING', 'STARTING', 'IN_GAME', 'CLOSED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "games_played" INTEGER NOT NULL DEFAULT 0,
    "games_won" INTEGER NOT NULL DEFAULT 0,
    "total_troops_deployed" INTEGER NOT NULL DEFAULT 0,
    "total_territories_conquered" INTEGER NOT NULL DEFAULT 0,
    "total_players_eliminated" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaigns" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "board_version" TEXT NOT NULL DEFAULT 'original',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "games_played" INTEGER NOT NULL DEFAULT 0,
    "unlocked_packs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "modifications" JSONB NOT NULL DEFAULT '[]',
    "faction_states" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "board_signatures" (
    "id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "sign_count" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "board_signatures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "games" (
    "id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "status" "game_status" NOT NULL DEFAULT 'WAITING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "started_at" TIMESTAMP(3),
    "ended_at" TIMESTAMP(3),
    "game_number" INTEGER NOT NULL DEFAULT 1,
    "winner_id" TEXT,
    "current_state" JSONB NOT NULL DEFAULT '{}',
    "initial_state" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "games_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_players" (
    "id" TEXT NOT NULL,
    "game_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "faction_id" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "turn_order" INTEGER NOT NULL,
    "is_winner" BOOLEAN NOT NULL DEFAULT false,
    "is_eliminated" BOOLEAN NOT NULL DEFAULT false,
    "final_stars" INTEGER NOT NULL DEFAULT 0,
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "left_at" TIMESTAMP(3),

    CONSTRAINT "game_players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_moves" (
    "id" TEXT NOT NULL,
    "game_id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "move_number" INTEGER NOT NULL,
    "turn_number" INTEGER NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "action_type" TEXT NOT NULL,
    "action_data" JSONB NOT NULL DEFAULT '{}',
    "target_player_id" TEXT,
    "target_territory" TEXT,
    "success" BOOLEAN NOT NULL DEFAULT true,
    "outcome" TEXT,
    "context" JSONB NOT NULL DEFAULT '{}',
    "board_state_before" JSONB,
    "board_state_after" JSONB,

    CONSTRAINT "game_moves_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lobbies" (
    "id" TEXT NOT NULL,
    "host_id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "game_id" TEXT,
    "status" "lobby_status" NOT NULL DEFAULT 'WAITING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "settings" JSONB NOT NULL DEFAULT '{}',
    "password_hash" TEXT,

    CONSTRAINT "lobbies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lobby_players" (
    "id" TEXT NOT NULL,
    "lobby_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "is_ready" BOOLEAN NOT NULL DEFAULT false,
    "is_spectator" BOOLEAN NOT NULL DEFAULT false,
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lobby_players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_messages" (
    "id" TEXT NOT NULL,
    "lobby_id" TEXT NOT NULL,
    "user_id" TEXT,
    "message" TEXT NOT NULL,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "board_signatures_campaign_id_user_id_key" ON "board_signatures"("campaign_id", "user_id");

-- CreateIndex
CREATE INDEX "games_campaign_id_idx" ON "games"("campaign_id");

-- CreateIndex
CREATE INDEX "games_status_idx" ON "games"("status");

-- CreateIndex
CREATE INDEX "game_players_game_id_idx" ON "game_players"("game_id");

-- CreateIndex
CREATE INDEX "game_players_user_id_idx" ON "game_players"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "game_players_game_id_user_id_key" ON "game_players"("game_id", "user_id");

-- CreateIndex
CREATE INDEX "game_moves_game_id_move_number_idx" ON "game_moves"("game_id", "move_number");

-- CreateIndex
CREATE INDEX "game_moves_player_id_idx" ON "game_moves"("player_id");

-- CreateIndex
CREATE INDEX "game_moves_target_player_id_idx" ON "game_moves"("target_player_id");

-- CreateIndex
CREATE INDEX "game_moves_action_type_idx" ON "game_moves"("action_type");

-- CreateIndex
CREATE INDEX "game_moves_timestamp_idx" ON "game_moves"("timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "lobbies_game_id_key" ON "lobbies"("game_id");

-- CreateIndex
CREATE INDEX "lobbies_status_idx" ON "lobbies"("status");

-- CreateIndex
CREATE INDEX "lobbies_host_id_idx" ON "lobbies"("host_id");

-- CreateIndex
CREATE INDEX "lobbies_campaign_id_idx" ON "lobbies"("campaign_id");

-- CreateIndex
CREATE INDEX "lobby_players_lobby_id_idx" ON "lobby_players"("lobby_id");

-- CreateIndex
CREATE INDEX "lobby_players_user_id_idx" ON "lobby_players"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "lobby_players_lobby_id_user_id_key" ON "lobby_players"("lobby_id", "user_id");

-- CreateIndex
CREATE INDEX "chat_messages_lobby_id_timestamp_idx" ON "chat_messages"("lobby_id", "timestamp");

-- AddForeignKey
ALTER TABLE "board_signatures" ADD CONSTRAINT "board_signatures_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "board_signatures" ADD CONSTRAINT "board_signatures_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "games" ADD CONSTRAINT "games_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_players" ADD CONSTRAINT "game_players_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_players" ADD CONSTRAINT "game_players_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_moves" ADD CONSTRAINT "game_moves_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_moves" ADD CONSTRAINT "game_moves_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lobbies" ADD CONSTRAINT "lobbies_host_id_fkey" FOREIGN KEY ("host_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lobbies" ADD CONSTRAINT "lobbies_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lobbies" ADD CONSTRAINT "lobbies_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "games"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lobby_players" ADD CONSTRAINT "lobby_players_lobby_id_fkey" FOREIGN KEY ("lobby_id") REFERENCES "lobbies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lobby_players" ADD CONSTRAINT "lobby_players_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_lobby_id_fkey" FOREIGN KEY ("lobby_id") REFERENCES "lobbies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
