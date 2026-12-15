import type {
  AutomodConfig,
  EconomyConfig,
  LevelingConfig,
  ModulesConfig,
  WelcomeConfig,
} from "@/db/schema";

export interface BotCommandDefinition {
  name: string;
  usage: string;
  description: string;
  category:
    | "Moderación"
    | "Economía"
    | "Niveles"
    | "Tickets"
    | "Sorteos & Encuestas"
    | "Música DJ"
    | "Utilidades"
    | "Diversión";
  moduleKey?: keyof ModulesConfig;
  example: string;
  options?: Array<{
    name: string;
    description: string;
    type: 3 | 4 | 6; // 3=STRING, 4=INTEGER, 6=USER
    required?: boolean;
  }>;
}

export const BOT_COMMANDS: BotCommandDefinition[] = [
  // Moderación
  {
    name: "warn",
    usage: "/warn @usuario [motivo]",
    description: "Advierte a un miembro, registra caso y evalúa castigos automáticos.",
    category: "Moderación",
    moduleKey: "moderation",
    example: "/warn @MateoGG Flood en chat general",
    options: [
      { name: "usuario", description: "Usuario objetivo", type: 3, required: true },
      { name: "motivo", description: "Razón de la advertencia", type: 3, required: false },
    ],
  },
  {
    name: "timeout",
    usage: "/timeout @usuario [minutos] [motivo]",
    description: "Silencia temporalmente a un miembro y crea caso de moderación.",
    category: "Moderación",
    moduleKey: "moderation",
    example: "/timeout @ToxicBot99 30 Spam reiterado",
    options: [
      { name: "usuario", description: "Usuario a silenciar", type: 3, required: true },
      { name: "minutos", description: "Duración en minutos", type: 4, required: false },
      { name: "motivo", description: "Motivo del aislamiento", type: 3, required: false },
    ],
  },
  {
    name: "unmute",
    usage: "/unmute @usuario",
    description: "Retira el aislamiento/silencio activo de un miembro.",
    category: "Moderación",
    moduleKey: "moderation",
    example: "/unmute @ToxicBot99",
    options: [{ name: "usuario", description: "Usuario a desmutear", type: 3, required: true }],
  },
  {
    name: "kick",
    usage: "/kick @usuario [motivo]",
    description: "Expulsa a un usuario del servidor con registro de auditoría.",
    category: "Moderación",
    moduleKey: "moderation",
    example: "/kick @ToxicBot99 Incumplimiento de normas",
    options: [
      { name: "usuario", description: "Usuario a expulsar", type: 3, required: true },
      { name: "motivo", description: "Motivo", type: 3, required: false },
    ],
  },
  {
    name: "ban",
    usage: "/ban @usuario [motivo]",
    description: "Banea permanentemente a un miembro del servidor.",
    category: "Moderación",
    moduleKey: "moderation",
    example: "/ban @ToxicBot99 Enlaces de phishing",
    options: [
      { name: "usuario", description: "Usuario a banear", type: 3, required: true },
      { name: "motivo", description: "Motivo del baneo", type: 3, required: false },
    ],
  },
  {
    name: "unban",
    usage: "/unban @usuario",
    description: "Revoca el baneo de un usuario.",
    category: "Moderación",
    moduleKey: "moderation",
    example: "/unban @ToxicBot99",
    options: [{ name: "usuario", description: "Usuario a desbanear", type: 3, required: true }],
  },
  {
    name: "clear",
    usage: "/clear [cantidad]",
    description: "Purga los últimos N mensajes del canal actual.",
    category: "Moderación",
    moduleKey: "moderation",
    example: "/clear 5",
    options: [{ name: "cantidad", description: "Número de mensajes (1-50)", type: 4, required: true }],
  },
  {
    name: "modlogs",
    usage: "/modlogs [@usuario]",
    description: "Muestra el historial de casos de moderación recientes.",
    category: "Moderación",
    moduleKey: "moderation",
    example: "/modlogs",
  },
  {
    name: "automod",
    usage: "/automod",
    description: "Muestra el estado de todos los escudos AutoMod activos.",
    category: "Moderación",
    moduleKey: "automod",
    example: "/automod",
  },

  // Economía
  {
    name: "balance",
    usage: "/balance [@usuario]",
    description: "Consulta tu billetera, banco y patrimonio total en el servidor.",
    category: "Economía",
    moduleKey: "economy",
    example: "/balance",
  },
  {
    name: "daily",
    usage: "/daily",
    description: "Reclama tu recompensa diaria de monedas del servidor.",
    category: "Economía",
    moduleKey: "economy",
    example: "/daily",
  },
  {
    name: "work",
    usage: "/work",
    description: "Completa un trabajo aleatorio para ganar monedas al instante.",
    category: "Economía",
    moduleKey: "economy",
    example: "/work",
  },
  {
    name: "crime",
    usage: "/crime",
    description: "Misión de alto riesgo: gana un botín grande o paga multa.",
    category: "Economía",
    moduleKey: "economy",
    example: "/crime",
  },
  {
    name: "deposit",
    usage: "/deposit [cantidad|all]",
    description: "Transfiere monedas de tu billetera a tu cuenta bancaria segura.",
    category: "Economía",
    moduleKey: "economy",
    example: "/deposit 1000",
    options: [{ name: "cantidad", description: "Cantidad o 'all'", type: 3, required: true }],
  },
  {
    name: "withdraw",
    usage: "/withdraw [cantidad|all]",
    description: "Retira monedas del banco hacia tu billetera.",
    category: "Economía",
    moduleKey: "economy",
    example: "/withdraw 500",
    options: [{ name: "cantidad", description: "Cantidad o 'all'", type: 3, required: true }],
  },
  {
    name: "pay",
    usage: "/pay @usuario [cantidad]",
    description: "Envía monedas directamente a otro miembro del servidor.",
    category: "Economía",
    moduleKey: "economy",
    example: "/pay @LunaStream 250",
    options: [
      { name: "usuario", description: "Destinatario", type: 3, required: true },
      { name: "cantidad", description: "Monto a transferir", type: 4, required: true },
    ],
  },
  {
    name: "shop",
    usage: "/shop",
    description: "Abre el catálogo de artículos, roles y boosts disponibles.",
    category: "Economía",
    moduleKey: "economy",
    example: "/shop",
  },
  {
    name: "buy",
    usage: "/buy [nombre o #id]",
    description: "Compra un artículo de la tienda y recibe tu rol o ítem.",
    category: "Economía",
    moduleKey: "economy",
    example: "/buy Boost XP",
    options: [{ name: "articulo", description: "Nombre o ID del artículo", type: 3, required: true }],
  },
  {
    name: "inventory",
    usage: "/inventory",
    description: "Muestra tus artículos, insignias y roles adquiridos.",
    category: "Economía",
    moduleKey: "economy",
    example: "/inventory",
  },
  {
    name: "slots",
    usage: "/slots [apuesta]",
    description: "Juega a la máquina tragamonedas Aetheria (premios hasta x10).",
    category: "Economía",
    moduleKey: "economy",
    example: "/slots 250",
    options: [{ name: "apuesta", description: "Cantidad a apostar", type: 4, required: true }],
  },
  {
    name: "coinflip",
    usage: "/coinflip [cara|cruz] [apuesta]",
    description: "Lanza una moneda apostando monedas (dobla tu apuesta).",
    category: "Economía",
    moduleKey: "economy",
    example: "/coinflip cara 200",
  },

  // Niveles
  {
    name: "rank",
    usage: "/rank [@usuario]",
    description: "Muestra tu tarjeta de nivel, XP actual, barra de progreso y puesto.",
    category: "Niveles",
    moduleKey: "leveling",
    example: "/rank",
  },
  {
    name: "leaderboard",
    usage: "/leaderboard [xp|economia]",
    description: "Despliega el Top del servidor por Nivel/XP o Riqueza.",
    category: "Niveles",
    moduleKey: "leveling",
    example: "/leaderboard",
  },

  // Tickets
  {
    name: "ticket",
    usage: "/ticket [asunto]",
    description: "Abre un ticket de soporte con seguimiento y transcripción en BD.",
    category: "Tickets",
    moduleKey: "tickets",
    example: "/ticket Necesito ayuda con mis roles VIP",
    options: [{ name: "asunto", description: "Descripción breve de tu consulta", type: 3, required: false }],
  },

  // Sorteos & Encuestas
  {
    name: "giveaway",
    usage: "/giveaway [premio]",
    description: "Lanza un sorteo interactivo con botón de participación.",
    category: "Sorteos & Encuestas",
    moduleKey: "giveaways",
    example: "/giveaway Discord Nitro 1 Mes",
    options: [{ name: "premio", description: "Premio del sorteo", type: 3, required: true }],
  },
  {
    name: "poll",
    usage: "/poll [pregunta] | [opción 1] | [opción 2]",
    description: "Crea una encuesta interactiva con botones de votación en vivo.",
    category: "Sorteos & Encuestas",
    example: "/poll ¿Próximo torneo? | Valorant | Minecraft | Rocket League",
    options: [{ name: "encuesta", description: "Pregunta | Opción 1 | Opción 2", type: 3, required: true }],
  },

  // Música DJ
  {
    name: "play",
    usage: "/play [canción o artista]",
    description: "Añade una pista a la cola de música DJ del servidor.",
    category: "Música DJ",
    moduleKey: "music",
    example: "/play Daft Punk - Instant Crush",
    options: [{ name: "busqueda", description: "Nombre de canción o URL", type: 3, required: true }],
  },
  {
    name: "queue",
    usage: "/queue",
    description: "Muestra la pista actual y toda la lista de reproducción DJ.",
    category: "Música DJ",
    moduleKey: "music",
    example: "/queue",
  },
  {
    name: "skip",
    usage: "/skip",
    description: "Salta la pista actual y reproduce la siguiente de la cola.",
    category: "Música DJ",
    moduleKey: "music",
    example: "/skip",
  },
  {
    name: "nowplaying",
    usage: "/nowplaying",
    description: "Muestra detalles y barra de progreso de la canción actual.",
    category: "Música DJ",
    moduleKey: "music",
    example: "/nowplaying",
  },

  // Utilidades
  {
    name: "help",
    usage: "/help [categoría]",
    description: "Centro de ayuda interactivo con todos los módulos y comandos.",
    category: "Utilidades",
    example: "/help",
  },
  {
    name: "ping",
    usage: "/ping",
    description: "Comprueba la latencia WebSocket, API y base de datos del bot.",
    category: "Utilidades",
    example: "/ping",
  },
  {
    name: "serverinfo",
    usage: "/serverinfo",
    description: "Estadísticas detalladas del servidor, módulos y seguridad.",
    category: "Utilidades",
    example: "/serverinfo",
  },
  {
    name: "userinfo",
    usage: "/userinfo [@usuario]",
    description: "Ficha completa de un miembro: roles, nivel, economía y advertencias.",
    category: "Utilidades",
    example: "/userinfo @AdminDemo",
  },
  {
    name: "welcome",
    usage: "/welcome",
    description: "Previsualiza el mensaje de bienvenida configurado del servidor.",
    category: "Utilidades",
    moduleKey: "welcome",
    example: "/welcome",
  },
  {
    name: "roles",
    usage: "/roles",
    description: "Despliega los paneles interactivos de autoroles disponibles.",
    category: "Utilidades",
    moduleKey: "reactionRoles",
    example: "/roles",
  },

  // Diversión
  {
    name: "8ball",
    usage: "/8ball [pregunta]",
    description: "Consulta a la bola mágica cuántica de Aetheria.",
    category: "Diversión",
    example: "/8ball ¿Ganaremos el torneo este sábado?",
  },
  {
    name: "dice",
    usage: "/dice [caras]",
    description: "Lanza un dado de N caras (por defecto D20).",
    category: "Diversión",
    example: "/dice 20",
  },
  {
    name: "rps",
    usage: "/rps [piedra|papel|tijera]",
    description: "Duelo clásico contra Aetheria con recompensa en monedas.",
    category: "Diversión",
    example: "/rps piedra",
  },
];

