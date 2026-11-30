import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { defaultIfEmpty, defer, forkJoin, map, Observable, of, Subject, switchMap, take, takeUntil, tap } from 'rxjs';
import {
  RespondentAccountReadService,
  type RespondentAccountReadError,
} from '../cases-account-respondent-details/services/respondent-account-read.service';
import type {
  ApplicantAccountAtAGlance,
  ApplicantAccountHeaderSummary,
  ApplicantAccountRead,
} from '../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import { OpalMaintenanceService } from '../services/opal-maintenance-service/opal-maintenance.service';
import type { ApplicantAccountContext } from './applicant-route-context';

interface ReadSlot<T> {
  data: ApplicantAccountRead<T> | null;
  error: RespondentAccountReadError | null;
  loading: boolean;
}

export interface ApplicantTabRead {
  /** Returns false when the editor declines the existing discard or reconcile flow. */
  canRefresh(): Observable<boolean>;
  /** Reloads the active tab and returns the opaque version of its successfully loaded representation. */
  reload(context: ApplicantAccountContext): Observable<string | null>;
}

function emptySlot<T>(): ReadSlot<T> {
  return { data: null, error: null, loading: false };
}

function comparableTag(tag: string | null): string | null {
  return tag !== null && /^"[\x21\x23-\x7e\x80-\xff]*"$/.test(tag) ? tag : null;
}

@Injectable()
export class ApplicantAccountState {
  private readonly service = inject(OpalMaintenanceService);
  private readonly readService = inject(RespondentAccountReadService);
  private readonly cancel = new Subject<void>();
  private readonly currentContext = signal<ApplicantAccountContext | null>(null);
  private readonly headerSlot = signal(emptySlot<ApplicantAccountHeaderSummary>());
  private readonly summarySlot = signal(emptySlot<ApplicantAccountAtAGlance>());
  private readonly baseline = signal<string | null>(null);
  private readonly stale = signal(false);
  private readonly confirmation = signal(false);
  private readonly terminal = signal(false);
  private readonly refreshing = signal(false);
  private readonly tabRead = signal<ApplicantTabRead | null>(null);

