-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "avatar" TEXT,
    "role" TEXT NOT NULL DEFAULT 'fan',
    "restricted_until" TIMESTAMPTZ(3),
    "preferences" JSONB,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "family" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teams" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "name" TEXT NOT NULL,
    "short_code" TEXT NOT NULL,

    CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "players" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "team_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "skill" JSONB NOT NULL,

    CONSTRAINT "players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "matches" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "title" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'live',

    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_cycles" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "match_id" TEXT NOT NULL,
    "cycle_no" INTEGER NOT NULL,
    "team_a" UUID NOT NULL,
    "team_b" UUID NOT NULL,
    "roster" JSONB NOT NULL,
    "rules_version" TEXT NOT NULL,
    "seed" TEXT NOT NULL,
    "start_seq" BIGINT NOT NULL,
    "end_seq" BIGINT,
    "result" JSONB,

    CONSTRAINT "match_cycles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_state" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "match_id" TEXT NOT NULL,
    "cycle_id" UUID NOT NULL,
    "last_seq" BIGINT NOT NULL DEFAULT 0,
    "next_due_at" TIMESTAMPTZ(3) NOT NULL,
    "rng_position" BIGINT NOT NULL DEFAULT 0,
    "snapshot" JSONB NOT NULL,
    "window" JSONB,
    "revision" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "match_state_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "innings" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cycle_id" UUID NOT NULL,
    "innings_no" INTEGER NOT NULL,
    "batting_team" UUID NOT NULL,
    "bowling_team" UUID NOT NULL,
    "runs" INTEGER NOT NULL DEFAULT 0,
    "wickets" INTEGER NOT NULL DEFAULT 0,
    "legal_balls" INTEGER NOT NULL DEFAULT 0,
    "target" INTEGER,
    "final_seq" BIGINT,
    "status" TEXT NOT NULL DEFAULT 'pending',

    CONSTRAINT "innings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "overs" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cycle_id" UUID NOT NULL,
    "innings" INTEGER NOT NULL,
    "over_no" INTEGER NOT NULL,
    "runs" INTEGER NOT NULL DEFAULT 0,
    "legal_balls" INTEGER NOT NULL DEFAULT 0,
    "first_seq" BIGINT,
    "final_seq" BIGINT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "settled_at" TIMESTAMPTZ(3),

    CONSTRAINT "overs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "balls" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "match_id" TEXT NOT NULL,
    "cycle_id" UUID NOT NULL,
    "innings" INTEGER NOT NULL,
    "over_no" INTEGER NOT NULL,
    "seq" BIGINT NOT NULL,
    "delivery_in_over" INTEGER NOT NULL,
    "striker" UUID NOT NULL,
    "non_striker" UUID NOT NULL,
    "bowler" UUID NOT NULL,
    "bat_runs" INTEGER NOT NULL,
    "extras" INTEGER NOT NULL,
    "extra_type" TEXT,
    "is_legal" BOOLEAN NOT NULL,
    "dismissed_id" UUID,
    "dismissal" TEXT,
    "shot" JSONB,
    "score" JSONB NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "balls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batting_stats" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "innings_id" UUID NOT NULL,
    "player_id" UUID NOT NULL,
    "runs" INTEGER NOT NULL DEFAULT 0,
    "balls" INTEGER NOT NULL DEFAULT 0,
    "fours" INTEGER NOT NULL DEFAULT 0,
    "sixes" INTEGER NOT NULL DEFAULT 0,
    "dismissal" JSONB,

    CONSTRAINT "batting_stats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bowling_stats" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "innings_id" UUID NOT NULL,
    "player_id" UUID NOT NULL,
    "legal_balls" INTEGER NOT NULL DEFAULT 0,
    "conceded" INTEGER NOT NULL DEFAULT 0,
    "wickets" INTEGER NOT NULL DEFAULT 0,
    "dots" INTEGER NOT NULL DEFAULT 0,
    "maidens" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "bowling_stats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partnerships" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "innings_id" UUID NOT NULL,
    "first_player" UUID NOT NULL,
    "second_player" UUID NOT NULL,
    "start_seq" BIGINT NOT NULL,
    "end_seq" BIGINT,
    "runs" INTEGER NOT NULL DEFAULT 0,
    "balls" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "partnerships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "predictions" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" UUID NOT NULL,
    "cycle_id" UUID NOT NULL,
    "innings" INTEGER NOT NULL,
    "over_no" INTEGER NOT NULL,
    "bucket" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "points" INTEGER,
    "resolved_seq" BIGINT,

    CONSTRAINT "predictions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leaderboard_entries" (
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cycle_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 0,
    "exact" INTEGER NOT NULL DEFAULT 0,
    "close" INTEGER NOT NULL DEFAULT 0,
    "misses" INTEGER NOT NULL DEFAULT 0,
    "streak" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "leaderboard_entries_pkey" PRIMARY KEY ("cycle_id","user_id")
);

