/**
 * Smoothly scrolls to and focuses the first visible form control matching
 * `data-field-key="<fieldKey>"` inside an active modal or form.
 */
export function focusFieldByKey(fieldKey: string) {
  if (typeof document === 'undefined' || !fieldKey) return;

  requestAnimationFrame(() => {
    const escapedKey =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(fieldKey)
        : fieldKey.replace(/"/g, '\\"');

    const matches = Array.from(
      document.querySelectorAll<HTMLElement>(`[data-field-key="${escapedKey}"]`)
    );
    if (matches.length === 0) return;

    const target = matches.find((el) => el.offsetParent !== null) || matches[0];
    if (!target) return;

    target.scrollIntoView({ behavior: 'smooth', block: 'center' });

    const focusable =
      target.matches('input, select, textarea, button')
        ? target
        : target.querySelector<HTMLElement>('input, select, textarea, button');

    if (focusable) {
      focusable.focus({ preventScroll: true });
      window.setTimeout(() => {
        if (document.activeElement !== focusable) {
          focusable.focus({ preventScroll: true });
        }
      }, 250);
    }

    const pulseClasses = ['ring-2', 'ring-rose-500', 'ring-offset-1'];
    const addedClasses = pulseClasses.filter((cls) => !target.classList.contains(cls));
    if (addedClasses.length > 0) {
      target.classList.add(...addedClasses);
      window.setTimeout(() => {
        target.classList.remove(...addedClasses);
      }, 1500);
    }
  });
}

