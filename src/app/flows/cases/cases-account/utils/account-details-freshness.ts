export interface AccountDetailsFreshness {
  baseline: string | null;
  warning: boolean;
  confirmed: boolean;
}

export function comparableAccountTag(tag: string | null): string | null {
  return tag !== null && /^"[\x21\x23-\x7e\x80-\xff]*"$/.test(tag) ? tag : null;
}

export function observeAccountTag(current: AccountDetailsFreshness, candidate: string | null): AccountDetailsFreshness {
  const tag = comparableAccountTag(candidate);
  return current.baseline !== null && tag !== null && current.baseline !== tag
    ? { ...current, warning: true, confirmed: false }
    : current;
}
