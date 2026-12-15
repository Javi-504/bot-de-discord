import { NextResponse } from "next/server";
import { db } from "@/db";
import { tickets, auditLogs } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createTicketSchema = z.object({
  guildId: z.string().min(1),
  category: z.string().min(2),
  subject: z.string().min(2).max(160),
  creatorUsername: z.string().default("AdminDemo"),
  priority: z.enum(["baja", "media", "alta", "urgente"]).default("media"),
});

const patchTicketSchema = z.object({
  id: z.number().int(),
  action: z.enum(["claim", "reply", "close", "reopen", "priority"]),
  actor: z.string().default("AdminDemo"),
  isStaff: z.boolean().default(true),
  message: z.string().optional(),
  priority: z.enum(["baja", "media", "alta", "urgente"]).optional(),
});

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const parsed = createTicketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Ticket inválido", details: parsed.error.issues }, { status: 400 });
    }
    const { guildId, category, subject, creatorUsername, priority } = parsed.data;
    const latest = await db
      .select({ ticketNumber: tickets.ticketNumber })
      .from(tickets)
      .where(eq(tickets.guildId, guildId))
      .orderBy(desc(tickets.ticketNumber))
      .limit(1);
    const nextNum = (latest[0]?.ticketNumber ?? 40) + 1;
    const channelName = `ticket-${String(nextNum).padStart(4, "0")}`;

    const [created] = await db
      .insert(tickets)
      .values({
        guildId,
        ticketNumber: nextNum,
        channelName,
        category,
        subject,
        creatorUserId: "900100200300400001",
        creatorUsername,
        priority,
        status: "open",
        messages: [
          {
            id: `m-${Date.now()}`,
            author: "Aetheria",
            isStaff: true,
            isBot: true,
            content: `Ticket #${String(nextNum).padStart(4, "0")} iniciado en categoría **${category}**. Asunto: **${subject}**`,
            timestamp: "Ahora mismo",
          },
        ],
      })
      .returning();

    await db.insert(auditLogs).values({
      guildId,
      category: "TICKET",
      action: `Ticket #${nextNum} creado`,
      actor: creatorUsername,
      details: `${category}: ${subject}`,
      severity: "info",
    });

    return NextResponse.json({ ticket: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/tickets error:", err);
    return NextResponse.json({ error: "Error creando ticket" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const parsed = patchTicketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Operación inválida", details: parsed.error.issues }, { status: 400 });
    }
    const { id, action, actor, isStaff, message, priority } = parsed.data;
    const [tk] = await db.select().from(tickets).where(eq(tickets.id, id)).limit(1);
    if (!tk) return NextResponse.json({ error: "Ticket no encontrado" }, { status: 404 });

    const nextMessages = [...tk.messages];
    const patch: Partial<typeof tickets.$inferInsert> = {};

    if (action === "claim") {
      patch.claimedBy = actor;
      patch.status = "claimed";
      nextMessages.push({
        id: `m-${Date.now()}`,
        author: "Aetheria",
        isStaff: true,
        isBot: true,
        content: `✅ **${actor}** ha reclamado este ticket y se encargará de tu caso.`,
        timestamp: "Ahora mismo",
      });
      patch.messages = nextMessages;
    } else if (action === "reply" && message?.trim()) {
      nextMessages.push({
        id: `m-${Date.now()}`,
        author: actor,
        isStaff,
        content: message.trim(),
        timestamp: "Ahora mismo",
      });
      patch.messages = nextMessages;
    } else if (action === "close") {
      patch.status = "closed";
      patch.closedAt = new Date();
      nextMessages.push({
        id: `m-${Date.now()}`,
        author: "Aetheria",
        isStaff: true,
        isBot: true,
        content: `🔒 Ticket cerrado por **${actor}**. Transcripción guardada automáticamente en PostgreSQL.`,
        timestamp: "Ahora mismo",
      });
      patch.messages = nextMessages;
    } else if (action === "reopen") {
      patch.status = "open";
      patch.closedAt = null;
    } else if (action === "priority" && priority) {
      patch.priority = priority;
    }

    const [updated] = await db.update(tickets).set(patch).where(eq(tickets.id, id)).returning();

    await db.insert(auditLogs).values({
      guildId: tk.guildId,
      category: "TICKET",
      action: `Ticket #${tk.ticketNumber} — ${action.toUpperCase()}`,
      actor,
      details: tk.subject,
      severity: action === "close" ? "success" : "info",
    });

    return NextResponse.json({ ticket: updated });
  } catch (err) {
    console.error("PATCH /api/tickets error:", err);
    return NextResponse.json({ error: "Error actualizando ticket" }, { status: 500 });
  }
}
