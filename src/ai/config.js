export const defaults = Object.freeze({
  gemini: "gemini-3.5-flash-lite",
  groq: "llama-3.3-70b-versatile",
  whisper: "whisper-large-v3",
});
export const modes = {
  "Active recall":
    "Recall the main idea, supporting details and relationships from memory.",
  Feynman:
    "Explain to a beginner. Define jargon, avoid circular definitions, give a concrete example and explain why it works.",
  "AI viva":
    "Give a baseline answer, then defend it one question at a time. Probe reasoning and exceptions.",
  Interview:
    "Answer as in a technical interview. State the approach, justify a trade-off and apply it to a scenario.",
  Revision:
    "Retrieve a previously weak concept. Check whether the earlier error recurs and test transfer to a new example.",
  Communication:
    "Lead with the point. Check logical flow, concise sentences, relevance, terminology and example quality.",
};
export const levels = ["Beginner", "Intermediate", "Advanced"];
export const languages = ["Hinglish", "Hindi", "English"];
export const preferences = {
  mode: "Active recall",
  language: "Hinglish",
  difficulty: "Beginner",
  reference: "Reference-based",
};
export const prefsOf = (session) => ({
  ...preferences,
  ...session.preferences,
});
export function nextLevel(level, verdict) {
  const index = Math.max(0, levels.indexOf(level));
  return levels[
    Math.max(
      0,
      Math.min(
        2,
        index + (verdict === "correct" ? 1 : verdict === "incorrect" ? -1 : 0),
      ),
    )
  ];
}
