import { Report } from '../models/report.model';

export const REPORT_CATEGORIES = [
  'Électronique',
  'Documents',
  'Accessoires',
  'Vêtements',
  'Autres',
];

export const ALL_CATEGORIES = ['Toutes les catégories', ...REPORT_CATEGORIES];

export const MOCK_REPORTS: Report[] = [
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
