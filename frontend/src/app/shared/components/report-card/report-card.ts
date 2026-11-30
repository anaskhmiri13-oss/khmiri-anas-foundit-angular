import { Component, input, output } from '@angular/core';
import { Report } from '../../models/report.model';

@Component({
  selector: 'app-report-card',
  standalone: true,
  imports: [],
  templateUrl: './report-card.html',
  styleUrl: './report-card.scss',
})
export class ReportCard {
  readonly report = input.required<Report>();

  readonly detailsClick = output<number>();

  protected onViewDetails(): void {
    this.detailsClick.emit(this.report().id);
  }
}
