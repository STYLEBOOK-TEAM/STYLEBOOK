<#
  One-time tidy-up of the StyleBook repository. Run it with tools\cleanup-repo.bat.

  It shows the full list first and asks before changing anything. Nothing is committed:
  afterwards review the changes in VS Code (Source Control) and commit them yourself.

  1. Stops tracking files that should never have been committed (they stay on your disk):
     runtime uploads with random names, the old run log, the unused Firebase key file.
  2. Deletes exact duplicate images ("... copy.png", "... (2).jpg", and copies of the icons
     sitting in mobile/ next to the real ones in mobile/assets/).
  3. Moves pictures the app never loads out of mobile/assets/ into design/unused-assets/,
     so they stay in the project but are clearly not part of the app.
  4. Removes the empty file called "cd" (left over from a mistyped command).
#>
# Continue, not Stop: Windows PowerShell treats git's normal messages on stderr as errors.
$ErrorActionPreference = 'Continue'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Host 'Git was not found. Open this project in VS Code and run the script from its terminal.' -ForegroundColor Red
    Read-Host 'Press Enter to close'; exit 1
}

# 1. Untrack, keep on disk
$untrack = @(
    Get-ChildItem 'backend/uploads' -File -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.' } |
        ForEach-Object { "backend/uploads/$($_.Name)" }
    'backend/run-log.txt'
    'backend/src/main/resources/firebase-service-account.json'
)

# 2. Exact duplicates, delete
$delete = @(
    'mobile/assets/adaptive-icon copy.png'
    'mobile/assets/favicon copy.png'
    'mobile/assets/photo_2026-07-17_11-22-13 (2).jpg'
    'mobile/assets/photo_2026-07-17_11-22-19 (2).jpg'
    'mobile/assets/photo_2026-07-17_11-22-24 (2).jpg'
    'mobile/assets/photo_2026-07-17_11-22-33 (2).jpg'
    'mobile/assets/photo_2026-07-17_11-22-37 (2).jpg'
    'mobile/adaptive-icon.png'
    'mobile/favicon.png'
    'mobile/splash-icon-flower.png'
    'cd'
)

# 3. Not used by the app, move to design/unused-assets
$move = @(
    Get-ChildItem 'mobile/assets' -File -Filter 'photo_*' -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -notmatch '\(2\)' } |
        ForEach-Object { "mobile/assets/$($_.Name)" }
    'mobile/assets/Screenshot 2026-07-24 162601.png'
    'mobile/assets/tile-merchant-ireland-g2u8gq5XcwE-unsplash.jpg'
    'mobile/assets/splash-icon-flower.png'
    'mobile/assets/logo.png'
    'mobile/assets/onboarding2.png'
    'mobile/assets/onboarding3.png'
    'mobile/assets/onboarding4.png'
)

$untrack = $untrack | Where-Object { Test-Path -LiteralPath $_ }
$delete  = $delete  | Where-Object { Test-Path -LiteralPath $_ }
$move    = $move    | Where-Object { Test-Path -LiteralPath $_ }

Write-Host ''
Write-Host 'Stop tracking in Git (files stay on your computer):' -ForegroundColor Yellow
$untrack | ForEach-Object { Write-Host "  $_" }
Write-Host ''
Write-Host 'Delete (exact duplicates / empty):' -ForegroundColor Yellow
$delete | ForEach-Object { Write-Host "  $_" }
Write-Host ''
Write-Host 'Move to design/unused-assets (the app never loads them):' -ForegroundColor Yellow
$move | ForEach-Object { Write-Host "  $_" }
Write-Host ''

$answer = Read-Host 'Go ahead? (y/n)'
if ($answer -ne 'y') { Write-Host 'Nothing changed.'; exit 0 }

function IsTracked($path) {
    git ls-files --error-unmatch -- "$path" 2>$null | Out-Null
    return $LASTEXITCODE -eq 0
}

foreach ($f in $untrack) {
    if (IsTracked $f) { git rm --cached --quiet -- "$f" }
}
foreach ($f in $delete) {
    if (IsTracked $f) { git rm --quiet -- "$f" } else { Remove-Item -LiteralPath $f -Force }
}
New-Item -ItemType Directory -Force 'design/unused-assets' | Out-Null
foreach ($f in $move) {
    $dest = 'design/unused-assets/' + (Split-Path $f -Leaf)
    if (IsTracked $f) { git mv -- "$f" "$dest" } else { Move-Item -LiteralPath $f -Destination $dest }
}

Write-Host ''
Write-Host 'Done. Review the changes in VS Code (Source Control) and commit when happy.' -ForegroundColor Green
Read-Host 'Press Enter to close'
