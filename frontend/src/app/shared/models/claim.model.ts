export type ClaimStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
export type ClaimType = 'OWNER_CLAIM' | 'FINDER_SIGNAL';
export interface Claim {
  id: string;
  type: ClaimType;
  message: string;
  proofDetails: string | null;
  status: ClaimStatus;
  itemReportId: string;
  claimantId: string;
  ownerConfirmedAt: string | null;
  claimantConfirmedAt: string | null;
  createdAt: string;
  report?: { id: string; title: string; type: 'LOST' | 'FOUND'; city: string; country: string; userId: string };
  claimant?: { id: string; fullName: string };
}
