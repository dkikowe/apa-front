export function birthdayWhatsAppLink(
  phone?: string | null,
  firstName?: string | null,
) {
  const formatted = phone?.trim();
  if (!formatted || !/^\+?[\d\s()-]+$/.test(formatted)) return undefined;
  const digits = formatted.replace(/\D/g, "");
  const international = formatted.startsWith("+") || digits.startsWith("00");
  let number = formatted.startsWith("+")
    ? digits
    : digits.startsWith("00")
      ? digits.slice(2)
      : digits;
  if (!international) {
    // Stored Kazakhstan numbers may use either the domestic trunk prefix
    // or the ten national digits without it.
    if (/^8\d{10}$/.test(number)) number = "7" + number.slice(1);
    else if (/^[67]\d{9}$/.test(number)) number = "7" + number;
    else if (!/^7\d{10}$/.test(number)) return undefined;
  }
  if (!/^[1-9]\d{7,14}$/.test(number)) return undefined;
  if (number.startsWith("7") && number.length !== 11) return undefined;

  const savedName = firstName?.trim().replace(/\s+/gu, " ") || "";
  const name =
    savedName === savedName.toLocaleUpperCase("kk-KZ")
      ? savedName
          .toLocaleLowerCase("kk-KZ")
          .replace(/(?:^|[\s-])\p{L}/gu, (start) =>
            start.toLocaleUpperCase("kk-KZ"),
          )
      : savedName;
  const greeting = name ? `Құрметті ${name}!` : "Сәлеметсіз бе!";
  const message = [
    greeting,
    "«Ұршық» бірлестігінің атынан Сізді туған күніңізбен шын жүректен құттықтаймын! Сізге зор денсаулық, отбасыңызға амандық пен береке, еңбегіңізге табыс тілеймін. Шығармашылығыңыз өркендеп, әр күніңіз қуанышқа толы болсын!",
    "Ізгі тілекпен,\nКүнсұлу Бектұрған",
  ].join("\n\n");
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
