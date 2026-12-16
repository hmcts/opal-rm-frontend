import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CasesCreateCasefileFormParentBaseComponent } from '../components/abstract/cases-create-casefile-form-parent-base/cases-create-casefile-form-parent-base.component';
import { CasesApplicantOrganisationFormComponent } from '../../components/cases-applicant-organisation-form/cases-applicant-organisation-form.component';
import type { ICasesApplicantOrganisationForm } from '../../components/cases-applicant-organisation-form/interfaces/cases-applicant-organisation-form.interface';
import { CasesCreateCasefileApplicantOrganisationMapperService } from './services/cases-create-casefile-applicant-organisation-mapper.service';

@Component({
  selector: 'app-cases-create-casefile-applicant-organisation',
  imports: [CasesApplicantOrganisationFormComponent],
  templateUrl: './cases-create-casefile-applicant-organisation.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesCreateCasefileApplicantOrganisationComponent extends CasesCreateCasefileFormParentBaseComponent {
  private readonly mapper = inject(CasesCreateCasefileApplicantOrganisationMapperService);
  public readonly initialFormData = this.mapper.toFormData(this.store.applicantDetails());

  public handleFormSubmit(form: ICasesApplicantOrganisationForm): void {
    this.completeFormSubmission(() => {
      this.store.setApplicantDetails(this.mapper.toApplicantDetails(form.formData));
    });
  }
}
