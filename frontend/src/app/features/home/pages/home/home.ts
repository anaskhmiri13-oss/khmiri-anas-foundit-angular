
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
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

  protected readonly categories = [
    'Toutes les catégories',
    'Électronique',
    'Documents',
    'Accessoires',
    'Vêtements',
    'Autres',
  ];

  protected selectedCategory = 'Toutes les catégories';
  protected searchQuery = '';

  protected onSearch(): void {
    console.log('Recherche :', {
      query: this.searchQuery,
      category: this.selectedCategory,
    });
  }
}

