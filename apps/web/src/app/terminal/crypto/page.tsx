import type { Metadata } from "next";
import DashboardAccessGate from "@/components/auth/DashboardAccessGate";
import CryptoDashboard from "@/components/CryptoDashboard";
export const metadata: Metadata = { title: "Crypto market preview | AllSafe AI Trading", robots: { index: false, follow: false } };
export default function CryptoPage() {
  return <DashboardAccessGate signInDestination="/terminal"><CryptoDashboard /></DashboardAccessGate>;
}
