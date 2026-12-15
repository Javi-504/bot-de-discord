import { NextResponse } from "next/server";
import { db } from "@/db";
import { guildMembers, modCases, auditLogs } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

const modActionSchema = z.object({
  guildId: z.string().min(1),
  memberId: z.number().int(),
  action: z.enum(["WARN", "TIMEOUT", "KICK", "BAN", "UNMUTE", "UNBAN", "CLEAR_WARNS"]),
  reason: z.string().min(1).max(300),
  duration: z.string().optional(),
  moderatorUsername: z.string().default("AdminDemo"),
});

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const parsed = modActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos", details: parsed.error.issues }, { status: 400 });
    }

    const { guildId, memberId, action, reason, duration, moderatorUsername } = parsed.data;
    const [member] = await db
      .select()
      .from(guildMembers)
      .where(and(eq(guildMembers.id, memberId), eq(guildMembers.guildId, guildId)))
      .limit(1);

    if (!member) {
      return NextResponse.json({ error: "Miembro no encontrado" }, { status: 404 });
    }

    const latest = await db
      .select({ caseNumber: modCases.caseNumber })
      .from(modCases)
      .where(eq(modCases.guildId, guildId))
      .orderBy(desc(modCases.caseNumber))
      .limit(1);
    const caseNumber = (latest[0]?.caseNumber ?? 100) + 1;

    const memberUpdate: Partial<typeof guildMembers.$inferInsert> = {};
    if (action === "WARN") memberUpdate.warningsCount = member.warningsCount + 1;
    if (action === "TIMEOUT") memberUpdate.isMuted = true;
    if (action === "UNMUTE") memberUpdate.isMuted = false;
    if (action === "BAN") memberUpdate.isBanned = true;
    if (action === "UNBAN") memberUpdate.isBanned = false;
    if (action === "CLEAR_WARNS") memberUpdate.warningsCount = 0;

    if (Object.keys(memberUpdate).length > 0) {
      await db.update(guildMembers).set(memberUpdate).where(eq(guildMembers.id, member.id));
    }

    const [created] = await db
      .insert(modCases)
      .values({
        guildId,
        caseNumber,
        action,
        targetUserId: member.discordUserId,
        targetUsername: member.username,
        moderatorUsername,
        reason,
        duration: duration ?? null,
        automated: false,
        active: !["UNMUTE", "UNBAN", "CLEAR_WARNS"].includes(action),
      })
      .returning();

    await db.insert(auditLogs).values({
      guildId,
      category: "MOD",
      action: `${action} — Caso #${caseNumber}`,
      actor: moderatorUsername,
      details: `${member.username}: ${reason}`,
      severity: ["BAN", "KICK", "TIMEOUT"].includes(action) ? "danger" : action === "WARN" ? "warning" : "success",
    });

    return NextResponse.json({ modCase: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/moderation error:", err);
    return NextResponse.json({ error: "Error aplicando sanción" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get("id") || "", 10);
    if (!id) return NextResponse.json({ error: "ID requerido" }, { status: 400 });
    await db.update(modCases).set({ active: false }).where(eq(modCases.id, id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/moderation error:", err);
    return NextResponse.json({ error: "Error archivando caso" }, { status: 500 });
  }
}
