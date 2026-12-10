export type UserRole = 'MEMBER' | 'ADMIN';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED';
export type ItemType = 'LOST' | 'FOUND';
export type ModerationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ResolutionStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

export interface UserRecord {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  phone: string | null;
  sharePhoneAfterAcceptance: boolean;
  role: UserRole;
  accountStatus: AccountStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CategoryRecord {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReportRecord {
  id: string;
  title: string;
  description: string;
  type: ItemType;
  country: string;
  city: string;
  locationDetails: string | null;
  itemDate: Date;
  imageUrl: string | null;
  moderationStatus: ModerationStatus;
  resolutionStatus: ResolutionStatus;
  userId: string;
  categoryId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  createdAt: Date;
}

export interface ReportFilters {
  q?: string;
  type?: ItemType;
  categoryId?: string;
  country?: string;
  city?: string;
}

export interface UserReportFilters extends ReportFilters {
  moderationStatus?: ModerationStatus;
  resolutionStatus?: ResolutionStatus;
}
