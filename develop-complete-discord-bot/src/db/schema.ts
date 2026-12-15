import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

export interface ModulesConfig {
  moderation: boolean;
  automod: boolean;
  economy: boolean;
  leveling: boolean;
  tickets: boolean;
  welcome: boolean;
  giveaways: boolean;
  music: boolean;
  customCommands: boolean;
  reactionRoles: boolean;
  auditLogs: boolean;
}

export interface AutomodConfig {
  antiSpam: boolean;
  antiLinks: boolean;
  antiCaps: boolean;
  antiInvites: boolean;
  antiRaid: boolean;
  maxMentions: number;
  bannedWords: string[];
  warnThresholdMute: number;
  warnThresholdBan: number;
  muteDurationMin: number;
}

export interface EconomyConfig {
  currencyName: string;
  currencySymbol: string;
  dailyAmount: number;
  workMin: number;
  workMax: number;
  startingBalance: number;
  bankInterestPct: number;
}

export interface LevelRoleReward {
  level: number;
  roleName: string;
  color: string;
}

export interface LevelingConfig {
  xpPerMessageMin: number;
  xpPerMessageMax: number;
  cooldownSeconds: number;
  announceChannel: string;
  levelUpMessage: string;
  roleRewards: LevelRoleReward[];
}

export interface WelcomeConfig {
  enabled: boolean;
  channelName: string;
  title: string;
  message: string;
  leaveEnabled: boolean;
  leaveMessage: string;
  autoRoles: string[];
  dmWelcome: boolean;
  cardAccentColor: string;
}

export interface EmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

export interface EmbedButton {
  id: string;
  label: string;
  style: "primary" | "secondary" | "success" | "danger";
  emoji?: string;
  url?: string;
  action?: string;
  payload?: Record<string, string | number | boolean>;
}

export interface DiscordEmbedData {
  title?: string;
  description?: string;
  color?: string;
  author?: string;
  footer?: string;
  thumbnail?: string;
  imageUrl?: string;
  timestamp?: boolean;
  fields?: EmbedField[];
}

export interface InventoryItem {
  itemId: number;
  name: string;
  icon: string;
  quantity: number;
  category?: string;
}

export interface TicketMessage {
  id: string;
  author: string;
  isStaff: boolean;
  isBot?: boolean;
  content: string;
  timestamp: string;
}

export interface ReactionRoleOption {
  id: string;
  emoji: string;
  label: string;
  roleName: string;
  roleColor: string;
  membersCount: number;
}

export interface MessageReaction {
  emoji: string;
  count: number;
  reacted?: boolean;
}

export const guilds = pgTable("guilds", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  iconEmoji: text("icon_emoji").notNull().default("⚡"),
  memberCount: integer("member_count").notNull().default(1280),
  onlineCount: integer("online_count").notNull().default(342),
  prefix: text("prefix").notNull().default("!"),
  language: text("language").notNull().default("es"),
  botNickname: text("bot_nickname").notNull().default("Aetheria"),
  botStatus: text("bot_status").notNull().default("watching"),
  botActivity: text("bot_activity").notNull().default("/help | Omni-Bot v4.0"),
  discordClientId: text("discord_client_id").default(""),
  modulesConfig: jsonb("modules_config").$type<ModulesConfig>().notNull(),
  automodConfig: jsonb("automod_config").$type<AutomodConfig>().notNull(),
  economyConfig: jsonb("economy_config").$type<EconomyConfig>().notNull(),
  levelingConfig: jsonb("leveling_config").$type<LevelingConfig>().notNull(),
  welcomeConfig: jsonb("welcome_config").$type<WelcomeConfig>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const guildMembers = pgTable("guild_members", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id")
    .notNull()
    .references(() => guilds.id, { onDelete: "cascade" }),
  discordUserId: text("discord_user_id").notNull(),
  username: text("username").notNull(),
  displayName: text("display_name").notNull(),
  avatarColor: text("avatar_color").notNull().default("#5865F2"),
  roleName: text("role_name").notNull().default("Miembro"),
  roleColor: text("role_color").notNull().default("#94A3B8"),
  roles: jsonb("roles").$type<string[]>().notNull().default([]),
  status: text("status").notNull().default("online"),
  xp: integer("xp").notNull().default(0),
  level: integer("level").notNull().default(1),
  messagesCount: integer("messages_count").notNull().default(0),
  voiceMinutes: integer("voice_minutes").notNull().default(0),
  wallet: integer("wallet").notNull().default(500),
  bank: integer("bank").notNull().default(1000),
  lastDailyAt: timestamp("last_daily_at"),
  lastWorkAt: timestamp("last_work_at"),
  inventory: jsonb("inventory").$type<InventoryItem[]>().notNull().default([]),
  warningsCount: integer("warnings_count").notNull().default(0),
  isMuted: boolean("is_muted").notNull().default(false),
  isBanned: boolean("is_banned").notNull().default(false),
  joinedAt: timestamp("joined_at").defaultNow().notNull(),
});