export function buildDiscordSlashManifest(customTriggers: Array<{ trigger: string; description: string }> = []) {
  const builtIns = BOT_COMMANDS.slice(0, 35).map((cmd) => ({
    name: cmd.name.toLowerCase(),
    description: cmd.description.slice(0, 100),
    type: 1,
    options: (cmd.options ?? []).map((opt) => ({
      name: opt.name,
      description: opt.description.slice(0, 100),
      type: opt.type,
      required: Boolean(opt.required),
    })),
  }));

  const existingNames = new Set(builtIns.map((c) => c.name));
  const customs = customTriggers
    .filter((c) => /^[a-z0-9_-]{1,32}$/.test(c.trigger.toLowerCase()) && !existingNames.has(c.trigger.toLowerCase()))
    .map((c) => ({
      name: c.trigger.toLowerCase(),
      description: (c.description || "Comando personalizado de Aetheria").slice(0, 100),
      type: 1,
    }));

  return [...builtIns, ...customs];
}

export interface StandaloneBotExportInput {
  guildName: string;
  prefix: string;
  botNickname: string;
  botActivity: string;
  modulesConfig: ModulesConfig;
  automodConfig: AutomodConfig;
  economyConfig: EconomyConfig;
  levelingConfig: LevelingConfig;
  welcomeConfig: WelcomeConfig;
  customCommands: Array<{
    trigger: string;
    description: string;
    responseType: string;
    responseText: string | null;
    embedData: { title?: string; description?: string; color?: string; footer?: string } | null;
  }>;
  shopItems: Array<{ name: string; price: number; icon: string; description: string }>;
}

