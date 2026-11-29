import { describe, expect, it } from "vitest";
import { isPushEndpoint, isQuietHour } from "./notifications";

describe("silêncio", () => {
  it("atravessa a meia-noite", () => {
    expect([21, 22, 3, 7, 8].map((h) => isQuietHour(h, 22, 8))).toEqual([false, true, true, true, false]);
  });
  it("no mesmo dia, e início igual ao fim não silencia", () => {
    expect([11, 12, 13, 14].map((h) => isQuietHour(h, 12, 14))).toEqual([false, true, true, false]);
    expect(isQuietHour(5, 5, 5)).toBe(false);
  });
});

describe("endereço de push", () => {
  it("aceita os serviços dos navegadores", () => {
    for (const url of [
      "https://fcm.googleapis.com/fcm/send/abc",
      "https://web.push.apple.com/abc",
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://wns2-by3p.notify.windows.com/w/?token=abc",
    ]) {
      expect(isPushEndpoint(url), url).toBe(true);
    }
  });
  it("recusa qualquer outro destino", () => {
    for (const url of [
      "http://fcm.googleapis.com/x",
      "https://localhost/x",
      "https://169.254.169.254/latest",
      "https://fcm.googleapis.com.evil.dev/x",
      "https://fcm.googleapis.com@evil.dev/x",
      "https://evilpush.apple.com/x",
      "https://fcm.googleapis.com:8443/x",
      "não é endereço",
    ]) {
      expect(isPushEndpoint(url), url).toBe(false);
    }
  });
});
