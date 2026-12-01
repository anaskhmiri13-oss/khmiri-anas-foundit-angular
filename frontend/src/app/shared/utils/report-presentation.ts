import { Report, ReportType } from '../models/report.model';

export function reportIcon(type: ReportType): string {
  return type === 'LOST' ? '🔎' : '✨';
}

export function reportLocation(report: Report): string {
  return [report.city, report.country, report.locationDetails]
    .filter((part): part is string => Boolean(part))
    .join(', ');
}

export function reportDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}
