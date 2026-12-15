// =========================================================================
// AETHERIA OMNI-BOT — un solo archivo (discord.js v14) — listo para Render
// =========================================================================
// Variables de entorno (se configuran en Render > Environment, NO en el código):
//   DISCORD_BOT_TOKEN   (obligatoria) token del bot
//   DISCORD_CLIENT_ID   (obligatoria) Application ID del bot
//   DISCORD_GUILD_ID    (opcional)    si la pones, los comandos se registran
//                                     solo en ese servidor y aparecen al instante
//   PORT                (la pone Render automáticamente)
// =========================================================================

const http = require('node:http');
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionsBitField,
  PermissionFlagsBits,
  MessageFlags,
  REST,
  Routes,
  ActivityType,
  ChannelType,
} = require('discord.js');

// -------------------------------------------------------------------------
// 1. CONFIGURACIÓN (edítala a tu gusto)
// -------------------------------------------------------------------------
const CONFIG = {
  botActivity: '/help | Aetheria Omni-Bot',
  modules: { welcome: true, automod: true, leveling: true },
  welcome: {
    enabled: true,
    channelName: 'bienvenida', // nombre del canal donde se da la bienvenida
    title: '¡Bienvenido a {server}!',
    message: 'Hola {user}, ahora somos {memberCount} miembros. ¡Disfruta tu estancia!',
    cardAccentColor: '#5865F2',
  },
  automod: {
    bannedWords: [], // ej: ['palabra1', 'palabra2']
    antiInvites: true,
    antiLinks: false,
    warnThresholdMute: 3, // advertencias antes de silenciar
    muteDurationMin: 10,
  },
  economy: {
    startingBalance: 500,
    dailyAmount: 200,
    workMin: 50,
    workMax: 150,
    currencySymbol: '🪙',
    currencyName: 'monedas',
  },
  leveling: {
    xpPerMessageMin: 5,
    xpPerMessageMax: 15,
    levelUpMessage: '🎉 {user} subió al nivel **{level}** en {server}!',
  },
  shop: [
    { name: 'Rol VIP', price: 1000, icon: '👑', description: 'Distintivo especial en el servidor.' },
    { name: 'Color personalizado', price: 500, icon: '🎨', description: 'Elige el color de tu nombre.' },
  ],
  customCommands: [
    { trigger: 'saludo', description: 'Saluda al usuario', responseType: 'text', responseText: '¡Hola {user}! 👋', embedData: null },
  ],
};

// -------------------------------------------------------------------------
// 2. CLIENTE (activa Server Members Intent y Message Content Intent en el
//    Developer Portal > Bot > Privileged Gateway Intents)
// -------------------------------------------------------------------------
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

// Almacenamiento en memoria. OJO: se reinicia cada vez que Render reinicia el
// servicio. Para datos permanentes habría que conectar una base de datos.
const wallets = new Map();
const xpMap = new Map();
const warnsMap = new Map();

const getUserEco = (id) => {
  if (!wallets.has(id)) wallets.set(id, { wallet: CONFIG.economy.startingBalance, bank: 0, lastDaily: 0 });
  return wallets.get(id);
};
const getUserXp = (id) => {
  if (!xpMap.has(id)) xpMap.set(id, { xp: 0, level: 1 });
  return xpMap.get(id);
};
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

// -------------------------------------------------------------------------
// 3. DEFINICIÓN DE SLASH COMMANDS
// -------------------------------------------------------------------------
const slashCommands = [
  { name: 'help', description: 'Muestra los comandos de Aetheria' },
  { name: 'ping', description: 'Latencia del bot' },
  { name: 'daily', description: 'Reclama tu recompensa diaria (cada 24 h)' },
  { name: 'work', description: 'Trabaja para ganar monedas' },
  { name: 'balance', description: 'Consulta tu saldo' },
  { name: 'shop', description: 'Explora la tienda del servidor' },
  { name: 'rank', description: 'Consulta tu nivel y XP' },
  {
    name: 'warn',
    description: 'Advierte a un usuario',
    default_member_permissions: PermissionFlagsBits.ModerateMembers.toString(),
    options: [
      { name: 'usuario', description: 'Miembro objetivo', type: 6, required: true },
      { name: 'motivo', description: 'Motivo', type: 3, required: false },
    ],
  },
  {
    name: 'timeout',
    description: 'Silencia temporalmente a un miembro',
    default_member_permissions: PermissionFlagsBits.ModerateMembers.toString(),
    options: [
      { name: 'usuario', description: 'Miembro objetivo', type: 6, required: true },
      { name: 'minutos', description: 'Duración en minutos (1 a 40320)', type: 4, required: true, min_value: 1, max_value: 40320 },
      { name: 'motivo', description: 'Motivo', type: 3, required: false },
    ],
  },
  {
    name: 'ticket',
    description: 'Abre un ticket privado de soporte',
    options: [{ name: 'asunto', description: 'Motivo de tu consulta', type: 3, required: false }],
  },
  {
    name: 'giveaway',
    description: 'Crea un sorteo con botón de participación',
    default_member_permissions: PermissionFlagsBits.ManageGuild.toString(),
    options: [
      { name: 'premio', description: 'Premio a sortear', type: 3, required: true },
      { name: 'minutos', description: 'Duración en minutos (por defecto 1)', type: 4, required: false, min_value: 1, max_value: 1440 },
    ],
  },
  ...CONFIG.customCommands.map((c) => ({
    name: c.trigger.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32),
    description: (c.description || 'Comando personalizado').slice(0, 100),
  })),
];

