import { sessionKey, type Review } from "../domain/ledger";
let memory: string | null = null;
let useMemory = false;
const event = "nivrtti-ledger-change";
export function sessionSnapshot() {
  if (useMemory) return memory;
  try {
    return sessionStorage.getItem(sessionKey);
  } catch {
    return memory;
  }
}
export function listenLedger(fn: () => void) {
  window.addEventListener(event, fn);
  return () => window.removeEventListener(event, fn);
}
export function storeReviews(reviews: Review[]) {
  memory = JSON.stringify(reviews);
  try {
    if (reviews.length) sessionStorage.setItem(sessionKey, memory);
    else sessionStorage.removeItem(sessionKey);
    useMemory = false;
  } catch {
    useMemory = true;
  }
  window.dispatchEvent(new Event(event));
  return !useMemory;
}
