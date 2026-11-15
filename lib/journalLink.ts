/** 📓 A journal entry to open when the Journal page shows next (e.g. from the 📓 Today button or Overview). */
let pending: number | null = null;
export const openJournalEntry = (id: number) => { pending = id; };
/** The entry asked for (once). */
export const takeJournalEntry = () => { const id = pending; pending = null; return id; };
