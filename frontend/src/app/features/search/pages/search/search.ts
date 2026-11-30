import { Component, computed, signal } from '@angular/core';
import { ReportCard } from '../../../../shared/components/report-card/report-card';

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
  selector: 'app-search',
  standalone: true,
  imports: [ReportCard],
  templateUrl: './search.html',
  styleUrl: './search.scss',
})
export class Search {
  protected readonly searchQuery = signal('');
  protected readonly selectedType = signal('ALL');
  protected readonly selectedCategory = signal('ALL');

  protected readonly categories = [
    'Toutes les catégories',
    'Électronique',
    'Documents',
    'Accessoires',
    'Vêtements',
    'Autres',
  ];
  protected onReportDetails(reportId: number): void {
  console.log('Annonce sélectionnée :', reportId);
}

  protected readonly reports: Report[] = [
    {
      id: 1,
      title: 'iPhone 14 Pro noir',
      description: 'Téléphone retrouvé près de la bibliothèque universitaire.',
      category: 'Électronique',
      type: 'FOUND',
      location: 'Tunis, El Manar',
      date: '28/11/2026',
      icon: '📱',
    },
    {
      id: 2,
      title: 'Portefeuille marron',
      description: 'Portefeuille en cuir contenant plusieurs cartes.',
      category: 'Accessoires',
      type: 'LOST',
      location: 'Tunis, Centre-ville',
      date: '27/11/2026',
      icon: '👛',
    },
    {
      id: 3,
      title: 'Carte étudiant',
      description: 'Carte universitaire retrouvée dans le hall.',
      category: 'Documents',
      type: 'FOUND',
      location: 'Ariana, Campus',
      date: '26/11/2026',
      icon: '🪪',
    },
    {
      id: 4,
      title: 'Sac à dos noir',
      description: 'Sac à dos oublié dans les transports.',
      category: 'Accessoires',
      type: 'LOST',
      location: 'Tunis, La Marsa',
      date: '25/11/2026',
      icon: '🎒',
    },
    {
      id: 5,
      title: 'Clés avec porte-clés bleu',
      description: 'Petit trousseau de clés retrouvé dans un parc.',
      category: 'Autres',
      type: 'FOUND',
      location: 'Ben Arous',
      date: '24/11/2026',
      icon: '🔑',
    },
    {
      id: 6,
      title: 'Écouteurs sans fil',
      description: 'Écouteurs blancs perdus dans un café.',
      category: 'Électronique',
      type: 'LOST',
      location: 'Tunis, Mutuelleville',
      date: '23/11/2026',
      icon: '🎧',
    },
  ];

  protected readonly filteredReports = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const type = this.selectedType();
    const category = this.selectedCategory();

    return this.reports.filter((report) => {
      const matchesQuery =
        !query ||
        report.title.toLowerCase().includes(query) ||
        report.description.toLowerCase().includes(query) ||
        report.location.toLowerCase().includes(query);

      const matchesType = type === 'ALL' || report.type === type;

      const matchesCategory =
        category === 'ALL' || report.category === category;

      return matchesQuery && matchesType && matchesCategory;
    });
  });

  protected updateSearchQuery(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
  }

  protected updateType(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.selectedType.set(select.value);
  }

  protected updateCategory(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.selectedCategory.set(select.value);
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.selectedType.set('ALL');
    this.selectedCategory.set('ALL');
  }
}