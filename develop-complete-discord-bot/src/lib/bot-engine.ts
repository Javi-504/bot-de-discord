import { db } from "@/db";
import {
  guilds,
  guildMembers,
  modCases,
  shopItems,
  customCommands,
  tickets,
  giveaways,
  reactionRolePanels,
  musicQueue,
  simMessages,
  auditLogs,
  type DiscordEmbedData,
  type EmbedButton,
} from "@/db/schema";
import { and, asc, desc, eq } from "drizzle-orm";
import { BOT_COMMANDS } from "./bot-catalog";

export interface BotExecutionResult {
  blockedByAutomod?: boolean;
  userMessage?: typeof simMessages.$inferSelect;
  botMessages: Array<typeof simMessages.$inferSelect>;
  systemNotice?: string;
}

export function xpRequiredForLevel(level: number): number {
  return Math.max(100, Math.round(120 * Math.pow(level, 1.65)));
}

export function interpolateVariables(
  text: string,
  ctx: {
    user: string;
    server: string;
    memberCount: number;
    level: number;
    balance: string;
    bank: string;
  }
): string {
  return text
    .replaceAll("{user}", `@${ctx.user}`)
    .replaceAll("{server}", ctx.server)
    .replaceAll("{memberCount}", String(ctx.memberCount))
    .replaceAll("{level}", String(ctx.level))
    .replaceAll("{balance}", ctx.balance)
    .replaceAll("{bank}", ctx.bank);
}

async function getOrCreateActor(guildId: string, username: string) {
  const existing = await db
    .select()
    .from(guildMembers)
    .where(and(eq(guildMembers.guildId, guildId), eq(guildMembers.username, username)))
    .limit(1);

  if (existing[0]) return existing[0];

  const [created] = await db
    .insert(guildMembers)
    .values({
      guildId,
      discordUserId: `900${Date.now().toString().slice(-12)}`,
      username,
      displayName: username,
      avatarColor: "#5865F2",
      roleName: "Miembro",
      roleColor: "#94A3B8",
      roles: ["Miembro"],
      status: "online",
      xp: 0,
      level: 1,
      wallet: 500,
      bank: 0,
    })
    .returning();

  return created;
}

async function findTargetMember(guildId: string, rawToken: string | undefined) {
  if (!rawToken) return null;
  const clean = rawToken.replace(/^@/, "").trim().toLowerCase();
  const members = await db
    .select()
    .from(guildMembers)
    .where(eq(guildMembers.guildId, guildId));

  return (
    members.find(
      (m) =>
        m.username.toLowerCase() === clean ||
        m.displayName.toLowerCase().includes(clean)
    ) ?? null
  );
}

async function nextModCaseNumber(guildId: string): Promise<number> {
  const latest = await db
    .select({ caseNumber: modCases.caseNumber })
    .from(modCases)
    .where(eq(modCases.guildId, guildId))
    .orderBy(desc(modCases.caseNumber))
    .limit(1);
  return (latest[0]?.caseNumber ?? 100) + 1;
}

async function addBotReply(
  guildId: string,
  channelName: string,
  botNickname: string,
  payload: {
    content?: string;
    embed?: DiscordEmbedData | null;
    components?: EmbedButton[];
  }
) {
  const [inserted] = await db
    .insert(simMessages)
    .values({
      guildId,
      channelName,
      authorUsername: botNickname || "Aetheria",
      authorRoleColor: "#5865F2",
      isBot: true,
      content: payload.content ?? "",
      embed: payload.embed ?? null,
      components: payload.components ?? [],
      reactions: [],
    })
    .returning();
  return inserted;
}

async function logAudit(
  guildId: string,
  category: string,
  action: string,
  actor: string,
  details: string,
  severity: "info" | "success" | "warning" | "danger" = "info"
) {
  await db.insert(auditLogs).values({
    guildId,
    category,
    action,
    actor,
    details,
    severity,
  });
}

