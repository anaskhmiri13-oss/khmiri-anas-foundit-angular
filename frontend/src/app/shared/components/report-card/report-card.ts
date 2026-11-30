import { Component, input, output } from '@angular/core';

type ReportType = 'LOST' | 'FOUND';

interface Report {
  id: number;
  title: string;
  description: string;
  category: string;
  type: ReportType;
  location: string;
  date: string;
  icon: string;
}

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