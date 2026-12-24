import { ACCOUNT_PAGE_TITLES } from './cases-account-routing-titles.constant';

export const ACCOUNT_PERMISSION_DENIED = {
  title: ACCOUNT_PAGE_TITLES.permissionDenied,
  heading: 'You do not have permission for this',
  linkText: 'Go back',
} as const;
