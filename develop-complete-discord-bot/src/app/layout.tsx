import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Aetheria Omni-Bot — El Bot de Discord Más Completo Jamás Creado",
  description:
    "Plataforma integral de bot de Discord con Moderación, AutoMod en vivo, Economía, Tienda, Niveles XP, Tickets, Sorteos, Música DJ, Embed Builder, Simulador en Vivo y Despliegue Real discord.js v14.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={`dark ${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#0B0D12] text-slate-100 font-sans antialiased selection:bg-[#5865F2]/40 selection:text-white">
        {children}
      </body>
    </html>
  );
}
