import { storage } from "./session.js";
import { deleteTake } from "./audioArchive.js";
const records = () => {
  const value = storage.read("history", []);
  return Array.isArray(value) ? value : [];
};
export const isDeleted = (id) =>
  records().some((row) => row?.id === id && row.deleted === true);
export function storeSession(session) {
  const all = records();
  if (all.some((row) => row?.id === session.id && row.deleted === true))
    return false;
  return storage.write("history", [
    session,
    ...all.filter((row) => row?.id !== session.id),
  ]);
}
async function finishAudio(id) {
  await deleteTake(id);
  const all = records();
  const marker = all.find((row) => row?.id === id && row.deleted === true);
  if (marker?.audioPending) {
    delete marker.audioPending;
    if (!storage.write("history", all))
      throw new Error("Could not save the audio cleanup status.");
  }
}
export async function deleteSession(id) {
  const all = records(),
    old = all.find((row) => row?.id === id);
  if (!old) return { pending: false };
  // Replace text, calibration and feedback in one write before touching the separate audio store.
  const marker = { id, deleted: true };
  if (old.audioSaved || old.audioPending) marker.audioPending = true;
  if (
    !storage.write(
      "history",
      all.map((row) => (row?.id === id ? marker : row)),
    )
  )
    throw new Error(
      "Browser storage could not save the deletion. Please retry.",
    );
  if (marker.audioPending) {
    try {
      await finishAudio(id);
    } catch {
      return { pending: true };
    }
  }
  return { pending: false };
}
export async function retryAudioCleanup() {
  for (const row of records().filter((r) => r?.deleted && r.audioPending)) {
    try {
      await finishAudio(row.id);
    } catch {
      /* Keep the marker for a later retry. */
    }
  }
}
