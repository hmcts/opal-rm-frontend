import { inject, InjectionToken } from '@angular/core';
import { Router } from '@angular/router';
import {
  isNonBlankString,
  isPositiveId,
} from '../../../services/opal-maintenance-service/utils/opal-maintenance-response-guards';
import type { AccountNoteConfig, AccountNoteHeader } from '../interfaces/account-note-config.interface';
import type { AccountNoteAddEntry } from '../interfaces/account-note-add-entry.interface';
import type { AccountDetailsRead } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-read.interface';
import { createAccountEditorResolver } from './account-editor.resolver';

export const ACCOUNT_NOTE_CONFIG = new InjectionToken<AccountNoteConfig>('Account note');

export function noteHeader<Header extends { businessUnitId: number; accountNumber: string }>(
  read: AccountDetailsRead<Header>,
  accountId: number,
  displayName: string,
): AccountDetailsRead<AccountNoteHeader> {
  const { businessUnitId, accountNumber } = read.body;
  return { body: { businessUnitId, accountId, accountNumber, displayName }, etag: read.etag };
}

export function accountNoteOrigin(config: AccountNoteConfig) {
  const navigation = inject(Router).currentNavigation();
  const info = navigation?.trigger === 'popstate' ? navigation.extras.state : navigation?.extras.info;
  if (!info || typeof info !== 'object' || !('returnTab' in info)) return undefined;
  const tab = info.returnTab;
  return typeof tab === 'string' && config.tabs.includes(tab) ? tab : undefined;
}

export function prepareAccountNote(
  config: AccountNoteConfig,
  id: number,
  { body, etag }: AccountDetailsRead<AccountNoteHeader>,
  returnTab?: string,
): Omit<AccountNoteAddEntry, 'key'> {
  if (
    body.accountId !== id ||
    !isPositiveId(body.businessUnitId) ||
    !isNonBlankString(etag) ||
    !isNonBlankString(body.accountNumber) ||
    !isNonBlankString(body.displayName)
  )
    throw new Error('Invalid account note context');
  return { ...body, etag, recordType: config.recordType, returnTab };
}

export const accountNoteAddResolver = createAccountEditorResolver<AccountNoteHeader, never, AccountNoteAddEntry, never>(
  () => {
    const admission = inject(ACCOUNT_NOTE_CONFIG);
    const tab = accountNoteOrigin(admission);
    return {
      admission: { ...admission, noteOrigin: tab ? { returnTab: tab } : undefined },
      prepareHeader: (id, read) => prepareAccountNote(admission, id, read, tab),
    };
  },
);
