import { NextResponse } from "next/server";
import { db } from "@/db";
import { guilds, customCommands, shopItems, auditLogs } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { eq } from "drizzle-orm";
import { buildDiscordSlashManifest, generateStandaloneDiscordJsCode } from "@/lib/bot-catalog";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(request.url);
    const guildId = searchParams.get("guildId");
    const download = searchParams.get("download") === "1";

    const [guild] = guildId
      ? await db.select().from(guilds).where(eq(guilds.id, guildId)).limit(1)
      : await db.select().from(guilds).limit(1);

    if (!guild) {
      return NextResponse.json({ error: "Servidor no encontrado" }, { status: 404 });
    }

    const [cmds, items] = await Promise.all([
      db.select().from(customCommands).where(eq(customCommands.guildId, guild.id)),
      db.select().from(shopItems).where(eq(shopItems.guildId, guild.id)),
    ]);

    const code = generateStandaloneDiscordJsCode({
      guildName: guild.name,
      prefix: guild.prefix,
      botNickname: guild.botNickname,
      botActivity: guild.botActivity,
      modulesConfig: guild.modulesConfig,
      automodConfig: guild.automodConfig,
      economyConfig: guild.economyConfig,
      levelingConfig: guild.levelingConfig,
      welcomeConfig: guild.welcomeConfig,
      customCommands: cmds,
      shopItems: items,
    });

    const manifest = buildDiscordSlashManifest(
      cmds.map((c) => ({ trigger: c.trigger, description: c.description }))
    );

    if (download) {
      return new NextResponse(code, {
        status: 200,
        headers: {
          "Content-Type": "application/javascript; charset=utf-8",
          "Content-Disposition": `attachment; filename="aetheria-bot-${guild.id}.mjs"`,
        },
      });
    }

    return NextResponse.json({
      code,
      manifest,
      envConfigured: {
        hasBotToken: Boolean(process.env.DISCORD_BOT_TOKEN),
        hasPublicKey: Boolean(process.env.DISCORD_PUBLIC_KEY),
        hasClientId: Boolean(process.env.DISCORD_CLIENT_ID || guild.discordClientId),
      },
    });
  } catch (err) {
    console.error("GET /api/discord/export error:", err);
    return NextResponse.json({ error: "Error generando exportación del bot" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const guildId = String(body.guildId || "");
    const clientId = String(body.clientId || process.env.DISCORD_CLIENT_ID || "").trim();
    const botToken = String(body.botToken || process.env.DISCORD_BOT_TOKEN || "").trim();
    const targetDiscordGuildId = String(body.targetDiscordGuildId || "").trim();

    if (!clientId || !botToken) {
      return NextResponse.json(
        {
          error:
            "Se requiere Client ID y Bot Token (ingrésalos aquí para registro inmediato o configúralos en .env como DISCORD_CLIENT_ID y DISCORD_BOT_TOKEN).",
        },
        { status: 400 }
      );
    }

    const cmds = guildId
      ? await db.select().from(customCommands).where(eq(customCommands.guildId, guildId))
      : [];

    const manifest = buildDiscordSlashManifest(
      cmds.map((c) => ({ trigger: c.trigger, description: c.description }))
    );

    const url = targetDiscordGuildId
      ? `https://discord.com/api/v10/applications/${encodeURIComponent(clientId)}/guilds/${encodeURIComponent(targetDiscordGuildId)}/commands`
      : `https://discord.com/api/v10/applications/${encodeURIComponent(clientId)}/commands`;

    const discordRes = await fetch(url, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bot ${botToken}`,
      },
      body: JSON.stringify(manifest),
    });

    const data = await discordRes.json().catch(() => ({}));
    if (!discordRes.ok) {
      return NextResponse.json(
        {
          error: "Discord rechazó el registro de comandos",
          discordStatus: discordRes.status,
          discordError: data,
        },
        { status: 502 }
      );
    }

    if (guildId) {
      await db.insert(auditLogs).values({
        guildId,
        category: "CONFIG",
        action: "Slash Commands desplegados en Discord",
        actor: "AdminDemo",
        details: `${Array.isArray(data) ? data.length : manifest.length} comandos registrados vía API REST v10`,
        severity: "success",
      });
    }

    return NextResponse.json({
      ok: true,
      registeredCount: Array.isArray(data) ? data.length : manifest.length,
    });
  } catch (err) {
    console.error("POST /api/discord/export error:", err);
    return NextResponse.json({ error: "Error conectando con la API de Discord" }, { status: 500 });
  }
}
