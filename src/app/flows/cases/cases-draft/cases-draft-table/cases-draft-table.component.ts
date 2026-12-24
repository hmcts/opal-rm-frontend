import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  APPLICANT_ACCOUNT_ROUTE,
  MINOR_CREDITOR_ACCOUNT_ROUTE,
  RESPONDENT_ACCOUNT_ROUTE,
} from '../../cases-account/routing/constants/cases-account-routing-paths.constant';
import { canViewAccountDetails } from '../../cases-account/utils/account-details-access';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { RELEASE_1C_RM_ACCOUNT_DETAILS_FEATURE_FLAG } from '@app/flows/cases/constants/release-1c-rm-account-details-feature-flag.constant';
import {
  MojSortableTableComponent,
  MojSortableTableHeaderComponent,
  MojSortableTableRowComponent,
  MojSortableTableRowDataComponent,
  MojSortableTableStatusComponent,
} from '@hmcts/opal-frontend-common/components/moj/moj-sortable-table';
import { AbstractSortableTablePaginationComponent } from '@hmcts/opal-frontend-common/components/abstract/abstract-sortable-table-pagination';
import type { IAbstractTableData } from '@hmcts/opal-frontend-common/components/abstract/abstract-sortable-table/interfaces';
import type {
  SortableValuesType,
  SortDirectionType,
} from '@hmcts/opal-frontend-common/components/abstract/abstract-sortable-table/types';
import { MojPaginationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-pagination';
import { DaysAgoPipe } from '@hmcts/opal-frontend-common/pipes/days-ago';
import { DateService } from '@hmcts/opal-frontend-common/services/date-service';
import { getCasesDraftTabMetadata } from '../utils/cases-draft-tab-metadata';
import { CASES_DRAFT_ALL_REJECTED } from '../constants/cases-draft-all-rejected.constant';
import { CASES_DRAFT_DASHBOARD_MODE } from '../constants/cases-draft-dashboard-mode.token';
import type { ICasesDraftRow } from '../interfaces/cases-draft-row.interface';
import type { ICasesDraftNavigation } from '../interfaces/cases-draft-navigation.interface';
import type { CasesDraftSortColumn } from '../types/cases-draft-sort-column.type';
import { CasesDraftNavigationService } from '../services/cases-draft-navigation.service';
import { sortCasesDraftRows } from '../utils/cases-draft-sort';

@Component({
  selector: 'app-cases-draft-table',
  imports: [
    MojSortableTableComponent,
    MojSortableTableHeaderComponent,
    MojSortableTableRowComponent,
    MojSortableTableRowDataComponent,
    MojSortableTableStatusComponent,
    MojPaginationComponent,
    DaysAgoPipe,
    RouterLink,
  ],
  templateUrl: './cases-draft-table.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesDraftTableComponent extends AbstractSortableTablePaginationComponent {
  private readonly router = inject(Router);
  private readonly global = inject(GlobalStore);
  private readonly permissions = inject(PermissionsService);
  private readonly navigation = inject(CasesDraftNavigationService);
  private readonly rowsById = computed(() => new Map(this.rows().map((row) => [row.id, row])));
  private readonly rowDestination = computed(() => {
    if (this.mode === 'inputter') return this.selection().tab === 'rejected' ? 'amendment' : 'details';
    return this.selection().tab === 'to-review' ? 'review' : 'view';
  });
  private readonly columns = computed(() =>
    this.allRejected()
      ? CASES_DRAFT_ALL_REJECTED.columns
      : getCasesDraftTabMetadata(this.selection().tab, this.mode).columns,
  );
  readonly accountDetailsEnabled = computed(() => {
    const flags: Record<string, unknown> = this.global.featureFlags();
    return flags[RELEASE_1C_RM_ACCOUNT_DETAILS_FEATURE_FLAG] === true;
  });
  readonly creditorAccountLinksEnabled = computed(
    () => this.accountDetailsEnabled() && canViewAccountDetails(this.permissions, this.global.userState()),
  );
  public readonly mode = inject(CASES_DRAFT_DASHBOARD_MODE);
  public readonly dates = inject(DateService);
  public readonly rows = input.required<readonly ICasesDraftRow[]>();
  public readonly selection = input.required<ICasesDraftNavigation>();
  public readonly presentation = input<'dashboard' | 'all-rejected'>('dashboard');
  public readonly allRejected = computed(() => this.presentation() === 'all-rejected');
  public readonly showSubmittedBy = computed(() => this.allRejected() || this.mode === 'checker');
  public readonly totalPages = computed(() => Math.max(1, Math.ceil(this.rows().length / this.itemsPerPageSignal())));
  public readonly sortChanged = output<{ key: CasesDraftSortColumn; direction: ICasesDraftNavigation['direction'] }>();
  public readonly pageChanged = output<number>();
  public readonly rowOpened = output<number>();
  public override paginationPageTitle = this.mode === 'checker' ? 'Review cases' : 'Create cases';
  public readonly displayRows = computed(() =>
    this.paginatedTableDataComputed().map((item) => {
      const row = this.rowsById().get(Number(item['id']))!;
      return {
        ...row,
        respondentAccountLink:
          row.respondentAccountId === null ? null : [RESPONDENT_ACCOUNT_ROUTE, row.respondentAccountId, 'details'],
        applicantAccountLink:
          row.applicantAccountId === null ? null : [APPLICANT_ACCOUNT_ROUTE, row.applicantAccountId, 'details'],
        minorCreditorLinks: row.minorCreditorAccounts.map(({ accountId, accountNumber }) => ({
          accountNumber,
          route: accountId === null ? null : [MINOR_CREDITOR_ACCOUNT_ROUTE, accountId, 'details'],
        })),
        detailHref: this.router.serializeUrl(
          this.allRejected()
            ? this.navigation.allRejectedPlaceholderUrl('amendment', row.id)
            : this.navigation.placeholderUrl(this.rowDestination(), row.id),
        ),
      };
    }),
  );
  public readonly tableCaption = computed(() =>
    this.allRejected()
      ? CASES_DRAFT_ALL_REJECTED.heading
      : getCasesDraftTabMetadata(this.selection().tab, this.mode).label + ' cases',
  );
  public readonly sortTitle = computed(
    () =>
      ({
        respondent: 'Respondent',
        applicant: 'Applicant',
        caseType: 'Case type',
        submittedByName: 'Submitted by',
        created: 'Created',
        statusDate: this.statusDateLabel() ?? '',
        respondentAccount: 'Respondent Account',
        applicantAccount: 'Applicant Account',
        minorCreditorAccounts: 'Minor Creditor Account',
        approved: 'Approved',
      })[this.selection().sort],
  );
  public readonly statusDateLabel = computed(() => {
    const tab = this.selection().tab;
    if (this.mode === 'checker') return getCasesDraftTabMetadata(tab, this.mode).statusDateLabel;
    if (tab === 'rejected') return 'Rejected';
    return tab === 'deleted' ? 'Deleted' : undefined;
  });
  public readonly rowActionLabel = computed(() =>
    this.mode === 'checker' && this.selection().tab === 'to-review' ? 'Review case for ' : 'View case details for ',
  );
  public readonly pageAnnouncement = computed(() => {
    if (this.allRejected())
      return `${CASES_DRAFT_ALL_REJECTED.heading}, page ${this.currentPageSignal()} of ${this.totalPages()}`;
    const count = this.sortedTableDataSignal().length;
    return `Page ${this.currentPageSignal()} of ${Math.max(1, Math.ceil(count / this.itemsPerPageSignal()))}, showing cases ${count ? this.startIndexComputed() : 0} to ${this.endIndexComputed()} of ${count}`;
  });

  constructor() {
    super();
    effect(() => {
      const rows = this.rows();
      const selection = this.selection();
      this.columns();
      this.allRejected();
      untracked(() => this.applySelection(rows, selection));
    });
  }

  private applySelection(rows: readonly ICasesDraftRow[], selection: ICasesDraftNavigation): void {
    if (this.allRejected()) this.paginationPageTitle = CASES_DRAFT_ALL_REJECTED.heading;
    else this.paginationPageTitle = this.mode === 'checker' ? 'Review cases' : 'Create cases';
    this.itemsPerPageSignal.set(25);
    this.setTableData(this.tableData(rows));
    this.applyFilterState();
    this.sortStateSignal.set(Object.fromEntries(this.columns().map((column) => [column, 'none'])));
    if (selection.direction === 'none') {
      this.sortedTableDataSignal.set(this.tableData(rows));
      this.sortedColumnTitleSignal.set('');
      this.sortedColumnDirectionSignal.set('none');
    } else {
      this.applySort(selection.sort, selection.direction);
    }
    const totalPages = Math.max(1, Math.ceil(rows.length / this.itemsPerPageSignal()));
    const page = Math.max(1, Math.min(selection.page, totalPages));
    this.currentPageSignal.set(page);
    const announcement = this.pageChangeAnnouncement();
    if (announcement && announcement !== `${this.paginationPageTitle}, page ${page} of ${totalPages}`) {
      this.pageChangeAnnouncement.set('');
    }
  }

  /** Shared scalar table data keeps the original creditor sequence available for display and RM comparison. */
  private tableData(rows: readonly ICasesDraftRow[]): IAbstractTableData<SortableValuesType>[] {
    return rows.map((row) => ({
      ...row,
      minorCreditorAccounts: row.minorCreditorAccounts.map(({ accountNumber }) => accountNumber).join(', '),
    }));
  }

  /** The base owns sort state/page reset; RM additionally requires missing-last, numeric and sequence ordering. */
  private applySort(column: CasesDraftSortColumn, direction: 'ascending' | 'descending'): void {
    super.onSortChange({ key: column, sortType: direction });
    this.sortedTableDataSignal.set(this.tableData(sortCasesDraftRows(this.rows(), column, direction)));
  }

  public override onSortChange(event: { key: string; sortType: SortDirectionType }): void {
    const columns: readonly string[] = this.columns();
    if (!columns.includes(event.key) || event.sortType === 'none') return;
    const column = event.key as CasesDraftSortColumn;
    this.pageChangeAnnouncement.set('');
    this.applySort(column, event.sortType);
    this.sortChanged.emit({ key: column, direction: event.sortType });
  }

  public override onPageChange(page: number): void {
    const previous = this.currentPageSignal();
    super.onPageChange(page);
    if (this.currentPageSignal() !== previous) this.pageChanged.emit(this.currentPageSignal());
  }

  public openRespondent(event: MouseEvent, id: number): void {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    this.rowOpened.emit(id);
  }
}
