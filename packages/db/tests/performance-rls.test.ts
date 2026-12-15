import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;
const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
});

describe("RLS rápida (RN-200)", () => {
  it("nenhuma policy chama auth.uid() ou is_member() linha a linha", async () => {
    const rows = await admin<{ tablename: string; policyname: string }>(
      String.raw`select tablename, policyname from pg_policies
        where schemaname = 'public'
          and (coalesce(qual,'') || ' ' || coalesce(with_check,'')) ~ '(?<!SELECT )auth\.uid\(\)|is_member\('`,
    );
    expect(rows).toEqual([]);
  });

  it("member_space_ids() é o mesmo critério de is_member()", async () => {
    const id = (await h.as<{ id: string }>(ANA, "select create_couple_space() as id")).rows[0]!.id;
    const asAna = await h.as<{ ids: string[]; member: boolean }>(
      ANA,
      "select array(select member_space_ids()) as ids, is_member($1) as member",
      [id],
    );
    expect(asAna.rows[0]!.ids).toContain(id);
    expect(asAna.rows[0]!.member).toBe(true);
    const asBia = await h.as<{ ids: string[]; member: boolean }>(
      BIA,
      "select array(select member_space_ids()) as ids, is_member($1) as member",
      [id],
    );
    expect(asBia.rows[0]!.ids).not.toContain(id);
    expect(asBia.rows[0]!.member).toBe(false);
  });

  it("a função e os índices novos existem, e anônimos não executam a função", async () => {
    const idx = await admin<{ indexname: string }>(
      "select indexname from pg_indexes where indexname in ('space_members_user_active_idx','items_space_kind_created_idx','items_bought_idx')",
    );
    expect(idx).toHaveLength(3);
    await expect(h.as(null, "select * from member_space_ids()")).rejects.toThrow(/permission denied/);
  });
});
