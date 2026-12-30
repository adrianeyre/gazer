import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'
import { NOAA_PICTURES, YOUTUBE_PLAYER } from '../src/data/cameras/addresses.ts'
import type { Features } from '../src/data/public-site.ts'

const INLINE_SCRIPT = /<script>([\s\S]*?)<\/script>/g

/**
 * What the page may load, and from where (PRD 6.7). GitHub Pages cannot send headers, so this goes in
 * a meta tag. A source that this build does not use is not allowed either.
 */
export function makePolicy(html: string, { hasPlanes, hasRoutes }: Features): string {
  const inlineScripts = [...html.matchAll(INLINE_SCRIPT)].map(
    ([, code = '']) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
  )
  const policy: Record<string, string[]> = {
    'default-src': ["'none'"],
    // The decoder of the ISS model is WebAssembly. This does not allow JavaScript's `eval`.
    'script-src': ["'self'", "'wasm-unsafe-eval'", ...inlineScripts],
    'style-src': ["'self'"],
    'font-src': ["'self'"],
    // Vite puts the smallest pictures in the code, and the ISS model holds its own.
    // NOAA has the pictures from the weather satellites.
    'img-src': ["'self'", 'data:', 'blob:', NOAA_PICTURES],
    // Only for the video from the ISS, and only once someone presses play (ADR-0010).
    'frame-src': [YOUTUBE_PLAYER],
    'connect-src': [
      "'self'",
      'blob:',
      'https://celestrak.org',
      ...(hasPlanes ? ['https://avioadsb.org'] : []),
      ...(hasRoutes ? ['https://api.adsbdb.com'] : []),
    ],
    'worker-src': ["'self'"],
    'manifest-src': ["'self'"],
    'base-uri': ["'none'"],
    'form-action': ["'none'"],
  }
  return Object.entries(policy)
    .map(([name, sources]) => `${name} ${sources.join(' ')}`)
    .join('; ')
}

/** Adds the policy to a build. The development server needs scripts that it would forbid. */
export const contentSecurityPolicy = (features: Features): Plugin => ({
  name: 'gazer:content-security-policy',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    // It covers only what comes after it, so it goes first.
    handler: (html) =>
      html.replace(
        '<meta charset="UTF-8" />',
        (first) =>
          `${first}\n    <meta http-equiv="Content-Security-Policy" content="${makePolicy(html, features)}" />`,
      ),
  },
})
