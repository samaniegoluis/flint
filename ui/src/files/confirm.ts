/**
 * When an upload asks first (milestone 96, D-183): more than this many files, or more
 * than this many bytes in all, from the Upload button or a drop. It only asks: nothing
 * is ever refused, and a single large file uploads once confirmed.
 */
export const CONFIRM_FILES = 50;
export const CONFIRM_BYTES = 1024 * 1024 * 1024;

/** Whether an upload of `count` files and `bytes` bytes in all asks before it is queued. */
export function uploadNeedsConfirm(count: number, bytes: number): boolean {
  return count > CONFIRM_FILES || bytes > CONFIRM_BYTES;
}

/** The count and the total of what an upload would queue. */
export function uploadTotals(files: { size: number }[]): { count: number; bytes: number } {
  return { count: files.length, bytes: files.reduce((n, f) => n + Math.max(0, f.size), 0) };
}