// -------------------------------------------------------------------------
// 4. EVENTOS
// -------------------------------------------------------------------------
client.once('ready', async () => {
  console.log(`⚡ Aetheria conectado como ${client.user.tag}`);
  client.user.setActivity(CONFIG.botActivity, { type: ActivityType.Watching });

  const clientId = process.env.DISCORD_CLIENT_ID;
  if (!clientId) {
    console.warn('⚠️ Falta DISCORD_CLIENT_ID: no se registraron los slash commands.');
    return;
  }
  try {
    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_BOT_TOKEN);
    const guildId = process.env.DISCORD_GUILD_ID;
    const route = guildId
      ? Routes.applicationGuildCommands(clientId, guildId)
      : Routes.applicationCommands(clientId);
    await rest.put(route, { body: slashCommands });
    console.log(`✅ ${slashCommands.length} slash commands registrados ${guildId ? 'en el servidor' : 'globalmente'}.`);
  } catch (err) {
    console.error('❌ Error registrando slash commands:', err);
  }
});

// Bienvenida
client.on('guildMemberAdd', async (member) => {
  if (!CONFIG.modules.welcome || !CONFIG.welcome.enabled) return;
  const ch = member.guild.channels.cache.find((c) => c.name === CONFIG.welcome.channelName && c.isTextBased());
  if (!ch) return;
  const desc = CONFIG.welcome.message
    .replaceAll('{user}', `<@${member.id}>`)
    .replaceAll('{server}', member.guild.name)
    .replaceAll('{memberCount}', String(member.guild.memberCount));
  const embed = new EmbedBuilder()
    .setColor(CONFIG.welcome.cardAccentColor)
    .setTitle(CONFIG.welcome.title.replaceAll('{server}', member.guild.name))
    .setDescription(desc)
    .setThumbnail(member.user.displayAvatarURL())
    .setTimestamp();
  await ch.send({ embeds: [embed] }).catch(() => {});
});

// AutoMod + XP por mensaje
client.on('messageCreate', async (message) => {
  if (message.author.bot || !message.guild) return;

  if (CONFIG.modules.automod) {
    const lower = message.content.toLowerCase();
    const hitWord = CONFIG.automod.bannedWords.find((w) => w && lower.includes(w.toLowerCase()));
    const hasInvite = CONFIG.automod.antiInvites && /(discord\.gg|discord\.com\/invite)/i.test(message.content);
    const hasLink = CONFIG.automod.antiLinks && /https?:\/\//i.test(message.content);

    if (hitWord || hasInvite || hasLink) {
      await message.delete().catch(() => {});
      const warns = (warnsMap.get(message.author.id) || 0) + 1;
      warnsMap.set(message.author.id, warns);
      const reason = hitWord
        ? `Palabra prohibida: ${hitWord}`
        : hasInvite
          ? 'Invitación externa no autorizada'
          : 'Enlace bloqueado por AutoMod';
      await message.channel
        .send({
          embeds: [
            new EmbedBuilder()
              .setColor('#DA373C')
              .setTitle('🛡️ AutoMod — Acción automática')
              .setDescription(`<@${message.author.id}>, tu mensaje fue eliminado.\n**Motivo:** ${reason}\n**Advertencias:** ${warns}/${CONFIG.automod.warnThresholdMute}`),
          ],
        })
        .catch(() => {});
      if (warns >= CONFIG.automod.warnThresholdMute && message.member?.moderatable) {
        await message.member.timeout(CONFIG.automod.muteDurationMin * 60 * 1000, 'Umbral AutoMod alcanzado').catch(() => {});
      }
      return;
    }
  }

  if (CONFIG.modules.leveling) {
    const prog = getUserXp(message.author.id);
    prog.xp += rand(CONFIG.leveling.xpPerMessageMin, CONFIG.leveling.xpPerMessageMax);
    if (prog.xp >= 100 * prog.level * prog.level) {
      prog.level += 1;
      const msg = CONFIG.leveling.levelUpMessage
        .replaceAll('{user}', `<@${message.author.id}>`)
        .replaceAll('{level}', String(prog.level))
        .replaceAll('{server}', message.guild.name);
      await message.channel.send(msg).catch(() => {});
    }
  }
});

