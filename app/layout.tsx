import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Control de Stock e Inventario",
  description: "Gestión de inventario multi-sucursal: Ciudad Vieja y Centro.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={inter.variable}>
      <body className="font-sans antialiased bg-[var(--color-marfil)] text-[var(--color-carbon)]">
        {children}
      </body>
    </html>
  );
}