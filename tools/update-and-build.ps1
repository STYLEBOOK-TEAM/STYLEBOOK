<#
  One-click update for StyleBook. Run it with tools\update-and-build.bat.

    1. Tidies the folder (removes old files that are no longer used).
    2. Installs the app's libraries (adds any new ones to package-lock.json).
    3. Saves any changes made on this computer to a new branch on GitHub, and prints a link to
       add them to "main", which Render deploys automatically.
    4. Builds a new Android APK with EAS (Expo's cloud build) and prints the download link.

  Everything it prints is also saved to tools\last-update.log.
#>
$ErrorActionPreference = 'Continue'
$root   = Split-Path $PSScriptRoot -Parent
$mobile = Join-Path $root 'mobile'
$log    = Join-Path $PSScriptRoot 'last-update.log'
Start-Transcript -Path $log -Force | Out-Null
Set-Location $root

Write-Host ''
Write-Host '== 1. Tidy the folder' -ForegroundColor Yellow
$old = @(
    'backend\.github', 'backend\run-log.txt', 'backend\data', 'design',
    'ARCHITECTURE.md', 'SECURITY_FIXES.md', 'EMAIL_SETUP.md',
    'mobile\AGENTS.md', 'mobile\CLAUDE.md', 'mobile\.claude', 'mobile\icon.png',
    'mobile\assets\onboarding1.png', 'mobile\assets\onboarding.jpg',
    'mobile\src\screens\WelcomeScreen.tsx', 'mobile\src\components\StripeBar.tsx',
    'mobile\src\components\KeyboardSheet.tsx',
    'tools\cleanup-repo.bat', 'tools\cleanup-repo.ps1',
    'tools\publish-demo.bat', 'tools\publish-demo.ps1'
)
foreach ($p in $old) {
    $full = Join-Path $root $p
    if (Test-Path $full) {
        Remove-Item $full -Recurse -Force
        Write-Host "  removed $p"
    }
}
# Old stock demo photos (n1.jpg ... n24.jpg) and photos uploaded during local tests.
$uploads = Join-Path $root 'backend\uploads'
if (Test-Path $uploads) {
    Get-ChildItem $uploads -File | Where-Object {
        $_.Name -match '^n\d+\.jpg$' -or $_.Name -match '^[0-9a-f]{8}-[0-9a-f]{4}-'
    } | ForEach-Object {
        Remove-Item $_.FullName -Force
        Write-Host "  removed backend\uploads\$($_.Name)"
    }
}

Write-Host ''
Write-Host '== 2. Install app libraries' -ForegroundColor Yellow
Set-Location $mobile
cmd /c "npm install --legacy-peer-deps 2>&1" | Out-Host
$npmExit = $LASTEXITCODE
Write-Host "NPM_EXIT=$npmExit"
if ($npmExit -ne 0) {
    Write-Host 'Installing libraries failed. Check the internet connection and run this again.' -ForegroundColor Red
    Stop-Transcript | Out-Null; Read-Host 'Press Enter to close'; exit 1
}

Write-Host ''
Write-Host '== 3. Save to GitHub' -ForegroundColor Yellow
Set-Location $root
# Files the Claude app saves here are not part of the app: keep them off GitHub.
git rm -r --cached --quiet --ignore-unmatch 'Claude outputs' 2>$null | Out-Null
git add -A
cmd /c "git fetch origin main 2>&1" | Out-Host
if ($LASTEXITCODE -ne 0) {
    Write-Host 'GitHub could not be reached. Check the internet connection and run this again.' -ForegroundColor Red
    Stop-Transcript | Out-Null; Read-Host 'Press Enter to close'; exit 1
}
git diff --cached --quiet
if ($LASTEXITCODE -ne 0) {
    git commit -m "StyleBook update from the laptop" | Out-Host
}
$new = (git rev-list --count FETCH_HEAD..HEAD)
if ([int]$new -eq 0) {
    Write-Host 'Nothing new to save: this computer has no changes that are not in main.' -ForegroundColor Green
} else {
    $branch = 'update/' + (Get-Date -Format 'yyyy-MM-dd-HHmm')
    cmd /c "git push origin HEAD:refs/heads/$branch 2>&1" | Out-Host
    $push = $LASTEXITCODE
    Write-Host "PUSH_EXIT=$push"
    if ($push -ne 0) {
        Write-Host 'The push did not go through. If a GitHub sign-in window appeared, finish it and run this again.' -ForegroundColor Red
        Stop-Transcript | Out-Null; Read-Host 'Press Enter to close'; exit 1
    }
    Write-Host 'Saved to GitHub. To add it to main and the online demo, open this link, create the pull request and merge it:' -ForegroundColor Green
    Write-Host "https://github.com/STYLEBOOK-TEAM/STYLEBOOK/compare/main...$($branch)?expand=1"
}

Write-Host ''
Write-Host '== 4. Build the APK' -ForegroundColor Yellow
Set-Location $mobile
cmd /c "npx --yes eas-cli whoami 2>&1" | Out-Host
if ($LASTEXITCODE -ne 0) {
    Write-Host 'Sign in to your Expo account:' -ForegroundColor Yellow
    npx --yes eas-cli login
}
Write-Host 'Starting the cloud build. Leave this window open; it ends with a download link.' -ForegroundColor Yellow
cmd /c "npx --yes eas-cli build -p android --profile preview --non-interactive 2>&1" | Out-Host
Write-Host "EAS_BUILD_EXIT=$LASTEXITCODE"
Write-Host ''
Write-Host 'Open the link above on your phone to download and install the new APK.' -ForegroundColor Green
Write-Host 'ALL_DONE'
Stop-Transcript | Out-Null
Read-Host 'Press Enter to close'
