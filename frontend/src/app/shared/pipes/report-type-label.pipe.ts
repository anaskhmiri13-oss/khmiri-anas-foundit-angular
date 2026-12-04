import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'reportTypeLabel',
  standalone: true,
})
export class ReportTypeLabelPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    switch (value) {
      case 'LOST':
        return 'Objet perdu';
      case 'FOUND':
        return 'Objet trouvé';
      case null:
      case undefined:
      case '':
        return '';
      default:
        return 'Type de signalement inconnu';
    }
  }
}
