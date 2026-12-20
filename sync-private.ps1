# Run locally from a trusted copy under the Windows account signed in to GitHub.
$ErrorActionPreference = 'Stop'
$gh = 'C:\Program Files\GitHub CLI\gh.exe'
$login = & $gh api user --jq '.login'
if ($LASTEXITCODE -ne 0 -or $login -ne 'adholm') { throw 'Expected the adholm GitHub account.' }

# Discard all commit details. Only a single aggregate leaves this PC.
$result = & $gh api 'search/commits?q=author:adholm+is:private&per_page=1' --jq '{total_count,incomplete_results}'
if ($LASTEXITCODE -ne 0) { throw 'Commit search failed.' }
$search = $result | ConvertFrom-Json
if ($search.incomplete_results -ne $false -or [string]$search.total_count -notmatch '^\d+$') {
    throw 'Incomplete commit search.'
}
$old = & $gh variable get KOI_PRIVATE_COMMITS --repo adholm/adholm
if ($LASTEXITCODE -ne 0 -or $old -notmatch '^\d+$') { throw 'Could not read the previous count.' }
if ($search.total_count -eq 0 -and [int]$old -gt 0) { throw 'Check private repository access.' }
if ($search.total_count -ne [int]$old) {
    & $gh variable set KOI_PRIVATE_COMMITS --repo adholm/adholm --body $search.total_count
    if ($LASTEXITCODE -ne 0) { throw 'Could not sync the count.' }
}
