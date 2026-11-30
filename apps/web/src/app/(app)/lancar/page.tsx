import type { Metadata } from "next";
import { OpenEntry } from "./open-entry";

export const metadata: Metadata = { title: "Lançar" };

/** Quem chega por um link antigo cai no Dinheiro, já com o modal de lançamento aberto. */
export default function LaunchPage() {
  return <OpenEntry />;
}
