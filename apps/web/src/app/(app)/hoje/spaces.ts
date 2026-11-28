import type { SharedSpace, TodayData } from "@aurevo/core";

/** Os espaços compartilhados que a pessoa tem, na ordem das telas. */
export function sharedSpacesIn(data: TodayData): SharedSpace[] {
  return [
    ...(data.couple ? (["couple"] as const) : []),
    ...(data.family ? (["family"] as const) : []),
  ];
}
