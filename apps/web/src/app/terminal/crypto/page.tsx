import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cryptoResearchEnabled } from "@/lib/cryptoResearchAccess";
export const dynamic = "force-dynamic";
import DashboardAccessGate from "@/components/auth/DashboardAccessGate";
import CryptoDashboard from "@/components/CryptoDashboard";
export const metadata: Metadata = { title: "Crypto market preview | AllSafe AI Trading", robots: { index: false, follow: false } };
export default function CryptoPage() {
  if (!cryptoResearchEnabled(process.env)) notFound();
  return <DashboardAccessGate signInDestination="/terminal"><CryptoDashboard /></DashboardAccessGate>;
}
