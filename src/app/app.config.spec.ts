import { HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationInitStatus, makeStateKey, TransferState } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppInitializerService } from '@hmcts/opal-frontend-common/services/app-initializer-service';
import { withHttpRetry } from '@hmcts/opal-frontend-common/interceptors/http-retry';
import { appConfig } from './app.config';

type ProviderRecord = {
  provide?: {
    toString?: () => string;
  };
  useFactory?: () => unknown;
  ɵproviders?: unknown;
};

const findProvider = (value: unknown, matcher: (provider: ProviderRecord) => boolean): ProviderRecord | null => {
  if (Array.isArray(value)) {
    for (const item of value) {
      const match = findProvider(item, matcher);
      if (match) {
        return match;
      }
    }
    return null;
  }

  if (!value || typeof value !== 'object') {
    return null;
  }

  const provider = value as ProviderRecord;
  if (matcher(provider)) {
    return provider;
  }

  if ('ɵproviders' in provider) {
    return findProvider(provider.ɵproviders, matcher);
  }

  return null;
};

describe('appConfig', () => {
  const initializeApp = vi.fn<() => Promise<void>>();

  beforeEach(() => {
    initializeApp.mockReset();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        {
          provide: AppInitializerService,
          useValue: { initializeApp },
        },
        provideHttpClientTesting(),
      ],
    });
  });

  it('waits for shared initialisation before completing bootstrap with server state', async () => {
    const state = new TransferState();
    state.set(makeStateKey<unknown>('serverTransferState'), { userStateDomain: 'maintenance' });
    TestBed.overrideProvider(TransferState, { useValue: state });
    let finish!: () => void;
    const initialisation = new Promise<void>((resolve) => {
      finish = resolve;
    });
    initializeApp.mockReturnValue(initialisation);

    const status = TestBed.inject(ApplicationInitStatus);
    await new Promise<void>((resolve) => queueMicrotask(resolve));
    expect(initializeApp).toHaveBeenCalledOnce();
    expect(status.done).toBe(false);

    finish();
    await status.donePromise;
    expect(status.done).toBe(true);
  });

  it('skips shared initialisation when the server supplied no transfer state', async () => {
    await TestBed.inject(ApplicationInitStatus).donePromise;
    expect(initializeApp).not.toHaveBeenCalled();
  });

  it('pins the login context before the first protected request', () => {
    const http = TestBed.inject(HttpClient);
    const backend = TestBed.inject(HttpTestingController);
    const value = crypto.randomUUID();
    http.get('/sso/authenticated').subscribe();
    backend.expectOne('/sso/authenticated').flush(true, { headers: { 'X-Opal-Login': value } });
    http.get('/opal-user-service/users').subscribe();
    const next = backend.expectOne('/opal-user-service/users');
    expect(next.request.headers.get('X-Opal-Login')).toBe(value);
    next.flush({});
    backend.verify();
  });
  it('resets the scroll position to the top for new navigations', () => {
    const routerScrollerProvider = findProvider(appConfig.providers, (provider) => {
      const providerLabel = provider.provide?.toString?.() ?? '';
      return providerLabel.includes('Router Scroller');
    });

    if (!routerScrollerProvider?.useFactory) {
      throw new Error('Expected appConfig to include the Router Scroller provider.');
    }

    const routerScroller = TestBed.runInInjectionContext(
      () =>
        routerScrollerProvider.useFactory?.() as {
          options: {
            anchorScrolling: string;
            scrollPositionRestoration: string;
          };
        },
    );

    expect(routerScroller.options).toMatchObject({
      anchorScrolling: 'enabled',
      scrollPositionRestoration: 'top',
    });
  });

  it('retries opted-in transient GET requests before surfacing an error', () => {
    const http = TestBed.inject(HttpClient);
    const httpTestingController = TestBed.inject(HttpTestingController);
    const response = vi.fn();
    const error = vi.fn();

    http.get('/retry', { context: withHttpRetry({ retryCount: 1, delayMs: 0 }) }).subscribe({ next: response, error });

    httpTestingController.expectOne('/retry').flush(null, { status: 503, statusText: 'Service Unavailable' });
    httpTestingController.expectOne('/retry').flush({ available: true });

    expect(response).toHaveBeenCalledWith({ available: true });
    expect(error).not.toHaveBeenCalled();
    httpTestingController.verify();
  });
});
