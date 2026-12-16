import type {
  ArtistProfile,
  RegisteredPartner,
  RequirementCheck,
  TierEvaluationResult,
  TierLevel,
  TierSectionEvaluation,
  UpcomingEvent,
} from '../types/attic';

export const REGISTERED_VISUAL_PARTNERS: RegisteredPartner[] = [
  {
    id: 'sarita-williams',
    name: 'Sarita Williams Photography',
    handle: '@sarita_williams_photography',
    specialty: 'Photography',
    supportsPhotoshoot: true,
    supportsVideo: false,
    city: 'Anchorage, AK',
    tagline: 'Editorial artist portraits, press kits, and live concert photography.',
  },
  {
    id: 'real-vizion',
    name: 'Real Vizion',
    handle: '@realvizion',
    specialty: 'Videography',
    supportsPhotoshoot: false,
    supportsVideo: true,
    city: 'Anchorage, AK',
    tagline: 'Cinematic music videos, live performance reels, and documentary visuals.',
  },
  {
    id: 'ak-talk-visuals',
    name: 'AK Talk Visuals',
    handle: '@aktalkvisuals',
    specialty: 'Photo & Video',
    supportsPhotoshoot: true,
    supportsVideo: true,
    city: 'AK Talk Network',
    tagline: 'Official in-house AK Talk interview sessions, studio stills, and cypher films.',
  },
  {
    id: 'midnight-lens',
    name: 'Midnight Lens Studio',
    handle: '@midnightlensstudio',
    specialty: 'Photography',
    supportsPhotoshoot: true,
    supportsVideo: false,
    city: 'Pacific NW / AK',
    tagline: 'High-contrast press campaign stills and album cover art direction.',
  },
  {
    id: 'crown-frame',
    name: 'Crown Frame Cinema',
    handle: '@crownframecinema',
    specialty: 'Videography',
    supportsPhotoshoot: false,
    supportsVideo: true,
    city: 'Seattle / Anchorage',
    tagline: 'Multi-cam live showcase captures and tour recap cinematography.',
  },
];

export const TIER_METADATA: Record<
  1 | 2 | 3 | 4,
  {
    name: string;
    shortTitle: string;
    marketingTakeaway: string;
  }
> = {
  1: {
    name: 'Tier 1 — Starter / Demo',
    shortTitle: 'Starter / Demo',
    marketingTakeaway:
      'A crisp 100–150 word third-person bio lets DJs, bloggers, and promoters copy-paste your story verbatim without rewriting it.',
  },
  2: {
    name: 'Tier 2 — Stage Ready',
    shortTitle: 'Stage Ready',
    marketingTakeaway:
      'Promoters book artists who look active. Pairing a direct streaming link with a dedicated booking email and live date removes friction.',
  },
  3: {
    name: 'Tier 3 — Press & EPK Ready',
    shortTitle: 'Press & EPK Ready',
    marketingTakeaway:
      'Press outlets and festival buyers need one link to evaluate your sound, print-ready photos, and stage presence in under 60 seconds.',
  },
  4: {
    name: 'Tier 4 — Industry Certified',
    shortTitle: 'Industry Certified',
    marketingTakeaway:
      'Verified photography and cinema from vetted AK Talk partners signals label-grade discipline, unlocking showcase priority and sponsor pitches.',
  },
};

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function isRegisteredPartner(
  partnerName: string,
  creditType: 'photoshoot' | 'video',
  extraPartners?: RegisteredPartner[]
): boolean {
  const normalized = partnerName.trim().toLowerCase();
  const catalog = extraPartners && extraPartners.length > 0
    ? [...REGISTERED_VISUAL_PARTNERS, ...extraPartners]
    : REGISTERED_VISUAL_PARTNERS;
  return catalog.some((partner) => {
    const nameMatch = partner.name.toLowerCase() === normalized;
    if (!nameMatch) return false;
    return creditType === 'photoshoot'
      ? partner.supportsPhotoshoot
      : partner.supportsVideo;
  });
}

/**
 * Pure, Firestore-compatible tier evaluator.
 * Pass any ArtistProfile document and the artist's UpcomingEvent documents
 * to compute live 4-Tier brand progression and actionable coaching steps.
 */
