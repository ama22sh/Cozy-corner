/**
 * A spinner that only shows when something is slower than expected: it stays
 * invisible for the first moment, then fades in. Its fade and spin are pure
 * CSS (opacity and transform), which keep running even while a slow phone is
 * busy building the next screen, so a pause reads as loading, not a freeze.
 * Put it under a picture: once the picture arrives it covers the spinner.
 */
export function SlowSpinner({ size = 34, delayMs = 450 }: { size?: number; delayMs?: number }) {
  return (
    <span
      className="slow-spinner"
      style={{ width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, animationDelay: `${delayMs}ms, 0ms` }}
      role="status"
      aria-label="Loading"
      data-testid="slow-spinner"
    />
  );
}
