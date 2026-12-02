import { Component, computed, input, output } from '@angular/core';
import { Report } from '../../models/report.model';
import { ReportTypeLabelPipe } from '../../pipes/report-type-label.pipe';
import {
  reportDate,
  reportIcon,
  reportLocation,
} from '../../utils/report-presentation';

@Component({
  selector: 'app-report-card',
  standalone: true,
  imports: [ReportTypeLabelPipe],
  templateUrl: './report-card.html',
  styleUrl: './report-card.scss',
})
export class ReportCard {
  readonly report = input.required<Report>();
  readonly categoryName = input<string>('');

  readonly detailsClick = output<string>();

  protected readonly icon = computed(() => reportIcon(this.report().type));
  protected readonly location = reportLocation;
  protected readonly date = reportDate;

  protected onViewDetails(): void {
    this.detailsClick.emit(this.report().id);
  }
}
