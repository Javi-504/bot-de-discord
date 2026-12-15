import { NextResponse } from "next/server";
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
} from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { asc, desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ guildId: string }> }
) {
  try {
    await ensureSeeded();
    const { guildId } = await context.params;
    const [guild] = await db.select().from(guilds).where(eq(guilds.id, guildId)).limit(1);
    if (!guild) {
      return NextResponse.json({ error: "Servidor no encontrado" }, { status: 404 });
    }

    const [
      members,
      cases,
      items,
      commands,
      ticketList,
      giveawayList,
      rolePanels,
      tracks,
      messages,
      logs,
    ] = await Promise.all([
      db.select().from(guildMembers).where(eq(guildMembers.guildId, guildId)).orderBy(desc(guildMembers.xp)),
      db.select().from(modCases).where(eq(modCases.guildId, guildId)).orderBy(desc(modCases.caseNumber)),
      db.select().from(shopItems).where(eq(shopItems.guildId, guildId)).orderBy(asc(shopItems.price)),
      db.select().from(customCommands).where(eq(customCommands.guildId, guildId)).orderBy(desc(customCommands.usesCount)),
      db.select().from(tickets).where(eq(tickets.guildId, guildId)).orderBy(desc(tickets.ticketNumber)),
      db.select().from(giveaways).where(eq(giveaways.guildId, guildId)).orderBy(desc(giveaways.createdAt)),
      db.select().from(reactionRolePanels).where(eq(reactionRolePanels.guildId, guildId)).orderBy(asc(reactionRolePanels.id)),
      db.select().from(musicQueue).where(eq(musicQueue.guildId, guildId)).orderBy(asc(musicQueue.position)),
      db.select().from(simMessages).where(eq(simMessages.guildId, guildId)).orderBy(asc(simMessages.id)),
      db.select().from(auditLogs).where(eq(auditLogs.guildId, guildId)).orderBy(desc(auditLogs.createdAt)).limit(60),
    ]);

    return NextResponse.json({
      guild,
      members,
      modCases: cases,
      shopItems: items,
      customCommands: commands,
      tickets: ticketList,
      giveaways: giveawayList,
      reactionRolePanels: rolePanels,
      musicQueue: tracks,
      simMessages: messages,
      auditLogs: logs,
    });
  } catch (err) {
    console.error("GET /api/guilds/[guildId] error:", err);
    return NextResponse.json({ error: "Error obteniendo datos del servidor" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ guildId: string }> }
) {
  try {
    await ensureSeeded();
    const { guildId } = await context.params;
    const body = await request.json();

    const [existing] = await db.select().from(guilds).where(eq(guilds.id, guildId)).limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Servidor no encontrado" }, { status: 404 });
    }

    const patchData: Partial<typeof guilds.$inferInsert> = {
      updatedAt: new Date(),
    };

    const changedParts: string[] = [];

    if (typeof body.name === "string" && body.name.trim()) {
      patchData.name = body.name.trim();
      changedParts.push("nombre");
    }
    if (typeof body.prefix === "string" && body.prefix.trim()) {
      patchData.prefix = body.prefix.trim().slice(0, 3);
      changedParts.push(`prefijo (${patchData.prefix})`);
    }
    if (typeof body.botNickname === "string" && body.botNickname.trim()) {
      patchData.botNickname = body.botNickname.trim();
      changedParts.push("apodo del bot");
    }
    if (typeof body.botStatus === "string") {
      patchData.botStatus = body.botStatus;
      changedParts.push("estado");
    }
    if (typeof body.botActivity === "string") {
      patchData.botActivity = body.botActivity;
      changedParts.push("actividad");
    }
    if (typeof body.discordClientId === "string") {
      patchData.discordClientId = body.discordClientId.trim();
      changedParts.push("Client ID de Discord");
    }
    if (body.modulesConfig && typeof body.modulesConfig === "object") {
      patchData.modulesConfig = { ...existing.modulesConfig, ...body.modulesConfig };
      changedParts.push("módulos");
    }
    if (body.automodConfig && typeof body.automodConfig === "object") {
      patchData.automodConfig = { ...existing.automodConfig, ...body.automodConfig };
      changedParts.push("reglas AutoMod");
    }
    if (body.economyConfig && typeof body.economyConfig === "object") {
      patchData.economyConfig = { ...existing.economyConfig, ...body.economyConfig };
      changedParts.push("economía");
    }
    if (body.levelingConfig && typeof body.levelingConfig === "object") {
      patchData.levelingConfig = { ...existing.levelingConfig, ...body.levelingConfig };
      changedParts.push("niveles & XP");
    }
    if (body.welcomeConfig && typeof body.welcomeConfig === "object") {
      patchData.welcomeConfig = { ...existing.welcomeConfig, ...body.welcomeConfig };
      changedParts.push("bienvenidas");
    }

    const [updated] = await db
      .update(guilds)
      .set(patchData)
      .where(eq(guilds.id, guildId))
      .returning();

    if (changedParts.length > 0) {
      await db.insert(auditLogs).values({
        guildId,
        category: "CONFIG",
        action: "Configuración actualizada",
        actor: "AdminDemo",
        details: `Cambios guardados en: ${changedParts.join(", ")}`,
        severity: "info",
      });
    }

    return NextResponse.json({ guild: updated });
  } catch (err) {
    console.error("PATCH /api/guilds/[guildId] error:", err);
    return NextResponse.json({ error: "Error guardando configuración" }, { status: 500 });
  }
}