export function generateStandaloneDiscordJsCode(cfg: StandaloneBotExportInput): string {
  const safeJson = JSON.stringify(
    {
      guildName: cfg.guildName,
      prefix: cfg.prefix,
      botActivity: cfg.botActivity,
      modules: cfg.modulesConfig,
      automod: cfg.automodConfig,
      economy: cfg.economyConfig,
      leveling: cfg.levelingConfig,
      welcome: cfg.welcomeConfig,
      shop: cfg.shopItems,
      customCommands: cfg.customCommands.map((c) => ({
        trigger: c.trigger,
        description: c.description,
        responseType: c.responseType,
        responseText: c.responseText,
        embedData: c.embedData,
      })),
    },
    null,
    2
  );

  return `/**
 * ============================================================================
 * AETHERIA OMNI-BOT v4.0 — Runtime Standalone (discord.js v14)
 * Generado automáticamente desde tu Panel de Control para: ${cfg.guildName}
 * ============================================================================
 * Instalación rápida:
 *   1. mkdir aetheria-bot && cd aetheria-bot
 *   2. npm init -y && npm install discord.js dotenv
 *   3. Guarda este archivo como index.mjs
 *   4. Crea .env con:
 *        DISCORD_BOT_TOKEN=tu_token_aqui
 *        DISCORD_CLIENT_ID=tu_client_id_aqui
 *   5. Ejecuta: node index.mjs
 */

import "dotenv/config";
import {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionsBitField,
  REST,
  Routes,
  ActivityType,
  ChannelType,
} from "discord.js";

const CONFIG = ${safeJson};

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration,
  ],
});

// Almacenamiento en memoria (conecta PostgreSQL/Drizzle para producción persistente)
const wallets = new Map();
const xpMap = new Map();
const warnsMap = new Map();
const queue = [];

const getUserEco = (id) => {
  if (!wallets.has(id)) wallets.set(id, { wallet: CONFIG.economy.startingBalance, bank: 0, lastDaily: 0 });
  return wallets.get(id);
};

const getUserXp = (id) => {
  if (!xpMap.has(id)) xpMap.set(id, { xp: 0, level: 1 });
  return xpMap.get(id);
};

const slashCommands = [
  { name: "help", description: "Muestra todos los módulos y comandos de Aetheria" },
  { name: "ping", description: "Latencia del bot en tiempo real" },
  { name: "daily", description: "Reclama tu recompensa diaria de economía" },
  { name: "work", description: "Trabaja para ganar monedas del servidor" },
  { name: "balance", description: "Consulta tu saldo y banco" },
  { name: "shop", description: "Explora la tienda oficial del servidor" },
  { name: "rank", description: "Consulta tu nivel y XP actual" },
  { name: "warn", description: "Advierte a un usuario", options: [
    { name: "usuario", description: "Miembro objetivo", type: 6, required: true },
    { name: "motivo", description: "Motivo", type: 3, required: false },
  ]},
  { name: "timeout", description: "Silencia temporalmente a un miembro", options: [
    { name: "usuario", description: "Miembro objetivo", type: 6, required: true },
    { name: "minutos", description: "Duración en minutos", type: 4, required: true },
    { name: "motivo", description: "Motivo", type: 3, required: false },
  ]},
  { name: "ticket", description: "Abre un ticket privado de soporte", options: [
    { name: "asunto", description: "Motivo de tu consulta", type: 3, required: false },
  ]},
  { name: "giveaway", description: "Crea un sorteo interactivo", options: [
    { name: "premio", description: "Premio a sortear", type: 3, required: true },
  ]},
  ...CONFIG.customCommands.map((c) => ({
    name: c.trigger.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 32),
    description: (c.description || "Comando personalizado").slice(0, 100),
  })),
];

client.once("ready", async () => {
  console.log(\`⚡ Aetheria conectado como \${client.user.tag}\`);
  client.user.setActivity(CONFIG.botActivity, { type: ActivityType.Watching });

  if (process.env.DISCORD_CLIENT_ID && process.env.DISCORD_BOT_TOKEN) {
    const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_BOT_TOKEN);
    await rest.put(Routes.applicationCommands(process.env.DISCORD_CLIENT_ID), { body: slashCommands });
    console.log(\`✅ \${slashCommands.length} Slash Commands registrados globalmente.\`);
  }
});

// Módulo de Bienvenidas + Auto-Roles
client.on("guildMemberAdd", async (member) => {
  if (!CONFIG.modules.welcome || !CONFIG.welcome.enabled) return;
  const ch = member.guild.channels.cache.find((c) => c.name === CONFIG.welcome.channelName && c.isTextBased());
  if (!ch) return;
  const desc = CONFIG.welcome.message
    .replaceAll("{user}", \`<@\${member.id}>\`)
    .replaceAll("{server}", member.guild.name)
    .replaceAll("{memberCount}", String(member.guild.memberCount));
  const embed = new EmbedBuilder()
    .setColor(CONFIG.welcome.cardAccentColor || "#5865F2")
    .setTitle(CONFIG.welcome.title.replaceAll("{server}", member.guild.name))
    .setDescription(desc)
    .setThumbnail(member.user.displayAvatarURL())
    .setTimestamp();
  await ch.send({ embeds: [embed] });
});

// Escudo AutoMod + Sistema de XP por Mensaje
client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.guild) return;

  // 1. AutoMod
  if (CONFIG.modules.automod) {
    const lower = message.content.toLowerCase();
    const hitWord = CONFIG.automod.bannedWords.find((w) => w && lower.includes(w.toLowerCase()));
    const hasInvite = CONFIG.automod.antiInvites && /(discord\\.gg|discord\\.com\\/invite)/i.test(message.content);
    const hasLink = CONFIG.automod.antiLinks && /https?:\\/\\//i.test(message.content);

    if (hitWord || hasInvite || hasLink) {
      await message.delete().catch(() => {});
      const warns = (warnsMap.get(message.author.id) || 0) + 1;
      warnsMap.set(message.author.id, warns);
      const reason = hitWord ? \`Palabra prohibida: \${hitWord}\` : hasInvite ? "Invitación externa no autorizada" : "Enlace bloqueado por AutoMod";
      await message.channel.send({
        embeds: [
          new EmbedBuilder()
            .setColor("#DA373C")
            .setTitle("🛡️ Aetheria AutoMod — Acción Automática")
            .setDescription(\`<@\${message.author.id}>, tu mensaje fue eliminado.\\n**Motivo:** \${reason}\\n**Advertencias:** \${warns}/\${CONFIG.automod.warnThresholdMute}\`),
        ],
      });
      if (warns >= CONFIG.automod.warnThresholdMute && message.member?.moderatable) {
        await message.member.timeout(CONFIG.automod.muteDurationMin * 60 * 1000, "Umbral AutoMod alcanzado").catch(() => {});
      }
      return;
    }
  }

  // 2. XP & Niveles
  if (CONFIG.modules.leveling) {
    const prog = getUserXp(message.author.id);
    const gain = Math.floor(Math.random() * (CONFIG.leveling.xpPerMessageMax - CONFIG.leveling.xpPerMessageMin + 1)) + CONFIG.leveling.xpPerMessageMin;
    prog.xp += gain;
    const needed = 100 * prog.level * prog.level;
    if (prog.xp >= needed) {
      prog.level += 1;
      const msg = CONFIG.leveling.levelUpMessage
        .replaceAll("{user}", \`<@\${message.author.id}>\`)
        .replaceAll("{level}", String(prog.level))
        .replaceAll("{server}", message.guild.name);
      await message.channel.send(msg).catch(() => {});
    }
  }
});

// Ejecución de Slash Commands
client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  const { commandName } = interaction;

  if (commandName === "ping") {
    return interaction.reply(\`⚡ Pong! Latencia WebSocket: **\${client.ws.ping}ms**\`);
  }

  if (commandName === "help") {
    const embed = new EmbedBuilder()
      .setColor("#5865F2")
      .setTitle("⚡ Aetheria Omni-Bot — Comandos Disponibles")
      .setDescription("Moderación, AutoMod, Economía, Niveles, Tickets, Sorteos y Comandos Personalizados.")
      .addFields(
        { name: "🛡️ Moderación", value: "\`/warn\`, \`/timeout\`", inline: true },
        { name: "💎 Economía", value: "\`/daily\`, \`/work\`, \`/balance\`, \`/shop\`", inline: true },
        { name: "🎫 Utilidades", value: "\`/rank\`, \`/ticket\`, \`/giveaway\`", inline: true }
      );
    return interaction.reply({ embeds: [embed] });
  }

  if (commandName === "daily") {
    const eco = getUserEco(interaction.user.id);
    eco.wallet += CONFIG.economy.dailyAmount;
    return interaction.reply(\`✨ Has reclamado **\${CONFIG.economy.dailyAmount} \${CONFIG.economy.currencySymbol} \${CONFIG.economy.currencyName}**. Nuevo saldo: **\${eco.wallet}**.\`);
  }

  if (commandName === "work") {
    const eco = getUserEco(interaction.user.id);
    const earned = Math.floor(Math.random() * (CONFIG.economy.workMax - CONFIG.economy.workMin + 1)) + CONFIG.economy.workMin;
    eco.wallet += earned;
    return interaction.reply(\`💼 Completaste tu jornada y ganaste **\${earned} \${CONFIG.economy.currencySymbol}**.\`);
  }

  if (commandName === "balance") {
    const eco = getUserEco(interaction.user.id);
    return interaction.reply(\`💰 Billetera: **\${eco.wallet} \${CONFIG.economy.currencySymbol}** | Banco: **\${eco.bank} \${CONFIG.economy.currencySymbol}**\`);
  }

  if (commandName === "shop") {
    const list = CONFIG.shop.map((item, i) => \`**#\${i + 1} \${item.icon} \${item.name}** — \${item.price} \${CONFIG.economy.currencySymbol}\\n\${item.description}\`).join("\\n\\n");
    return interaction.reply({ embeds: [new EmbedBuilder().setColor("#00D2FF").setTitle("🛒 Tienda del Servidor").setDescription(list || "Sin artículos")] });
  }

  if (commandName === "rank") {
    const prog = getUserXp(interaction.user.id);
    return interaction.reply(\`🏆 **\${interaction.user.username}** — Nivel **\${prog.level}** (\${prog.xp} XP)\`);
  }

  if (commandName === "ticket") {
    const subject = interaction.options.getString("asunto") || "Consulta General";
    const channel = await interaction.guild.channels.create({
      name: \`ticket-\${interaction.user.username.toLowerCase().slice(0, 12)}\`,
      type: ChannelType.GuildText,
      permissionOverwrites: [
        { id: interaction.guild.id, deny: [PermissionsBitField.Flags.ViewChannel] },
        { id: interaction.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] },
      ],
    });
    await channel.send(\`🎫 Ticket creado por <@\${interaction.user.id}> — Asunto: **\${subject}**\`);
    return interaction.reply({ content: \`✅ Ticket abierto en <#\${channel.id}>\`, ephemeral: true });
  }

  // Comandos personalizados sincronizados del panel
  const custom = CONFIG.customCommands.find((c) => c.trigger.toLowerCase() === commandName);
  if (custom) {
    if (custom.responseType === "embed" && custom.embedData) {
      const emb = new EmbedBuilder()
        .setColor(custom.embedData.color || "#5865F2")
        .setTitle(custom.embedData.title || custom.trigger)
        .setDescription((custom.embedData.description || "").replaceAll("{user}", \`<@\${interaction.user.id}>\`).replaceAll("{server}", interaction.guild.name));
      return interaction.reply({ embeds: [emb] });
    }
    return interaction.reply((custom.responseText || "OK").replaceAll("{user}", \`<@\${interaction.user.id}>\`));
  }
});

client.login(process.env.DISCORD_BOT_TOKEN);
`;
}