// Slash commands
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  const { commandName } = interaction;

  try {
    if (commandName === 'ping') {
      return interaction.reply(`⚡ Pong! Latencia WebSocket: **${client.ws.ping}ms**`);
    }

    if (commandName === 'help') {
      const embed = new EmbedBuilder()
        .setColor('#5865F2')
        .setTitle('⚡ Aetheria Omni-Bot — Comandos')
        .addFields(
          { name: '🛡️ Moderación', value: '`/warn`, `/timeout`', inline: true },
          { name: '💎 Economía', value: '`/daily`, `/work`, `/balance`, `/shop`', inline: true },
          { name: '🎫 Utilidades', value: '`/rank`, `/ticket`, `/giveaway`', inline: true },
        );
      return interaction.reply({ embeds: [embed] });
    }

    if (commandName === 'daily') {
      const eco = getUserEco(interaction.user.id);
      const restante = eco.lastDaily + 24 * 60 * 60 * 1000 - Date.now();
      if (restante > 0) {
        const horas = Math.ceil(restante / 3600000);
        return interaction.reply({ content: `⏳ Ya reclamaste tu recompensa. Vuelve en ~${horas} h.`, flags: MessageFlags.Ephemeral });
      }
      eco.lastDaily = Date.now();
      eco.wallet += CONFIG.economy.dailyAmount;
      return interaction.reply(`✨ Reclamaste **${CONFIG.economy.dailyAmount} ${CONFIG.economy.currencySymbol} ${CONFIG.economy.currencyName}**. Nuevo saldo: **${eco.wallet}**.`);
    }

    if (commandName === 'work') {
      const eco = getUserEco(interaction.user.id);
      const earned = rand(CONFIG.economy.workMin, CONFIG.economy.workMax);
      eco.wallet += earned;
      return interaction.reply(`💼 Completaste tu jornada y ganaste **${earned} ${CONFIG.economy.currencySymbol}**.`);
    }

    if (commandName === 'balance') {
      const eco = getUserEco(interaction.user.id);
      return interaction.reply(`💰 Billetera: **${eco.wallet} ${CONFIG.economy.currencySymbol}** | Banco: **${eco.bank} ${CONFIG.economy.currencySymbol}**`);
    }

    if (commandName === 'shop') {
      const list = CONFIG.shop
        .map((item, i) => `**#${i + 1} ${item.icon} ${item.name}** — ${item.price} ${CONFIG.economy.currencySymbol}\n${item.description}`)
        .join('\n\n');
      return interaction.reply({ embeds: [new EmbedBuilder().setColor('#00D2FF').setTitle('🛒 Tienda del servidor').setDescription(list || 'Sin artículos')] });
    }

    if (commandName === 'rank') {
      const prog = getUserXp(interaction.user.id);
      return interaction.reply(`🏆 **${interaction.user.username}** — Nivel **${prog.level}** (${prog.xp} XP)`);
    }

    if (commandName === 'warn') {
      const target = interaction.options.getUser('usuario');
      const motivo = interaction.options.getString('motivo') || 'Sin motivo';
      const warns = (warnsMap.get(target.id) || 0) + 1;
      warnsMap.set(target.id, warns);
      return interaction.reply(`⚠️ <@${target.id}> fue advertido (${warns} advertencia/s).\n**Motivo:** ${motivo}`);
    }

    if (commandName === 'timeout') {
      const member = interaction.options.getMember('usuario');
      const minutos = interaction.options.getInteger('minutos');
      const motivo = interaction.options.getString('motivo') || 'Sin motivo';
      if (!member) return interaction.reply({ content: '❌ Ese usuario no está en el servidor.', flags: MessageFlags.Ephemeral });
      if (!member.moderatable) {
        return interaction.reply({ content: '❌ No puedo silenciar a ese miembro (rol superior al mío o sin permisos).', flags: MessageFlags.Ephemeral });
      }
      await member.timeout(minutos * 60 * 1000, motivo);
      return interaction.reply(`🔇 <@${member.id}> fue silenciado **${minutos} min**.\n**Motivo:** ${motivo}`);
    }

    if (commandName === 'ticket') {
      const subject = interaction.options.getString('asunto') || 'Consulta general';
      const channel = await interaction.guild.channels.create({
        name: `ticket-${interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'usuario'}`,
        type: ChannelType.GuildText,
        permissionOverwrites: [
          { id: interaction.guild.id, deny: [PermissionsBitField.Flags.ViewChannel] },
          { id: interaction.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] },
          { id: client.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] },
        ],
      });
      await channel.send(`🎫 Ticket creado por <@${interaction.user.id}> — Asunto: **${subject}**`);
      return interaction.reply({ content: `✅ Ticket abierto en <#${channel.id}>`, flags: MessageFlags.Ephemeral });
    }

    if (commandName === 'giveaway') {
      const premio = interaction.options.getString('premio');
      const minutos = interaction.options.getInteger('minutos') || 1;
      const participantes = new Set();
      const boton = new ButtonBuilder().setCustomId('giveaway_join').setLabel('🎉 Participar').setStyle(ButtonStyle.Success);
      const fila = new ActionRowBuilder().addComponents(boton);

      const msg = await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setColor('#F1C40F')
            .setTitle('🎁 ¡Sorteo!')
            .setDescription(`**Premio:** ${premio}\nTermina en **${minutos} min**. ¡Pulsa el botón para participar!`),
        ],
        components: [fila],
        fetchReply: true,
      });

      const collector = msg.createMessageComponentCollector({ time: minutos * 60 * 1000 });
      collector.on('collect', async (i) => {
        participantes.add(i.user.id);
        await i.reply({ content: '✅ ¡Estás participando!', flags: MessageFlags.Ephemeral });
      });
      collector.on('end', async () => {
        const lista = [...participantes];
        const ganador = lista.length ? lista[Math.floor(Math.random() * lista.length)] : null;
        await msg.edit({ components: [] }).catch(() => {});
        await interaction.channel
          .send(ganador ? `🎉 ¡Felicidades <@${ganador}>! Ganaste **${premio}**.` : `😕 Nadie participó en el sorteo de **${premio}**.`)
          .catch(() => {});
      });
      return;
    }

    // Comandos personalizados
    const custom = CONFIG.customCommands.find((c) => c.trigger.toLowerCase() === commandName);
    if (custom) {
      if (custom.responseType === 'embed' && custom.embedData) {
        const emb = new EmbedBuilder()
          .setColor(custom.embedData.color || '#5865F2')
          .setTitle(custom.embedData.title || custom.trigger)
          .setDescription((custom.embedData.description || '').replaceAll('{user}', `<@${interaction.user.id}>`).replaceAll('{server}', interaction.guild.name));
        return interaction.reply({ embeds: [emb] });
      }
      return interaction.reply((custom.responseText || 'OK').replaceAll('{user}', `<@${interaction.user.id}>`));
    }
  } catch (error) {
    console.error(`❌ Error en /${commandName}:`, error);
    const payload = { content: '⚠️ Hubo un error al ejecutar este comando.', flags: MessageFlags.Ephemeral };
    if (interaction.replied || interaction.deferred) await interaction.followUp(payload).catch(() => {});
    else await interaction.reply(payload).catch(() => {});
  }
});

process.on('unhandledRejection', (error) => console.error('❌ unhandledRejection:', error));

// -------------------------------------------------------------------------
// 5. SERVIDOR HTTP MÍNIMO (Render exige que un "Web Service" escuche un puerto)
// -------------------------------------------------------------------------
http
  .createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Aetheria bot en línea');
  })
  .listen(process.env.PORT || 3000, () => console.log(`🌐 Servidor HTTP activo en el puerto ${process.env.PORT || 3000}`));

// -------------------------------------------------------------------------
// 6. ARRANQUE
// -------------------------------------------------------------------------
if (!process.env.DISCORD_BOT_TOKEN) {
  console.error('❌ Falta la variable de entorno DISCORD_BOT_TOKEN.');
  process.exit(1);
}
client.login(process.env.DISCORD_BOT_TOKEN);