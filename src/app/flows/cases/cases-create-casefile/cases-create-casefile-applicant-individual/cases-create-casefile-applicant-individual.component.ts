import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CasesCreateCasefileFormParentBaseComponent } from '../components/abstract/cases-create-casefile-form-parent-base/cases-create-casefile-form-parent-base.component';
import { CasesApplicantIndividualFormComponent } from '../../components/cases-applicant-individual-form/cases-applicant-individual-form.component';
import type { ICasesApplicantIndividualForm } from '../../components/cases-applicant-individual-form/interfaces/cases-applicant-individual-form.interface';
import { CasesCreateCasefileApplicantIndividualMapperService } from './services/cases-create-casefile-applicant-individual-mapper.service';

@Component({
  selector: 'app-cases-create-casefile-applicant-individual',
  imports: [CasesApplicantIndividualFormComponent],
  templateUrl: './cases-create-casefile-applicant-individual.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesCreateCasefileApplicantIndividualComponent extends CasesCreateCasefileFormParentBaseComponent {
  private readonly mapper = inject(CasesCreateCasefileApplicantIndividualMapperService);
  public readonly initialFormData = this.mapper.toFormData(this.store.applicantDetails());

  public handleFormSubmit(form: ICasesApplicantIndividualForm): void {
    this.completeFormSubmission(() => {
      this.store.setApplicantDetails(this.mapper.toApplicantDetails(form.formData));
    });
  }
}
