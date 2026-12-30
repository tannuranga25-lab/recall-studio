// Scores and transcripts use localStorage. IndexedDB keeps the associated audio as native blobs.
function database() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("recall-studio-audio", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("takes");
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}
export async function saveTake(id, blob) {
  const db = await database();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction("takes", "readwrite");
      tx.oncomplete = resolve;
      tx.onerror = tx.onabort = () =>
        reject(tx.error || new Error("Audio could not be saved"));
      tx.objectStore("takes").put(blob, id);
    });
  } finally {
    db.close();
  }
}
export async function readTake(id) {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const req = db.transaction("takes").objectStore("takes").get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function deleteTake(id) {
  const db = await database();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction("takes", "readwrite");
      tx.oncomplete = resolve;
      tx.onerror = tx.onabort = () =>
        reject(tx.error || new Error("Could not remove the recording."));
      tx.objectStore("takes").delete(id);
    });
  } finally {
    db.close();
  }
}
