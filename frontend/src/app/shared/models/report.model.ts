export type ReportType = 'LOST' | 'FOUND';
export type ModerationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ResolutionStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

/** Shape returned by GET /api/reports and POST /api/reports. */
export interface Report {
  id: string;
  title: string;
  description: string;
  type: ReportType;
  country: string;
  city: string;
  locationDetails: string | null;
  itemDate: string;
  imageUrl: string | null;
  moderationStatus: ModerationStatus;
  resolutionStatus: ResolutionStatus;
  categoryId: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface ReportPage {
  items: Report[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ReportQuery {
  q?: string;
  type?: ReportType;
  categoryId?: string;
  country?: string;
  city?: string;
  page?: number;
  pageSize?: number;
}

export interface CreateReportPayload {
  title: string;
  description: string;
  type: ReportType;
  categoryId: string;
  country: string;
  city: string;
  locationDetails?: string | null;
  itemDate: string;
  imageUrl?: string;
}
