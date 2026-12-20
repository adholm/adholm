import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { render } from './garden.mjs'

const repo = 'adholm/adholm'
const title = 'Water the terrarium'
const week = 7 * 86400000
const now = new Date()
const api = (...args) =>
  JSON.parse(
    execFileSync('gh', ['api', ...args], {
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    }),
  )

function publicCommits() {
  // GitHub limits a contributionsCollection to one year. Account created in 2026.
  let count = 0
  for (let year = 2026; year <= now.getUTCFullYear(); year++) {
    const query = `query($from: DateTime!, $to: DateTime!) {
      user(login:"adholm") {
        contributionsCollection(from:$from, to:$to) { totalCommitContributions }
      }
    }`
    const to = year === now.getUTCFullYear() ? now.toISOString() : year + '-12-31T23:59:59Z'
    const result = api(
      'graphql',
      '-f',
      'query=' + query,
      '-f',
      'from=' + year + '-01-01T00:00:00Z',
      '-f',
      'to=' + to,
    )
    const n = result.data.user.contributionsCollection.totalCommitContributions
    if (!Number.isSafeInteger(n) || n < 0) throw Error('Invalid contribution count')
    count += n
  }
  return count
}

export function water(previous, issues, time) {
  const active = previous.filter((drop) => time - Date.parse(drop.at) < week)
  const pending = issues.filter(
    (issue) =>
      !issue.pull_request &&
      issue.title === title &&
      issue.user?.type === 'User' &&
      issue.state === 'open',
  )
  for (const issue of pending) {
    const at = issue.created_at
    if (time - Date.parse(at) >= week) continue
    if (
      !active.some(
        (drop) =>
          drop.number === issue.number ||
          (drop.user === issue.user.id && drop.at.slice(0, 10) === at.slice(0, 10)),
      )
    ) {
      active.push({ number: issue.number, user: issue.user.id, at })
    }
  }
  return { active, pending }
}

function update() {
  const previous = JSON.parse(readFileSync('garden.json', 'utf8'))
  // Drain all open requests. GitHub may combine pending workflow runs.
  const issues = api(
    'repos/' + repo + '/issues?state=open&per_page=100&direction=asc',
    '--paginate',
    '--slurp',
  ).flat()
  const { active, pending } = water(previous.drops, issues, now)
  const commits = publicCommits()
  const state = { commits, drops: active }
  const n = active.length
  const stats = commits + ' public commits · ' + n + (n === 1 ? ' bloom' : ' blooms')
  const views = '<a href="./day.gif">Day</a> · <a href="./night.gif">Night</a>'
  const readme = readFileSync('README.md', 'utf8').replace(
    /<!-- garden:start -->[\s\S]*?<!-- garden:end -->/,
    '<!-- garden:start -->\n<p align="center"><sub>' +
      stats +
      ' &nbsp; ✦ &nbsp; ' +
      views +
      '</sub></p>\n<!-- garden:end -->',
  )
  console.log(stats)
  if (
    commits !== previous.commits ||
    n !== previous.drops.length ||
    process.env.GITHUB_EVENT_NAME === 'push' ||
    process.env.GITHUB_EVENT_NAME === 'workflow_dispatch' ||
    !process.env.GITHUB_ACTIONS
  ) {
    render(commits, n)
  }
  writeFileSync('garden.json', JSON.stringify(state, null, 2) + '\n')
  writeFileSync('README.md', readme)
  if (process.env.GITHUB_ACTIONS) {
    // Close issues only after the new artwork has been pushed successfully.
    writeFileSync(
      process.env.RUNNER_TEMP + '/watered.json',
      JSON.stringify(pending.map((i) => i.number)),
    )
  }
}

if (process.argv[2] === 'update') update()
if (process.argv[2] === 'close') {
  const numbers = JSON.parse(readFileSync(process.env.RUNNER_TEMP + '/watered.json', 'utf8'))
  for (const number of numbers) {
    api('repos/' + repo + '/issues/' + number, '--method', 'PATCH', '-f', 'state=closed')
  }
}
