import { featuresOf } from './public-site.ts'

/** What this copy of the site has. */
export const { hasPlanes: HAS_PLANES, hasRoutes: HAS_ROUTES } = featuresOf(import.meta.env.MODE)
