import { TestBed } from '@angular/core/testing';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { describe, expect, it } from 'vitest';
import { getAccountMaintenanceAccess, getAccountNoteAccess } from './account-details-access';

describe('independent owning unit grants', () => {
  it('hides Change and Add note when business unit roles are missing', () => {
    const permissions = TestBed.inject(PermissionsService);
    const user = structuredClone(OPAL_USER_STATE_MOCK);
    Reflect.deleteProperty(user, 'business_unit_users');

    expect(getAccountMaintenanceAccess(permissions, user, 93)).toBe('hidden');
    expect(getAccountNoteAccess(permissions, user, 93)).toBe('hidden');
  });

  it.each([-1, 1.5, Number.MAX_SAFE_INTEGER + 1])('hides Change and Add note for invalid owner %s', (owner) => {
    const permissions = TestBed.inject(PermissionsService);
    const user = structuredClone(OPAL_USER_STATE_MOCK);
    user.business_unit_users = [
      {
        ...user.business_unit_users[0],
        business_unit_id: 44,
        permissions: [7, 32].map((permission_id) => ({ permission_id, permission_name: 'Test' })),
      },
    ];
    expect(getAccountMaintenanceAccess(permissions, user, owner)).toBe('hidden');
    expect(getAccountNoteAccess(permissions, user, owner)).toBe('hidden');
  });

  it.each([
    [[], [], 'hidden', 'hidden'],
    [[7], [], 'allowed', 'hidden'],
    [[32], [], 'hidden', 'allowed'],
    [[7, 32], [], 'allowed', 'allowed'],
    [[7], [32], 'allowed', 'denied'],
    [[32], [7], 'denied', 'allowed'],
    [[], [7, 32], 'denied', 'denied'],
    [[6, 33], [6, 33], 'hidden', 'hidden'],
  ] as const)('checks owner grants %j independently of the other unit %j', (here, elsewhere, change, note) => {
    const permissions = TestBed.inject(PermissionsService);
    const user = structuredClone(OPAL_USER_STATE_MOCK);
    const role = (id: number, grants: readonly number[]) => ({
      ...user.business_unit_users[0],
      business_unit_id: id,
      permissions: grants.map((permission_id) => ({ permission_id, permission_name: 'Test' })),
    });
    const owner = role(93, here),
      other = role(44, elsewhere);
    for (const roles of [
      [owner, other],
      [other, owner],
    ]) {
      user.business_unit_users = roles;
      expect(getAccountMaintenanceAccess(permissions, user, 93)).toBe(change);
      expect(getAccountNoteAccess(permissions, user, 93)).toBe(note);
      expect(getAccountNoteAccess(permissions, user, undefined)).toBe('hidden');
    }
    user.business_unit_users = [];
    expect(getAccountNoteAccess(permissions, user, 93)).toBe('hidden');
  });
});
