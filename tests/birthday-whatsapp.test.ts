import { expect, it } from "vitest";
import { birthdayWhatsAppLink } from "../web/src/birthday-whatsapp";

it.each([
  ["8 (700) 000-00-01", "/77000000001"],
  ["+7 700 000 00 01", "/77000000001"],
  ["77000000001", "/77000000001"],
  ["7000000001", "/77000000001"],
  ["+1 555 123 4567", "/15551234567"],
])("opens the saved phone %s with the greeting filled in", (phone, path) => {
  const url = new URL(birthdayWhatsAppLink(phone, "ГҮЛБАНУ")!);
  expect(url.origin).toBe("https://wa.me");
  expect(url.pathname).toBe(path);
  const message = url.searchParams.get("text");
  expect(message).toContain("Құрметті Гүлбану!\n\n");
  expect(message).toContain("«Ұршық» бірлестігінің атынан");
  expect(message).toContain("Ізгі тілекпен,\nКүнсұлу Бектұрған");
});

it.each([undefined, "", "+7 111", "8 700 000 00 01 доб. 5"])(
  "omits the chat link for unusable phone %s",
  (phone) => expect(birthdayWhatsAppLink(phone, "Айша")).toBeUndefined(),
);

it("uses a neutral greeting on a card without a first name", () => {
  const url = new URL(birthdayWhatsAppLink("+7 700 000 00 01")!);
  expect(url.searchParams.get("text")?.startsWith("Сәлеметсіз бе!")).toBe(true);
});
