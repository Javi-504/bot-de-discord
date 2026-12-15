import { NextResponse } from "next/server";
import { db } from "@/db";
import { giveaways, auditLogs } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { eq } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createGiveawaySchema = z.object({
  guildId: z.string().min(1),
  prize: z.string().min(2).max(120),
  description: z.string().min(2).max(240),
  channelName: z.string().default("sorteos"),
  hostUsername: z.string().default("AdminDemo"),
  winnersCount: z.number().int().min(1).max(10).default(1),
  durationHours: z.number().int().min(1).max(720).default(24),
});

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const parsed = createGiveawaySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Sorteo inválido", details: parsed.error.issues }, { status: 400 });
    }
    const { guildId, prize, description, channelName, hostUsername, winnersCount, durationHours } = parsed.data;
    const [created] = await db
      .insert(giveaways)
      .values({
        guildId,
        prize,
        description,
        channelName,
        hostUsername,
        winnersCount,
        participants: [hostUsername],
        winners: [],
        status: "active",
        endsAt: new Date(Date.now() + durationHours * 3600 * 1000),
      })
      .returning();

    await db.insert(auditLogs).values({
      guildId,
      category: "GIVEAWAY",
      action: "Nuevo sorteo publicado",
      actor: hostUsername,
      details: `${prize} (${winnersCount} ganador/es en #${channelName})`,
      severity: "success",
    });

    return NextResponse.json({ giveaway: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/giveaways error:", err);
    return NextResponse.json({ error: "Error creando sorteo" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const id = Number(body.id);
    const action = String(body.action || "");
    const username = String(body.username || "AdminDemo");

    const [gw] = await db.select().from(giveaways).where(eq(giveaways.id, id)).limit(1);
    if (!gw) return NextResponse.json({ error: "Sorteo no encontrado" }, { status: 404 });

    if (action === "join") {
      const nextParticipants = gw.participants.includes(username)
        ? gw.participants
        : [...gw.participants, username];
      const [updated] = await db
        .update(giveaways)
        .set({ participants: nextParticipants })
        .where(eq(giveaways.id, id))
        .returning();
      return NextResponse.json({ giveaway: updated });
    }

    if (action === "end" || action === "reroll") {
      const pool = [...gw.participants];
      const picked: string[] = [];
      const targetCount = Math.min(gw.winnersCount, pool.length);
      for (let i = 0; i < targetCount; i++) {
        const randIdx = Math.floor(Math.random() * pool.length);
        picked.push(pool.splice(randIdx, 1)[0]);
      }
      const [updated] = await db
        .update(giveaways)
        .set({ status: "ended", winners: picked, endsAt: new Date() })
        .where(eq(giveaways.id, id))
        .returning();

      await db.insert(auditLogs).values({
        guildId: gw.guildId,
        category: "GIVEAWAY",
        action: action === "reroll" ? "Ganador resortado (Reroll)" : "Sorteo finalizado",
        actor: username,
        details: `${gw.prize} — Ganador(es): ${picked.join(", ") || "Sin participantes"}`,
        severity: "success",
      });

      return NextResponse.json({ giveaway: updated });
    }

    return NextResponse.json({ error: "Acción desconocida" }, { status: 400 });
  } catch (err) {
    console.error("PATCH /api/giveaways error:", err);
    return NextResponse.json({ error: "Error actualizando sorteo" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get("id") || "", 10);
    if (!id) return NextResponse.json({ error: "ID requerido" }, { status: 400 });
    await db.delete(giveaways).where(eq(giveaways.id, id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/giveaways error:", err);
    return NextResponse.json({ error: "Error eliminando sorteo" }, { status: 500 });
  }
}