export const modCases = pgTable("mod_cases", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id")
    .notNull()
    .references(() => guilds.id, { onDelete: "cascade" }),
  caseNumber: integer("case_number").notNull(),
  action: text("action").notNull(),
  targetUserId: text("target_user_id").notNull(),
  targetUsername: text("target_username").notNull(),
  moderatorUsername: text("moderator_username").notNull(),
  reason: text("reason").notNull(),
  duration: text("duration"),
  automated: boolean("automated").notNull().default(false),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const shopItems = pgTable("shop_items", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id")
    .notNull()
    .references(() => guilds.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull().default("💎"),
  price: integer("price").notNull(),
  category: text("category").notNull().default("Rol"),
  roleGranted: text("role_granted"),
  stock: integer("stock"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const customCommands = pgTable("custom_commands", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id")
    .notNull()
    .references(() => guilds.id, { onDelete: "cascade" }),
  trigger: text("trigger").notNull(),
  description: text("description").notNull(),
  responseType: text("response_type").notNull().default("embed"),
  responseText: text("response_text"),
  embedData: jsonb("embed_data").$type<DiscordEmbedData | null>(),
  buttons: jsonb("buttons").$type<EmbedButton[]>().notNull().default([]),
  enabled: boolean("enabled").notNull().default(true),
  usesCount: integer("uses_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const tickets = pgTable("tickets", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id")
    .notNull()
    .references(() => guilds.id, { onDelete: "cascade" }),
  ticketNumber: integer("ticket_number").notNull(),
  channelName: text("channel_name").notNull(),
  category: text("category").notNull(),
  subject: text("subject").notNull(),
  creatorUserId: text("creator_user_id").notNull(),
  creatorUsername: text("creator_username").notNull(),
  claimedBy: text("claimed_by"),
  priority: text("priority").notNull().default("media"),
  status: text("status").notNull().default("open"),
  messages: jsonb("messages").$type<TicketMessage[]>().notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  closedAt: timestamp("closed_at"),
});

export const giveaways = pgTable("giveaways", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id")
    .notNull()
    .references(() => guilds.id, { onDelete: "cascade" }),
  prize: text("prize").notNull(),
  description: text("description").notNull(),
  channelName: text("channel_name").notNull().default("sorteos"),
  hostUsername: text("host_username").notNull(),
  winnersCount: integer("winners_count").notNull().default(1),
  participants: jsonb("participants").$type<string[]>().notNull().default([]),
  winners: jsonb("winners").$type<string[]>().notNull().default([]),
  status: text("status").notNull().default("active"),
  endsAt: timestamp("ends_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const reactionRolePanels = pgTable("reaction_role_panels", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id")
    .notNull()
    .references(() => guilds.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  channelName: text("channel_name").notNull().default("autoroles"),
  color: text("color").notNull().default("#5865F2"),
  roles: jsonb("roles").$type<ReactionRoleOption[]>().notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const musicQueue = pgTable("music_queue", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id")
    .notNull()
    .references(() => guilds.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  artist: text("artist").notNull(),
  durationSec: integer("duration_sec").notNull().default(210),
  requestedBy: text("requested_by").notNull(),
  source: text("source").notNull().default("Spotify"),
  status: text("status").notNull().default("queued"),
  position: integer("position").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const simMessages = pgTable("sim_messages", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id")
    .notNull()
    .references(() => guilds.id, { onDelete: "cascade" }),
  channelName: text("channel_name").notNull().default("general"),
  authorUsername: text("author_username").notNull(),
  authorRoleColor: text("author_role_color").notNull().default("#E2E8F0"),
  isBot: boolean("is_bot").notNull().default(false),
  content: text("content").notNull().default(""),
  embed: jsonb("embed").$type<DiscordEmbedData | null>(),
  components: jsonb("components").$type<EmbedButton[]>().notNull().default([]),
  reactions: jsonb("reactions").$type<MessageReaction[]>().notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id")
    .notNull()
    .references(() => guilds.id, { onDelete: "cascade" }),
  category: text("category").notNull(),
  action: text("action").notNull(),
  actor: text("actor").notNull(),
  details: text("details").notNull(),
  severity: text("severity").notNull().default("info"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
