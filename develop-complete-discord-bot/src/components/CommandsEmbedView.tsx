"use client";

import React, { useState } from "react";
import {
  Terminal,
  Plus,
  Trash2,
  Play,
  Sparkles,
  Search,
  Edit3,
  Check,
} from "lucide-react";
import type { CustomCommandRecord, HydratedGuildState } from "@/types/dashboard";
import type { DiscordEmbedData, EmbedField } from "@/db/schema";
import { BOT_COMMANDS } from "@/lib/bot-catalog";
import { DiscordEmbedPreview } from "./DiscordEmbedPreview";

const COLOR_PRESETS = ["#5865F2", "#00D2FF", "#23A55A", "#F0B232", "#DA373C", "#A855F7", "#EC4899"];
const VARIABLES = ["{user}", "{server}", "{memberCount}", "{level}", "{balance}"];

interface CommandsEmbedViewProps {
  state: HydratedGuildState;
  onRefresh: () => Promise<void>;
  onTestCommand: (command: string) => void;
  onToast: (msg: string, tone?: "success" | "warning" | "error") => void;
}

export function CommandsEmbedView({
  state,
  onRefresh,
  onTestCommand,
  onToast,
}: CommandsEmbedViewProps) {
  const { guild, customCommands } = state;

  const [subTab, setSubTab] = useState<"builder" | "catalog">("builder");
  const [editingId, setEditingId] = useState<number | undefined>(undefined);
  const [trigger, setTrigger] = useState("anuncio");
  const [description, setDescription] = useState("Publica un anuncio destacado con embed personalizado");
  const [responseType, setResponseType] = useState<"embed" | "text">("embed");
  const [responseText, setResponseText] = useState("¡Hola {user}! Bienvenido a **{server}**.");

  const [embedTitle, setEmbedTitle] = useState("🚀 Actualización Oficial — {server}");
  const [embedDesc, setEmbedDesc] = useState(
    "Hola {user}, gracias por ser parte de nuestros **{memberCount} miembros**.\nTu rango actual es **Nivel {level}** con saldo **{balance}**."
  );
  const [embedColor, setEmbedColor] = useState("#5865F2");
  const [embedAuthor, setEmbedAuthor] = useState("Aetheria Broadcast");
  const [embedFooter, setEmbedFooter] = useState("Aetheria Omni-Bot • Embed Studio");
  const [includeBanner, setIncludeBanner] = useState(false);
  const [fields, setFields] = useState<EmbedField[]>([
    { name: "✨ Novedad 1", value: "AutoMod v4 activo en todos los canales.", inline: true },
    { name: "🎁 Evento", value: "Sorteo de Discord Nitro en #sorteos.", inline: true },
  ]);
  const [saving, setSaving] = useState(false);

  // Catalog filter
  const [catSearch, setCatSearch] = useState("");
  const [catFilter, setCatFilter] = useState("Todos");

  const previewEmbed: DiscordEmbedData = {
    title: embedTitle,
    description: embedDesc,
    color: embedColor,
    author: embedAuthor || undefined,
    footer: embedFooter || undefined,
    imageUrl: includeBanner ? "/images/welcome-banner.png" : undefined,
    timestamp: true,
    fields: fields.filter((f) => f.name.trim() || f.value.trim()),
  };

  const resetForm = () => {
    setEditingId(undefined);
    setTrigger("");
    setDescription("");
    setEmbedTitle("");
    setEmbedDesc("");
    setFields([]);
  };

  const loadForEdit = (cmd: CustomCommandRecord) => {
    setEditingId(cmd.id);
    setTrigger(cmd.trigger);
    setDescription(cmd.description);
    setResponseType(cmd.responseType === "text" ? "text" : "embed");
    setResponseText(cmd.responseText || "");
    setEmbedTitle(cmd.embedData?.title || "");
    setEmbedDesc(cmd.embedData?.description || "");
    setEmbedColor(cmd.embedData?.color || "#5865F2");
    setEmbedAuthor(cmd.embedData?.author || "");
    setEmbedFooter(cmd.embedData?.footer || "");
    setIncludeBanner(Boolean(cmd.embedData?.imageUrl));
    setFields(cmd.embedData?.fields || []);
    setSubTab("builder");
  };

  const handleSaveCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trigger.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/commands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId,
          guildId: guild.id,
          trigger: trigger.trim(),
          description: description.trim() || "Comando personalizado",
          responseType,
          responseText,
          embedData: responseType === "embed" ? previewEmbed : null,
          enabled: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onToast(data.error || "Error guardando comando", "error");
        return;
      }
      onToast(
        editingId
          ? `Comando /${data.command.trigger} actualizado`
          : `Comando /${data.command.trigger} creado y listo en el Simulador`
      );
      setEditingId(undefined);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (cmd: CustomCommandRecord) => {
    await fetch("/api/commands", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: cmd.id, enabled: !cmd.enabled }),
    });
    await onRefresh();
  };

  const handleDelete = async (id: number) => {
    await fetch(`/api/commands?id=${id}`, { method: "DELETE" });
    onToast("Comando eliminado");
    await onRefresh();
  };

  const categories = ["Todos", ...Array.from(new Set(BOT_COMMANDS.map((c) => c.category)))];
  const filteredCatalog = BOT_COMMANDS.filter((c) => {
    const matchCat = catFilter === "Todos" || c.category === catFilter;
    const q = catSearch.trim().toLowerCase();
    const matchQ =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Terminal className="h-5 w-5 text-indigo-400" />
            Comandos Personalizados & Embed Builder Visual
          </h1>
          <p className="text-xs text-slate-400">
            Diseña Slash Commands con vista previa 1:1 en vivo o explora los {BOT_COMMANDS.length} comandos nativos.
          </p>
        </div>

        <div className="flex rounded-xl border border-white/10 bg-[#121520] p-1">
          <button
            type="button"
            onClick={() => setSubTab("builder")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              subTab === "builder" ? "bg-[#5865F2] text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            ✨ Embed Studio ({customCommands.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("catalog")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              subTab === "catalog" ? "bg-[#5865F2] text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            📚 Catálogo Nativo ({BOT_COMMANDS.length})
          </button>
        </div>
      </div>

      {subTab === "builder" ? (
        <>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Builder Form */}
            <form
              onSubmit={handleSaveCommand}
              className="xl:col-span-7 rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-400" />
                  {editingId ? "Editando Comando Personalizado" : "Nuevo Comando / Plantilla Embed"}
                </h2>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    Cancelar edición
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Trigger (`/comando`)</label>
                  <div className="flex items-center rounded-lg border border-white/10 bg-[#0B0D12] px-2.5">
                    <span className="font-mono text-sm text-indigo-400">/</span>
                    <input
                      value={trigger}
                      onChange={(e) => setTrigger(e.target.value)}
                      required
                      placeholder="reglas"
                      className="w-full bg-transparent px-1.5 py-1.5 font-mono text-sm text-white focus:outline-none"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] text-slate-400">Descripción del Comando</label>
                  <input
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                    placeholder="Qué hace este comando..."
                    className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-sm text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-2">
                  {(["embed", "text"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setResponseType(t)}
                      className={`rounded-lg border px-3 py-1 text-xs font-medium cursor-pointer ${
                        responseType === t
                          ? "border-[#5865F2] bg-[#5865F2]/20 text-white"
                          : "border-white/10 bg-[#0B0D12] text-slate-400"
                      }`}
                    >
                      {t === "embed" ? "🎨 Embed Enriquecido" : "💬 Texto Simple"}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[10px] text-slate-500">Variables:</span>
                  {VARIABLES.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() =>
                        responseType === "embed"
                          ? setEmbedDesc((prev) => `${prev} ${v}`)
                          : setResponseText((prev) => `${prev} ${v}`)
                      }
                      className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300 hover:bg-white/10 cursor-pointer"
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              {responseType === "text" ? (
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Contenido de Respuesta</label>
                  <textarea
                    rows={4}
                    value={responseText}
                    onChange={(e) => setResponseText(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0B0D12] p-3 text-sm text-white"
                  />
                </div>
              ) : (
                <div className="space-y-3 border-t border-white/[0.06] pt-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Autor (Encabezado)</label>
                      <input
                        value={embedAuthor}
                        onChange={(e) => setEmbedAuthor(e.target.value)}
                        className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Color del Borde</label>
                      <div className="flex items-center gap-1.5">
                        {COLOR_PRESETS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setEmbedColor(c)}
                            className={`h-6 w-6 rounded-full border-2 cursor-pointer ${
                              embedColor === c ? "border-white scale-110" : "border-transparent"
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                        <input
                          type="color"
                          value={embedColor}
                          onChange={(e) => setEmbedColor(e.target.value)}
                          className="h-6 w-8 rounded bg-transparent cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Título del Embed</label>
                    <input
                      value={embedTitle}
                      onChange={(e) => setEmbedTitle(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-sm text-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">Descripción (soporta **negrita** y `código`)</label>
                    <textarea
                      rows={3}
                      value={embedDesc}
                      onChange={(e) => setEmbedDesc(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#0B0D12] p-2.5 text-xs text-white"
                    />
                  </div>

                  {/* Dynamic Fields */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-300">
                        Campos del Embed ({fields.length})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFields([...fields, { name: "Nuevo Campo", value: "Contenido", inline: true }])
                        }
                        className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-[11px] text-white hover:bg-white/15 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" /> Añadir Campo
                      </button>
                    </div>
                    {fields.map((f, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          value={f.name}
                          onChange={(e) =>
                            setFields(fields.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)))
                          }
                          placeholder="Título"
                          className="col-span-4 rounded-lg border border-white/10 bg-[#0B0D12] px-2.5 py-1.5 text-xs text-white"
                        />
                        <input
                          value={f.value}
                          onChange={(e) =>
                            setFields(fields.map((item, i) => (i === idx ? { ...item, value: e.target.value } : item)))
                          }
                          placeholder="Valor"
                          className="col-span-5 rounded-lg border border-white/10 bg-[#0B0D12] px-2.5 py-1.5 text-xs text-white"
                        />
                        <label className="col-span-2 flex items-center gap-1 text-[11px] text-slate-400">
                          <input
                            type="checkbox"
                            checked={Boolean(f.inline)}
                            onChange={(e) =>
                              setFields(fields.map((item, i) => (i === idx ? { ...item, inline: e.target.checked } : item)))
                            }
                          />
                          Inline
                        </label>
                        <button
                          type="button"
                          onClick={() => setFields(fields.filter((_, i) => i !== idx))}
                          className="col-span-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 items-center">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Pie de página (Footer)</label>
                      <input
                        value={embedFooter}
                        onChange={(e) => setEmbedFooter(e.target.value)}
                        className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-xs text-white"
                      />
                    </div>
                    <label className="flex items-center gap-2 pt-4 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeBanner}
                        onChange={(e) => setIncludeBanner(e.target.checked)}
                      />
                      Incluir banner futurista Aetheria en el embed
                    </label>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#5865F2] py-2.5 text-sm font-semibold text-white transition hover:bg-[#4752C4] disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {saving
                  ? "Guardando..."
                  : editingId
                    ? "Actualizar Comando"
                    : `Guardar Comando /${trigger || "comando"}`}
              </button>
            </form>

            {/* Live 1:1 Discord Preview */}
            <div className="xl:col-span-5 space-y-4">
              <div className="rounded-2xl border border-white/[0.08] bg-[#313338] p-5">
                <div className="mb-3 flex items-center justify-between border-b border-black/25 pb-2.5">
                  <span className="text-xs font-semibold text-slate-300">
                    Vista Previa 1:1 en Discord
                  </span>
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                    /{trigger || "comando"}
                  </span>
                </div>

                <div className="flex items-start gap-3">
                  <img
                    src="/images/aetheria-avatar.png"
                    alt="Bot"
                    className="h-10 w-10 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-white">{guild.botNickname}</span>
                      <span className="inline-flex items-center gap-0.5 rounded bg-[#5865F2] px-1 text-[9px] font-bold text-white">
                        <Check className="h-2.5 w-2.5 stroke-[3]" /> APP
                      </span>
                      <span className="text-[11px] text-[#949BA4]">Hoy a las 18:00</span>
                    </div>

                    {responseType === "text" ? (
                      <div className="text-sm text-[#DBDEE1]">{responseText}</div>
                    ) : (
                      <DiscordEmbedPreview embed={previewEmbed} />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Saved Custom Commands List */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              Comandos Personalizados del Servidor ({customCommands.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {customCommands.map((cmd) => (
                <div
                  key={cmd.id}
                  className="flex flex-col justify-between rounded-xl border border-white/[0.07] bg-[#0D1018] p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-indigo-300">
                        /{cmd.trigger}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggle(cmd)}
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                          cmd.enabled
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-slate-700 text-slate-400"
                        }`}
                      >
                        {cmd.enabled ? "ACTIVO" : "PAUSADO"}
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-400">{cmd.description}</p>
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
                      <span>Tipo: {cmd.responseType.toUpperCase()}</span>
                      <span>•</span>
                      <span className="tabular-nums">{cmd.usesCount} usos</span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-white/[0.05] pt-2.5">
                    <button
                      type="button"
                      onClick={() => onTestCommand(`/${cmd.trigger}`)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
                    >
                      <Play className="h-3 w-3" /> Probar en vivo
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => loadForEdit(cmd)}
                        className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(cmd.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-500/10 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        /* Built-in 35+ Commands Directory */
        <div className="rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    catFilter === cat
                      ? "bg-[#5865F2] text-white"
                      : "bg-[#0D1018] text-slate-400 hover:text-white"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
                placeholder="Buscar comando..."
                className="rounded-lg border border-white/10 bg-[#0B0D12] pl-8 pr-3 py-1.5 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredCatalog.map((cmd) => (
              <div
                key={cmd.name}
                className="flex flex-col justify-between rounded-xl border border-white/[0.06] bg-[#0D1018] p-3.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-white">/{cmd.name}</span>
                    <span className="rounded bg-[#5865F2]/15 px-2 py-0.5 text-[10px] font-medium text-indigo-300">
                      {cmd.category}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-cyan-300">{cmd.usage}</div>
                  <p className="mt-1.5 text-xs text-slate-400">{cmd.description}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onTestCommand(cmd.example)}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  <Play className="h-3 w-3" /> Ejecutar ejemplo: <span className="font-mono text-[11px] truncate">{cmd.example}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
