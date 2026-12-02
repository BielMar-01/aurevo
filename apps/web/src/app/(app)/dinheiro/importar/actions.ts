"use server";

import { importRequestSchema, type ImportRow } from "@aurevo/core";
import { revalidatePath } from "next/cache";
import { session } from "../actions-support";

export interface ImportResult {
  imported: number;
  existing: number;
  failed: { op: string; error: string }[];
  error?: string;
}

const GENERIC = "Não consegui importar agora. Tente de novo.";

/** Importa um lote de até 200 linhas. Cada linha segue as regras de um lançamento comum. */
export async function importStatement(account: string, rows: ImportRow[]): Promise<ImportResult> {
  const empty = { imported: 0, existing: 0, failed: [] };
  const parsed = importRequestSchema.safeParse({ account, rows });
  if (!parsed.success) return { ...empty, error: "Confira o arquivo: alguma linha não tem dia, valor ou categoria." };
  const { supabase } = await session();
  const { data, error } = await supabase.rpc("import_entries", {
    p_account: parsed.data.account,
    p_rows: parsed.data.rows,
  });
  if (error) {
    return { ...empty, error: error.message === "account_not_found" ? "Essa conta não foi encontrada." : GENERIC };
  }
  revalidatePath("/dinheiro", "layout");
  return data as ImportResult;
}
