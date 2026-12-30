/** Draws thin lines on the sky, from two points for each piece. */
export function SkyLines({ points, opacity }: { points: Float32Array; opacity: number }) {
  return (
    <lineSegments>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[points, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="white" transparent opacity={opacity} depthWrite={false} />
    </lineSegments>
  )
}
