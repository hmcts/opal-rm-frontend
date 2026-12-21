import { ACCOUNT_NOTES_URL } from 'src/app/flows/cases/services/opal-maintenance-service/interceptors/account-note-conflict.interceptor';
import { noteAccounts, readFailure, savedNote, writeFailure } from '../mocks/account-note-add.mock';

interface Scenario {
  failure?: 409 | 503 | 408;
  recoveryFailures?: number;
  admissionFailure?: boolean;
  returnFailure?: boolean;
  lateDenial?: boolean;
  longName?: boolean;
  holdEntry?: Promise<void>;
  holdWrite?: Promise<void>;
  holdRecovery?: Promise<void>;
  holdReturn?: Promise<void>;
  holdSummary?: Promise<void>;
}
export function interceptNotes(role: keyof typeof noteAccounts, options: Scenario = {}) {
  const { id, header, summary } = structuredClone(noteAccounts[role]);
  const resource = '/opal-maintenance-service/' + role + '-accounts/' + id;
  const state = { accepted: 0, version: 7 };
  let reads = 0,
    writes = 0,
    returnFailures = 0,
    recoveryReads = 0;
  const headers = () => ({ ETag: '"' + state.version + '"' });
  cy.intercept({ method: 'GET', pathname: resource + '/header-summary' }, async (req) => {
    ++reads;
    if (!writes && reads === 2) await options.holdEntry;
    if (options.admissionFailure && (reads === 2 || reads === 3)) return req.reply(readFailure);
    if (state.accepted) {
      await options.holdReturn;
      if (options.returnFailure && ++returnFailures <= 2) return req.reply(readFailure);
    }
    const recovering = !!writes && !state.accepted;
    if (recovering) {
      recoveryReads++;
      if (recoveryReads <= (options.recoveryFailures ?? 0)) return req.reply(readFailure);
      await options.holdRecovery;
    }
    const extras = options.longName ? { name: { surname: 'Example'.repeat(26) } } : {};
    const owner = options.lateDenial && reads === 2 ? { businessUnitId: 45 } : {};
    req.reply({
      body: {
        ...header,
        ...extras,
        ...owner,
        ...(recovering ? { accountNumber: 'UPDATED' } : {}),
        version: String(state.version),
      },
      headers: headers(),
    });
  }).as('noteHeader');
  cy.intercept({ method: 'GET', pathname: resource + '/at-a-glance' }, async (req) => {
    if (state.accepted) await options.holdSummary;
    req.reply({ body: { ...summary, version: String(state.version) }, headers: headers() });
  }).as('noteSummary');
  cy.intercept({ method: 'POST', pathname: ACCOUNT_NOTES_URL }, async (req) => {
    writes++;
    await options.holdWrite;
    if (writes === 1 && options.failure) {
      if (options.failure === 409) state.version++;
      return req.reply({ statusCode: options.failure, body: { ...writeFailure, retriable: options.failure !== 409 } });
    }
    if (req.headers['if-match'] !== headers().ETag) return req.reply({ statusCode: 409, body: writeFailure });
    state.accepted++;
    state.version++;
    req.reply({ statusCode: 201, body: { ...req.body.note, ...savedNote } });
  }).as('postNote');
  return state;
}
