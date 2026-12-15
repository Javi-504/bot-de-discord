"use client";

import React, { useState, useEffect } from "react";
import {
  Coins,
  Trophy,
  ShoppingBag,
  Plus,
  Trash2,
  Save,
  Sparkles,
  Award,
} from "lucide-react";
import type { HydratedGuildState } from "@/types/dashboard";
import type { EconomyConfig, LevelingConfig } from "@/db/schema";

interface EconomyLevelingViewProps {
  state: HydratedGuildState;
  onPatchGuild: (patch: Record<string, unknown>, msg?: string) => Promise<void>;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: "success" | "warning" | "error") => void;
}

function xpForLevel(level: number): number {
  return Math.max(100, Math.round(120 * Math.pow(level, 1.65)));
}

export function EconomyLevelingView({
  state,
  onPatchGuild,
  onRefresh,
  onToast,
}: EconomyLevelingViewProps) {
  const { guild, members, shopItems } = state;

  const [eco, setEco] = useState<EconomyConfig>(guild.economyConfig);
  const [lvl, setLvl] = useState<LevelingConfig>(guild.levelingConfig);
  const [boardMode, setBoardMode] = useState<"xp" | "wealth">("xp");
  const [previewMemberId, setPreviewMemberId] = useState<number>(members[0]?.id ?? 0);

  // New Shop Item
  const [itemName, setItemName] = useState("");
  const [itemDesc, setItemDesc] = useState("");
  const [itemIcon, setItemIcon] = useState("🎁");
  const [itemPrice, setItemPrice] = useState(1000);
  const [itemCategory, setItemCategory] = useState("Rol");
  const [itemRole, setItemRole] = useState("");

  // New Role Reward
  const [rewardLvl, setRewardLvl] = useState(20);
  const [rewardRole, setRewardRole] = useState("");
  const [rewardColor, setRewardColor] = useState("#00D2FF");

  useEffect(() => {
    setEco(guild.economyConfig);
    setLvl(guild.levelingConfig);
  }, [guild.id, guild.economyConfig, guild.levelingConfig]);

  useEffect(() => {
    if (!members.some((m) => m.id === previewMemberId) && members[0]) {
      setPreviewMemberId(members[0].id);
    }
  }, [members, previewMemberId]);

  const previewMember = members.find((m) => m.id === previewMemberId) ?? members[0];

  const sortedMembers = [...members].sort((a, b) =>
    boardMode === "wealth"
      ? b.wallet + b.bank - (a.wallet + a.bank)
      : b.xp - a.xp
  );

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !itemDesc.trim()) return;
    const res = await fetch("/api/economy/shop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        guildId: guild.id,
        name: itemName.trim(),
        description: itemDesc.trim(),
        icon: itemIcon || "🎁",
        price: Number(itemPrice) || 500,
        category: itemCategory,
        roleGranted: itemRole.trim() || null,
      }),
    });
    if (res.ok) {
      setItemName("");
      setItemDesc("");
      setItemRole("");
      onToast("Artículo publicado en la tienda");
      await onRefresh();
    } else {
      onToast("Error creando artículo", "error");
    }
  };

  const handleDeleteItem = async (id: number) => {
    await fetch(`/api/economy/shop?id=${id}`, { method: "DELETE" });
    onToast("Artículo eliminado");
    await onRefresh();
  };

  const handleAdjustMember = async (
    memberId: number,
    delta: { walletDelta?: number; xpDelta?: number }
  ) => {
    await fetch("/api/economy/shop", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ guildId: guild.id, memberId, ...delta }),
    });
    onToast(delta.xpDelta ? "+500 XP acreditados" : `+500 ${eco.currencySymbol} acreditados`);
    await onRefresh();
  };

  const addRoleReward = () => {
    if (!rewardRole.trim()) return;
    const next = [
      ...lvl.roleRewards,
      { level: Number(rewardLvl) || 10, roleName: rewardRole.trim(), color: rewardColor },
    ].sort((a, b) => a.level - b.level);
    setLvl({ ...lvl, roleRewards: next });
    setRewardRole("");
  };

  const removeRoleReward = (idx: number) => {
    setLvl({ ...lvl, roleRewards: lvl.roleRewards.filter((_, i) => i !== idx) });
  };

  const rankPosition = previewMember
    ? [...members].sort((a, b) => b.xp - a.xp).findIndex((m) => m.id === previewMember.id) + 1
    : 1;
  const floorXp = previewMember ? xpForLevel(previewMember.level) : 0;
  const ceilXp = previewMember ? xpForLevel(previewMember.level + 1) : 1000;
  const progressPct = previewMember
    ? Math.min(100, Math.max(4, Math.round(((previewMember.xp - floorXp) / Math.max(1, ceilXp - floorXp)) * 100)))
    : 50;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Coins className="h-5 w-5 text-cyan-400" />
            Economía Global, Tienda & Niveles XP
          </h1>
          <p className="text-xs text-slate-400">
            Configura la moneda del servidor, gestiona el catálogo de `/shop` y personaliza recompensas por nivel.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onPatchGuild(
              { economyConfig: eco, levelingConfig: lvl },
              "Configuración de Economía y Niveles guardada"
            )
          }
          className="inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#4752C4] cursor-pointer"
        >
          <Save className="h-3.5 w-3.5" />
          Guardar Economía & XP
        </button>
      </div>

      {/* Visual Rank Card Showcase + Config */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Live Discord Rank Card */}
        <div className="xl:col-span-6 rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-yellow-400" />
              Vista Previa de Tarjeta `/rank`
            </h2>
            <select
              value={previewMemberId}
              onChange={(e) => setPreviewMemberId(Number(e.target.value))}
              className="rounded-lg border border-white/10 bg-[#0B0D12] px-2.5 py-1 text-xs text-white"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  @{m.username}
                </option>
              ))}
            </select>
          </div>

          {previewMember && (
            <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-[#0B0D12] shadow-xl">
              <img
                src="/images/welcome-banner.png"
                alt="Rank Card Banner"
                className="absolute inset-0 h-full w-full object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0B0D12]/90 via-[#0B0D12]/70 to-[#0B0D12]/80" />

              <div className="relative p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                <div
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-white/25 text-xl font-bold text-white shadow-lg"
                  style={{ backgroundColor: previewMember.avatarColor }}
                >
                  {previewMember.username.slice(0, 2).toUpperCase()}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-base font-bold text-white">
                        {previewMember.displayName}
                      </div>
                      <div className="text-xs font-medium" style={{ color: previewMember.roleColor }}>
                        {previewMember.roleName}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-right">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-400">RANK</div>
                        <div className="text-lg font-extrabold tabular-nums text-white">#{rankPosition}</div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-400">NIVEL</div>
                        <div className="text-lg font-extrabold tabular-nums text-cyan-400">
                          {previewMember.level}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-[11px] font-mono text-slate-300">
                      <span>{previewMember.xp.toLocaleString()} XP</span>
                      <span>
                        {progressPct}% → {ceilXp.toLocaleString()} XP
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#5865F2] via-cyan-400 to-emerald-400 transition-all duration-500"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Level Role Rewards */}
          <div className="space-y-2.5 border-t border-white/[0.06] pt-3">
            <div className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Award className="h-3.5 w-3.5 text-purple-400" />
              Roles de Recompensa Automática por Nivel
            </div>
            <div className="flex flex-wrap gap-2">
              {lvl.roleRewards.map((r, i) => (
                <span
                  key={`${r.level}-${r.roleName}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0D1018] px-2.5 py-1 text-xs"
                >
                  <span className="font-mono text-slate-400">Nv.{r.level}</span>
                  <span className="font-semibold" style={{ color: r.color }}>
                    {r.roleName}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeRoleReward(i)}
                    className="text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="grid grid-cols-12 gap-2">
              <input
                type="number"
                min={1}
                value={rewardLvl}
                onChange={(e) => setRewardLvl(Number(e.target.value))}
                className="col-span-3 rounded-lg border border-white/10 bg-[#0B0D12] px-2.5 py-1.5 font-mono text-xs text-white"
                placeholder="Nivel"
              />
              <input
                value={rewardRole}
                onChange={(e) => setRewardRole(e.target.value)}
                className="col-span-5 rounded-lg border border-white/10 bg-[#0B0D12] px-2.5 py-1.5 text-xs text-white"
                placeholder="Nombre del Rol..."
              />
              <input
                type="color"
                value={rewardColor}
                onChange={(e) => setRewardColor(e.target.value)}
                className="col-span-2 h-8 w-full cursor-pointer rounded-lg border border-white/10 bg-[#0B0D12] p-0.5"
              />
              <button
                type="button"
                onClick={addRoleReward}
                className="col-span-2 rounded-lg bg-white/10 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
              >
                + Rol
              </button>
            </div>
          </div>
        </div>

        {/* Economy Parameters */}
        <div className="xl:col-span-6 rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Parámetros de Economía & XP</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="col-span-2">
              <label className="mb-1 block text-[11px] text-slate-400">Nombre de Moneda</label>
              <input
                value={eco.currencyName}
                onChange={(e) => setEco({ ...eco, currencyName: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Símbolo</label>
              <input
                value={eco.currencySymbol}
                onChange={(e) => setEco({ ...eco, currencySymbol: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-center text-sm text-cyan-300"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Recompensa /daily</label>
              <input
                type="number"
                value={eco.dailyAmount}
                onChange={(e) => setEco({ ...eco, dailyAmount: Number(e.target.value) || 0 })}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 font-mono text-sm text-emerald-300"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">/work Mínimo</label>
              <input
                type="number"
                value={eco.workMin}
                onChange={(e) => setEco({ ...eco, workMin: Number(e.target.value) || 0 })}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">/work Máximo</label>
              <input
                type="number"
                value={eco.workMax}
                onChange={(e) => setEco({ ...eco, workMax: Number(e.target.value) || 0 })}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">XP Mín / msg</label>
              <input
                type="number"
                value={lvl.xpPerMessageMin}
                onChange={(e) => setLvl({ ...lvl, xpPerMessageMin: Number(e.target.value) || 5 })}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">XP Máx / msg</label>
              <input
                type="number"
                value={lvl.xpPerMessageMax}
                onChange={(e) => setLvl({ ...lvl, xpPerMessageMax: Number(e.target.value) || 25 })}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Cooldown XP (s)</label>
              <input
                type="number"
                value={lvl.cooldownSeconds}
                onChange={(e) => setLvl({ ...lvl, cooldownSeconds: Number(e.target.value) || 15 })}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 font-mono text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              Mensaje de Subida de Nivel (`{`{user}`}`, `{`{level}`}`, `{`{server}`}`)
            </label>
            <input
              value={lvl.levelUpMessage}
              onChange={(e) => setLvl({ ...lvl, levelUpMessage: e.target.value })}
              className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white"
            />
          </div>
        </div>
      </div>

      {/* Shop Manager & Leaderboard */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Shop CRUD */}
        <div className="xl:col-span-7 rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-cyan-400" />
              Catálogo de la Tienda `/shop` ({shopItems.length} artículos)
            </h2>
          </div>

          <form
            onSubmit={handleAddItem}
            className="grid grid-cols-12 gap-2.5 rounded-xl border border-white/[0.06] bg-[#0D1018] p-3.5"
          >
            <input
              value={itemIcon}
              onChange={(e) => setItemIcon(e.target.value)}
              className="col-span-2 rounded-lg border border-white/10 bg-[#0B0D12] px-2 py-1.5 text-center text-sm"
              placeholder="🎁"
            />
            <input
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              required
              className="col-span-6 rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-xs text-white"
              placeholder="Nombre del artículo (ej: Rol Leyenda)"
            />
            <input
              type="number"
              min={1}
              value={itemPrice}
              onChange={(e) => setItemPrice(Number(e.target.value))}
              className="col-span-4 rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 font-mono text-xs text-cyan-300"
              placeholder="Precio"
            />
            <input
              value={itemDesc}
              onChange={(e) => setItemDesc(e.target.value)}
              required
              className="col-span-7 rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-xs text-white"
              placeholder="Descripción breve de beneficios..."
            />
            <input
              value={itemRole}
              onChange={(e) => setItemRole(e.target.value)}
              className="col-span-3 rounded-lg border border-white/10 bg-[#0B0D12] px-2.5 py-1.5 text-xs text-white"
              placeholder="Rol otorgado (opc.)"
            />
            <button
              type="submit"
              className="col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-[#5865F2] text-xs font-semibold text-white hover:bg-[#4752C4] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Crear
            </button>
          </form>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {shopItems.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#0E111B] p-3.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{item.icon}</span>
                    <span className="truncate text-sm font-semibold text-white">{item.name}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{item.description}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono font-semibold text-cyan-300">
                      {item.price.toLocaleString()} {eco.currencySymbol}
                    </span>
                    {item.roleGranted && (
                      <span className="rounded bg-purple-500/15 px-2 py-0.5 text-purple-300">
                        Rol: {item.roleGranted}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteItem(item.id)}
                  className="rounded p-1.5 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Interactive Leaderboard */}
        <div className="xl:col-span-5 rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Trophy className="h-4 w-4 text-yellow-400" />
              Clasificación en Vivo
            </h2>
            <div className="flex rounded-lg bg-[#0B0D12] p-0.5 border border-white/[0.06]">
              <button
                type="button"
                onClick={() => setBoardMode("xp")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                  boardMode === "xp" ? "bg-[#5865F2] text-white" : "text-slate-400"
                }`}
              >
                Top XP
              </button>
              <button
                type="button"
                onClick={() => setBoardMode("wealth")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                  boardMode === "wealth" ? "bg-[#5865F2] text-white" : "text-slate-400"
                }`}
              >
                Top Riqueza
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {sortedMembers.map((m, idx) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.05] bg-[#0D1018] px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 text-center font-mono text-xs font-bold text-slate-400">
                    {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${idx + 1}`}
                  </span>
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: m.avatarColor }}
                  >
                    {m.username.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-white">{m.displayName}</div>
                    <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {boardMode === "xp"
                        ? `Nivel ${m.level} • ${m.xp.toLocaleString()} XP`
                        : `${(m.wallet + m.bank).toLocaleString()} ${eco.currencySymbol} total`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleAdjustMember(m.id, { walletDelta: 500 })}
                    title="Dar +500 monedas"
                    className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 font-mono text-[10px] text-cyan-300 hover:bg-cyan-500/20 cursor-pointer"
                  >
                    +500{eco.currencySymbol}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdjustMember(m.id, { xpDelta: 500 })}
                    title="Dar +500 XP"
                    className="rounded border border-indigo-500/30 bg-indigo-500/10 px-2 py-1 font-mono text-[10px] text-indigo-300 hover:bg-indigo-500/20 cursor-pointer"
                  >
                    +500XP
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
