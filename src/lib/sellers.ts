import type { StructuredAddress } from './address';

export type SellerApprovalStatus = 'pending_approval' | 'approved' | 'rejected';

export interface SellerRecord {
  bakerId: string;
  storeName: string;
  ownerName: string;
  /** Google account email used at seller sign-in. */
  email: string;
  phone: string;
  fssai: string;
  /** Uploaded FSSAI certificate image (data URL or Firebase Storage URL). */
  fssaiCertificate: string;
  fssaiCertificateName?: string;
  upiId: string;
  address: StructuredAddress;
  addressLine: string;
  lat: number;
  lng: number;
  status: SellerApprovalStatus;
  rejectionReason?: string;
  submittedAt: string;
  reviewedAt?: string;
}

export const SELLER_STATUS_LABEL: Record<SellerApprovalStatus, string> = {
  pending_approval: 'Pending Admin FSSAI Verification',
  approved: 'Approved · FSSAI Verified',
  rejected: 'Rejected · Needs Correction',
};
