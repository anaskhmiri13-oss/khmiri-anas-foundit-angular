export type UserRole = 'MEMBER' | 'ADMIN';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED';
export type ItemType = 'LOST' | 'FOUND';
export type ModerationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ResolutionStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
export type ClaimType = 'OWNER_CLAIM' | 'FINDER_SIGNAL';
export type ClaimStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
export type FlagReason = 'SPAM' | 'INAPPROPRIATE' | 'FRAUD' | 'DUPLICATE' | 'OTHER';
export type FlagStatus = 'PENDING' | 'UNDER_REVIEW' | 'ACTION_TAKEN' | 'DISMISSED';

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
  dateFrom?: Date;
  dateTo?: Date;
  sortBy?: 'createdAt' | 'itemDate';
  sortOrder?: 'asc' | 'desc';
}

export interface UserReportFilters extends ReportFilters {
  moderationStatus?: ModerationStatus;
  resolutionStatus?: ResolutionStatus;
}

export interface ConversationRecord {
  id: string;
  itemReportId: string;
  ownerId: string;
  interestedUserId: string;
  lastMessageAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MessageRecord {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  readAt: Date | null;
  createdAt: Date;
}

export interface ConversationParticipant {
  id: string;
  fullName: string;
}

export interface ConversationReportSummary {
  id: string;
  title: string;
  type: ItemType;
  city: string;
  country: string;
  moderationStatus: ModerationStatus;
  resolutionStatus: ResolutionStatus;
  deletedAt: Date | null;
}

export interface MessageView {
  id: string;
  conversationId: string;
  senderId: string;
  sender: ConversationParticipant;
  content: string;
  readAt: Date | null;
  createdAt: Date;
}

export interface ConversationView {
  id: string;
  itemReportId: string;
  report: ConversationReportSummary;
  ownerId: string;
  interestedUserId: string;
  owner: ConversationParticipant;
  interestedUser: ConversationParticipant;
  lastMessageAt: Date | null;
  lastMessage: MessageView | null;
  unreadCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConversationFilters {
  itemReportId?: string;
}

export interface ClaimRecord {
  id: string;
  type: ClaimType;
  message: string;
  proofDetails: string | null;
  status: ClaimStatus;
  itemReportId: string;
  claimantId: string;
  ownerConfirmedAt: Date | null;
  claimantConfirmedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  report?: Pick<ReportRecord, 'id' | 'title' | 'type' | 'city' | 'country' | 'userId'>;
  claimant?: Pick<UserRecord, 'id' | 'fullName'>;
}

export interface ContentFlagRecord {
  id: string;
  reporterId: string;
  itemReportId: string;
  reason: FlagReason;
  details: string | null;
  status: FlagStatus;
  createdAt: Date;
  updatedAt: Date;
  report?: Pick<ReportRecord, 'id' | 'title'>;
}