export async function processSimulatorMessage(params: {
  guildId: string;
  channelName: string;
  authorUsername: string;
  rawInput: string;
}): Promise<BotExecutionResult> {
  const { guildId, channelName, authorUsername } = params;
  const input = params.rawInput.trim();

  const [guild] = await db.select().from(guilds).where(eq(guilds.id, guildId)).limit(1);
  if (!guild) {
    throw new Error("Servidor no encontrado");
  }

  const actor = await getOrCreateActor(guildId, authorUsername);
  const botMessages: Array<typeof simMessages.$inferSelect> = [];
  const sym = guild.economyConfig.currencySymbol || "✦";
  const curName = guild.economyConfig.currencyName || "AetherCoins";

  const isSlash = input.startsWith("/");
  const isPrefix = guild.prefix && input.startsWith(guild.prefix);

  // 1. AUTOMOD SHIELD (runs on non-command messages if enabled)
  if (!isSlash && !isPrefix && guild.modulesConfig.automod) {
    const am = guild.automodConfig;
    const lower = input.toLowerCase();
    let violation: string | null = null;

    const hitWord = am.bannedWords.find((w) => w.trim() && lower.includes(w.trim().toLowerCase()));
    if (hitWord) {
      violation = `Palabra bloqueada detectada ("${hitWord}")`;
    } else if (am.antiInvites && /(discord\.gg\/|discord\.com\/invite\/)/i.test(input)) {
      violation = "Enlace de invitación externa no permitido";
    } else if (am.antiLinks && /https?:\/\/[^\s]+/i.test(input)) {
      violation = "URL externa bloqueada por política Anti-Links";
    } else if (am.antiCaps && input.length >= 12) {
      const letters = input.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ]/g, "");
      const upper = letters.replace(/[^A-ZÁÉÍÓÚÑ]/g, "");
      if (letters.length >= 10 && upper.length / letters.length >= 0.75) {
        violation = "Exceso de mayúsculas (Anti-Caps > 75%)";
      }
    } else if (am.maxMentions > 0) {
      const mentions = (input.match(/@[a-zA-Z0-9_]+/g) ?? []).length;
      if (mentions > am.maxMentions) {
        violation = `Menciones masivas (${mentions} > máximo ${am.maxMentions})`;
      }
    }

    if (violation) {
      const caseNum = await nextModCaseNumber(guildId);
      const newWarns = actor.warningsCount + 1;
      let autoAction = "Mensaje eliminado + Advertencia";
      let isMuted = actor.isMuted;
      let isBanned = actor.isBanned;

      if (newWarns >= am.warnThresholdBan) {
        isBanned = true;
        autoAction = `Auto-BAN alcanzado (${newWarns}/${am.warnThresholdBan} warns)`;
      } else if (newWarns >= am.warnThresholdMute) {
        isMuted = true;
        autoAction = `Auto-Timeout ${am.muteDurationMin}m (${newWarns}/${am.warnThresholdMute} warns)`;
      }

      await db
        .update(guildMembers)
        .set({ warningsCount: newWarns, isMuted, isBanned })
        .where(eq(guildMembers.id, actor.id));

      await db.insert(modCases).values({
        guildId,
        caseNumber: caseNum,
        action: "AUTOMOD",
        targetUserId: actor.discordUserId,
        targetUsername: actor.username,
        moderatorUsername: `${guild.botNickname} AutoMod`,
        reason: violation,
        duration: isMuted ? `${am.muteDurationMin}m` : null,
        automated: true,
        active: true,
      });

      await logAudit(
        guildId,
        "AUTOMOD",
        `Bloqueo automático (Caso #${caseNum})`,
        `${guild.botNickname} AutoMod`,
        `${actor.username} en #${channelName}: ${violation}`,
        "warning"
      );

      const reply = await addBotReply(guildId, channelName, guild.botNickname, {
        embed: {
          title: `🛡️ Escudo AutoMod Activado — Caso #${caseNum}`,
          description: `El mensaje de **@${actor.username}** en **#${channelName}** fue interceptado y eliminado automáticamente.`,
          color: "#DA373C",
          footer: "Aetheria Shield • Protección en tiempo real",
          timestamp: true,
          fields: [
            { name: "Motivo", value: violation, inline: false },
            { name: "Acción", value: autoAction, inline: true },
            { name: "Advertencias", value: `${newWarns} / ${am.warnThresholdMute} (Mute)`, inline: true },
          ],
        },
      });

      return {
        blockedByAutomod: true,
        botMessages: [reply],
        systemNotice: `AutoMod bloqueó el mensaje (Caso #${caseNum})`,
      };
    }
  }

  // Persist the user's message in simulator feed
  const [userMessage] = await db
    .insert(simMessages)
    .values({
      guildId,
      channelName,
      authorUsername: actor.username,
      authorRoleColor: actor.roleColor,
      isBot: false,
      content: input,
      embed: null,
      components: [],
      reactions: [],
    })
    .returning();

  // 2. NORMAL CHAT -> Award XP & Leveling
  if (!isSlash && !isPrefix) {
    if (guild.modulesConfig.leveling) {
      const minXp = guild.levelingConfig.xpPerMessageMin;
      const maxXp = Math.max(minXp, guild.levelingConfig.xpPerMessageMax);
      const gain = Math.floor(Math.random() * (maxXp - minXp + 1)) + minXp;
      const nextXp = actor.xp + gain;
      let nextLevel = actor.level;
      let leveledUp = false;
      const updatedRoles = [...actor.roles];
      let unlockedRole: string | null = null;

      while (nextXp >= xpRequiredForLevel(nextLevel + 1)) {
        nextLevel += 1;
        leveledUp = true;
        const reward = guild.levelingConfig.roleRewards.find((r) => r.level === nextLevel);
        if (reward && !updatedRoles.includes(reward.roleName)) {
          updatedRoles.push(reward.roleName);
          unlockedRole = reward.roleName;
        }
      }

      await db
        .update(guildMembers)
        .set({
          xp: nextXp,
          level: nextLevel,
          messagesCount: actor.messagesCount + 1,
          roles: updatedRoles,
        })
        .where(eq(guildMembers.id, actor.id));

      if (leveledUp) {
        const msg = interpolateVariables(guild.levelingConfig.levelUpMessage, {
          user: actor.username,
          server: guild.name,
          memberCount: guild.memberCount,
          level: nextLevel,
          balance: `${actor.wallet.toLocaleString()} ${sym}`,
          bank: `${actor.bank.toLocaleString()} ${sym}`,
        });

        await logAudit(
          guildId,
          "LEVELING",
          `Subida a Nivel ${nextLevel}`,
          actor.username,
          unlockedRole
            ? `${actor.username} alcanzó Nivel ${nextLevel} y desbloqueó el rol ${unlockedRole}`
            : `${actor.username} alcanzó Nivel ${nextLevel} (${nextXp} XP)`,
          "success"
        );

        const lvlReply = await addBotReply(guildId, channelName, guild.botNickname, {
          embed: {
            title: `⬆️ ¡Subida de Nivel! — Nivel ${nextLevel}`,
            description: unlockedRole ? `${msg}\n🎖️ Nuevo rol otorgado: **${unlockedRole}**` : msg,
            color: "#23A55A",
            footer: `XP Total: ${nextXp.toLocaleString()} XP`,
            timestamp: true,
          },
        });
        botMessages.push(lvlReply);
      }
    }
    return { userMessage, botMessages };
  }

  // 3. COMMAND DISPATCHER
  const withoutPrefix = isSlash ? input.slice(1) : input.slice(guild.prefix.length);
  const parts = withoutPrefix.trim().split(/\s+/);
  const cmd = (parts[0] ?? "").toLowerCase();
  const args = parts.slice(1);
  const restText = args.join(" ");

  const sendEmbed = async (embed: DiscordEmbedData, components: EmbedButton[] = [], content = "") => {
    const m = await addBotReply(guildId, channelName, guild.botNickname, { content, embed, components });
    botMessages.push(m);
  };

  const requireModule = async (key: keyof typeof guild.modulesConfig, label: string): Promise<boolean> => {
    if (!guild.modulesConfig[key]) {
      await sendEmbed({
        title: `⛔ Módulo desactivado: ${label}`,
        description: `Activa el módulo **${label}** desde el Panel de Control para usar \`/${cmd}\`.`,
        color: "#F0B232",
      });
      return false;
    }
    return true;
  };

  // Check Custom Commands first!
  if (guild.modulesConfig.customCommands) {
    const [custom] = await db
      .select()
      .from(customCommands)
      .where(
        and(
          eq(customCommands.guildId, guildId),
          eq(customCommands.trigger, cmd),
          eq(customCommands.enabled, true)
        )
      )
      .limit(1);

    if (custom) {
      await db
        .update(customCommands)
        .set({ usesCount: custom.usesCount + 1 })
        .where(eq(customCommands.id, custom.id));

      const ctxVars = {
        user: actor.username,
        server: guild.name,
        memberCount: guild.memberCount,
        level: actor.level,
        balance: `${actor.wallet.toLocaleString()} ${sym}`,
        bank: `${actor.bank.toLocaleString()} ${sym}`,
      };

      if (custom.responseType === "embed" && custom.embedData) {
        const emb: DiscordEmbedData = {
          ...custom.embedData,
          title: custom.embedData.title ? interpolateVariables(custom.embedData.title, ctxVars) : undefined,
          description: custom.embedData.description
            ? interpolateVariables(custom.embedData.description, ctxVars)
            : undefined,
          fields: (custom.embedData.fields ?? []).map((f) => ({
            ...f,
            name: interpolateVariables(f.name, ctxVars),
            value: interpolateVariables(f.value, ctxVars),
          })),
        };
        await sendEmbed(emb, custom.buttons ?? []);
      } else {
        const m = await addBotReply(guildId, channelName, guild.botNickname, {
          content: interpolateVariables(custom.responseText || "Comando ejecutado.", ctxVars),
          components: custom.buttons ?? [],
        });
        botMessages.push(m);
      }

      await logAudit(guildId, "COMMAND", `Comando personalizado /${cmd}`, actor.username, `Ejecutado en #${channelName}`, "info");
      return { userMessage, botMessages };
    }
  }

  // Built-in commands
  switch (cmd) {
    case "help": {
      const catFilter = restText.toLowerCase();
      const categories = Array.from(new Set(BOT_COMMANDS.map((c) => c.category)));
      const fields: Array<{ name: string; value: string; inline: boolean }> = categories
        .filter((cat) => !catFilter || cat.toLowerCase().includes(catFilter))
        .map((cat) => ({
          name: cat,
          value: BOT_COMMANDS.filter((c) => c.category === cat)
            .map((c) => `\`/${c.name}\``)
            .join(" • "),
          inline: false,
        }));

      const customs = await db
        .select()
        .from(customCommands)
        .where(and(eq(customCommands.guildId, guildId), eq(customCommands.enabled, true)));

      if (customs.length > 0 && !catFilter) {
        fields.push({
          name: "✨ Comandos Personalizados del Servidor",
          value: customs.map((c) => `\`/${c.trigger}\``).join(" • "),
          inline: false,
        });
      }

      await sendEmbed(
        {
          title: `📚 Centro de Comandos — ${guild.botNickname} Omni-Bot`,
          description: `Prefijo alternativo: \`${guild.prefix}\` • Total: **${BOT_COMMANDS.length + customs.length} comandos activos**. Escribe \`/\` en la barra para autocompletado instantáneo.`,
          color: "#5865F2",
          footer: `${guild.name} • Motor PostgreSQL en vivo`,
          timestamp: true,
          fields,
        },
        [
          { id: "h-shop", label: "Ver Tienda", style: "primary", emoji: "🛒", action: "run_command", payload: { command: "/shop" } },
          { id: "h-rank", label: "Mi Rango", style: "secondary", emoji: "🏆", action: "run_command", payload: { command: "/rank" } },
          { id: "h-am", label: "Estado AutoMod", style: "success", emoji: "🛡️", action: "run_command", payload: { command: "/automod" } },
        ]
      );
      break;
    }

    case "ping": {
      const ws = 14 + Math.floor(Math.random() * 12);
      const dbMs = 3 + Math.floor(Math.random() * 6);
      await sendEmbed({
        title: "⚡ Diagnóstico de Latencia — Aetheria",
        color: "#23A55A",
        timestamp: true,
        fields: [
          { name: "Gateway WS", value: `\`${ws} ms\` 🟢`, inline: true },
          { name: "PostgreSQL", value: `\`${dbMs} ms\` 🟢`, inline: true },
          { name: "Shard", value: "`#0 / 4 (99.98% Uptime)`", inline: true },
        ],
      });
      break;
    }

    case "serverinfo": {
      const activeModules = Object.values(guild.modulesConfig).filter(Boolean).length;
      const totalMembersDb = await db.select().from(guildMembers).where(eq(guildMembers.guildId, guildId));
      const totalCases = await db.select().from(modCases).where(eq(modCases.guildId, guildId));
      await sendEmbed({
        title: `${guild.iconEmoji} ${guild.name} — Ficha del Servidor`,
        color: "#5865F2",
        timestamp: true,
        fields: [
          { name: "Miembros Totales", value: `${guild.memberCount.toLocaleString()} (${guild.onlineCount} en línea)`, inline: true },
          { name: "Módulos Activos", value: `${activeModules} / 11 activos`, inline: true },
          { name: "Moneda Local", value: `${sym} ${curName}`, inline: true },
          { name: "Casos de Moderación", value: `${totalCases.length} registrados`, inline: true },
          { name: "Perfiles Sincronizados", value: `${totalMembersDb.length} en BD`, inline: true },
          { name: "Modo Anti-Raid", value: guild.automodConfig.antiRaid ? "🔴 Activado" : "🟢 Normal", inline: true },
        ],
      });
      break;
    }

    case "userinfo": {
      const target = (await findTargetMember(guildId, args[0])) ?? actor;
      await sendEmbed({
        title: `👤 Perfil de ${target.displayName}`,
        description: `ID: \`${target.discordUserId}\` • Estado: **${target.status.toUpperCase()}**`,
        color: target.roleColor || "#5865F2",
        timestamp: true,
        fields: [
          { name: "Nivel & XP", value: `Nivel **${target.level}** (${target.xp.toLocaleString()} XP)`, inline: true },
          { name: "Economía", value: `${target.wallet.toLocaleString()} ${sym} + ${target.bank.toLocaleString()} ${sym} banco`, inline: true },
          { name: "Advertencias", value: `${target.warningsCount} warns ${target.isMuted ? "• 🔇 Muteado" : ""}`, inline: true },
          { name: "Roles", value: target.roles.map((r) => `\`${r}\``).join(" ") || "Sin roles", inline: false },
        ],
      });
      break;
    }

    // --- MODERATION ---
    case "warn":
    case "timeout":
    case "mute":
    case "kick":
    case "ban": {
      if (!(await requireModule("moderation", "Moderación"))) break;
      const target = await findTargetMember(guildId, args[0]);
      if (!target) {
        await sendEmbed({
          title: "❌ Usuario no encontrado",
          description: `Uso correcto: \`/${cmd} @MateoGG [motivo]\`. Miembros disponibles: \`@MateoGG\`, \`@ToxicBot99\`, \`@KairoDev\`, \`@LunaStream\`.`,
          color: "#DA373C",
        });
        break;
      }

      let duration: string | null = null;
      let reason = args.slice(1).join(" ") || "Incumplimiento de normativa del servidor";
      if ((cmd === "timeout" || cmd === "mute") && args[1] && /^\d+$/.test(args[1])) {
        duration = `${args[1]}m`;
        reason = args.slice(2).join(" ") || "Aislamiento temporal por moderación";
      } else if (cmd === "timeout" || cmd === "mute") {
        duration = `${guild.automodConfig.muteDurationMin}m`;
      }

      const caseNum = await nextModCaseNumber(guildId);
      const actionMap: Record<string, string> = {
        warn: "WARN",
        timeout: "TIMEOUT",
        mute: "TIMEOUT",
        kick: "KICK",
        ban: "BAN",
      };
      const action = actionMap[cmd];

      await db.insert(modCases).values({
        guildId,
        caseNumber: caseNum,
        action,
        targetUserId: target.discordUserId,
        targetUsername: target.username,
        moderatorUsername: actor.username,
        reason,
        duration,
        automated: false,
        active: true,
      });

      const nextWarns = action === "WARN" ? target.warningsCount + 1 : target.warningsCount;
      const nextMuted = action === "TIMEOUT" ? true : nextWarns >= guild.automodConfig.warnThresholdMute ? true : target.isMuted;
      const nextBanned = action === "BAN" ? true : nextWarns >= guild.automodConfig.warnThresholdBan ? true : target.isBanned;

      await db
        .update(guildMembers)
        .set({ warningsCount: nextWarns, isMuted: nextMuted, isBanned: nextBanned })
        .where(eq(guildMembers.id, target.id));

      await logAudit(
        guildId,
        "MOD",
        `${action} aplicado (Caso #${caseNum})`,
        actor.username,
        `Objetivo: ${target.username} — Motivo: ${reason}`,
        action === "WARN" ? "warning" : "danger"
      );

      await sendEmbed({
        title: `⚖️ Acción de Moderación: ${action} — Caso #${caseNum}`,
        color: action === "WARN" ? "#F0B232" : "#DA373C",
        timestamp: true,
        footer: `Moderador: ${actor.username}`,
        fields: [
          { name: "Usuario", value: `@${target.username}`, inline: true },
          { name: "Sanción", value: duration ? `${action} (${duration})` : action, inline: true },
          { name: "Total Warns", value: String(nextWarns), inline: true },
          { name: "Motivo", value: reason, inline: false },
        ],
      });
      break;
    }

    case "unmute":
    case "unban": {
      if (!(await requireModule("moderation", "Moderación"))) break;
      const target = await findTargetMember(guildId, args[0]);
      if (!target) {
        await sendEmbed({ title: "❌ Especifica un usuario válido", description: `Ejemplo: \`/${cmd} @ToxicBot99\``, color: "#DA373C" });
        break;
      }
      await db
        .update(guildMembers)
        .set(cmd === "unmute" ? { isMuted: false } : { isBanned: false })
        .where(eq(guildMembers.id, target.id));

      await logAudit(guildId, "MOD", cmd.toUpperCase(), actor.username, `Sanción levantada para ${target.username}`, "success");
      await sendEmbed({
        title: `✅ ${cmd === "unmute" ? "Aislamiento retirado" : "Usuario desbaneado"}`,
        description: `**@${target.username}** ha sido rehabilitado por **@${actor.username}**.`,
        color: "#23A55A",
      });
      break;
    }

    case "clear": {
      if (!(await requireModule("moderation", "Moderación"))) break;
      const qty = Math.min(20, Math.max(1, parseInt(args[0] || "5", 10) || 5));
      const recent = await db
        .select({ id: simMessages.id })
        .from(simMessages)
        .where(and(eq(simMessages.guildId, guildId), eq(simMessages.channelName, channelName)))
        .orderBy(desc(simMessages.id))
        .limit(qty + 1);

      for (const row of recent) {
        await db.delete(simMessages).where(eq(simMessages.id, row.id));
      }

      await logAudit(guildId, "MOD", "Purga de canal", actor.username, `Eliminados ${recent.length} mensajes en #${channelName}`, "info");
      await sendEmbed({
        title: "🧹 Limpieza de Canal Completada",
        description: `Se eliminaron **${recent.length} mensajes** en **#${channelName}**.`,
        color: "#00D2FF",
      });
      break;
    }

    case "modlogs": {
      if (!(await requireModule("moderation", "Moderación"))) break;
      const target = await findTargetMember(guildId, args[0]);
      const allCases = await db
        .select()
        .from(modCases)
        .where(
          target
            ? and(eq(modCases.guildId, guildId), eq(modCases.targetUsername, target.username))
            : eq(modCases.guildId, guildId)
        )
        .orderBy(desc(modCases.caseNumber))
        .limit(6);

      await sendEmbed({
        title: target ? `📋 Historial de @${target.username}` : "📋 Últimos Casos de Moderación",
        description:
          allCases.length === 0
            ? "No hay casos registrados."
            : allCases
                .map((c) => `**#${c.caseNumber} [${c.action}]** @${c.targetUsername} — ${c.reason} *(por ${c.moderatorUsername})*`)
                .join("\n"),
        color: "#5865F2",
        timestamp: true,
      });
      break;
    }

    case "automod": {
      const am = guild.automodConfig;
      await sendEmbed({
        title: "🛡️ Estado de Escudos AutoMod",
        color: guild.modulesConfig.automod ? "#23A55A" : "#DA373C",
        fields: [
          { name: "Anti-Spam", value: am.antiSpam ? "🟢 ON" : "⚫ OFF", inline: true },
          { name: "Anti-Links", value: am.antiLinks ? "🟢 ON" : "⚫ OFF", inline: true },
          { name: "Anti-Invites", value: am.antiInvites ? "🟢 ON" : "⚫ OFF", inline: true },
          { name: "Anti-Caps", value: am.antiCaps ? "🟢 ON" : "⚫ OFF", inline: true },
          { name: "Anti-Raid", value: am.antiRaid ? "🔴 PÁNICO ON" : "🟢 Normal", inline: true },
          { name: "Umbrales", value: `Mute: ${am.warnThresholdMute}w • Ban: ${am.warnThresholdBan}w`, inline: true },
          { name: "Palabras Bloqueadas", value: am.bannedWords.map((w) => `\`${w}\``).join(", ") || "Ninguna", inline: false },
        ],
      });
      break;
    }

    // --- ECONOMY ---
    case "balance":
    case "bal": {
      if (!(await requireModule("economy", "Economía"))) break;
      const target = (await findTargetMember(guildId, args[0])) ?? actor;
      await sendEmbed({
        title: `💳 Estado Financiero — ${target.displayName}`,
        color: "#00D2FF",
        timestamp: true,
        fields: [
          { name: "Billetera", value: `**${target.wallet.toLocaleString()} ${sym}**`, inline: true },
          { name: "Banco Seguro", value: `**${target.bank.toLocaleString()} ${sym}**`, inline: true },
          { name: "Patrimonio Total", value: `**${(target.wallet + target.bank).toLocaleString()} ${sym} ${curName}**`, inline: true },
        ],
      });
      break;
    }

    case "daily": {
      if (!(await requireModule("economy", "Economía"))) break;
      const reward = guild.economyConfig.dailyAmount;
      const newWallet = actor.wallet + reward;
      await db
        .update(guildMembers)
        .set({ wallet: newWallet, lastDailyAt: new Date() })
        .where(eq(guildMembers.id, actor.id));
      await logAudit(guildId, "ECONOMY", "Recompensa /daily", actor.username, `+${reward} ${sym} acreditados`, "success");
      await sendEmbed({
        title: `✨ Recompensa Diaria Reclamada`,
        description: `Has recibido **+${reward.toLocaleString()} ${sym} ${curName}**.\nTu billetera actual: **${newWallet.toLocaleString()} ${sym}**.`,
        color: "#23A55A",
      });
      break;
    }

    case "work": {
      if (!(await requireModule("economy", "Economía"))) break;
      const jobs = [
        "optimizando shards de Aetheria",
        "moderando un torneo comunitario",
        "diseñando banners para el servidor",
        "programando automatizaciones Discord",
        "organizando un evento de música DJ",
      ];
      const job = jobs[Math.floor(Math.random() * jobs.length)];
      const min = guild.economyConfig.workMin;
      const max = Math.max(min, guild.economyConfig.workMax);
      const earned = Math.floor(Math.random() * (max - min + 1)) + min;
      const newWallet = actor.wallet + earned;
      await db
        .update(guildMembers)
        .set({ wallet: newWallet, lastWorkAt: new Date() })
        .where(eq(guildMembers.id, actor.id));
      await logAudit(guildId, "ECONOMY", "Trabajo /work", actor.username, `Ganó +${earned} ${sym}`, "info");
      await sendEmbed({
        title: "💼 Jornada Completada",
        description: `Estuviste **${job}** y ganaste **+${earned.toLocaleString()} ${sym} ${curName}**.\nSaldo actual: **${newWallet.toLocaleString()} ${sym}**.`,
        color: "#5865F2",
      });
      break;
    }

    case "crime": {
      if (!(await requireModule("economy", "Economía"))) break;
      const won = Math.random() > 0.42;
      if (won) {
        const loot = Math.floor(Math.random() * 650) + 350;
        const newWallet = actor.wallet + loot;
        await db.update(guildMembers).set({ wallet: newWallet }).where(eq(guildMembers.id, actor.id));
        await sendEmbed({
          title: "🕵️ Golpe Maestro Exitoso",
          description: `Hackeaste la bóveda simulada y conseguiste **+${loot.toLocaleString()} ${sym}**.\nSaldo: **${newWallet.toLocaleString()} ${sym}**.`,
          color: "#23A55A",
        });
      } else {
        const fine = Math.min(actor.wallet, Math.floor(Math.random() * 300) + 150);
        const newWallet = actor.wallet - fine;
        await db.update(guildMembers).set({ wallet: newWallet }).where(eq(guildMembers.id, actor.id));
        await sendEmbed({
          title: "🚨 Atrapado por Aetheria Shield",
          description: `Pagaste una multa de **-${fine.toLocaleString()} ${sym}**.\nSaldo restante: **${newWallet.toLocaleString()} ${sym}**.`,
          color: "#DA373C",
        });
      }
      break;
    }

    case "deposit":
    case "withdraw": {
      if (!(await requireModule("economy", "Economía"))) break;
      const raw = (args[0] || "").toLowerCase();
      const isDep = cmd === "deposit";
      const source = isDep ? actor.wallet : actor.bank;
      const amount = raw === "all" ? source : parseInt(raw, 10);
      if (!amount || amount <= 0 || amount > source) {
        await sendEmbed({
          title: "❌ Monto inválido",
          description: `Disponible: **${source.toLocaleString()} ${sym}**. Usa \`/${cmd} 500\` o \`/${cmd} all\`.`,
          color: "#DA373C",
        });
        break;
      }
      const nextWallet = isDep ? actor.wallet - amount : actor.wallet + amount;
      const nextBank = isDep ? actor.bank + amount : actor.bank - amount;
      await db.update(guildMembers).set({ wallet: nextWallet, bank: nextBank }).where(eq(guildMembers.id, actor.id));
      await sendEmbed({
        title: isDep ? "🏦 Depósito Bancario Exitoso" : "💵 Retiro Bancario Exitoso",
        description: `Transferiste **${amount.toLocaleString()} ${sym}**.\nBilletera: **${nextWallet.toLocaleString()} ${sym}** • Banco: **${nextBank.toLocaleString()} ${sym}**.`,
        color: "#00D2FF",
      });
      break;
    }

    case "pay": {
      if (!(await requireModule("economy", "Economía"))) break;
      const target = await findTargetMember(guildId, args[0]);
      const amount = parseInt(args[1] || "0", 10);
      if (!target || target.id === actor.id || !amount || amount <= 0 || amount > actor.wallet) {
        await sendEmbed({
          title: "❌ Transferencia fallida",
          description: `Uso: \`/pay @LunaStream 200\`. Tu saldo disponible es **${actor.wallet.toLocaleString()} ${sym}**.`,
          color: "#DA373C",
        });
        break;
      }
      await db.update(guildMembers).set({ wallet: actor.wallet - amount }).where(eq(guildMembers.id, actor.id));
      await db.update(guildMembers).set({ wallet: target.wallet + amount }).where(eq(guildMembers.id, target.id));
      await logAudit(guildId, "ECONOMY", "Transferencia /pay", actor.username, `Envió ${amount} ${sym} a ${target.username}`, "info");
      await sendEmbed({
        title: "💸 Transferencia Completada",
        description: `Has enviado **${amount.toLocaleString()} ${sym} ${curName}** a **@${target.username}**.`,
        color: "#23A55A",
      });
      break;
    }

    case "shop": {
      if (!(await requireModule("economy", "Economía"))) break;
      const items = await db.select().from(shopItems).where(eq(shopItems.guildId, guildId)).orderBy(asc(shopItems.price));
      await sendEmbed(
        {
          title: `🛒 Tienda Oficial — ${guild.name}`,
          description: `Tu billetera actual: **${actor.wallet.toLocaleString()} ${sym}**. Usa \`/buy [nombre]\` o pulsa un botón rápido.`,
          color: "#00D2FF",
          fields: items.map((item, idx) => ({
            name: `#${idx + 1} ${item.icon} ${item.name} — ${item.price.toLocaleString()} ${sym}`,
            value: `${item.description} ${item.stock !== null ? `*(Stock: ${item.stock})*` : "*(Ilimitado)*"}`,
            inline: false,
          })),
        },
        items.slice(0, 3).map((item) => ({
          id: `buy-${item.id}`,
          label: `Comprar ${item.name}`,
          style: "primary" as const,
          emoji: item.icon,
          action: "run_command",
          payload: { command: `/buy ${item.name}` },
        }))
      );
      break;
    }

    case "buy": {
      if (!(await requireModule("economy", "Economía"))) break;
      const items = await db.select().from(shopItems).where(eq(shopItems.guildId, guildId)).orderBy(asc(shopItems.price));
      const query = restText.toLowerCase();
      const idxNum = parseInt(query.replace(/^#/, ""), 10);
      const item =
        (!isNaN(idxNum) && items[idxNum - 1]) ||
        items.find((i) => i.name.toLowerCase().includes(query));

      if (!item) {
        await sendEmbed({ title: "❌ Artículo no encontrado", description: "Usa `/shop` para ver los artículos disponibles.", color: "#DA373C" });
        break;
      }
      if (actor.wallet < item.price) {
        await sendEmbed({
          title: "💸 Saldo insuficiente",
          description: `Necesitas **${item.price.toLocaleString()} ${sym}**, pero tienes **${actor.wallet.toLocaleString()} ${sym}**.`,
          color: "#F0B232",
        });
        break;
      }
      if (item.stock !== null && item.stock <= 0) {
        await sendEmbed({ title: "📦 Sin stock", description: `**${item.name}** está agotado temporalmente.`, color: "#DA373C" });
        break;
      }

      const nextInv = [...actor.inventory];
      const existingIdx = nextInv.findIndex((x) => x.itemId === item.id);
      if (existingIdx >= 0) {
        nextInv[existingIdx] = { ...nextInv[existingIdx], quantity: nextInv[existingIdx].quantity + 1 };
      } else {
        nextInv.push({ itemId: item.id, name: item.name, icon: item.icon, quantity: 1, category: item.category });
      }

      const nextRoles = item.roleGranted && !actor.roles.includes(item.roleGranted)
        ? [...actor.roles, item.roleGranted]
        : actor.roles;

      await db
        .update(guildMembers)
        .set({ wallet: actor.wallet - item.price, inventory: nextInv, roles: nextRoles })
        .where(eq(guildMembers.id, actor.id));

      if (item.stock !== null) {
        await db.update(shopItems).set({ stock: item.stock - 1 }).where(eq(shopItems.id, item.id));
      }

      await logAudit(guildId, "ECONOMY", "Compra en Tienda", actor.username, `Compró ${item.name} por ${item.price} ${sym}`, "success");
      await sendEmbed({
        title: `🛍️ ¡Compra Confirmada! — ${item.icon} ${item.name}`,
        description: `Pagaste **${item.price.toLocaleString()} ${sym}**.${item.roleGranted ? `\n🎖️ Se asignó el rol **${item.roleGranted}** automáticamente.` : ""}\nSaldo restante: **${(actor.wallet - item.price).toLocaleString()} ${sym}**.`,
        color: "#23A55A",
      });
      break;
    }

    case "inventory":
    case "inv": {
      if (!(await requireModule("economy", "Economía"))) break;
      await sendEmbed({
        title: `🎒 Inventario de ${actor.displayName}`,
        description:
          actor.inventory.length === 0
            ? "Tu inventario está vacío. Visita `/shop` para adquirir artículos."
            : actor.inventory.map((i) => `${i.icon} **${i.name}** ×${i.quantity}`).join("\n"),
        color: "#A855F7",
      });
      break;
    }

    case "slots": {
      if (!(await requireModule("economy", "Economía"))) break;
      const bet = parseInt(args[0] || "100", 10);
      if (!bet || bet <= 0 || bet > actor.wallet) {
        await sendEmbed({ title: "❌ Apuesta inválida", description: `Indica una cantidad entre 1 y ${actor.wallet.toLocaleString()} ${sym}.`, color: "#DA373C" });
        break;
      }
      const symbols = ["💎", "⚡", "🍒", "🔔", "👑"];
      const r1 = symbols[Math.floor(Math.random() * symbols.length)];
      const r2 = symbols[Math.floor(Math.random() * symbols.length)];
      const r3 = symbols[Math.floor(Math.random() * symbols.length)];

      let mult = 0;
      if (r1 === r2 && r2 === r3) mult = r1 === "💎" || r1 === "👑" ? 8 : 5;
      else if (r1 === r2 || r2 === r3 || r1 === r3) mult = 2;

      const delta = mult > 0 ? bet * (mult - 1) : -bet;
      const newWallet = actor.wallet + delta;
      await db.update(guildMembers).set({ wallet: newWallet }).where(eq(guildMembers.id, actor.id));

      await sendEmbed({
        title: "🎰 Tragamonedas Aetheria",
        description: `**[ ${r1} | ${r2} | ${r3} ]**\n\n${
          mult > 0
            ? `🎉 ¡GANASTE **x${mult}**! Beneficio neto: **+${delta.toLocaleString()} ${sym}**`
            : `💨 Sin combinación ganadora. Perdiste **-${bet.toLocaleString()} ${sym}**.`
        }\nSaldo actual: **${newWallet.toLocaleString()} ${sym}**.`,
        color: mult > 0 ? "#23A55A" : "#DA373C",
      });
      break;
    }

    case "coinflip": {
      if (!(await requireModule("economy", "Economía"))) break;
      const side = (args[0] || "cara").toLowerCase();
      const bet = parseInt(args[1] || "100", 10);
      if (!["cara", "cruz"].includes(side) || !bet || bet <= 0 || bet > actor.wallet) {
        await sendEmbed({ title: "❌ Uso incorrecto", description: "Ejemplo: `/coinflip cara 200`", color: "#DA373C" });
        break;
      }
      const flip = Math.random() < 0.5 ? "cara" : "cruz";
      const won = flip === side;
      const newWallet = won ? actor.wallet + bet : actor.wallet - bet;
      await db.update(guildMembers).set({ wallet: newWallet }).where(eq(guildMembers.id, actor.id));
      await sendEmbed({
        title: `🪙 Lanzamiento: ${flip.toUpperCase()}`,
        description: won
          ? `¡Acertaste! Ganaste **+${bet.toLocaleString()} ${sym}**. Saldo: **${newWallet.toLocaleString()} ${sym}**.`
          : `Salió **${flip}**. Perdiste **-${bet.toLocaleString()} ${sym}**. Saldo: **${newWallet.toLocaleString()} ${sym}**.`,
        color: won ? "#23A55A" : "#DA373C",
      });
      break;
    }

    // --- LEVELING ---
    case "rank": {
      if (!(await requireModule("leveling", "Niveles & XP"))) break;
      const target = (await findTargetMember(guildId, args[0])) ?? actor;
      const all = await db
        .select()
        .from(guildMembers)
        .where(eq(guildMembers.guildId, guildId))
        .orderBy(desc(guildMembers.xp));
      const rankPos = all.findIndex((m) => m.id === target.id) + 1;
      const curFloor = xpRequiredForLevel(target.level);
      const nextCeil = xpRequiredForLevel(target.level + 1);
      const pct = Math.min(100, Math.max(0, Math.round(((target.xp - curFloor) / Math.max(1, nextCeil - curFloor)) * 100)));
      const filled = Math.round(pct / 10);
      const bar = `${"█".repeat(filled)}${"░".repeat(10 - filled)}`;

      await sendEmbed({
        title: `🏆 Tarjeta de Rango — ${target.displayName}`,
        description: `Puesto **#${rankPos}** del servidor • **Nivel ${target.level}**\n\`[${bar}] ${pct}%\``,
        color: target.roleColor || "#5865F2",
        fields: [
          { name: "Experiencia Total", value: `${target.xp.toLocaleString()} XP`, inline: true },
          { name: "Siguiente Nivel", value: `${nextCeil.toLocaleString()} XP`, inline: true },
          { name: "Mensajes / Voz", value: `${target.messagesCount} msgs • ${Math.round(target.voiceMinutes / 60)}h voz`, inline: true },
        ],
      });
      break;
    }

    case "leaderboard":
    case "lb": {
      const mode = (args[0] || "xp").toLowerCase();
      const all = await db.select().from(guildMembers).where(eq(guildMembers.guildId, guildId));
      const sorted = [...all].sort((a, b) =>
        mode === "economia" || mode === "eco"
          ? b.wallet + b.bank - (a.wallet + a.bank)
          : b.xp - a.xp
      );

      const medals = ["🥇", "🥈", "🥉"];
      const lines = sorted.slice(0, 8).map((m, idx) => {
        const badge = medals[idx] ?? `**#${idx + 1}**`;
        if (mode === "economia" || mode === "eco") {
          return `${badge} **${m.displayName}** — ${(m.wallet + m.bank).toLocaleString()} ${sym}`;
        }
        return `${badge} **${m.displayName}** — Nivel ${m.level} (${m.xp.toLocaleString()} XP)`;
      });

      await sendEmbed({
        title: mode === "economia" || mode === "eco" ? `💰 Top Riqueza — ${guild.name}` : `🏆 Top Niveles & XP — ${guild.name}`,
        description: lines.join("\n"),
        color: "#F59E0B",
        timestamp: true,
      });
      break;
    }

    // --- TICKETS ---
    case "ticket": {
      if (!(await requireModule("tickets", "Tickets"))) break;
      const subject = restText || "Solicitud de asistencia general";
      const latest = await db
        .select({ ticketNumber: tickets.ticketNumber })
        .from(tickets)
        .where(eq(tickets.guildId, guildId))
        .orderBy(desc(tickets.ticketNumber))
        .limit(1);
      const nextNum = (latest[0]?.ticketNumber ?? 40) + 1;
      const chName = `ticket-${String(nextNum).padStart(4, "0")}`;

      await db.insert(tickets).values({
        guildId,
        ticketNumber: nextNum,
        channelName: chName,
        category: "Soporte Técnico",
        subject,
        creatorUserId: actor.discordUserId,
        creatorUsername: actor.username,
        priority: "media",
        status: "open",
        messages: [
          {
            id: `tk-${Date.now()}`,
            author: guild.botNickname,
            isStaff: true,
            isBot: true,
            content: `Ticket #${String(nextNum).padStart(4, "0")} creado por @${actor.username}. Asunto: **${subject}**`,
            timestamp: "Ahora mismo",
          },
        ],
      });

      await logAudit(guildId, "TICKET", `Ticket #${nextNum} abierto`, actor.username, subject, "info");
      await sendEmbed({
        title: `🎫 Ticket #${String(nextNum).padStart(4, "0")} Creado`,
        description: `Se abrió el canal privado **#${chName}**.\n**Asunto:** ${subject}\nPuedes gestionarlo y responder en vivo desde la pestaña **Tickets**.`,
        color: "#00D2FF",
        timestamp: true,
      });
      break;
    }

    // --- GIVEAWAYS & POLLS ---
    case "giveaway": {
      if (!(await requireModule("giveaways", "Sorteos"))) break;
      const prize = restText || "Discord Nitro 1 Mes";
      const [created] = await db
        .insert(giveaways)
        .values({
          guildId,
          prize,
          description: `Sorteo lanzado en vivo desde #${channelName} por @${actor.username}.`,
          channelName,
          hostUsername: actor.username,
          winnersCount: 1,
          participants: [actor.username],
          winners: [],
          status: "active",
          endsAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
        })
        .returning();

      await logAudit(guildId, "GIVEAWAY", "Sorteo lanzado", actor.username, `Premio: ${prize}`, "success");
      await sendEmbed(
        {
          title: `🎉 ¡SORTEO ACTIVO! — ${prize}`,
          description: `Pulsa el botón inferior para entrar al sorteo.\nOrganizado por **@${actor.username}** • 1 ganador.`,
          color: "#F59E0B",
          timestamp: true,
          fields: [
            { name: "Participantes", value: "1 inscrito", inline: true },
            { name: "Duración", value: "24 horas", inline: true },
          ],
        },
        [
          {
            id: `gw-${created.id}`,
            label: "Participar en Sorteo",
            style: "success",
            emoji: "🎉",
            action: "join_giveaway",
            payload: { giveawayId: created.id },
          },
        ]
      );
      break;
    }

    case "poll": {
      const segments = restText.split("|").map((s) => s.trim()).filter(Boolean);
      const question = segments[0] || "¿Te gusta Aetheria Omni-Bot?";
      const options = segments.length >= 3 ? segments.slice(1, 5) : ["Sí, es increíble", "Totalmente"];
      const emojis = ["1️⃣", "2️⃣", "3️⃣", "4️⃣"];
      await sendEmbed(
        {
          title: `📊 Encuesta — ${question}`,
          description: options.map((opt, idx) => `${emojis[idx]} **${opt}** — 0 votos`).join("\n"),
          color: "#5865F2",
          footer: `Creada por @${actor.username} • Pulsa un botón para votar`,
          timestamp: true,
        },
        options.map((opt, idx) => ({
          id: `poll-${Date.now()}-${idx}`,
          label: opt.slice(0, 24),
          style: "primary" as const,
          emoji: emojis[idx],
          action: "poll_vote",
          payload: { optionIndex: idx, optionLabel: opt },
        }))
      );
      break;
    }

    // --- MUSIC DJ ---
    case "play": {
      if (!(await requireModule("music", "Música DJ"))) break;
      const query = restText || "Daft Punk - Harder Better Faster Stronger";
      const [artist, title] = query.includes("-")
        ? query.split("-").map((s) => s.trim())
        : ["Artista Verificado", query];
      const existing = await db
        .select()
        .from(musicQueue)
        .where(eq(musicQueue.guildId, guildId))
        .orderBy(asc(musicQueue.position));
      const hasPlaying = existing.some((t) => t.status === "playing");
      const nextPos = (existing[existing.length - 1]?.position ?? 0) + 1;

      await db.insert(musicQueue).values({
        guildId,
        title: title || query,
        artist: artist || "Aetheria Audio",
        durationSec: 185 + Math.floor(Math.random() * 90),
        requestedBy: actor.username,
        source: "Spotify",
        status: hasPlaying ? "queued" : "playing",
        position: nextPos,
      });

      await logAudit(guildId, "MUSIC", "Pista añadida", actor.username, `${title || query}`, "info");
      await sendEmbed(
        {
          title: hasPlaying ? "🎵 Añadida a la Cola DJ" : "🎧 Reproduciendo Ahora",
          description: `**${title || query}** — *${artist || "Aetheria Audio"}*\nPosición en cola: **#${nextPos}** • Solicitada por @${actor.username}`,
          color: "#EC4899",
        },
        [{ id: "mus-skip", label: "Saltar Pista", style: "secondary", emoji: "⏭️", action: "music_skip" }]
      );
      break;
    }

    case "queue":
    case "nowplaying":
    case "np": {
      if (!(await requireModule("music", "Música DJ"))) break;
      const tracks = await db
        .select()
        .from(musicQueue)
        .where(eq(musicQueue.guildId, guildId))
        .orderBy(asc(musicQueue.position));
      const active = tracks.filter((t) => t.status !== "played");
      const current = active.find((t) => t.status === "playing") ?? active[0];
      const upcoming = active.filter((t) => t.id !== current?.id);

      await sendEmbed(
        {
          title: "🎧 Cola de Música DJ — Aetheria Hi-Fi",
          description: current
            ? `**Reproduciendo ahora:**\n▶️ **${current.title}** — ${current.artist} *(por @${current.requestedBy})*\n\n**Siguientes en cola (${upcoming.length}):**\n${
                upcoming.length > 0
                  ? upcoming.slice(0, 6).map((t, i) => `\`${i + 1}.\` **${t.title}** — ${t.artist}`).join("\n")
                  : "Sin pistas siguientes. Usa `/play [canción]`."
              }`
            : "La cola está vacía. Usa `/play [canción]` para empezar.",
          color: "#EC4899",
        },
        current ? [{ id: "q-skip", label: "Siguiente (Skip)", style: "primary", emoji: "⏭️", action: "music_skip" }] : []
      );
      break;
    }

    case "skip": {
      if (!(await requireModule("music", "Música DJ"))) break;
      const active = await db
        .select()
        .from(musicQueue)
        .where(eq(musicQueue.guildId, guildId))
        .orderBy(asc(musicQueue.position));
      const current = active.find((t) => t.status === "playing");
      const next = active.find((t) => t.status === "queued");

      if (current) {
        await db.update(musicQueue).set({ status: "played" }).where(eq(musicQueue.id, current.id));
      }
      if (next) {
        await db.update(musicQueue).set({ status: "playing" }).where(eq(musicQueue.id, next.id));
      }
      await sendEmbed({
        title: "⏭️ Pista Saltada",
        description: next
          ? `Ahora suena: **${next.title}** — ${next.artist}`
          : "No quedan más pistas en la cola DJ.",
        color: "#EC4899",
      });
      break;
    }

    // --- WELCOME & ROLES ---
    case "welcome": {
      const wc = guild.welcomeConfig;
      const ctx = {
        user: actor.username,
        server: guild.name,
        memberCount: guild.memberCount,
        level: actor.level,
        balance: `${actor.wallet} ${sym}`,
        bank: `${actor.bank} ${sym}`,
      };
      await sendEmbed({
        title: interpolateVariables(wc.title, ctx),
        description: interpolateVariables(wc.message, ctx),
        color: wc.cardAccentColor || "#5865F2",
        imageUrl: "/images/welcome-banner.png",
        footer: `Auto-Roles asignados: ${wc.autoRoles.join(", ") || "Ninguno"}`,
        timestamp: true,
      });
      break;
    }

    case "roles": {
      const panels = await db
        .select()
        .from(reactionRolePanels)
        .where(eq(reactionRolePanels.guildId, guildId));
      const panel = panels[0];
      if (!panel) {
        await sendEmbed({ title: "Sin paneles de autoroles", description: "Crea uno desde la pestaña Bienvenidas & Roles.", color: "#F0B232" });
        break;
      }
      await sendEmbed(
        {
          title: panel.title,
          description: panel.description,
          color: panel.color,
          footer: "Pulsa cualquier botón para alternar tu rol al instante",
        },
        panel.roles.map((r) => ({
          id: `rr-${r.id}`,
          label: r.label,
          style: "secondary" as const,
          emoji: r.emoji,
          action: "claim_role",
          payload: { roleName: r.roleName },
        }))
      );
      break;
    }

    // --- FUN ---
    case "8ball": {
      const answers = [
        "🔮 Definitivamente sí, las probabilidades están a tu favor.",
        "✨ Todo apunta a que sí.",
        "⚡ Sin ninguna duda, hazlo hoy mismo.",
        "🌀 Las señales son difusas, pregunta de nuevo más tarde.",
        "🛡️ Mis escudos dicen que mejor esperes un poco.",
        "❌ Las probabilidades son bajas por ahora.",
      ];
      const pick = answers[Math.floor(Math.random() * answers.length)];
      await sendEmbed({
        title: "🎱 Bola Mágica Cuántica",
        fields: [
          { name: "Pregunta", value: restText || "¿Será un gran día?", inline: false },
          { name: "Respuesta", value: pick, inline: false },
        ],
        color: "#A855F7",
      });
      break;
    }

    case "dice": {
      const sides = Math.min(1000, Math.max(2, parseInt(args[0] || "20", 10) || 20));
      const rolled = Math.floor(Math.random() * sides) + 1;
      await sendEmbed({
        title: `🎲 Lanzamiento de Dado D${sides}`,
        description: `**@${actor.username}** obtuvo un **${rolled}** ${rolled === sides ? "🔥 ¡CRÍTICO!" : ""}`,
        color: "#00D2FF",
      });
      break;
    }

    case "rps": {
      const choice = (args[0] || "piedra").toLowerCase();
      const valid = ["piedra", "papel", "tijera"];
      if (!valid.includes(choice)) {
        await sendEmbed({ title: "❌ Elige piedra, papel o tijera", description: "Ejemplo: `/rps piedra`", color: "#DA373C" });
        break;
      }
      const botChoice = valid[Math.floor(Math.random() * 3)];
      const win =
        (choice === "piedra" && botChoice === "tijera") ||
        (choice === "papel" && botChoice === "piedra") ||
        (choice === "tijera" && botChoice === "papel");
      const tie = choice === botChoice;

      if (win) {
        await db.update(guildMembers).set({ wallet: actor.wallet + 120 }).where(eq(guildMembers.id, actor.id));
      }

      await sendEmbed({
        title: "✊✋✌️ Piedra, Papel o Tijera",
        description: `Tú: **${choice}** vs Aetheria: **${botChoice}**\n\n${
          tie ? "🤝 ¡Empate técnico!" : win ? `🏆 ¡Ganaste **+120 ${sym}**!` : "🤖 ¡Ganó Aetheria esta ronda!"
        }`,
        color: tie ? "#F0B232" : win ? "#23A55A" : "#DA373C",
      });
      break;
    }

    default: {
      await sendEmbed({
        title: `❓ Comando no reconocido: \`/${cmd}\``,
        description: `Escribe \`/help\` para ver los **${BOT_COMMANDS.length}+ comandos** disponibles o créalo tú mismo en la pestaña **Comandos & Embeds**.`,
        color: "#F0B232",
      });
      break;
    }
  }

  return { userMessage, botMessages };
}

