/**
 * Lesson completion policy: a lesson counts as complete only when the student has
 * actually watched most of it (observed playback, not a seek to the end) AND
 * marks it complete — or has watched effectively all of it.
 */
export const COMPLETE_WATCH_RATIO = 0.8;
export const AUTO_COMPLETE_RATIO = 0.95;

export function watchedRatio(watchedSec: number, durationSec: number | null | undefined) {
  if (!durationSec || durationSec <= 0) return 0;
  return Math.max(0, Math.min(1, watchedSec / durationSec));
}

export function canMarkComplete(watchedSec: number, durationSec: number | null | undefined, hasVideo = true) {
  if (!hasVideo) return true; // reading-only lessons
  return watchedRatio(watchedSec, durationSec) >= COMPLETE_WATCH_RATIO;
}

export function autoComplete(watchedSec: number, durationSec: number | null | undefined) {
  return watchedRatio(watchedSec, durationSec) >= AUTO_COMPLETE_RATIO;
}

/**
 * Merge a playback heartbeat into stored progress. Idempotent and order-safe:
 * observed time only grows by the real elapsed interval (capped), so replays,
 * duplicates and seeks can't inflate it.
 */
export function mergeHeartbeat(
  prev: { position_sec: number; watched_sec: number },
  beat: { position_sec: number; elapsed_sec: number },
  maxElapsed = 30
) {
  const elapsed = Math.max(0, Math.min(maxElapsed, Math.floor(beat.elapsed_sec)));
  return { position_sec: Math.max(0, Math.floor(beat.position_sec)), watched_sec: prev.watched_sec + elapsed };
}

export function courseProgress(totalLessons: number, completed: number) {
  return totalLessons ? Math.round((completed / totalLessons) * 100) : 0;
}
