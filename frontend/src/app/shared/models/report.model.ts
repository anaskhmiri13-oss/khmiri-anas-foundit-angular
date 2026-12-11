export type ReportType = 'LOST' | 'FOUND';
export type ModerationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ResolutionStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

/** Report shape returned by the API; ownerId is included in detail responses. */
export interface Report {
  id: string;
  /** Present on the authenticated detail response for ownership checks. */
  ownerId?: string;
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
  dateFrom?: string;
  dateTo?: string;
  sortBy?: 'createdAt' | 'itemDate';
  sortOrder?: 'asc' | 'desc';
}

export interface MyReportsQuery extends ReportQuery {
  moderationStatus?: ModerationStatus;
  resolutionStatus?: ResolutionStatus;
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

export type UpdateReportPayload = Partial<CreateReportPayload>;
