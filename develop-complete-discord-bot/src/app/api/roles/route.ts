import { NextResponse } from "next/server";
import { db } from "@/db";
import { reactionRolePanels, guildMembers, auditLogs } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createPanelSchema = z.object({
  guildId: z.string().min(1),
  title: z.string().min(2).max(100),
  description: z.string().min(2).max(300),
  channelName: z.string().default("autoroles"),
  color: z.string().default("#5865F2"),
  roles: z.array(
    z.object({
      id: z.string(),
      emoji: z.string(),
      label: z.string(),
      roleName: z.string(),
      roleColor: z.string(),
      membersCount: z.number().int().default(0),
    })
  ),
});

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const parsed = createPanelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Panel inválido", details: parsed.error.issues }, { status: 400 });
    }
    const [panel] = await db.insert(reactionRolePanels).values(parsed.data).returning();
    await db.insert(auditLogs).values({
      guildId: parsed.data.guildId,
      category: "CONFIG",
      action: "Panel de Autoroles creado",
      actor: "AdminDemo",
      details: `${panel.title} (${panel.roles.length} roles en #${panel.channelName})`,
      severity: "success",
    });
    return NextResponse.json({ panel }, { status: 201 });
  } catch (err) {
    console.error("POST /api/roles error:", err);
    return NextResponse.json({ error: "Error creando panel" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const panelId = Number(body.panelId);
    const roleId = String(body.roleId || "");
    const username = String(body.username || "AdminDemo");

    const [panel] = await db
      .select()
      .from(reactionRolePanels)
      .where(eq(reactionRolePanels.id, panelId))
      .limit(1);
    if (!panel) return NextResponse.json({ error: "Panel no encontrado" }, { status: 404 });

    const option = panel.roles.find((r) => r.id === roleId);
    if (!option) return NextResponse.json({ error: "Rol no encontrado" }, { status: 404 });

    const [member] = await db
      .select()
      .from(guildMembers)
      .where(and(eq(guildMembers.guildId, panel.guildId), eq(guildMembers.username, username)))
      .limit(1);

    let added = true;
    if (member) {
      const has = member.roles.includes(option.roleName);
      added = !has;
      const nextRoles = has
        ? member.roles.filter((r) => r !== option.roleName)
        : [...member.roles, option.roleName];
      await db.update(guildMembers).set({ roles: nextRoles }).where(eq(guildMembers.id, member.id));
    }

    const updatedRoles = panel.roles.map((r) =>
      r.id === roleId
        ? { ...r, membersCount: Math.max(0, r.membersCount + (added ? 1 : -1)) }
        : r
    );
    const [updated] = await db
      .update(reactionRolePanels)
      .set({ roles: updatedRoles })
      .where(eq(reactionRolePanels.id, panelId))
      .returning();

    return NextResponse.json({ panel: updated, added, roleName: option.roleName });
  } catch (err) {
    console.error("PATCH /api/roles error:", err);
    return NextResponse.json({ error: "Error alternando rol" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get("id") || "", 10);
    if (!id) return NextResponse.json({ error: "ID requerido" }, { status: 400 });
    await db.delete(reactionRolePanels).where(eq(reactionRolePanels.id, id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/roles error:", err);
    return NextResponse.json({ error: "Error eliminando panel" }, { status: 500 });
  }
}
