import type { LandmarkId } from '../../data/landmarks/landmarks.ts'
import { nearest, REACH, type Candidate } from '../pick.ts'
import type { SkyObject } from '../sky-object.ts'

/** How far a finger may be from the middle of a plane or satellite for the tap to be on its mark. */
const ON_MARK = 10

/** What is under a tap on the globe. The later ones are only asked for if they are needed. */
export interface Tapped {
  /** Planes, satellites and bodies within reach of it. */
  marks: readonly Candidate[]
  /** Those whose label it is on. */
  labels: readonly Candidate[]
  /** The Landmark whose name it is on. */
  findName: () => LandmarkId | null
  /** The City whose dot it is on. */
  findCity: () => LandmarkId | null
  /** The Landmark on the ground there. */
  findGround: () => LandmarkId | null
}

/**
 * What a tap means: a plane or satellite if it is on its mark or label, then the name of a Landmark,
 * then the dot of a City, then the Landmark on the ground there, and then anything within reach.
 */
export function chooseTapped(
  { marks, labels, findName, findCity, findGround }: Tapped,
  reach = REACH,
): { object: SkyObject } | { landmark: LandmarkId } | null {
  // The keyboard has a longer reach, because it only ever means the middle.
  const onMark = marks.filter(({ distance }) => distance <= (reach > REACH ? REACH : ON_MARK))
  const object = nearest([...onMark, ...labels])
  if (object) return { object }
  const landmark = findName() ?? findCity() ?? findGround()
  if (landmark !== null) return { landmark }
  const near = nearest(marks)
  return near && { object: near }
}