export async function processInteractiveButton(params: {
  guildId: string;
  channelName: string;
  actorUsername: string;
  messageId: number;
  action: string;
  payload?: Record<string, string | number | boolean>;
}): Promise<BotExecutionResult> {
  const { guildId, channelName, actorUsername, messageId, action, payload } = params;

  if (action === "run_command" && typeof payload?.command === "string") {
    return processSimulatorMessage({
      guildId,
      channelName,
      authorUsername: actorUsername,
      rawInput: payload.command,
    });
  }

  const [guild] = await db.select().from(guilds).where(eq(guilds.id, guildId)).limit(1);
  if (!guild) throw new Error("Servidor no encontrado");
  const actor = await getOrCreateActor(guildId, actorUsername);
  const botMessages: Array<typeof simMessages.$inferSelect> = [];

  if (action === "open_ticket") {
    const category = String(payload?.category ?? "Soporte Técnico");
    const latest = await db
      .select({ ticketNumber: tickets.ticketNumber })
      .from(tickets)
      .where(eq(tickets.guildId, guildId))
      .orderBy(desc(tickets.ticketNumber))
      .limit(1);
    const nextNum = (latest[0]?.ticketNumber ?? 40) + 1;
    const chName = `ticket-${String(nextNum).padStart(4, "0")}`;

    await db.insert(tickets).values({
      guildId,
      ticketNumber: nextNum,
      channelName: chName,
      category,
      subject: `Solicitud rápida (${category})`,
      creatorUserId: actor.discordUserId,
      creatorUsername: actor.username,
      priority: category === "Reportar Usuario" ? "alta" : "media",
      status: "open",
      messages: [
        {
          id: `b-${Date.now()}`,
          author: guild.botNickname,
          isStaff: true,
          isBot: true,
          content: `Ticket #${String(nextNum).padStart(4, "0")} abierto desde el panel interactivo en categoría **${category}**.`,
          timestamp: "Ahora mismo",
        },
      ],
    });
    await logAudit(guildId, "TICKET", `Ticket #${nextNum} creado por botón`, actor.username, category, "info");
    const m = await addBotReply(guildId, channelName, guild.botNickname, {
      embed: {
        title: `🎫 Ticket #${String(nextNum).padStart(4, "0")} Abierto`,
        description: `**@${actor.username}**, tu canal **#${chName}** (${category}) ya está listo en el módulo **Tickets**.`,
        color: "#00D2FF",
      },
    });
    botMessages.push(m);
    return { botMessages };
  }

  if (action === "join_giveaway") {
    const allGw = await db
      .select()
      .from(giveaways)
      .where(and(eq(giveaways.guildId, guildId), eq(giveaways.status, "active")))
      .orderBy(asc(giveaways.id));

    const targetId = typeof payload?.giveawayId === "number" ? payload.giveawayId : null;
    const gw = (targetId ? allGw.find((g) => g.id === targetId) : allGw[0]) ?? null;
    if (!gw) {
      const m = await addBotReply(guildId, channelName, guild.botNickname, {
        content: "Este sorteo ya ha finalizado.",
      });
      botMessages.push(m);
      return { botMessages };
    }

    const already = gw.participants.includes(actor.username);
    const nextList = already ? gw.participants : [...gw.participants, actor.username];
    if (!already) {
      await db.update(giveaways).set({ participants: nextList }).where(eq(giveaways.id, gw.id));
      await logAudit(guildId, "GIVEAWAY", "Participación registrada", actor.username, `Entró al sorteo: ${gw.prize}`, "success");
    }

    const m = await addBotReply(guildId, channelName, guild.botNickname, {
      embed: {
        title: already ? "ℹ️ Ya estás participando" : "🎉 ¡Participación Confirmada!",
        description: `**@${actor.username}** en el sorteo **${gw.prize}**.\nTotal de participantes: **${nextList.length}**.`,
        color: already ? "#F0B232" : "#23A55A",
      },
    });
    botMessages.push(m);
    return { botMessages };
  }

  if (action === "claim_role") {
    const roleName = String(payload?.roleName ?? "Miembro Verificado");
    const has = actor.roles.includes(roleName);
    const nextRoles = has ? actor.roles.filter((r) => r !== roleName) : [...actor.roles, roleName];
    await db.update(guildMembers).set({ roles: nextRoles }).where(eq(guildMembers.id, actor.id));
    await logAudit(guildId, "CONFIG", has ? "Autorol retirado" : "Autorol asignado", actor.username, `Rol: ${roleName}`, "info");
    const m = await addBotReply(guildId, channelName, guild.botNickname, {
      embed: {
        title: has ? `➖ Rol Retirado: ${roleName}` : `✅ Rol Asignado: ${roleName}`,
        description: `Tus roles actuales: ${nextRoles.map((r) => `\`${r}\``).join(" ")}`,
        color: has ? "#F0B232" : "#23A55A",
      },
    });
    botMessages.push(m);
    return { botMessages };
  }

  if (action === "poll_vote") {
    const label = String(payload?.optionLabel ?? "Opción");
    const [msg] = await db.select().from(simMessages).where(eq(simMessages.id, messageId)).limit(1);
    if (msg?.embed?.description) {
      const updatedDesc = msg.embed.description
        .split("\n")
        .map((line) => {
          if (line.includes(`**${label}**`)) {
            const match = line.match(/(\d+)\s+votos?/);
            const count = match ? parseInt(match[1], 10) + 1 : 1;
            return line.replace(/\d+\s+votos?/, `${count} ${count === 1 ? "voto" : "votos"}`);
          }
          return line;
        })
        .join("\n");
      await db
        .update(simMessages)
        .set({ embed: { ...msg.embed, description: updatedDesc } })
        .where(eq(simMessages.id, messageId));
    }
    const m = await addBotReply(guildId, channelName, guild.botNickname, {
      content: `🗳️ **@${actor.username}** votó por **${label}**.`,
    });
    botMessages.push(m);
    return { botMessages };
  }

  if (action === "music_skip") {
    return processSimulatorMessage({
      guildId,
      channelName,
      authorUsername: actorUsername,
      rawInput: "/skip",
    });
  }

  return { botMessages };
}
