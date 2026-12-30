// Asks YouTube and NOAA whether every Onboard Camera still works, and fails if one does not. With
// `--report FILE`, it counts failures in that file, and opens an issue on GitHub after two in a row.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import {
  goesUrl,
  playerUrl,
  watchUrl,
  type GoesName,
  type PictureWidth,
  type StreamName,
} from '../src/data/cameras/addresses.ts'
import {
  countFailures,
  datedNames,
  judgePicture,
  judgePlayer,
  makeTitle,
  PICTURES_TO_CHECK,
  STREAMS_TO_CHECK,
  type Failures,
  type Problem,
} from './camera-check.ts'

const { values } = parseArgs({ options: { report: { type: 'string' } } })
const WIDTHS: readonly PictureWidth[] = [678, 1808]

const ask = (url: string, options: RequestInit = {}) =>
  fetch(url, { ...options, signal: AbortSignal.timeout(30_000) })

async function checkStream(stream: StreamName): Promise<Problem> {
  // YouTube refuses to play for a page that does not say where it is. Any site will do.
  const answer = await ask(playerUrl(stream), { headers: { referer: 'https://example.com/' } })
  return judgePlayer(answer.status, await answer.text())
}

async function checkPicture(satellite: GoesName, width: PictureWidth): Promise<Problem> {
  const { status, headers } = await ask(goesUrl(satellite, width), { method: 'HEAD' })
  const lastModified = headers.get('last-modified')
  const answer = { status, type: headers.get('content-type'), lastModified }
  const problem = judgePicture(answer, Date.now())
  if (problem !== null || lastModified === null) return problem
  for (const url of datedNames(satellite, width, lastModified)) {
    // oxlint-disable-next-line no-await-in-loop -- the first is nearly always there
    if ((await ask(url, { method: 'HEAD' })).ok) return null
  }
  return 'NOAA has the picture, but not under the time of its scan, so its names may have changed.'
}

async function checkPictures(satellite: GoesName): Promise<Problem> {
  const problems = await Promise.all(WIDTHS.map((width) => checkPicture(satellite, width)))
  return problems.find((problem) => problem !== null) ?? null
}

const cannotReach = (error: unknown) =>
  `It cannot be reached: ${error instanceof Error ? error.message : String(error)}.`

const checks: [name: string, link: string, check: Promise<Problem>][] = []
for (const { stream, name } of STREAMS_TO_CHECK) {
  checks.push([name, watchUrl(stream), checkStream(stream)])
}
for (const { satellite, name } of PICTURES_TO_CHECK) {
  checks.push([name, goesUrl(satellite, 678), checkPictures(satellite)])
}
const problems = new Map(
  await Promise.all(
    checks.map(async ([name, , check]) => [name, await check.catch(cannotReach)] as const),
  ),
)
for (const [name, problem] of problems) console.log(`${name}: ${problem ?? 'works'}`)

if (values.report === undefined) {
  if ([...problems.values()].some((problem) => problem !== null)) process.exitCode = 1
} else {
  report(values.report)
}

function report(file: string) {
  const before: Failures = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  const { failures, toReport } = countFailures(before, problems)
  for (const name of toReport) {
    const link = checks.find(([other]) => other === name)?.[1] ?? ''
    const body = [
      `The daily check has failed ${failures[name]} times in a row.`,
      `**${problems.get(name)}**`,
      `Its address: ${link}`,
      'What to do is in `docs/architecture.md`, under “When a camera stops working”.',
    ].join('\n\n')
    tellGitHub(makeTitle(name), body)
  }
  // Last, so that a report that did not get through is tried again next time.
  writeFileSync(file, `${JSON.stringify(failures)}\n`)
}

/** Opens an issue, or adds to the one that is open. */
function tellGitHub(title: string, body: string) {
  const list = ['issue', 'list', '--state', 'open', '--limit', '1000', '--json', 'number,title']
  const issues: { number: number; title: string }[] = JSON.parse(gh(list))
  const open = issues.find((issue) => issue.title === title)
  gh(
    open
      ? ['issue', 'comment', String(open.number), '--body', body]
      : ['issue', 'create', '--title', title, '--body', body],
  )
}

function gh(args: string[]): string {
  return execFileSync('gh', args, { encoding: 'utf8' })
}
