import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { config } from './app.config.server';

describe('server config', () => {
  it('exposes only public errors and the shell on the server', () => {
    TestBed.configureTestingModule({
      providers: [
        ...config.providers,
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: 'serverTransferState', useValue: { userStateDomain: 'maintenance' } },
      ],
    });
    const router = TestBed.inject(Router);

    expect(TestBed.inject(GlobalStore).userStateDomain()).toBe('maintenance');
    expect(router.config.map((route) => route.path)).toEqual([
      'error/concurrency-failure',
      'error/permission-denied',
      'error/internal-server',
      '**',
    ]);
    expect(router.config.at(-1)?.children).toEqual([]);
  });
});
