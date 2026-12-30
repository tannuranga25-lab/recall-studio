import { createId } from "./session.js";

const pack = "semester-3-v1";
let opening;
function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function finished(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = tx.onerror = () =>
      reject(tx.error || new Error("Could not save your notes."));
  });
}
async function initialize() {
  const open = indexedDB.open("recall-studio-notes", 1);
  open.onupgradeneeded = () => {
    const notes = open.result.createObjectStore("notes", { keyPath: "id" });
    notes.createIndex("subject", "subject");
    open.result.createObjectStore("imports");
  };
  const db = await request(open);
  db.onversionchange = () => {
    db.close();
    opening = undefined;
  };
  try {
    if (
      !(await request(
        db.transaction("imports").objectStore("imports").get(pack),
      ))
    ) {
      const res = await fetch(
        import.meta.env.BASE_URL + "materials/index.json",
      );
      if (!res.ok)
        throw new Error(
          "Could not open the included notes. Try reopening My notes.",
        );
      const catalog = await res.json();
      // Check inside the write transaction as well: two tabs can open the shelf together.
      const tx = db.transaction(["notes", "imports"], "readwrite"),
        done = finished(tx);
      const imports = tx.objectStore("imports");
      const check = imports.get(pack);
      check.onsuccess = () => {
        if (check.result) return;
        for (const item of catalog) tx.objectStore("notes").add(item);
        imports.put(true, pack);
      };
      await done;
    }
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
function database() {
  if (!opening)
    opening = initialize().catch((error) => {
      opening = undefined;
      throw error;
    });
  return opening;
}
export async function listNotes() {
  const db = await database();
  return request(db.transaction("notes").objectStore("notes").getAll());
}
export async function saveNote(subject, title, text) {
  const db = await database();
  const tx = db.transaction("notes", "readwrite"),
    done = finished(tx);
  const item = {
    id: createId(),
    subject: subject.trim(),
    title: title.trim(),
    body: text.trim(),
  };
  if (!item.subject || !item.title || !item.body)
    throw new Error("Enter a subject, title and note.");
  tx.objectStore("notes").add(item);
  await done;
  return item;
}
export async function removeNote(id) {
  const db = await database();
  const tx = db.transaction("notes", "readwrite"),
    done = finished(tx);
  tx.objectStore("notes").delete(id);
  await done;
}
export async function removeSubject(subject) {
  const db = await database();
  const tx = db.transaction("notes", "readwrite"),
    done = finished(tx);
  const cursor = tx
    .objectStore("notes")
    .index("subject")
    .openCursor(IDBKeyRange.only(subject));
  cursor.onsuccess = () => {
    const row = cursor.result;
    if (row) {
      row.delete();
      row.continue();
    }
  };
  await done;
}
export async function readNote(item) {
  const db = await database();
  const record = await request(
    db.transaction("notes").objectStore("notes").get(item.id),
  );
  if (!record) throw new Error("This note was deleted in another tab.");
  if (record.body) return record.body;
  const res = await fetch(import.meta.env.BASE_URL + record.asset);
  if (!res.ok)
    throw new Error(
      "This note could not be opened. Check that the materials folder is present.",
    );
  return res.text();
}
