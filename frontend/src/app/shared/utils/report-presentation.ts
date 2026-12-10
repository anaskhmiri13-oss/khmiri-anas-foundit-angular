import {
  ModerationStatus,
  Report,
  ReportType,
  ResolutionStatus,
} from '../models/report.model';

export function reportIcon(type: ReportType): string {
  return type === 'LOST' ? '🔎' : '✨';
}

const MODERATION_STATUS_LABELS: Record<ModerationStatus, string> = {
  PENDING: 'En attente',
  APPROVED: 'Approuvée',
  REJECTED: 'Refusée',
};

const RESOLUTION_STATUS_LABELS: Record<ResolutionStatus, string> = {
  OPEN: 'Ouverte',
  IN_PROGRESS: 'En cours',
  RESOLVED: 'Résolue',
};

export function moderationStatusLabel(status: ModerationStatus): string {
  return MODERATION_STATUS_LABELS[status];
}

export function resolutionStatusLabel(status: ResolutionStatus): string {
  return RESOLUTION_STATUS_LABELS[status];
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
