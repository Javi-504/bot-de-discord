"use client";

import React, { useState, useEffect } from "react";
import {
  Shield,
  ShieldAlert,
  Plus,
  X,
  Save,
  Gavel,
  Search,
  AlertTriangle,
  Archive,
} from "lucide-react";
import type { HydratedGuildState } from "@/types/dashboard";
import type { AutomodConfig } from "@/db/schema";

interface ModerationViewProps {
  state: HydratedGuildState;
  onPatchGuild: (patch: Record<string, unknown>, msg?: string) => Promise<void>;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: "success" | "warning" | "error") => void;
}

export function ModerationView({
  state,
  onPatchGuild,
  onRefresh,
  onToast,
}: ModerationViewProps) {
  const { guild, members, modCases } = state;
  const [automod, setAutomod] = useState<AutomodConfig>(guild.automodConfig);
  const [newWord, setNewWord] = useState("");
  const [savingAm, setSavingAm] = useState(false);

  // Manual sanction form
  const [targetMemberId, setTargetMemberId] = useState<number>(
    members.find((m) => m.username !== "AdminDemo")?.id ?? members[0]?.id ?? 0
  );
  const [action, setAction] = useState<
    "WARN" | "TIMEOUT" | "KICK" | "BAN" | "UNMUTE" | "UNBAN" | "CLEAR_WARNS"
  >("WARN");
  const [reason, setReason] = useState("");
  const [duration, setDuration] = useState("15m");
  const [submitting, setSubmitting] = useState(false);

  // Filter cases
  const [caseQuery, setCaseQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");

  useEffect(() => {
    setAutomod(guild.automodConfig);
  }, [guild.id, guild.automodConfig]);

  useEffect(() => {
    if (!members.some((m) => m.id === targetMemberId) && members[0]) {
      setTargetMemberId(members[0].id);
    }
  }, [members, targetMemberId]);

  const handleSaveAutomod = async () => {
    setSavingAm(true);
    try {
      await onPatchGuild({ automodConfig: automod }, "Reglas de AutoMod actualizadas en PostgreSQL");
    } finally {
      setSavingAm(false);
    }
  };

  const addBannedWord = () => {
    const clean = newWord.trim().toLowerCase();
    if (!clean) return;
    if (automod.bannedWords.includes(clean)) {
      setNewWord("");
      return;
    }
    setAutomod({ ...automod, bannedWords: [...automod.bannedWords, clean] });
    setNewWord("");
  };

  const removeBannedWord = (word: string) => {
    setAutomod({
      ...automod,
      bannedWords: automod.bannedWords.filter((w) => w !== word),
    });
  };

  const handleApplySanction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetMemberId || !reason.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guildId: guild.id,
          memberId: targetMemberId,
          action,
          reason: reason.trim(),
          duration: action === "TIMEOUT" ? duration : undefined,
        }),
      });
      if (!res.ok) {
        onToast("No se pudo registrar la sanción", "error");
        return;
      }
      setReason("");
      onToast(`Sanción ${action} registrada correctamente`);
      await onRefresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleArchiveCase = async (id: number) => {
    await fetch(`/api/moderation?id=${id}`, { method: "DELETE" });
    onToast("Caso archivado");
    await onRefresh();
  };

  const filteredCases = modCases.filter((c) => {
    const matchesAction = actionFilter === "ALL" || c.action === actionFilter;
    const q = caseQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      c.targetUsername.toLowerCase().includes(q) ||
      c.reason.toLowerCase().includes(q) ||
      String(c.caseNumber).includes(q);
    return matchesAction && matchesQuery;
  });

  const shields: Array<{ key: keyof Pick<AutomodConfig, "antiSpam" | "antiLinks" | "antiInvites" | "antiCaps" | "antiRaid">; label: string; desc: string; danger?: boolean }> = [
    { key: "antiSpam", label: "Anti-Spam Inteligente", desc: "Detecta mensajes repetidos y ráfagas en segundos." },
    { key: "antiLinks", label: "Bloqueo Anti-Links", desc: "Intercepta URLs externas no autorizadas en chat." },
    { key: "antiInvites", label: "Anti-Invitaciones Discord", desc: "Bloquea enlaces discord.gg de otros servidores." },
    { key: "antiCaps", label: "Filtro Anti-Mayúsculas", desc: "Advierte mensajes largos con más del 75% MAYÚSCULAS." },
    { key: "antiRaid", label: "Modo Anti-Raid (Pánico)", desc: "Aumenta la verificación y bloquea ingresos masivos.", danger: true },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Shield className="h-5 w-5 text-rose-400" />
            Moderación & Escudo AutoMod
          </h1>
          <p className="text-xs text-slate-400">
            Todas las reglas configuradas aquí protegen el chat del Simulador en vivo y tu bot exportado.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveAutomod}
          disabled={savingAm}
          className="inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#4752C4] disabled:opacity-50 cursor-pointer"
        >
          <Save className="h-3.5 w-3.5" />
          {savingAm ? "Guardando..." : "Guardar Reglas AutoMod"}
        </button>
      </div>

      {/* AutoMod Rules + Manual Sanction */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: AutoMod Shields & Filters */}
        <div className="xl:col-span-7 space-y-4">
          <div className="rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-400" /> Escudos Automáticos
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {shields.map((s) => {
                const active = automod[s.key];
                return (
                  <div
                    key={s.key}
                    className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 transition ${
                      s.danger && active
                        ? "border-rose-500/40 bg-rose-500/10"
                        : active
                          ? "border-emerald-500/25 bg-[#161B29]"
                          : "border-white/[0.06] bg-[#0D1018]"
                    }`}
                  >
                    <div>
                      <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                        {s.danger && <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />}
                        {s.label}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">{s.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAutomod({ ...automod, [s.key]: !active })}
                      className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition ${
                        active ? (s.danger ? "bg-rose-500" : "bg-emerald-500") : "bg-slate-700"
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${
                          active ? "translate-x-4.5" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Escalation Thresholds */}
            <div className="grid grid-cols-1 gap-3 border-t border-white/[0.06] pt-4 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Máx. Menciones</label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={automod.maxMentions}
                  onChange={(e) => setAutomod({ ...automod, maxMentions: Number(e.target.value) || 5 })}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Warns → Mute</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={automod.warnThresholdMute}
                  onChange={(e) => setAutomod({ ...automod, warnThresholdMute: Number(e.target.value) || 3 })}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 font-mono text-sm text-amber-300"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Duración Mute (m)</label>
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={automod.muteDurationMin}
                  onChange={(e) => setAutomod({ ...automod, muteDurationMin: Number(e.target.value) || 15 })}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Warns → Ban</label>
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={automod.warnThresholdBan}
                  onChange={(e) => setAutomod({ ...automod, warnThresholdBan: Number(e.target.value) || 5 })}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 font-mono text-sm text-rose-400"
                />
              </div>
            </div>

            {/* Banned Words */}
            <div className="border-t border-white/[0.06] pt-4 space-y-2.5">
              <label className="block text-xs font-semibold text-white">
                Diccionario de Palabras Prohibidas ({automod.bannedWords.length})
              </label>
              <div className="flex gap-2">
                <input
                  value={newWord}
                  onChange={(e) => setNewWord(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addBannedWord();
                    }
                  }}
                  placeholder="Añadir palabra bloqueada (ej: estafa, hack)..."
                  className="flex-1 rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-sm text-white placeholder-slate-500 focus:border-[#5865F2] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addBannedWord}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Añadir
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {automod.bannedWords.map((word) => (
                  <span
                    key={word}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 font-mono text-xs text-rose-300"
                  >
                    {word}
                    <button
                      type="button"
                      onClick={() => removeBannedWord(word)}
                      className="text-rose-400 hover:text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Quick Sanction Console */}
        <div className="xl:col-span-5">
          <form
            onSubmit={handleApplySanction}
            className="rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-4 h-full"
          >
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Gavel className="h-4 w-4 text-rose-400" /> Consola de Sanción Directa
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Aplica advertencias, timeouts o levantamientos con registro de caso automático.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Miembro Objetivo</label>
              <select
                value={targetMemberId}
                onChange={(e) => setTargetMemberId(Number(e.target.value))}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-white focus:border-[#5865F2] focus:outline-none"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    @{m.username} — {m.warningsCount} warns {m.isMuted ? "(Muteado)" : ""}{" "}
                    {m.isBanned ? "(Baneado)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Acción</label>
                <select
                  value={action}
                  onChange={(e) => setAction(e.target.value as typeof action)}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-white focus:border-[#5865F2] focus:outline-none"
                >
                  <option value="WARN">⚠️ Advertir (WARN)</option>
                  <option value="TIMEOUT">🔇 Silenciar (TIMEOUT)</option>
                  <option value="KICK">👢 Expulsar (KICK)</option>
                  <option value="BAN">🔨 Banear (BAN)</option>
                  <option value="UNMUTE">🔊 Quitar Mute</option>
                  <option value="UNBAN">✅ Desbanear</option>
                  <option value="CLEAR_WARNS">🧹 Limpiar Warns</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Duración</label>
                <input
                  value={duration}
                  disabled={action !== "TIMEOUT"}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="15m, 1h, 1d"
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-white disabled:opacity-40"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Motivo del Caso
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                placeholder="Describe la infracción o motivo de la decisión..."
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-[#5865F2] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !reason.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
            >
              <Gavel className="h-4 w-4" />
              {submitting ? "Aplicando..." : `Ejecutar ${action}`}
            </button>
          </form>
        </div>
      </div>

      {/* Cases Table */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#121520] p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-white">
            Historial de Casos de Moderación ({filteredCases.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                value={caseQuery}
                onChange={(e) => setCaseQuery(e.target.value)}
                placeholder="Buscar usuario, motivo o #caso..."
                className="rounded-lg border border-white/10 bg-[#0B0D12] pl-8 pr-3 py-1.5 text-xs text-white focus:border-[#5865F2] focus:outline-none"
              />
            </div>
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="rounded-lg border border-white/10 bg-[#0B0D12] px-2.5 py-1.5 text-xs text-white"
            >
              <option value="ALL">Todas las acciones</option>
              <option value="AUTOMOD">AUTOMOD</option>
              <option value="WARN">WARN</option>
              <option value="TIMEOUT">TIMEOUT</option>
              <option value="KICK">KICK</option>
              <option value="BAN">BAN</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.06] text-slate-400">
                <th className="pb-2.5 font-medium">Caso</th>
                <th className="pb-2.5 font-medium">Acción</th>
                <th className="pb-2.5 font-medium">Usuario</th>
                <th className="pb-2.5 font-medium">Moderador</th>
                <th className="pb-2.5 font-medium">Motivo</th>
                <th className="pb-2.5 font-medium">Estado</th>
                <th className="pb-2.5 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {filteredCases.map((c) => (
                <tr key={c.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 font-mono text-slate-300">#{c.caseNumber}</td>
                  <td className="py-3">
                    <span
                      className={`inline-flex rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                        c.action === "BAN" || c.action === "KICK"
                          ? "bg-rose-500/20 text-rose-300"
                          : c.action === "TIMEOUT" || c.action === "AUTOMOD"
                            ? "bg-amber-500/20 text-amber-300"
                            : c.action === "WARN"
                              ? "bg-yellow-500/15 text-yellow-300"
                              : "bg-emerald-500/15 text-emerald-300"
                      }`}
                    >
                      {c.action} {c.duration ? `(${c.duration})` : ""}
                    </span>
                  </td>
                  <td className="py-3 font-medium text-white">@{c.targetUsername}</td>
                  <td className="py-3 text-slate-300">
                    {c.moderatorUsername}
                    {c.automated && (
                      <span className="ml-1.5 rounded bg-indigo-500/20 px-1 py-0.2 text-[9px] text-indigo-300">
                        AUTO
                      </span>
                    )}
                  </td>
                  <td className="py-3 max-w-xs truncate text-slate-400">{c.reason}</td>
                  <td className="py-3">
                    <span className={c.active ? "text-amber-300" : "text-slate-500"}>
                      {c.active ? "● Activo" : "Archivado"}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    {c.active && (
                      <button
                        type="button"
                        onClick={() => handleArchiveCase(c.id)}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-slate-400 hover:bg-white/5 hover:text-white cursor-pointer"
                      >
                        <Archive className="h-3 w-3" /> Archivar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filteredCases.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No se encontraron casos de moderación con este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
