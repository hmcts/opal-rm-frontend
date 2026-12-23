export interface AccountNoteContext {
  accountId: number;
  recordType: 'respondent account' | 'applicant account' | 'minor creditor account';
  businessUnitId: number;
  etag: string;
}

export interface AccountNoteRequest {
  note: {
    record_type: AccountNoteContext['recordType'];
    record_id: string;
    note_type: 'NT';
    note_text: string;
  };
}
