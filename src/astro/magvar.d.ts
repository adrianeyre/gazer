declare module 'magvar' {
  /** Degrees from true north to magnetic north, with east positive. */
  export function magvar(
    latitude: number,
    longitude: number,
    heightKm: number,
    when: Date | number,
  ): number
}
