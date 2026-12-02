import type { Metadata } from "next";

// O modo criança é de um aparelho específico: não deve aparecer nas buscas.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function KidsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
