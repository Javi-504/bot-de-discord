import type {
  AutomodConfig,
  DiscordEmbedData,
  EconomyConfig,
  EmbedButton,
  InventoryItem,
  LevelingConfig,
  MessageReaction,
  ModulesConfig,
  ReactionRoleOption,
  TicketMessage,
  WelcomeConfig,
} from "@/db/schema";

export type DashboardTab =
  | "overview"
  | "simulator"
  | "moderation"
  | "economy"
  | "commands"
  | "tickets"
  | "community"
  | "logs"
  | "deploy";

export interface GuildRecord {
  id: string;
  name: string;
  iconEmoji: string;
  memberCount: number;
  onlineCount: number;
  prefix: string;
  language: string;
  botNickname: string;
  botStatus: string;
  botActivity: string;
  discordClientId: string | null;
  modulesConfig: ModulesConfig;
  automodConfig: AutomodConfig;
  economyConfig: EconomyConfig;
  levelingConfig: LevelingConfig;
  welcomeConfig: WelcomeConfig;
  createdAt: string;
  updatedAt: string;
}

export interface MemberRecord {
  id: number;
  guildId: string;
  discordUserId: string;
  username: string;
  displayName: string;
  avatarColor: string;
  roleName: string;
  roleColor: string;
  roles: string[];
  status: string;
  xp: number;
  level: number;
  messagesCount: number;
  voiceMinutes: number;
  wallet: number;
  bank: number;
  inventory: InventoryItem[];
  warningsCount: number;
  isMuted: boolean;
  isBanned: boolean;
}

export interface ModCaseRecord {
  id: number;
  guildId: string;
  caseNumber: number;
  action: string;
  targetUserId: string;
  targetUsername: string;
  moderatorUsername: string;
  reason: string;
  duration: string | null;
  automated: boolean;
  active: boolean;
  createdAt: string;
}

export interface ShopItemRecord {
  id: number;
  guildId: string;
  name: string;
  description: string;
  icon: string;
  price: number;
  category: string;
  roleGranted: string | null;
  stock: number | null;
}

export interface CustomCommandRecord {
  id: number;
  guildId: string;
  trigger: string;
  description: string;
  responseType: string;
  responseText: string | null;
  embedData: DiscordEmbedData | null;
  buttons: EmbedButton[];
  enabled: boolean;
  usesCount: number;
}

export interface TicketRecord {
  id: number;
  guildId: string;
  ticketNumber: number;
  channelName: string;
  category: string;
  subject: string;
  creatorUserId: string;
  creatorUsername: string;
  claimedBy: string | null;
  priority: string;
  status: string;
  messages: TicketMessage[];
  createdAt: string;
  closedAt: string | null;
}

export interface GiveawayRecord {
  id: number;
  guildId: string;
  prize: string;
  description: string;
  channelName: string;
  hostUsername: string;
  winnersCount: number;
  participants: string[];
  winners: string[];
  status: string;
  endsAt: string;
  createdAt: string;
}

export interface ReactionRolePanelRecord {
  id: number;
  guildId: string;
  title: string;
  description: string;
  channelName: string;
  color: string;
  roles: ReactionRoleOption[];
}

export interface MusicTrackRecord {
  id: number;
  guildId: string;
  title: string;
  artist: string;
  durationSec: number;
  requestedBy: string;
  source: string;
  status: string;
  position: number;
}

export interface SimMessageRecord {
  id: number;
  guildId: string;
  channelName: string;
  authorUsername: string;
  authorRoleColor: string;
  isBot: boolean;
  content: string;
  embed: DiscordEmbedData | null;
  components: EmbedButton[];
  reactions: MessageReaction[];
  createdAt: string;
}

export interface AuditLogRecord {
  id: number;
  guildId: string;
  category: string;
  action: string;
  actor: string;
  details: string;
  severity: string;
  createdAt: string;
}

export interface HydratedGuildState {
  guild: GuildRecord;
  members: MemberRecord[];
  modCases: ModCaseRecord[];
  shopItems: ShopItemRecord[];
  customCommands: CustomCommandRecord[];
  tickets: TicketRecord[];
  giveaways: GiveawayRecord[];
  reactionRolePanels: ReactionRolePanelRecord[];
  musicQueue: MusicTrackRecord[];
  simMessages: SimMessageRecord[];
  auditLogs: AuditLogRecord[];
}
