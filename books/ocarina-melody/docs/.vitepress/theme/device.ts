// A tablet with a trackpad can report a fine pointer. A touchscreen laptop
// and a narrow desktop window should both keep the desktop controls.
export function isPhoneOrTablet(): boolean {
  if (typeof window === 'undefined') return false;
  const { maxTouchPoints, userAgent } = navigator;
  const hints = (navigator as { userAgentData?: { platform: string; mobile: boolean } } & Navigator).userAgentData;
  return (
    hints?.mobile ||
    hints?.platform === 'Android' ||
    /Android|iPhone|iPad|iPod|Mobile|Tablet|Silk\//i.test(userAgent) ||
    (userAgent.includes('Macintosh') && maxTouchPoints > 1)
  );
}
