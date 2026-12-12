<#
  Saves all current changes in a Git commit and pushes them to a branch called
  "demo-release" on GitHub, which is the branch Render deploys the demo from.
  Your current branch stays as it is. Run it with tools\publish-demo.bat.
#>
$ErrorActionPreference = 'Continue'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Host 'Git was not found.' -ForegroundColor Red
    Read-Host 'Press Enter to close'; exit 1
}

$branch = (git rev-parse --abbrev-ref HEAD).Trim()
$remote = (git remote get-url origin).Trim()
Write-Host ''
Write-Host "Current branch : $branch"
Write-Host "GitHub repo    : $remote"
Write-Host ''
Write-Host 'Changes that will be committed:' -ForegroundColor Yellow
git status --short
Write-Host ''
$answer = Read-Host 'Commit these and push them to the "demo-release" branch? (y/n)'
if ($answer -ne 'y') { Write-Host 'Nothing changed.'; Read-Host 'Press Enter to close'; exit 0 }

git add -A
git commit -m "Demo setup: one-click local demo, Render demo hosting, APK build, fixes"
git push origin HEAD:refs/heads/demo-release
if ($LASTEXITCODE -ne 0) {
    Write-Host ''
    Write-Host 'The push did not go through. If a GitHub sign-in window appeared, finish it and run this again.' -ForegroundColor Red
    Read-Host 'Press Enter to close'; exit 1
}

Write-Host ''
Write-Host 'Pushed. Next: create the Render service from the demo-release branch (see the guide).' -ForegroundColor Green
Read-Host 'Press Enter to close'
