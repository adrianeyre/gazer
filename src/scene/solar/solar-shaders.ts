/* What the Planets view and the globe seen from far away draw alike. */

/** The edges of Saturn's rings, in its radius: from the C ring to the A ring. */
export const RINGS = { inner: 1.24, outer: 2.27 }

export const vertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPosition;

  void main() {
    // Nothing that is lit is ever turned, so this is already on the axes of the scene.
    vNormal = normal;
    vPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const ringsFragmentShader = /* glsl */ `
  uniform vec3 colour;
  varying vec3 vPosition;

  void main() {
    float radius = length(vPosition.xy);
    // The C ring is thin, and the Cassini Division is almost empty.
    float thickness = mix(0.25, 0.85, step(1.53, radius));
    thickness *= 1.0 - 0.85 * step(1.95, radius) * step(radius, 2.03);
    gl_FragColor = vec4(colour * 0.8, thickness);
    #include <colorspace_fragment>
  }
`

export const glowFragmentShader = /* glsl */ `
  uniform vec3 colour;
  varying vec3 vPosition;

  void main() {
    float fade = max(1.0 - length(vPosition.xy), 0.0);
    gl_FragColor = vec4(colour * 0.7 * fade * fade, 1.0);
    #include <colorspace_fragment>
  }
`
