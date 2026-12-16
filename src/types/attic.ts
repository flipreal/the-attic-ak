export type TierLevel = 0 | 1 | 2 | 3 | 4;

export type VisualCreditType = 'photoshoot' | 'video';

export interface SocialLink {
  platform: 'Instagram' | 'Facebook' | 'YouTube' | 'TikTok' | 'X' | 'Website';
  url: string;
}

export interface VerifiedCredit {
  id: string;
  type: VisualCreditType;
  partnerName: string;
  projectTitle: string;
  dateCompleted: string; // ISO date string YYYY-MM-DD
  verified: boolean;
  assetUrl?: string;
}

export interface UpcomingEvent {
  id: string;
  artistId: string;
  artistName: string;
  title: string;
  date: string; // ISO date string YYYY-MM-DD
  time: string;
  venue: string;
  city: string;
  ticketUrl: string;
  ownerId?: string;
  visibility?: 'public' | 'draft';
}

export interface ArtistProfile {
  id: string;
  stageName: string;
  handle?: string;
  genre: string;
  hometown: string;
  bio: string; // Target: 100-150 word 3rd-person bio
  avatarUrl?: string;
  hits: number;
  socialLinks: SocialLink[];
  streamingUrl?: string;
  bookingEmail?: string;
  epkUrl?: string;
  pressPhotoKitUrl?: string;
  videoUrl?: string;
  verifiedCredits: VerifiedCredit[];
  source?: string;
  claimed?: boolean;
  embeddedEvents?: UpcomingEvent[];
  isLegacyDoc?: boolean;
  joinedAt: string;
  ownerId?: string;
  visibility?: 'public' | 'draft';
}

export interface RequirementCheck {
  id: string;
  label: string;
  detail: string;
  met: boolean;
  actionHint?: string;
}

export interface TierSectionEvaluation {
  tier: 1 | 2 | 3 | 4;
  name: string;
  shortTitle: string;
  marketingTakeaway: string;
  unlocked: boolean;
  requirements: RequirementCheck[];
  completedCount: number;
  totalCount: number;
}

export interface TierEvaluationResult {
  currentTier: TierLevel;
  currentTierName: string;
  nextTier: TierLevel | null;
  nextTierName: string | null;
  overallProgressPercent: number;
  bioWordCount: number;
  bioMeetsRange: boolean;
  sections: TierSectionEvaluation[];
  nextSteps: RequirementCheck[];
}

export interface RegisteredPartner {
  id: string;
  name: string;
  handle?: string;
  specialty: 'Photography' | 'Videography' | 'Photo & Video';
  supportsPhotoshoot: boolean;
  supportsVideo: boolean;
  city: string;
  tagline: string;
}

export interface PartnerCreditRequest {
  id: string;
  artistId: string;
  requesterId: string;
  type: VisualCreditType;
  partnerName: string;
  projectTitle: string;
  status: 'pending' | 'approved' | 'declined';
  createdAt?: string;
}

export interface ProfileClaimRequest {
  id: string;
  artistId: string;
  artistName: string;
  requesterId: string;
  requesterEmail: string;
  status: 'pending' | 'approved' | 'declined';
  createdAt?: string;
}

export interface PartnerRecord {
  id: string;
  name: string;
  handle?: string;
  specialty: 'Photography' | 'Video / Live Performance' | 'Both';
  city?: string;
  active: boolean;
}

export interface AKTalkDirectoryProfile {
  id: string;
  name?: string;
  businessOrStageName?: string;
  category?: string;
  genre?: string;
  hometown?: string;
  city?: string;
  bio?: string;
  description?: string;
  photoUrl?: string;
  avatarUrl?: string;
  socialUrl?: string;
  instagram?: string;
  youtube?: string;
  streamingUrl?: string;
  email?: string;
  bookingEmail?: string;
  epkUrl?: string;
  visible?: boolean;
  source?: string;
}

export type ActiveTab = 'dashboard' | 'directory' | 'events' | 'coach' | 'admin';
