import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, type Navigation } from '@angular/router';
import { RespondentAccountDenialRecoveryService } from './respondent-account-denial-recovery.service';

describe('RespondentAccountDenialRecoveryService', () => {
  const approvedPath = '/cases/draft/create-and-manage/tabs#approved';
  const checkerApprovedPath = '/cases/draft/check-and-validate/tabs#approved';
  const accountPath = '/cases/account/respondent/11748/details';
  const deniedPath = '/error/permission-denied';

  let router: Router;
  let service: RespondentAccountDenialRecoveryService;
  let current: Navigation | null;

  function navigation(id: number, path: string, previousNavigation: Navigation | null = null): Navigation {
    const url = router.parseUrl(path);
    return {
      id,
      initialUrl: url,
      extractedUrl: url,
      finalUrl: url,
      trigger: 'imperative',
      extras: {},
      previousNavigation,
      abort: vi.fn(),
    };
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    router = TestBed.inject(Router);
    service = TestBed.inject(RespondentAccountDenialRecoveryService);
    current = null;
    vi.spyOn(router, 'currentNavigation').mockImplementation(() => current);
  });

  it.each([approvedPath, checkerApprovedPath])('captures the exact Approved origin %s', (approvedUrl) => {
    current = navigation(2, `${accountPath}#authority`, navigation(1, approvedUrl));

    const origin = service.captureApprovedOrigin();

    expect(origin?.url.toString()).toBe(approvedUrl);
    expect(origin?.accountPath).toBe(accountPath.slice(1));
    expect(origin?.navigationId).toBe(1);
  });

  it.each([
    null,
    '/cases/draft/create-and-manage/tabs#rejected',
    `${approvedPath.replace('#approved', '')}?page=2#approved`,
  ])('does not capture an unapproved entry from %s', (from) => {
    current = navigation(2, accountPath, from ? navigation(1, from) : null);

    expect(service.captureApprovedOrigin()).toBeNull();
  });

  it('waits for both the account destination and the Approved origin to be resolved', () => {
    expect(service.captureApprovedOrigin()).toBeNull();

    current = { ...navigation(2, accountPath, navigation(1, approvedPath)), finalUrl: undefined };
    expect(service.captureApprovedOrigin()).toBeNull();

    current = navigation(2, accountPath, { ...navigation(1, approvedPath), finalUrl: undefined });
    expect(service.captureApprovedOrigin()).toBeNull();
  });

  it('returns to Approved only during the denial recorded on entry', () => {
    const approved = navigation(1, approvedPath);
    current = navigation(2, accountPath, approved);
    const origin = service.captureApprovedOrigin();
    expect(service.returnUrl()).toBeNull();

    current = navigation(3, deniedPath, approved);
    service.recordReadDenial(origin, 'entry');
    expect(service.returnUrl()?.toString()).toBe(approvedPath);

    current = null;
    expect(service.returnUrl()).toBeNull();

    current = navigation(4, deniedPath, approved);
    expect(service.returnUrl()).toBeNull();
  });

  it('ignores a late entry denial after a different visit to the same Approved URL', () => {
    current = navigation(2, accountPath, navigation(1, approvedPath));
    const origin = service.captureApprovedOrigin();

    current = navigation(4, deniedPath, navigation(3, approvedPath));
    service.recordReadDenial(origin, 'entry');

    expect(service.returnUrl()).toBeNull();
  });

  it('returns to the captured Approved list from the same account on a different tab', () => {
    current = navigation(2, accountPath, navigation(1, checkerApprovedPath));
    const origin = service.captureApprovedOrigin();

    current = navigation(4, deniedPath, navigation(3, `${accountPath}#respondent`));
    service.recordReadDenial(origin, 'details');

    expect(service.returnUrl()?.toString()).toBe(checkerApprovedPath);
  });

  it.each(['/cases/account/respondent/11749/details', '/'])(
    'ignores a late details denial after leaving for %s',
    (from) => {
      current = navigation(2, accountPath, navigation(1, approvedPath));
      const origin = service.captureApprovedOrigin();

      current = navigation(4, deniedPath, navigation(3, from));
      service.recordReadDenial(origin, 'details');

      expect(service.returnUrl()).toBeNull();
    },
  );

  it('does not attach Approved recovery to a different error destination', () => {
    const approved = navigation(1, approvedPath);
    current = navigation(2, accountPath, approved);
    const origin = service.captureApprovedOrigin();

    current = navigation(3, '/error/internal-server', approved);
    service.recordReadDenial(origin, 'entry');

    expect(service.returnUrl()).toBeNull();
  });

  it('does not record recovery without an active denial and its resolved source', () => {
    const approved = navigation(1, approvedPath);
    current = navigation(2, accountPath, approved);
    const origin = service.captureApprovedOrigin();

    current = null;
    expect(() => service.recordReadDenial(origin, 'entry')).not.toThrow();

    current = navigation(3, deniedPath);
    service.recordReadDenial(origin, 'entry');
    expect(service.returnUrl()).toBeNull();

    current = navigation(4, deniedPath, { ...approved, finalUrl: undefined });
    service.recordReadDenial(origin, 'entry');
    expect(service.returnUrl()).toBeNull();

    current = navigation(5, deniedPath, approved);
    service.recordReadDenial(null, 'entry');
    expect(service.returnUrl()).toBeNull();
  });
});
