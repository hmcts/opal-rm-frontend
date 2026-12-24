import { RESPONDENT_AUTHORITY_MOCKS as mocks } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-authority.mock';
import { respondentAuthorityRows } from './respondent-authority-display';

describe('Authority display', () => {
  it('renders references then the selected name in the design order', () => {
    expect(respondentAuthorityRows(mocks.populated)).toEqual([
      { label: 'REMO reference', lines: ['SYN-REMO-001'] },
      { label: 'Central authority’s reference', lines: ['SYN-CA-002'] },
      { label: 'Central authority name', lines: ['Synthetic Central Authority'] },
    ]);
  });
  it('keeps missing optional references as dash rows', () => {
    expect(respondentAuthorityRows(mocks.partial).map((row) => row.lines)).toEqual([
      [],
      [],
      ['Synthetic Central Authority'],
    ]);
  });
  it.each([mocks.none, mocks.retainedReferences])(
    'masks all three rows without a selection and preserves raw references',
    (raw) => {
      const original = structuredClone(raw);
      expect(respondentAuthorityRows(raw).map((row) => row.lines)).toEqual([[], [], []]);
      expect(raw).toEqual(original);
    },
  );
});
