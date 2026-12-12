<#
  Builds the installable Android APK of StyleBook with EAS (Expo's cloud build service)
  and points it at the demo backend on Render. Run it with tools\build-apk.bat.

  You need a free Expo account (the same one used for this project before). The build runs
  in Expo's cloud and takes about 10-20 minutes; at the end you get a link and QR code to
  install the APK on your phone.
#>
$ErrorActionPreference = 'Continue'
$root   = Split-Path $PSScriptRoot -Parent
$mobile = Join-Path $root 'mobile'
Set-Location $mobile

if (-not (Get-Command npx -ErrorAction SilentlyContinue)) {
    Write-Host 'Node.js was not found. Install Node.js (LTS) and try again.' -ForegroundColor Red
    Read-Host 'Press Enter to close'; exit 1
}

# 1. Which backend the APK talks to
$easPath = Join-Path $mobile 'eas.json'
$eas = Get-Content -Raw $easPath | ConvertFrom-Json
$current = $null
if ($eas.build.preview.env) { $current = $eas.build.preview.env.EXPO_PUBLIC_API_URL }
if (-not $current) { $current = 'https://stylebook-demo.onrender.com/api' }

Write-Host ''
Write-Host 'Paste your Render address (shown at the top of the service page in Render),'
Write-Host "or press Enter to use: $current"
$entered = (Read-Host 'Render address').Trim()
if ($entered) {
    $url = $entered.TrimEnd('/')
    if ($url -notmatch '/api$') { $url = "$url/api" }
} else {
    $url = $current
}

# 2. Make sure that backend answers before spending a build on it
Write-Host ''
Write-Host "Checking $url (a sleeping free server can take a minute to wake)..."
$ok = $false
try {
    Invoke-WebRequest "$url/shops" -UseBasicParsing -TimeoutSec 120 | Out-Null
    $ok = $true
} catch { }
if (-not $ok) {
    Write-Host 'That address did not answer. Check it in Render (the service must show "Live") and try again.' -ForegroundColor Red
    Read-Host 'Press Enter to close'; exit 1
}
Write-Host 'Backend answered.' -ForegroundColor Green

# 3. Save it in the preview build profile
if (-not $eas.build.preview.PSObject.Properties['env']) {
    $eas.build.preview | Add-Member -NotePropertyName env -NotePropertyValue ([pscustomobject]@{})
}
$eas.build.preview.env | Add-Member -NotePropertyName EXPO_PUBLIC_API_URL -NotePropertyValue $url -Force
$eas | ConvertTo-Json -Depth 20 | Set-Content -Encoding ascii $easPath

# 4. Install libraries (also adds any new ones, such as the map, to package-lock.json,
#    which the cloud build needs), sign in to Expo, build
Write-Host ''
Write-Host 'Installing app libraries...'
npm install --legacy-peer-deps
if ($LASTEXITCODE -ne 0) {
    Write-Host 'Installing libraries failed. Check your internet connection and try again.' -ForegroundColor Red
    Read-Host 'Press Enter to close'; exit 1
}

npx --yes eas-cli whoami 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Host ''
    Write-Host 'Sign in to your Expo account:' -ForegroundColor Yellow
    npx --yes eas-cli login
}

Write-Host ''
Write-Host 'Starting the cloud build. Leave this window open; it ends with a link and QR code.' -ForegroundColor Yellow
npx --yes eas-cli build -p android --profile preview

Write-Host ''
Write-Host 'Open the link (or scan the QR code) on your phone to download and install the APK.' -ForegroundColor Green
Write-Host 'Android may ask you to allow installs from your browser: allow it for this install.'
Read-Host 'Press Enter to close'
