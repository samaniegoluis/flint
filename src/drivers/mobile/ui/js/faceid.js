// Face ID, faked in the page, for the browser only (spec 1). Inside the app the check
// is not the page's: the signing key's use behind Face ID (Principle 2) asks for your
// face inside backend.answer() (rpc.js, `signsWithFaceId`). Here it shows the design's
// step (B3.3, B4.1b) for a moment and always succeeds.
//
// dev.freeze keeps the step on screen for screenshots: verify() never resolves (set by
// dev.js for ?freeze=faceid, on the walk's last step only).

const HOLD_MS = 900;

export const dev = { freeze: false };

export function verify() {
  if (dev.freeze) return new Promise(() => {});
  return new Promise((resolve) => setTimeout(() => resolve(true), HOLD_MS));
}