export function evaluateArtistTier(
  artist: ArtistProfile,
  allEvents: UpcomingEvent[],
  extraPartners?: RegisteredPartner[]
): TierEvaluationResult {
  const bioWordCount = countWords(artist.bio);
  const bioMeetsRange = bioWordCount >= 100 && bioWordCount <= 150;

  const externalArtistEvents = allEvents.filter(
    (evt) => evt.artistId === artist.id && Boolean(evt.date?.trim()) && Boolean(evt.venue?.trim())
  );
  const embeddedValidEvents = (artist.embeddedEvents ?? []).filter(
    (evt) => Boolean(evt.date?.trim()) && Boolean(evt.venue?.trim())
  );
  const seenEventIds = new Set(externalArtistEvents.map((e) => e.id));
  const artistEvents = [
    ...externalArtistEvents,
    ...embeddedValidEvents.filter((e) => !seenEventIds.has(e.id)),
  ];

  // Tier 1 — Starter / Demo
  const t1Requirements: RequirementCheck[] = [
    {
      id: 't1-stage-name',
      label: 'Official stage name',
      detail: artist.stageName.trim() ? artist.stageName : 'Missing stage name',
      met: artist.stageName.trim().length > 0,
      actionHint: 'Add official artist stage name',
    },
    {
      id: 't1-genre',
      label: 'Primary genre classification',
      detail: artist.genre.trim() ? artist.genre : 'Genre not assigned',
      met: artist.genre.trim().length > 0,
      actionHint: 'Define primary genre for press & playlist routing',
    },
    {
      id: 't1-bio',
      label: '100–150 word 3rd-person bio',
      detail: `${bioWordCount} words ${bioMeetsRange ? '(on target)' : '(target: 100–150 words)'}`,
      met: bioMeetsRange,
      actionHint:
        bioWordCount < 100
          ? `Expand 3rd-person bio by ${100 - bioWordCount} more words`
          : `Trim 3rd-person bio by ${bioWordCount - 150} words to stay punchy`,
    },
    {
      id: 't1-photo',
      label: 'Official profile photo',
      detail: artist.avatarUrl?.trim() ? 'Profile portrait active' : 'No profile portrait uploaded',
      met: Boolean(artist.avatarUrl?.trim()),
      actionHint: 'Upload a clean artist profile photo',
    },
    {
      id: 't1-social',
      label: '1+ active social link',
      detail:
        artist.socialLinks.filter((s) => s.url.trim()).length > 0
          ? `${artist.socialLinks.filter((s) => s.url.trim()).length} connected (${artist.socialLinks[0].platform})`
          : 'No social channels linked',
      met: artist.socialLinks.filter((s) => s.url.trim()).length >= 1,
      actionHint: 'Connect at least one verified social profile URL',
    },
  ];
  const t1Complete = t1Requirements.every((r) => r.met);

  // Tier 2 — Stage Ready
  const t2Requirements: RequirementCheck[] = [
    {
      id: 't2-streaming',
      label: 'Direct streaming link',
      detail: artist.streamingUrl?.trim() ? artist.streamingUrl : 'No Spotify / Apple Music / DSP link',
      met: Boolean(artist.streamingUrl?.trim()),
      actionHint: 'Add direct Spotify, Apple Music, or smart streaming link',
    },
    {
      id: 't2-event',
      label: '1+ upcoming event date with venue',
      detail:
        artistEvents.length > 0
          ? `${artistEvents.length} show${artistEvents.length > 1 ? 's' : ''} booked (${artistEvents[0].venue})`
          : 'No upcoming show dates listed',
      met: artistEvents.length >= 1,
      actionHint: 'Submit an upcoming live show date and venue to the calendar',
    },
    {
      id: 't2-booking',
      label: 'Dedicated booking email',
      detail: artist.bookingEmail?.trim() ? artist.bookingEmail : 'Missing booking contact email',
      met: Boolean(artist.bookingEmail?.trim() && artist.bookingEmail.includes('@')),
      actionHint: 'Set up a dedicated booking@ or management email address',
    },
  ];
  const t2Complete = t1Complete && t2Requirements.every((r) => r.met);

  // Tier 3 — Press & EPK Ready
  const t3Requirements: RequirementCheck[] = [
    {
      id: 't3-epk',
      label: 'Live Electronic Press Kit (EPK) URL',
      detail: artist.epkUrl?.trim() ? artist.epkUrl : 'No hosted EPK link',
      met: Boolean(artist.epkUrl?.trim()),
      actionHint: 'Publish a live EPK page URL for promoters and press',
    },
    {
      id: 't3-press-kit',
      label: 'High-res press photo kit',
      detail: artist.pressPhotoKitUrl?.trim()
        ? 'Print-ready photo folder linked'
        : 'Missing downloadable high-res press kit',
      met: Boolean(artist.pressPhotoKitUrl?.trim()),
      actionHint: 'Link a high-resolution press photo kit (Google Drive / Dropbox / EPK)',
    },
    {
      id: 't3-video',
      label: 'Performance or music video link',
      detail: artist.videoUrl?.trim() ? artist.videoUrl : 'No performance / music video URL',
      met: Boolean(artist.videoUrl?.trim()),
      actionHint: 'Attach an official music video or live performance link',
    },
  ];
  const t3Complete = t2Complete && t3Requirements.every((r) => r.met);

  // Tier 4 — Industry Certified
  const isPhotoCredit = (rawType: string) => {
    const t = rawType.toLowerCase();
    return t === 'photoshoot' || t === 'photography';
  };
  const isVideoCredit = (rawType: string) => {
    const t = rawType.toLowerCase();
    return t === 'video' || t.includes('video') || t.includes('performance');
  };

  const verifiedPhotoshoot = artist.verifiedCredits.find(
    (c) =>
      isPhotoCredit(String(c.type)) &&
      c.verified &&
      isRegisteredPartner(c.partnerName, 'photoshoot', extraPartners)
  );
  const verifiedVideo = artist.verifiedCredits.find(
    (c) =>
      isVideoCredit(String(c.type)) &&
      c.verified &&
      isRegisteredPartner(c.partnerName, 'video', extraPartners)
  );

  const t4Requirements: RequirementCheck[] = [
    {
      id: 't4-photoshoot',
      label: 'Verified photoshoot (Registered Photographer)',
      detail: verifiedPhotoshoot
        ? verifiedPhotoshoot.projectTitle
          ? `${verifiedPhotoshoot.partnerName} · ${verifiedPhotoshoot.projectTitle}`
          : verifiedPhotoshoot.partnerName
        : 'Requires vetted photographer (e.g., Sarita Williams Photography)',
      met: Boolean(verifiedPhotoshoot),
      actionHint: 'Book & log a verified shoot with Sarita Williams Photography or vetted AK Talk partner',
    },
    {
      id: 't4-video',
      label: 'Verified video / live performance (Registered Videographer)',
      detail: verifiedVideo
        ? verifiedVideo.projectTitle
          ? `${verifiedVideo.partnerName} · ${verifiedVideo.projectTitle}`
          : verifiedVideo.partnerName
        : 'Requires vetted videographer (e.g., Real Vizion)',
      met: Boolean(verifiedVideo),
      actionHint: 'Log a verified music video or live set filmed by Real Vizion or vetted AK Talk partner',
    },
  ];
  const t4Complete = t3Complete && t4Requirements.every((r) => r.met);

  const sections: TierSectionEvaluation[] = [
    {
      tier: 1,
      ...TIER_METADATA[1],
      unlocked: t1Complete,
      requirements: t1Requirements,
      completedCount: t1Requirements.filter((r) => r.met).length,
      totalCount: t1Requirements.length,
    },
    {
      tier: 2,
      ...TIER_METADATA[2],
      unlocked: t2Complete,
      requirements: t2Requirements,
      completedCount: t2Requirements.filter((r) => r.met).length,
      totalCount: t2Requirements.length,
    },
    {
      tier: 3,
      ...TIER_METADATA[3],
      unlocked: t3Complete,
      requirements: t3Requirements,
      completedCount: t3Requirements.filter((r) => r.met).length,
      totalCount: t3Requirements.length,
    },
    {
      tier: 4,
      ...TIER_METADATA[4],
      unlocked: t4Complete,
      requirements: t4Requirements,
      completedCount: t4Requirements.filter((r) => r.met).length,
      totalCount: t4Requirements.length,
    },
  ];

  let currentTier: TierLevel = 0;
  if (t4Complete) currentTier = 4;
  else if (t3Complete) currentTier = 3;
  else if (t2Complete) currentTier = 2;
  else if (t1Complete) currentTier = 1;

  const currentTierName =
    currentTier === 0 ? 'Unranked / Onboarding' : TIER_METADATA[currentTier].name;

  const nextTier: TierLevel | null =
    currentTier < 4 ? ((currentTier + 1) as TierLevel) : null;
  const nextTierName = nextTier ? TIER_METADATA[nextTier as 1 | 2 | 3 | 4].name : null;

  const allReqs = [...t1Requirements, ...t2Requirements, ...t3Requirements, ...t4Requirements];
  const metTotal = allReqs.filter((r) => r.met).length;
  const overallProgressPercent = Math.round((metTotal / allReqs.length) * 100);

  // Next steps: prioritize unmet items in the immediate next tier, plus any unmet prerequisite items
  const nextSteps: RequirementCheck[] = [];
  if (nextTier) {
    const targetSections = sections.filter((s) => s.tier <= nextTier);
    for (const sec of targetSections) {
      for (const req of sec.requirements) {
        if (!req.met) {
          nextSteps.push(req);
        }
      }
    }
  }

  return {
    currentTier,
    currentTierName,
    nextTier,
    nextTierName,
    overallProgressPercent,
    bioWordCount,
    bioMeetsRange,
    sections,
    nextSteps,
  };
}
