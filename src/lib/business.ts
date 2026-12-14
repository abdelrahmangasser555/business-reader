export const BUSINESS_IDS = ['tailoredtech', 'alrehla', 'devtok', 'coach', 'devspace'] as const;
export type BusinessId = (typeof BUSINESS_IDS)[number];

export interface BusinessMeta {
  id: BusinessId;
  name: string;
  tagline: string;
}

export const BUSINESSES: Record<BusinessId, BusinessMeta> = {
  tailoredtech: { id: 'tailoredtech', name: 'TailoredTech', tagline: 'Software agency · maritime & enterprise' },
  alrehla: { id: 'alrehla', name: 'Alrehla', tagline: 'Islamic history journey app' },
  devtok: { id: 'devtok', name: 'DevTok', tagline: 'Engineering learning feed' },
  coach: { id: 'coach', name: 'Coach', tagline: 'Personal AI fitness coach' },
  devspace: { id: 'devspace', name: 'DevSpace', tagline: 'Developer coworking & Dev Box' },
};

export function businessOf(path: string): BusinessMeta | null {
  const top = path.split('/')[0]?.toLowerCase() ?? '';
  return (BUSINESSES as Record<string, BusinessMeta>)[top] ?? null;
}

/** Notes worth surfacing first in a business folder, in order. */
export const KEY_NOTES = ['README.md', 'current-stage.md', 'timeline.md', 'open-questions.md'];