  readonly context = this.currentContext.asReadonly();
  readonly header = this.headerSlot.asReadonly();
  readonly summary = this.summarySlot.asReadonly();
  readonly warning = this.stale.asReadonly();
  readonly confirmed = this.confirmation.asReadonly();
  readonly unavailable = this.terminal.asReadonly();
  readonly busy = computed(() => this.header().loading || this.summary().loading || this.refreshing());
  readonly canRefreshTab = computed(() => this.tabRead() !== null);

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.cancel.next();
      this.cancel.complete();
    });
  }

  private readHeader(context: ApplicantAccountContext, observe: boolean): Observable<string | null> {
    return this.load(this.headerSlot, () =>
      this.service.getApplicantAccountHeaderSummary(context.applicantAccountId, context.respondentAccountId),
    ).pipe(
      tap((version) => {
        if (!observe) return;
        if (this.baseline() === null) this.baseline.set(comparableTag(version));
        this.compare(version);
        this.compare(this.summary().data?.etag ?? null);
      }),
    );
  }

  private readSummary(context: ApplicantAccountContext, observe: boolean): Observable<string | null> {
    return this.load(this.summarySlot, () =>
      this.service.getApplicantAccountAtAGlance(context.applicantAccountId, context.respondentAccountId),
    ).pipe(
      tap((version) => {
        if (observe) this.compare(version);
      }),
    );
  }

  private load<T extends { applicantAccountId: number; respondentAccountId: number }>(
    slot: ReturnType<typeof signal<ReadSlot<T>>>,
    request: () => Observable<ApplicantAccountRead<T>>,
  ): Observable<string | null> {
    return defer(() => {
      slot.update((value) => ({ ...value, loading: true, error: null }));
      return this.readService
        .read(() =>
          request().pipe(
            map((read) => {
              const current = this.context();
              if (
                !current ||
                read.body.applicantAccountId !== current.applicantAccountId ||
                (current.respondentAccountId !== null && read.body.respondentAccountId !== current.respondentAccountId)
              ) {
                throw new Error('Applicant read returned a different relationship');
              }
              if (current.respondentAccountId === null) {
                this.currentContext.set({ ...current, respondentAccountId: read.body.respondentAccountId });
              }
              return read;
            }),
          ),
        )
        .pipe(
          map((result) => {
            if (result.status === 'unavailable') {
              this.terminal.set(true);
              this.headerSlot.set(emptySlot());
              this.summarySlot.set(emptySlot());
              this.stale.set(false);
              this.confirmation.set(false);
              this.cancel.next();
              return null;
            }

            if (result.status === 'failed') {
              slot.update((value) => ({ ...value, loading: false, error: result.error }));
              return null;
            }

            slot.set({ data: result.value, error: null, loading: false });
            return result.value.etag;
          }),
        );
    }).pipe(takeUntil(this.cancel));
  }

  private compare(version: string | null): void {
    const tag = comparableTag(version);
    if (this.baseline() !== null && tag !== null && this.baseline() !== tag) {
      this.stale.set(true);
      this.confirmation.set(false);
    }
  }
  open(context: ApplicantAccountContext, headerOnly = false): void {
    const previous = this.context();
    if (
      previous?.applicantAccountId === context.applicantAccountId &&
      previous.respondentAccountId === context.respondentAccountId
    )
      return;

    this.cancel.next();
    this.currentContext.set(context);
    this.headerSlot.set(emptySlot());
    this.summarySlot.set(emptySlot());
    this.baseline.set(null);
    this.stale.set(false);
    this.confirmation.set(false);
    this.terminal.set(false);
    this.refreshing.set(false);
    const header = this.readHeader(context, true);
    if (headerOnly) {
      header.subscribe();
    } else {
      forkJoin([header, this.readSummary(context, true)]).subscribe();
    }
  }

  registerTab(read: ApplicantTabRead): () => void {
    this.tabRead.set(read);
    return () => {
      if (this.tabRead() === read) this.tabRead.set(null);
    };
  }

  observeTab(context: ApplicantAccountContext, version: string | null): void {
    const current = this.context();
    if (
      current?.applicantAccountId === context.applicantAccountId &&
      current.respondentAccountId === context.respondentAccountId
    )
      this.compare(version);
  }

  refresh(atAGlance: boolean): void {
    const context = this.context();
    const tab = atAGlance ? null : this.tabRead();
    if (!context || !this.warning() || this.busy() || (!atAGlance && !tab)) return;

    this.refreshing.set(true);
    const reloadTab = () => (tab ? tab.reload(context) : this.readSummary(context, false));
    (tab ? tab.canRefresh() : of(true))
      .pipe(
        take(1),
        switchMap((confirmed) => (confirmed ? forkJoin([this.readHeader(context, false), reloadTab()]) : of(null))),
        takeUntil(this.cancel),
        defaultIfEmpty(null),
      )
      .subscribe({
        next: (pair) => {
          // A route change resets state before its own reads start.
          if (
            this.context()?.applicantAccountId !== context.applicantAccountId ||
            this.context()?.respondentAccountId !== context.respondentAccountId
          )
            return;
          this.refreshing.set(false);
          if (!pair) return;
          const header = comparableTag(pair[0]);
          if (header !== null && header === comparableTag(pair[1])) {
            this.baseline.set(header);
            this.stale.set(false);
            this.confirmation.set(true);
          }
        },
        error: () => this.refreshing.set(false),
      });
  }

  retry(kind: 'header' | 'summary'): void {
    const context = this.context();
    if (!context || this.unavailable() || (kind === 'header' ? !this.header().error : !this.summary().error)) return;
    (kind === 'header' ? this.readHeader(context, true) : this.readSummary(context, true)).subscribe();
  }

  dismissConfirmation(): void {
    this.confirmation.set(false);
  }
}
