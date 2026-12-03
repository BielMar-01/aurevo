import { describe, expect, it } from "vitest";
import { buildIcs, escapeIcsText, foldLine, parseIcs } from "./ics";

const NOW = new Date("2026-12-03T12:00:00Z");
const lines = (ics: string) => ics.split("\r\n");

describe("exportar", () => {
  it("monta um calendário com dia inteiro, horário e repetição", () => {
    const ics = buildIcs(
      [
        { id: "a1", title: "Pagar o IPTU", dueAt: "2026-12-10T12:00:00-03:00", timed: false },
        { id: "b2", title: "Reunião, com o time; sala 2", dueAt: "2026-12-10T15:00:00-03:00", timed: true },
        { id: "c3", title: "Regar", dueAt: "2026-12-04T12:00:00-03:00", timed: false, repeat: { freq: "WEEKLY", every: 2, weekdays: [3, 1], until: "2027-01-31" } },
      ],
      NOW,
    );
    const l = lines(ics);
    expect(l[0]).toBe("BEGIN:VCALENDAR");
    expect(l.at(-2)).toBe("END:VCALENDAR");
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(l).toContain("UID:a1@aurevo");
    expect(l).toContain("DTSTAMP:20261203T120000Z");
    expect(l).toContain("DTSTART;VALUE=DATE:20261210");
    expect(l).toContain("DTEND;VALUE=DATE:20261211");
    expect(l).toContain("DTSTART:20261210T180000Z");
    expect(l).toContain("DTEND:20261210T183000Z");
    expect(l).toContain("SUMMARY:Reunião\\, com o time\; sala 2");
    expect(l).toContain("RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270201T025959Z");
  });

  it("escapa o texto e dobra linhas longas sem partir letras", () => {
    expect(escapeIcsText("a,b;c\\d\ne")).toBe("a\\,b\;c\\\\d\\ne");
    const long = "SUMMARY:" + "ação ".repeat(40);
    const folded = foldLine(long);
    for (const part of folded.split("\r\n")) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.split("\r\n").map((p, i) => (i ? p.slice(1) : p)).join("")).toBe(long);
    expect(foldLine("curta")).toBe("curta");
  });
});

const wrap = (body: string) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${body}\r\nEND:VCALENDAR\r\n`;
const event = (...props: string[]) => `BEGIN:VEVENT\r\n${props.join("\r\n")}\r\nEND:VEVENT`;

describe("importar", () => {
  it("lê dia inteiro, horário local, horário em UTC e fuso", () => {
    const { events, skipped } = parseIcs(
      wrap(
        [
          event("UID:1", "DTSTART;VALUE=DATE:20261210", "SUMMARY:Aniversário da Bia"),
          event("UID:2", "DTSTART:20261210T093000", "SUMMARY:Dentista"),
          event("UID:3", "DTSTART:20261210T180000Z", "SUMMARY:Reunião\\, geral"),
          event("UID:4", "DTSTART;TZID=America/Sao_Paulo:20261211T140000", "SUMMARY:Almoço"),
          event("UID:5", "DTSTART:20261211T020000Z", "SUMMARY:Madrugada em UTC"),
        ].join("\r\n"),
      ),
    );
    expect(skipped).toBe(0);
    expect(events.map((e) => [e.title, e.day, e.time])).toEqual([
      ["Aniversário da Bia", "2026-12-10", undefined],
      ["Dentista", "2026-12-10", "09:30"],
      ["Reunião, geral", "2026-12-10", "15:00"],
      ["Almoço", "2026-12-11", "14:00"],
      ["Madrugada em UTC", "2026-12-10", "23:00"],
    ]);
  });

  it("desdobra linhas, ignora alarmes e o que não é compromisso, e conta o que pulou", () => {
    const text = wrap(
      [
        "BEGIN:VTODO\r\nSUMMARY:Isto é tarefa de outro app\r\nDTSTART:20261210\r\nEND:VTODO",
        "BEGIN:VEVENT\r\nUID:1\r\nDTSTART;VALUE=DATE:20261210\r\nSUMMARY:Um título bem\r\n  comprido\r\nBEGIN:VALARM\r\nTRIGGER:-PT15M\r\nSUMMARY:alarme\r\nEND:VALARM\r\nEND:VEVENT",
        event("UID:2", "DTSTART;VALUE=DATE:20261210"),
        event("UID:3", "SUMMARY:Sem data"),
        event("UID:4", "DTSTART;VALUE=DATE:20261340", "SUMMARY:Data que não existe"),
        event("UID:5", "DTSTART;VALUE=DATE:20261210", "SUMMARY:Cancelado", "STATUS:CANCELLED"),
      ].join("\r\n"),
    );
    const { events, skipped } = parseIcs(text);
    expect(events.map((e) => e.title)).toEqual(["Um título bem comprido"]);
    expect(skipped).toBe(4);
  });

  it("traduz repetições simples e marca as que a Aurevo não reproduz", () => {
    const rules = [
      "FREQ=DAILY",
      "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,FR;UNTIL=20270131",
      "FREQ=MONTHLY",
      "FREQ=YEARLY",
      "FREQ=MONTHLY;BYDAY=2MO",
      "FREQ=DAILY;COUNT=5",
      "FREQ=WEEKLY;BYSETPOS=1;BYDAY=MO",
    ];
    const { events } = parseIcs(wrap(rules.map((r, i) => event(`UID:${i}`, "DTSTART;VALUE=DATE:20261210", `SUMMARY:E${i}`, `RRULE:${r}`)).join("\r\n")));
    expect(events[0]).toMatchObject({ repeat: { repeat: "daily" }, simplified: false });
    expect(events[1]).toMatchObject({ repeat: { repeat: "weekly", every: 2, weekdays: [1, 5], until: "2027-01-31" }, simplified: false });
    expect(events[2]).toMatchObject({ repeat: { repeat: "monthly" }, simplified: false });
    for (const i of [3, 4, 5, 6]) expect(events[i]).toMatchObject({ simplified: true });
    expect(events[3]!.repeat).toBeUndefined();
  });

  it("limita a quantidade e aceita lixo sem quebrar", () => {
    const many = Array.from({ length: 205 }, (_, i) => event(`UID:${i}`, "DTSTART;VALUE=DATE:20261210", `SUMMARY:E${i}`)).join("\r\n");
    const result = parseIcs(wrap(many));
    expect(result.events).toHaveLength(200);
    expect(result.truncated).toBe(true);
    expect(parseIcs("isto não é um calendário")).toEqual({ events: [], skipped: 0, truncated: false });
    expect(parseIcs("")).toEqual({ events: [], skipped: 0, truncated: false });
  });

  it("o que a Aurevo exporta ela lê de volta", () => {
    const ics = buildIcs([{ id: "x", title: "Ida ao médico, 3º andar", dueAt: "2026-12-10T15:30:00-03:00", timed: true }], NOW);
    expect(parseIcs(ics).events[0]).toMatchObject({ title: "Ida ao médico, 3º andar", day: "2026-12-10", time: "15:30" });
  });
});
