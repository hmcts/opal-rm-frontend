import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-cases-account-permission-denied-content',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="govuk-grid-column-two-thirds">
      <h1 class="govuk-heading-xl" #headingElement tabindex="-1">{{ heading() }}</h1>
      <a
        class="govuk-link"
        [id]="linkId()"
        [routerLink]="returnRoute()"
        [fragment]="returnFragment()"
        [info]="returnInfo()"
        >{{ linkText() }}</a
      >
    </div>
  `,
})
export class CasesAccountPermissionDeniedContentComponent {
  private readonly headingElement = viewChild.required<ElementRef<HTMLHeadingElement>>('headingElement');
  readonly heading = input.required<string>();
  readonly linkId = input.required<string>();
  readonly returnRoute = input.required<unknown[]>();
  readonly returnFragment = input<string>();
  readonly returnInfo = input<unknown>();
  readonly linkText = input('Cancel');

  constructor() {
    afterNextRender(() => this.headingElement().nativeElement.focus());
  }
}
