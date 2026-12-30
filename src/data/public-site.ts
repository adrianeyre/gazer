/**
 * What the public site has, which `pnpm build:public` makes. Each needs someone's permission first. To
 * switch one on, change it here and nowhere else. Any other build has both, for use on one's own
 * computer.
 */
export const PUBLIC_SITE = {
  /** Live planes. AvioADSB must agree first (#18, #106). */
  hasPlanes: false,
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
