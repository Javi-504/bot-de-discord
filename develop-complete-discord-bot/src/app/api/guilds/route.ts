import { NextResponse } from "next/server";
import { db } from "@/db";
import { guilds, guildMembers, auditLogs } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { asc } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createGuildSchema = z.object({
  name: z.string().min(2).max(60),
  iconEmoji: z.string().min(1).max(8).optional(),
  prefix: z.string().min(1).max(3).optional(),
});

export async function GET() {
  try {
    await ensureSeeded();
    const list = await db.select().from(guilds).orderBy(asc(guilds.createdAt));
    return NextResponse.json({ guilds: list });
  } catch (err) {
    console.error("GET /api/guilds error:", err);
    return NextResponse.json({ error: "Error cargando servidores" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const parsed = createGuildSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos", details: parsed.error.issues }, { status: 400 });
    }

    const id = `12${Date.now().toString()}${Math.floor(Math.random() * 900 + 100)}`;
    const { name, iconEmoji = "🚀", prefix = "!" } = parsed.data;

    const [created] = await db
      .insert(guilds)
      .values({
        id,
        name,
        iconEmoji,
        memberCount: 24,
        onlineCount: 8,
        prefix,
        language: "es",
        botNickname: "Aetheria",
        botStatus: "watching",
        botActivity: `/help | ${name}`,
        discordClientId: "",
        modulesConfig: {
          moderation: true,
          automod: true,
          economy: true,
          leveling: true,
          tickets: true,
          welcome: true,
          giveaways: true,
          music: true,
          customCommands: true,
          reactionRoles: true,
          auditLogs: true,
        },
        automodConfig: {
          antiSpam: true,
          antiLinks: true,
          antiCaps: true,
          antiInvites: true,
          antiRaid: false,
          maxMentions: 5,
          bannedWords: ["scam", "phishing", "nitrogratis"],
          warnThresholdMute: 3,
          warnThresholdBan: 5,
          muteDurationMin: 15,
        },
        economyConfig: {
          currencyName: "Créditos",
          currencySymbol: "✦",
          dailyAmount: 500,
          workMin: 150,
          workMax: 350,
          startingBalance: 500,
          bankInterestPct: 3,
        },
        levelingConfig: {
          xpPerMessageMin: 15,
          xpPerMessageMax: 30,
          cooldownSeconds: 30,
          announceChannel: "general",
          levelUpMessage: "¡{user} subió al **Nivel {level}** en {server}!",
          roleRewards: [{ level: 5, roleName: "Miembro Activo", color: "#38BDF8" }],
        },
        welcomeConfig: {
          enabled: true,
          channelName: "bienvenidas",
          title: "¡Bienvenido a {server}!",
          message: "Hola {user}, eres el miembro #{memberCount}. ¡Disfruta tu estancia!",
          leaveEnabled: true,
          leaveMessage: "{user} salió del servidor.",
          autoRoles: ["Miembro"],
          dmWelcome: false,
          cardAccentColor: "#5865F2",
        },
      })
      .returning();

    await db.insert(guildMembers).values({
      guildId: id,
      discordUserId: "900100200300400001",
      username: "AdminDemo",
      displayName: "AdminDemo (Tú)",
      avatarColor: "#5865F2",
      roleName: "Fundador",
      roleColor: "#F59E0B",
      roles: ["Fundador", "Staff"],
      status: "online",
      xp: 1200,
      level: 5,
      wallet: 2000,
      bank: 5000,
    });

    await db.insert(auditLogs).values({
      guildId: id,
      category: "CONFIG",
      action: "Servidor añadido a Aetheria",
      actor: "AdminDemo",
      details: `Instancia creada para ${name} con los 11 módulos inicializados`,
      severity: "success",
    });

    return NextResponse.json({ guild: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/guilds error:", err);
    return NextResponse.json({ error: "Error creando servidor" }, { status: 500 });
  }
}
