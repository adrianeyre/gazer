/**
 * What the public site has, which `pnpm build:public` makes. To switch one on or off, change it here
 * and nowhere else. Any other build has both, for use on one's own computer.
 */
export const PUBLIC_SITE = {
  /** Live planes. On by the owner's decision, before AvioADSB has answered (ADR-0007). */
  hasPlanes: true,
  /** The airline and usual route of a plane. adsbdb's routes must be free to use first (#73). */
  hasRoutes: false,
}

export interface Features {
  hasPlanes: boolean
  hasRoutes: boolean
}

/** What a build has. Vite calls the public site's build "public". */
export function featuresOf(mode: string, publicSite: Features = PUBLIC_SITE): Features {
  const { hasPlanes, hasRoutes } =
    mode === 'public' ? publicSite : { hasPlanes: true, hasRoutes: true }
  // Without planes, there is nothing to look up.
  return { hasPlanes, hasRoutes: hasPlanes && hasRoutes }
}
