import { Router } from '@angular/router';
import { AppInsightsService } from '@hmcts/opal-frontend-common/services/app-insights-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { ACCOUNT_NOTE_ATTEMPT } from './flows/cases/services/opal-maintenance-service/interceptors/account-note-conflict.interceptor';
import { HttpClient, HttpContext } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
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
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        { provide: AppInsightsService, useValue: { logException: vi.fn() } },
        {
          provide: AppInitializerService,
          useValue: {
            initializeApp: vi.fn(),
          },
        },
        provideHttpClientTesting(),
      ],
    });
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
  const notes = '/opal-maintenance-service/notes';
  function request(method: string, url: string, marked: boolean, status: number, problem: object) {
    const attempt = { conflict: false, operationId: null };
    const context = new HttpContext();
    if (marked) context.set(ACCOUNT_NOTE_ATTEMPT, attempt);
    const next = vi.fn(),
      complete = vi.fn(),
      error = vi.fn();
    const navigation = vi.fn();
    TestBed.inject(Router).events.subscribe(navigation);
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(HttpClient).request(method, url, { context }).subscribe({ next, complete, error });
    http.expectOne({ method, url }).flush(problem, { status, statusText: 'Failed' });
    http.verify();
    expect(context.has(ACCOUNT_NOTE_ATTEMPT)).toBe(marked);
    expect(next).not.toHaveBeenCalled();
    return {
      complete,
      error,
      attempt,
      navigation,
      banner: TestBed.inject(GlobalStore).bannerError(),
      log: TestBed.inject(AppInsightsService).logException,
    };
  }
  it.each([{ retriable: true }, { retriable: false }, {}])(
    'handles only a marked note conflict before shared error handling %j',
    (flags) => {
      const result = request('POST', notes, true, 409, { ...flags, operation_id: 'CONFLICT-9' });
      expect(result.attempt).toEqual({ conflict: true, operationId: 'CONFLICT-9' });
      expect(result.complete).toHaveBeenCalledTimes(1);
      expect(result.error).not.toHaveBeenCalled();
      expect(result.log).not.toHaveBeenCalled();
      expect(result.navigation).not.toHaveBeenCalled();
      expect(result.banner.error).toBeFalsy();
    },
  );
  it.each([null, 42, 'unsafe message <markup>', 'x'.repeat(101)])(
    'discards an invalid operation reference %j',
    (operation_id) => {
      expect(request('POST', notes, true, 409, { operation_id }).attempt).toEqual({
        conflict: true,
        operationId: null,
      });
    },
  );
  it.each([
    ['POST', notes, false],
    ['PATCH', notes, true],
    ['POST', notes + '/other', true],
    ['PATCH', '/opal-maintenance-service/respondent-accounts/1', false],
  ] as const)('preserves shared retriable 409 for %s %s (marked %s)', (method, url, marked) => {
    const result = request(method, url, marked, 409, { retriable: true, operation_id: 'SHARED' });
    expect(result.attempt.conflict).toBe(false);
    expect(result.banner).toMatchObject({ error: true, operationId: 'SHARED' });
    expect(result.complete).toHaveBeenCalledTimes(1);
  });
  it('propagates an ordinary note failure unchanged', () => {
    const result = request('POST', notes, true, 503, { retriable: true });
    expect(result.attempt.conflict).toBe(false);
    expect(result.log).toHaveBeenCalledTimes(1);
    expect(result.error).toHaveBeenCalledWith(expect.objectContaining({ status: 503 }));
  });
});
