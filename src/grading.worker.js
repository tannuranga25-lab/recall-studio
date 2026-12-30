import { gradeLocal } from "./grader.js";

self.onmessage = ({ data }) => {
  try {
    self.postMessage({
      result: gradeLocal(data.notes, data.transcript, data.duration),
    });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
