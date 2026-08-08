import type { Metadata } from "next";
import { Lora } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { NavBar } from "@/components/navbar";

const lora = Lora({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "NSD - Gestão de Crew",
  description: "Sistema de matrículas e financeiro da New School Dreams",
  icons: {
    icon: '/vercel.svg',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-br">
      <body className={`${lora.className} antialiased bg-slate-50`}>

        <NavBar />

        <main className="min-h-screen">
          {children}
        </main>

        <Toaster position="top-right" richColors theme="light" />
      </body>
    </html>
  );
}