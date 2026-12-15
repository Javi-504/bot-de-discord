"use client";

import React, { useState, useEffect } from "react";
import {
  Ticket,
  Plus,
  Send,
  UserCheck,
  Lock,
  Unlock,
  Download,
  Hash,
} from "lucide-react";
import type { HydratedGuildState } from "@/types/dashboard";
import { renderDiscordMarkdown } from "./DiscordEmbedPreview";

interface TicketsViewProps {
  state: HydratedGuildState;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: "success" | "warning" | "error") => void;
}

export function TicketsView({ state, onRefresh, onToast }: TicketsViewProps) {
  const { guild, tickets } = state;
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "closed">("all");
  const [selectedId, setSelectedId] = useState<number>(tickets[0]?.id ?? 0);
  const [replyText, setReplyText] = useState("");
  const [replyAsStaff, setReplyAsStaff] = useState(true);

  // Create Ticket inline form
  const [showNew, setShowNew] = useState(false);
  const [newCategory, setNewCategory] = useState("Soporte Técnico");
  const [newSubject, setNewSubject] = useState("");
  const [newPriority, setNewPriority] = useState<"baja" | "media" | "alta" | "urgente">("media");

  useEffect(() => {
    if (!tickets.some((t) => t.id === selectedId) && tickets[0]) {
      setSelectedId(tickets[0].id);
    }
  }, [tickets, selectedId]);

  const filtered = tickets.filter((t) => {
    if (statusFilter === "open") return t.status !== "closed";
    if (statusFilter === "closed") return t.status === "closed";
    return true;
  });

  const selected = tickets.find((t) => t.id === selectedId) ?? filtered[0] ?? null;

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.trim()) return;
    const res = await fetch("/api/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        guildId: guild.id,
        category: newCategory,
        subject: newSubject.trim(),
        priority: newPriority,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setNewSubject("");
      setShowNew(false);
      setSelectedId(data.ticket.id);
      onToast(`Ticket #${data.ticket.ticketNumber} abierto`);
      await onRefresh();
    }
  };

  const patchTicket = async (payload: Record<string, unknown>, toastMsg?: string) => {
    if (!selected) return;
    const res = await fetch("/api/tickets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: selected.id, ...payload }),
    });
    if (res.ok) {
      if (toastMsg) onToast(toastMsg);
      await onRefresh();
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || !selected) return;
    const msg = replyText.trim();
    setReplyText("");
    await patchTicket({
      action: "reply",
      actor: replyAsStaff ? "AdminDemo (Staff)" : selected.creatorUsername,
      isStaff: replyAsStaff,
      message: msg,
    });
  };

  const handleExportTranscript = () => {
    if (!selected) return;
    const lines = [
      `=== TRANSCRIPCIÓN DE TICKET #${String(selected.ticketNumber).padStart(4, "0")} ===`,
      `Servidor: ${guild.name}`,
      `Canal: #${selected.channelName}`,
      `Categoría: ${selected.category} | Prioridad: ${selected.priority.toUpperCase()}`,
      `Asunto: ${selected.subject}`,
      `Creador: @${selected.creatorUsername} | Staff: ${selected.claimedBy || "Sin asignar"}`,
      `Estado: ${selected.status.toUpperCase()}`,
      "------------------------------------------------------------",
      ...selected.messages.map((m) => `[${m.timestamp}] ${m.author}${m.isStaff ? " (STAFF)" : ""}: ${m.content}`),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selected.channelName}-transcripcion.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onToast("Transcripción descargada (.txt)");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Ticket className="h-5 w-5 text-sky-400" />
            Mesa de Tickets de Soporte & Transcripciones
          </h1>
          <p className="text-xs text-slate-400">
            Reclama tickets, responde como Staff en tiempo real y exporta transcripciones completas.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNew(!showNew)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4752C4] cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Nuevo Ticket
        </button>
      </div>

      {showNew && (
        <form
          onSubmit={handleCreateTicket}
          className="grid grid-cols-1 gap-3 rounded-2xl border border-[#5865F2]/30 bg-[#121626] p-4 sm:grid-cols-12"
        >
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="sm:col-span-3 rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white"
          >
            <option>Soporte Técnico</option>
            <option>Reportar Usuario</option>
            <option>Compras & VIP</option>
            <option>Postulación Staff</option>
          </select>
          <input
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
            required
            placeholder="Asunto del ticket..."
            className="sm:col-span-5 rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white"
          />
          <select
            value={newPriority}
            onChange={(e) => setNewPriority(e.target.value as typeof newPriority)}
            className="sm:col-span-2 rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white"
          >
            <option value="baja">Prioridad Baja</option>
            <option value="media">Prioridad Media</option>
            <option value="alta">Prioridad Alta</option>
            <option value="urgente">Urgente</option>
          </select>
          <button
            type="submit"
            className="sm:col-span-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
          >
            Abrir Canal
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 min-h-[540px]">
        {/* Ticket Queue List */}
        <div className="lg:col-span-4 flex flex-col rounded-2xl border border-white/[0.08] bg-[#121520] overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.06] p-3">
            <span className="text-xs font-semibold text-slate-300">
              Cola ({filtered.length})
            </span>
            <div className="flex gap-1">
              {(["all", "open", "closed"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStatusFilter(f)}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                    statusFilter === f ? "bg-[#5865F2] text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  {f === "all" ? "Todos" : f === "open" ? "Abiertos" : "Cerrados"}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.05]">
            {filtered.map((tk) => (
              <button
                key={tk.id}
                type="button"
                onClick={() => setSelectedId(tk.id)}
                className={`w-full p-3.5 text-left transition cursor-pointer ${
                  selected?.id === tk.id ? "bg-[#1C2133]" : "hover:bg-white/[0.02]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-white">
                    <Hash className="h-3 w-3 text-slate-400" />
                    {tk.channelName}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                      tk.status === "open"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : tk.status === "claimed"
                          ? "bg-sky-500/20 text-sky-300"
                          : "bg-slate-700 text-slate-400"
                    }`}
                  >
                    {tk.status === "open" ? "Abierto" : tk.status === "claimed" ? "Reclamado" : "Cerrado"}
                  </span>
                </div>
                <div className="mt-1 text-xs font-medium text-slate-200 line-clamp-1">
                  {tk.subject}
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                  <span>@{tk.creatorUsername} • {tk.category}</span>
                  <span className="uppercase font-mono text-[10px] text-amber-300">{tk.priority}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Active Ticket Conversation */}
        <div className="lg:col-span-8 flex flex-col rounded-2xl border border-white/[0.08] bg-[#121520] overflow-hidden">
          {selected ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-[#161A28] px-4 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-white">#{selected.channelName}</span>
                    <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] text-slate-300">
                      {selected.category}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {selected.subject} • Creado por <strong className="text-slate-200">@{selected.creatorUsername}</strong>
                    {selected.claimedBy && ` • Atiende: ${selected.claimedBy}`}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selected.status !== "closed" && !selected.claimedBy && (
                    <button
                      type="button"
                      onClick={() => patchTicket({ action: "claim", actor: "AdminDemo" }, "Ticket reclamado")}
                      className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                    >
                      <UserCheck className="h-3.5 w-3.5" /> Reclamar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleExportTranscript}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" /> Transcripción
                  </button>
                  {selected.status !== "closed" ? (
                    <button
                      type="button"
                      onClick={() => patchTicket({ action: "close", actor: "AdminDemo" }, "Ticket cerrado")}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
                    >
                      <Lock className="h-3.5 w-3.5" /> Cerrar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => patchTicket({ action: "reopen", actor: "AdminDemo" }, "Ticket reabierto")}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                    >
                      <Unlock className="h-3.5 w-3.5" /> Reabrir
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#0E111A]">
                {selected.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl border p-3 text-sm ${
                      m.isBot
                        ? "border-[#5865F2]/30 bg-[#5865F2]/10"
                        : m.isStaff
                          ? "border-emerald-500/20 bg-emerald-500/5 ml-6"
                          : "border-white/[0.07] bg-[#161B29] mr-6"
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold text-white flex items-center gap-1.5">
                        {m.author}
                        {m.isBot && (
                          <span className="rounded bg-[#5865F2] px-1 text-[9px] font-bold">BOT</span>
                        )}
                        {m.isStaff && !m.isBot && (
                          <span className="rounded bg-emerald-500/20 px-1.5 text-[9px] text-emerald-300">STAFF</span>
                        )}
                      </span>
                      <span className="text-[11px] text-slate-500">{m.timestamp}</span>
                    </div>
                    <div className="text-xs leading-relaxed text-slate-200">
                      {renderDiscordMarkdown(m.content)}
                    </div>
                  </div>
                ))}
              </div>

              {selected.status !== "closed" && (
                <form
                  onSubmit={handleSendReply}
                  className="border-t border-white/[0.06] bg-[#161A28] p-3 flex flex-wrap items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => setReplyAsStaff(!replyAsStaff)}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                      replyAsStaff
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : "border-white/10 bg-[#0B0D12] text-slate-300"
                    }`}
                  >
                    {replyAsStaff ? "Responder: Staff" : `Responder: @${selected.creatorUsername}`}
                  </button>
                  <input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Escribe una respuesta en el canal privado del ticket..."
                    className="flex-1 rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-sm text-white focus:border-[#5865F2] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#5865F2] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4752C4] cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" /> Enviar
                  </button>
                </form>
              )}
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
              Selecciona o crea un ticket para comenzar.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
