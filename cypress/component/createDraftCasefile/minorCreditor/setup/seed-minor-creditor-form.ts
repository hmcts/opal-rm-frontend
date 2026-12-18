import type { ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { CasesMinorCreditorDetailsFormComponent } from 'src/app/flows/cases/components/cases-minor-creditor-details-form/cases-minor-creditor-details-form.component';
import type { ICasesMinorCreditorFormData } from 'src/app/flows/cases/components/cases-minor-creditor-details-form/interfaces/cases-minor-creditor-form-data.interface';

/** Seeds setup-only fields on the active routed form; Save and subsequent transitions remain real interactions. */
export function seedMinorCreditorForm(values: Partial<ICasesMinorCreditorFormData>) {
  return cy.get<ComponentFixture<unknown>>('@casefileFixture').then((fixture) => {
    const child = fixture.debugElement.query(By.directive(CasesMinorCreditorDetailsFormComponent))
      ?.componentInstance as CasesMinorCreditorDetailsFormComponent | undefined;
    if (!child) throw new Error('Minor Creditor seed requires the rendered form');
    child.form.patchValue(structuredClone(values));
    fixture.detectChanges();
  });
}
