import { dimensions, communication } from "../src/ai/contracts.js";
export function reviewFixture(quote) {
  return {
    concepts: [{ id: 0, status: "covered", evidence: quote }],
    claims: [{ quote, status: "supported", noteId: 0 }],
    pointFirst: true,
    modeReview: {
      criterion: "Recall the order",
      observation: "You named the order.",
      exercise: "Trace two arrivals.",
    },
    skills: Object.fromEntries(
      dimensions.map((k, i) => [
        k,
        {
          status: i === 0 ? "demonstrated" : "not observed",
          quote: i === 0 ? quote : "",
          noteId: 0,
          reason:
            i === 0
              ? "The explanation identifies the order."
              : "This answer provides no separate example.",
        },
      ]),
    ),
    misconceptions: [],
    feedback: {
      strength: "You described the order.",
      gap: "The example is missing.",
      reasoning: "Give a reason for the order.",
      deepen: "Explain what happens to a second item.",
      rephrase: "Start with the order, then give an example.",
      next: "Trace two arrivals.",
      priorities: [
        "Name the order.",
        "Explain a second arrival.",
        "Give a counterexample.",
      ],
    },
    communication: Object.fromEntries(
      communication.map((k) => [
        k,
        "Use the two arrivals to illustrate the order.",
      ]),
    ),
    contextAdvice: {
      exam: "Define the order.",
      interview: "Trace a short input.",
      presentation: "Show two arrivals.",
    },
    extra: [],
  };
}
