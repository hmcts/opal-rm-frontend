import type { UrlTree } from '@angular/router';

export interface ApprovedOrigin {
  url: UrlTree;
  accountPath: string;
  navigationId: number;
}
