export const storage = {
  read(key, fallback) {
    try {
      return (
        JSON.parse(localStorage.getItem("recall-studio.v1." + key)) ?? fallback
      );
    } catch {
      return fallback;
    }
  },
  write(key, value) {
    try {
      localStorage.setItem("recall-studio.v1." + key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
};
export function loadKeys() {
  const keys = storage.read("keys", {});
  return {
    gemini: typeof keys?.gemini === "string" ? keys.gemini : "",
    groq: typeof keys?.groq === "string" ? keys.groq : "",
  };
}
export function loadHistory() {
  const records = storage.read("history", []);
  return Array.isArray(records)
    ? records.filter(
        (s) =>
          s?.id &&
          typeof s.title === "string" &&
          typeof s.transcript === "string" &&
          typeof s.notes === "string" &&
          s.result?.stats &&
          Array.isArray(s.result?.concepts) &&
          Array.isArray(s.result?.claims),
      )
    : [];
}
export const createId = () =>
  globalThis.crypto?.randomUUID?.() ||
  Date.now().toString(36) + Math.random().toString(36).slice(2);
export const emptySession = () => ({
  id: createId(),
  title: "",
  notes: "",
  transcript: "",
  duration: null,
  source: "Manual text",
  result: null,
  manual: null,
  date: null,
});
