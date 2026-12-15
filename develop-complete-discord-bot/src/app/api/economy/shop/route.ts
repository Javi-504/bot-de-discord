import { NextResponse } from "next/server";
import { db } from "@/db";
import { shopItems, guildMembers, auditLogs } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { eq } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createItemSchema = z.object({
  guildId: z.string().min(1),
  name: z.string().min(2).max(80),
  description: z.string().min(2).max(240),
  icon: z.string().min(1).max(8).default("🎁"),
  price: z.number().int().min(1),
  category: z.string().default("Rol"),
  roleGranted: z.string().nullable().optional(),
  stock: z.number().int().min(0).nullable().optional(),
});

const adjustMemberSchema = z.object({
  guildId: z.string().min(1),
  memberId: z.number().int(),
  walletDelta: z.number().int().optional(),
  bankDelta: z.number().int().optional(),
  xpDelta: z.number().int().optional(),
});

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const parsed = createItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Artículo inválido", details: parsed.error.issues }, { status: 400 });
    }
    const [item] = await db
      .insert(shopItems)
      .values({
        guildId: parsed.data.guildId,
        name: parsed.data.name,
        description: parsed.data.description,
        icon: parsed.data.icon,
        price: parsed.data.price,
        category: parsed.data.category,
        roleGranted: parsed.data.roleGranted || null,
        stock: parsed.data.stock ?? null,
      })
      .returning();

    await db.insert(auditLogs).values({
      guildId: parsed.data.guildId,
      category: "ECONOMY",
      action: "Artículo añadido a Tienda",
      actor: "AdminDemo",
      details: `${item.icon} ${item.name} (${item.price} monedas)`,
      severity: "success",
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    console.error("POST /api/economy/shop error:", err);
    return NextResponse.json({ error: "Error creando artículo" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const parsed = adjustMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Ajuste inválido", details: parsed.error.issues }, { status: 400 });
    }
    const [member] = await db
      .select()
      .from(guildMembers)
      .where(eq(guildMembers.id, parsed.data.memberId))
      .limit(1);
    if (!member) return NextResponse.json({ error: "Miembro no encontrado" }, { status: 404 });

    const nextWallet = Math.max(0, member.wallet + (parsed.data.walletDelta ?? 0));
    const nextBank = Math.max(0, member.bank + (parsed.data.bankDelta ?? 0));
    const nextXp = Math.max(0, member.xp + (parsed.data.xpDelta ?? 0));
    const nextLevel = Math.max(1, Math.floor(Math.pow(nextXp / 120, 1 / 1.65)) + 1);

    const [updated] = await db
      .update(guildMembers)
      .set({ wallet: nextWallet, bank: nextBank, xp: nextXp, level: nextLevel })
      .where(eq(guildMembers.id, member.id))
      .returning();

    await db.insert(auditLogs).values({
      guildId: parsed.data.guildId,
      category: parsed.data.xpDelta ? "LEVELING" : "ECONOMY",
      action: "Ajuste administrativo de perfil",
      actor: "AdminDemo",
      details: `Actualizado @${member.username} (Billetera: ${nextWallet}, XP: ${nextXp})`,
      severity: "info",
    });

    return NextResponse.json({ member: updated });
  } catch (err) {
    console.error("PATCH /api/economy/shop error:", err);
    return NextResponse.json({ error: "Error ajustando miembro" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get("id") || "", 10);
    if (!id) return NextResponse.json({ error: "ID requerido" }, { status: 400 });
    await db.delete(shopItems).where(eq(shopItems.id, id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/economy/shop error:", err);
    return NextResponse.json({ error: "Error eliminando artículo" }, { status: 500 });
  }
}
