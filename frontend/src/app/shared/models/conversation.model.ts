import type {
  ModerationStatus,
  ReportType,
  ResolutionStatus,
} from './report.model';

export interface ConversationParticipant {
  id: string;
  fullName: string;
}

/** Lightweight report data embedded in a conversation. */
export interface ConversationReportSummary {
  id: string;
  title: string;
  type: ReportType;
  city: string;
  country: string;
  moderationStatus: ModerationStatus;
  resolutionStatus: ResolutionStatus;
  deletedAt: string | null;
}

/** Message shape returned by the API, including its sender summary. */
export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  sender: ConversationParticipant;
  content: string;
  readAt: string | null;
  createdAt: string;
}

export interface Conversation {
  id: string;
  itemReportId: string;
  report: ConversationReportSummary;
  ownerId: string;
  interestedUserId: string;
  owner: ConversationParticipant;
  interestedUser: ConversationParticipant;
  lastMessageAt: string | null;
  lastMessage: Message | null;
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationPage {
  items: Conversation[];
  total: number;
  page: number;
  pageSize: number;
}

export interface MessagePage {
  items: Message[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ConversationQuery {
  page?: number;
  pageSize?: number;
  itemReportId?: string;
}

export interface MessageQuery {
  page?: number;
  pageSize?: number;
}

export interface CreateConversationPayload {
  itemReportId: string;
  message?: string;
}

export interface SendMessagePayload {
  content: string;
}
