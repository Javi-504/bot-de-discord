import { NextResponse } from "next/server";
import { db } from "@/db";
import { customCommands, auditLogs } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { eq } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

const commandSchema = z.object({
  id: z.number().int().optional(),
  guildId: z.string().min(1),
  trigger: z.string().min(1).max(32),
  description: z.string().min(1).max(160),
  responseType: z.enum(["text", "embed"]).default("embed"),
  responseText: z.string().nullable().optional(),
  embedData: z
    .object({
      title: z.string().optional(),
      description: z.string().optional(),
      color: z.string().optional(),
      author: z.string().optional(),
      footer: z.string().optional(),
      thumbnail: z.string().optional(),
      imageUrl: z.string().optional(),
      timestamp: z.boolean().optional(),
      fields: z
        .array(
          z.object({
            name: z.string(),
            value: z.string(),
            inline: z.boolean().optional(),
          })
        )
        .optional(),
    })
    .nullable()
    .optional(),
  buttons: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        style: z.enum(["primary", "secondary", "success", "danger"]),
        emoji: z.string().optional(),
        url: z.string().optional(),
        action: z.string().optional(),
        payload: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
      })
    )
    .optional(),
  enabled: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const parsed = commandSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Comando inválido", details: parsed.error.issues }, { status: 400 });
    }

    const cleanTrigger = parsed.data.trigger
      .toLowerCase()
      .replace(/^[/!]/, "")
      .replace(/[^a-z0-9_-]/g, "");

    if (!cleanTrigger) {
      return NextResponse.json({ error: "El nombre del comando solo puede tener letras, números, - o _" }, { status: 400 });
    }

    if (parsed.data.id) {
      const [updated] = await db
        .update(customCommands)
        .set({
          trigger: cleanTrigger,
          description: parsed.data.description,
          responseType: parsed.data.responseType,
          responseText: parsed.data.responseText ?? "",
          embedData: parsed.data.embedData ?? null,
          buttons: parsed.data.buttons ?? [],
          enabled: parsed.data.enabled ?? true,
        })
        .where(eq(customCommands.id, parsed.data.id))
        .returning();
      return NextResponse.json({ command: updated });
    }

    const [created] = await db
      .insert(customCommands)
      .values({
        guildId: parsed.data.guildId,
        trigger: cleanTrigger,
        description: parsed.data.description,
        responseType: parsed.data.responseType,
        responseText: parsed.data.responseText ?? "",
        embedData: parsed.data.embedData ?? null,
        buttons: parsed.data.buttons ?? [],
        enabled: parsed.data.enabled ?? true,
      })
      .returning();

    await db.insert(auditLogs).values({
      guildId: parsed.data.guildId,
      category: "COMMAND",
      action: `Comando /${cleanTrigger} creado`,
      actor: "AdminDemo",
      details: parsed.data.description,
      severity: "success",
    });

    return NextResponse.json({ command: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/commands error:", err);
    return NextResponse.json({ error: "Error guardando comando" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const id = Number(body.id);
    const enabled = Boolean(body.enabled);
    if (!id) return NextResponse.json({ error: "ID requerido" }, { status: 400 });
    const [updated] = await db
      .update(customCommands)
      .set({ enabled })
      .where(eq(customCommands.id, id))
      .returning();
    return NextResponse.json({ command: updated });
  } catch (err) {
    console.error("PATCH /api/commands error:", err);
    return NextResponse.json({ error: "Error actualizando comando" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get("id") || "", 10);
    if (!id) return NextResponse.json({ error: "ID requerido" }, { status: 400 });
    await db.delete(customCommands).where(eq(customCommands.id, id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/commands error:", err);
    return NextResponse.json({ error: "Error eliminando comando" }, { status: 500 });
  }
}
