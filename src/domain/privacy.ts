export function redact(text: string) {
  return text
    .normalize("NFKC")
    .replace(/[\u0966-\u096f]/g, (c) => String(c.charCodeAt(0) - 0x0966))
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/gi, "[email removed]")
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, "[ID removed]")
    .replace(/(?:\+?91[\s.-]?)?(?:\d[\s.-]?){9,15}\d/g, "[number removed]")
    .replace(/(?:https?:\/\/|www\.)[^\s]+/gi, "[link removed]")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim();
}
