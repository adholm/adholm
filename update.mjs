import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { render, schoolSize } from './aquarium.mjs'

export function combinedCount(search, synced) {
  if (
    search.incomplete_results !== false ||
    !Number.isSafeInteger(search.total_count) ||
    search.total_count < 0 ||
    !/^\d+$/.test(synced)
  ) {
    throw Error('Missing or incomplete counts')
  }
  const n = search.total_count + Number(synced)
  if (!Number.isSafeInteger(n)) throw Error('Invalid total')
  return n
}

if (process.argv[2] === 'refresh') {
  const search = JSON.parse(
    execFileSync(
      'gh',
      [
        'api',
        'search/commits?q=author:adholm+is:public&per_page=1',
        '--jq',
        '{total_count,incomplete_results}',
      ],
      { encoding: 'utf8' },
    ),
  )
  const total = combinedCount(search, process.env.KOI_PRIVATE_COMMITS)
  const readme = readFileSync('README.md', 'utf8')
  const stats = /\d+ commits · (\d+) minnows · 4 koi/
  const current = stats.exec(readme)
  if (!current) throw Error('Cannot locate aquarium stats')
  const count = schoolSize(total)
  if (Number(current[1]) !== count || process.env.GITHUB_EVENT_NAME !== 'schedule') render(total)
  writeFileSync('README.md', readme.replace(stats, total + ' commits · ' + count + ' minnows · 4 koi'))
}
