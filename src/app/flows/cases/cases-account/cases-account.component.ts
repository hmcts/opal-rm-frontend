import { ChangeDetectionStrategy, Component, viewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AccountEditorBaseComponent } from './components/abstract/account-editor-base/account-editor-base.component';

@Component({
  selector: 'app-cases-account',
  imports: [RouterOutlet],
  templateUrl: './cases-account.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'beforeUnload($event)' },
})
export class CasesAccountComponent {
  private readonly outlet = viewChild(RouterOutlet);

  protected beforeUnload(event: BeforeUnloadEvent): void {
    const outlet = this.outlet();
    const page = outlet?.isActivated ? outlet.component : null;
    if (page instanceof AccountEditorBaseComponent && page.isDirty) {
      event.preventDefault();
    }
  }
}
