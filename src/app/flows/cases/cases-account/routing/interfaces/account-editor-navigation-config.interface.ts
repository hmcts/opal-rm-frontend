export interface AccountEditorNavigationConfig {
  dataKey: string;
  accountRoute: string;
  returnTab?: string;
  navigationInfo: object;
  alertId: string;
  sectionTarget(fragment: string | null): string;
}