-- CreateTable
CREATE TABLE "chat_messages" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "match_id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "removed_at" TIMESTAMPTZ(3),

    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "moderation_logs" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "match_id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "message_id" UUID,
    "decision" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "request_id" TEXT NOT NULL,

    CONSTRAINT "moderation_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_audit_logs" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actor_id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "request_id" TEXT NOT NULL,
    "detail" JSONB,

    CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commentaries" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ball_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "line" TEXT,
    "evidence" JSONB,
    "model" TEXT,
    "validator" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "commentaries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "innings_summaries" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "innings_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "paragraph" TEXT,
    "highlights" JSONB,
    "evidence" JSONB,
    "model" TEXT,
    "validator" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "innings_summaries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ask_history" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" UUID,
    "cycle_id" UUID NOT NULL,
    "as_of_seq" BIGINT NOT NULL,
    "intent" TEXT NOT NULL,
    "evidence" JSONB NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ask_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "push_subscriptions" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" UUID NOT NULL,
    "match_id" TEXT NOT NULL,
    "endpoint_hash" TEXT NOT NULL,
    "encrypted_data" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_deliveries" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "subscription_id" UUID NOT NULL,
    "ball_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "sent_at" TIMESTAMPTZ(3),

    CONSTRAINT "notification_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outbox_events" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "event_key" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "cycle_id" UUID,
    "source_seq" BIGINT,
    "kind" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "lease_until" TIMESTAMPTZ(3),
    "lease_owner" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "next_retry" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "published_at" TIMESTAMPTZ(3),

    CONSTRAINT "outbox_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_id_expires_at_idx" ON "sessions"("user_id", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "teams_name_key" ON "teams"("name");

-- CreateIndex
CREATE UNIQUE INDEX "teams_short_code_key" ON "teams"("short_code");

-- CreateIndex
CREATE INDEX "players_team_id_idx" ON "players"("team_id");

-- CreateIndex
CREATE UNIQUE INDEX "match_cycles_match_id_cycle_no_key" ON "match_cycles"("match_id", "cycle_no");

-- CreateIndex
CREATE UNIQUE INDEX "match_cycles_id_match_id_key" ON "match_cycles"("id", "match_id");

-- CreateIndex
CREATE INDEX "match_state_next_due_at_idx" ON "match_state"("next_due_at");

-- CreateIndex
CREATE UNIQUE INDEX "match_state_match_id_key" ON "match_state"("match_id");

-- CreateIndex
CREATE UNIQUE INDEX "innings_cycle_id_innings_no_key" ON "innings"("cycle_id", "innings_no");

-- CreateIndex
CREATE UNIQUE INDEX "overs_cycle_id_innings_over_no_key" ON "overs"("cycle_id", "innings", "over_no");

-- CreateIndex
CREATE INDEX "balls_cycle_id_innings_seq_idx" ON "balls"("cycle_id", "innings", "seq");

-- CreateIndex
CREATE UNIQUE INDEX "balls_match_id_seq_key" ON "balls"("match_id", "seq");

-- CreateIndex
CREATE UNIQUE INDEX "balls_cycle_id_innings_over_no_delivery_in_over_key" ON "balls"("cycle_id", "innings", "over_no", "delivery_in_over");

-- CreateIndex
CREATE UNIQUE INDEX "batting_stats_innings_id_player_id_key" ON "batting_stats"("innings_id", "player_id");

-- CreateIndex
CREATE UNIQUE INDEX "bowling_stats_innings_id_player_id_key" ON "bowling_stats"("innings_id", "player_id");

-- CreateIndex
CREATE UNIQUE INDEX "partnerships_innings_id_start_seq_key" ON "partnerships"("innings_id", "start_seq");

-- CreateIndex
CREATE INDEX "predictions_cycle_id_innings_over_no_status_idx" ON "predictions"("cycle_id", "innings", "over_no", "status");

-- CreateIndex
CREATE UNIQUE INDEX "predictions_user_id_cycle_id_innings_over_no_key" ON "predictions"("user_id", "cycle_id", "innings", "over_no");

-- CreateIndex
CREATE INDEX "chat_messages_match_id_created_at_id_idx" ON "chat_messages"("match_id", "created_at", "id");

-- CreateIndex
CREATE INDEX "moderation_logs_match_id_created_at_idx" ON "moderation_logs"("match_id", "created_at");

-- CreateIndex
CREATE INDEX "admin_audit_logs_actor_id_created_at_idx" ON "admin_audit_logs"("actor_id", "created_at");

-- CreateIndex
CREATE INDEX "commentaries_status_created_at_idx" ON "commentaries"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "commentaries_ball_id_key" ON "commentaries"("ball_id");

-- CreateIndex
CREATE UNIQUE INDEX "innings_summaries_innings_id_key" ON "innings_summaries"("innings_id");

-- CreateIndex
CREATE INDEX "ask_history_expires_at_idx" ON "ask_history"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "push_subscriptions_match_id_endpoint_hash_key" ON "push_subscriptions"("match_id", "endpoint_hash");

-- CreateIndex
CREATE UNIQUE INDEX "notification_deliveries_subscription_id_ball_id_key" ON "notification_deliveries"("subscription_id", "ball_id");

-- CreateIndex
CREATE UNIQUE INDEX "outbox_events_event_key_destination_key" ON "outbox_events"("event_key", "destination");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "players" ADD CONSTRAINT "players_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "match_cycles" ADD CONSTRAINT "match_cycles_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "match_cycles" ADD CONSTRAINT "match_cycles_team_a_fkey" FOREIGN KEY ("team_a") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "match_cycles" ADD CONSTRAINT "match_cycles_team_b_fkey" FOREIGN KEY ("team_b") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "match_state" ADD CONSTRAINT "match_state_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "match_state" ADD CONSTRAINT "match_state_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "match_cycles"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "innings" ADD CONSTRAINT "innings_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "match_cycles"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "innings" ADD CONSTRAINT "innings_batting_team_fkey" FOREIGN KEY ("batting_team") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "innings" ADD CONSTRAINT "innings_bowling_team_fkey" FOREIGN KEY ("bowling_team") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "overs" ADD CONSTRAINT "overs_cycle_id_innings_fkey" FOREIGN KEY ("cycle_id", "innings") REFERENCES "innings"("cycle_id", "innings_no") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "balls" ADD CONSTRAINT "balls_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "balls" ADD CONSTRAINT "balls_striker_fkey" FOREIGN KEY ("striker") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "balls" ADD CONSTRAINT "balls_non_striker_fkey" FOREIGN KEY ("non_striker") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "balls" ADD CONSTRAINT "balls_bowler_fkey" FOREIGN KEY ("bowler") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "balls" ADD CONSTRAINT "balls_dismissed_id_fkey" FOREIGN KEY ("dismissed_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "balls" ADD CONSTRAINT "balls_cycle_id_innings_over_no_fkey" FOREIGN KEY ("cycle_id", "innings", "over_no") REFERENCES "overs"("cycle_id", "innings", "over_no") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "batting_stats" ADD CONSTRAINT "batting_stats_innings_id_fkey" FOREIGN KEY ("innings_id") REFERENCES "innings"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "batting_stats" ADD CONSTRAINT "batting_stats_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "bowling_stats" ADD CONSTRAINT "bowling_stats_innings_id_fkey" FOREIGN KEY ("innings_id") REFERENCES "innings"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "bowling_stats" ADD CONSTRAINT "bowling_stats_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "partnerships" ADD CONSTRAINT "partnerships_innings_id_fkey" FOREIGN KEY ("innings_id") REFERENCES "innings"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "partnerships" ADD CONSTRAINT "partnerships_first_player_fkey" FOREIGN KEY ("first_player") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "partnerships" ADD CONSTRAINT "partnerships_second_player_fkey" FOREIGN KEY ("second_player") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "predictions" ADD CONSTRAINT "predictions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "predictions" ADD CONSTRAINT "predictions_cycle_id_innings_over_no_fkey" FOREIGN KEY ("cycle_id", "innings", "over_no") REFERENCES "overs"("cycle_id", "innings", "over_no") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "leaderboard_entries" ADD CONSTRAINT "leaderboard_entries_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "match_cycles"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "leaderboard_entries" ADD CONSTRAINT "leaderboard_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "moderation_logs" ADD CONSTRAINT "moderation_logs_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "moderation_logs" ADD CONSTRAINT "moderation_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "moderation_logs" ADD CONSTRAINT "moderation_logs_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "chat_messages"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "admin_audit_logs" ADD CONSTRAINT "admin_audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "commentaries" ADD CONSTRAINT "commentaries_ball_id_fkey" FOREIGN KEY ("ball_id") REFERENCES "balls"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "innings_summaries" ADD CONSTRAINT "innings_summaries_innings_id_fkey" FOREIGN KEY ("innings_id") REFERENCES "innings"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "ask_history" ADD CONSTRAINT "ask_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "ask_history" ADD CONSTRAINT "ask_history_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "match_cycles"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "push_subscriptions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_ball_id_fkey" FOREIGN KEY ("ball_id") REFERENCES "balls"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "outbox_events" ADD CONSTRAINT "outbox_events_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "outbox_events" ADD CONSTRAINT "outbox_events_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "match_cycles"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- ============================================================
-- Krikbuzz Live — Required PostgreSQL Supplement (DATABASE_SCHEMA.md §3)
-- ============================================================

ALTER TABLE users ADD CHECK (role IN ('fan','admin') AND email = lower(btrim(email)) AND length(btrim(name)) BETWEEN 1 AND 50);
ALTER TABLE match_cycles ADD CHECK (team_a <> team_b AND cycle_no > 0 AND start_seq > 0 AND end_seq >= start_seq);
CREATE UNIQUE INDEX one_open_cycle ON match_cycles(match_id) WHERE end_seq IS NULL;
ALTER TABLE match_state ADD FOREIGN KEY (cycle_id,match_id) REFERENCES match_cycles(id,match_id),
  ADD CHECK (last_seq BETWEEN 0 AND 9007199254740991 AND rng_position >= 0);
ALTER TABLE innings ADD CHECK (innings_no IN (1,2) AND batting_team <> bowling_team AND runs >= 0 AND wickets BETWEEN 0 AND 10 AND legal_balls BETWEEN 0 AND 120);
ALTER TABLE overs ADD CHECK (over_no BETWEEN 1 AND 20 AND legal_balls BETWEEN 0 AND 6 AND runs >= 0 AND status IN ('pending','open','started','settled','void'));
CREATE UNIQUE INDEX one_open_window ON overs(cycle_id) WHERE status='open';
ALTER TABLE balls ADD FOREIGN KEY (cycle_id,match_id) REFERENCES match_cycles(id,match_id),
  ADD CHECK (seq BETWEEN 1 AND 9007199254740991 AND delivery_in_over > 0 AND striker <> non_striker),
  ADD CHECK (bat_runs >= 0 AND extras >= 0 AND (dismissed_id IS NULL) = (dismissal IS NULL)),
  ADD CHECK ((extra_type IS NULL AND extras=0 AND is_legal) OR
    (extra_type IS NOT NULL AND extras>0 AND
    ((extra_type IN ('wide','no_ball') AND NOT is_legal) OR
     (extra_type IN ('bye','leg_bye') AND is_legal))));
ALTER TABLE predictions ADD CHECK (bucket IN ('0-5','6-10','11+')),
  ADD CHECK ((status='pending' AND points IS NULL AND resolved_seq IS NULL)
  OR (status='settled' AND points IS NOT NULL AND points IN (0,3,10) AND resolved_seq IS NOT NULL)
  OR (status='void' AND points IS NULL AND resolved_seq IS NOT NULL));
ALTER TABLE leaderboard_entries ADD CHECK (least(points,exact,close,misses,streak)>=0 AND points=10*exact+3*close);
CREATE INDEX standings ON leaderboard_entries(cycle_id,points DESC,exact DESC,user_id);
ALTER TABLE chat_messages ADD CHECK (length(btrim(text)) BETWEEN 1 AND 500);
ALTER TABLE innings_summaries ADD CHECK (status <> 'ready' OR
  (paragraph IS NOT NULL AND highlights IS NOT NULL AND jsonb_typeof(highlights)='array' AND jsonb_array_length(highlights)=3));
ALTER TABLE outbox_events ADD FOREIGN KEY (cycle_id,match_id) REFERENCES match_cycles(id,match_id);
CREATE INDEX ready_outbox ON outbox_events(destination,next_retry,id) WHERE published_at IS NULL;
CREATE FUNCTION reject_ball_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Committed deliveries are immutable';
END $$;
CREATE TRIGGER immutable_balls BEFORE UPDATE OR DELETE ON balls
FOR EACH ROW EXECUTE FUNCTION reject_ball_change();
