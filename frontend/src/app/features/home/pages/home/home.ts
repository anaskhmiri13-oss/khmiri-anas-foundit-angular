import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ReportCard } from '../../../../shared/components/report-card/report-card';
import {
  ALL_CATEGORIES,
  MOCK_REPORTS,
} from '../../../../shared/mocks/reports.mock';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [FormsModule, RouterLink, ReportCard],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private readonly router = inject(Router);

  protected readonly statistics = [
    {
      value: '1 250+',
      label: 'Objets retrouvés',
      icon: '🎯',
    },
    {
      value: '3 800+',
      label: 'Annonces publiées',
      icon: '📦',
    },
    {
      value: '850+',
      label: 'Membres actifs',
      icon: '👥',
    },
    {
      value: '92 %',
      label: 'Taux de réussite',
      icon: '✨',
    },
  ];

  protected readonly categories = ALL_CATEGORIES;
  protected readonly recentReports = MOCK_REPORTS.slice(0, 3);

  protected selectedCategory = 'Toutes les catégories';
  protected searchQuery = '';

  protected onSearch(): void {
    const query = this.searchQuery.trim();

    void this.router.navigate(['/search'], {
      queryParams: {
        q: query || null,
        category:
          this.selectedCategory !== 'Toutes les catégories'
            ? this.selectedCategory
            : null,
      },
    });
  }

  protected onReportDetails(reportId: number): void {
    void this.router.navigate(['/reports', reportId]);
  }
}
