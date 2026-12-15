import { describe, expect, it } from "vitest";
import { CATALOG, EXERCISE_KEY, exercisePhotoSrc, withPhotos } from "./index";

describe("foto própria do exercício (RN-214)", () => {
  it("todo exercício do catálogo tem uma chave que o banco aceita", () => {
    for (const exercise of CATALOG) expect(EXERCISE_KEY.test(exercise.id), exercise.id).toBe(true);
  });

  it("o id de um exercício criado pela pessoa (uuid) também serve", () => {
    expect(EXERCISE_KEY.test("11111111-2222-4333-8444-555555555555")).toBe(true);
    for (const bad of ["", "Supino", "a b", "x/y", "-a", "a".repeat(61)]) expect(EXERCISE_KEY.test(bad), bad).toBe(false);
  });

  it("monta o endereço da foto", () => {
    expect(exercisePhotoSrc("supino-reto")).toBe("/api/exercise-photo?id=supino-reto");
  });

  it("só os exercícios com foto ganham o endereço, sem mexer nos outros", () => {
    const list = [{ id: "supino-reto", name: "Supino" }, { id: "agachamento", name: "Agachamento" }];
    const result = withPhotos(list, ["agachamento"]);
    expect(result[0]).toEqual({ id: "supino-reto", name: "Supino" });
    expect(result[1]).toEqual({ id: "agachamento", name: "Agachamento", photo: "/api/exercise-photo?id=agachamento" });
    expect(withPhotos(list, undefined)).toEqual(list);
    expect(withPhotos(list, [])).toEqual(list);
  });
});
