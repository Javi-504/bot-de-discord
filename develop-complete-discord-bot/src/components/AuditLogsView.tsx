"use client";

import React, { useState } from "react";
import { ScrollText, Search, Download, RefreshCw } from "lucide-react";
import type { HydratedGuildState } from "@/types/dashboard";

interface AuditLogsViewProps {
  state: HydratedGuildState;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: "success" | "warning" | "error") => void;
}

const CATEGORIES = ["ALL", "AUTOMOD", "MOD", "ECONOMY", "LEVELING", "TICKET", "GIVEAWAY", "MUSIC", "COMMAND", "CONFIG"];

export function AuditLogsView({ state, onRefresh, onToast }: AuditLogsViewProps) {
  const { guild, auditLogs } = state;
  const [cat, setCat] = useState("ALL");
  const [query, setQuery] = useState("");

  const filtered = auditLogs.filter((l) => {
    const matchCat = cat === "ALL" || l.category === cat;
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      l.action.toLowerCase().includes(q) ||
      l.actor.toLowerCase().includes(q) ||
      l.details.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aetheria-audit-${guild.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast("Logs de auditoría exportados (.json)");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <ScrollText className="h-5 w-5 text-slate-300" />
            Registro de Auditoría & Telemetría Persistente
          </h1>
          <p className="text-xs text-slate-400">
            Cada sanción, compra, bloqueo AutoMod, ticket o cambio de configuración queda trazado en PostgreSQL.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Actualizar
          </button>
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#5865F2] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#4752C4] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Exportar JSON
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold cursor-pointer ${
                  cat === c ? "bg-[#5865F2] text-white" : "bg-[#0D1018] text-slate-400 hover:text-white"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar eventos..."
              className="w-full sm:w-64 rounded-lg border border-white/10 bg-[#0B0D12] pl-8 pr-3 py-1.5 text-xs text-white"
            />
          </div>
        </div>

        <div className="divide-y divide-white/[0.05]">
          {filtered.map((log) => (
            <div key={log.id} className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span
                  className={`mt-0.5 rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                    log.severity === "danger"
                      ? "bg-rose-500/20 text-rose-300"
                      : log.severity === "warning"
                        ? "bg-amber-500/20 text-amber-300"
                        : log.severity === "success"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-indigo-500/20 text-indigo-300"
                  }`}
                >
                  {log.category}
                </span>
                <div>
                  <div className="text-xs font-semibold text-white">
                    {log.action}{" "}
                    <span className="font-normal text-slate-400">por {log.actor}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">{log.details}</div>
                </div>
              </div>
              <div className="font-mono text-[11px] text-slate-500 shrink-0">
                {new Date(log.createdAt).toLocaleString("es-ES")}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-500">
              No se encontraron eventos de auditoría.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
