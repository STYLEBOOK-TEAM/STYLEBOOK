<#
  StyleBook one-click demo.

  Starts the backend (with its own built-in database and the demo shops) and the Expo app
  server, each in its own window, wired to this computer's WiFi address so a phone with
  Expo Go can open the app. Nothing is deployed and no PostgreSQL is needed.

  Usually you just double-click start-demo.bat. Options (pass them to the .bat too):

    -Reset        wipe the demo database first, so the demo starts from fresh demo data
    -Hotspot      the phone is connected to THIS laptop's Windows Mobile Hotspot
    -Ip 1.2.3.4   use this address instead of the detected one
    -BackendOnly  start only the backend
#>
param(
    [switch]$Reset,
    [switch]$Hotspot,
    [string]$Ip,
    [switch]$BackendOnly
)

$ErrorActionPreference = 'Stop'
$root    = $PSScriptRoot
$backend = Join-Path $root 'backend'
$mobile  = Join-Path $root 'mobile'

function Say($text, $color = 'Gray') { Write-Host $text -ForegroundColor $color }
function Fail($text) {
    Say ''
    Say "  PROBLEM: $text" 'Red'
    Say ''
    Read-Host '  Press Enter to close'
    exit 1
}

Say ''
Say '  =============================================' 'Yellow'
Say '     StyleBook demo' 'Yellow'
Say '  =============================================' 'Yellow'
Say ''

# --- 1. Tools --------------------------------------------------------------------------
if (-not (Get-Command java -ErrorAction SilentlyContinue)) {
    $jdk = Get-ChildItem 'C:\Program Files\Eclipse Adoptium' -Directory -Filter 'jdk-17*' -ErrorAction SilentlyContinue |
           Select-Object -First 1
    if ($jdk) {
        $env:JAVA_HOME = $jdk.FullName
        $env:Path = "$($jdk.FullName)\bin;$env:Path"
    } else {
        Fail 'Java 17 was not found. Install the Temurin JDK 17 from adoptium.net and try again.'
    }
}
if (-not (Get-Command mvn -ErrorAction SilentlyContinue)) {
    Fail 'Maven (mvn) was not found. Install Maven and make sure "mvn -v" works in a new window.'
}
if (-not $BackendOnly -and -not (Get-Command npx -ErrorAction SilentlyContinue)) {
    Fail 'Node.js was not found. Install Node.js (LTS) from nodejs.org and try again.'
}

# --- 2. Address the phone will use ------------------------------------------------------
if ($Hotspot) {
    $Ip = '192.168.137.1'   # Windows Mobile Hotspot always gives the laptop this address
}
if (-not $Ip) {
    try {
        $cfg = Get-NetIPConfiguration -ErrorAction SilentlyContinue |
               Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } |
               Select-Object -First 1
        if ($cfg) { $Ip = @($cfg.IPv4Address)[0].IPAddress }
    } catch { }
}
if (-not $Ip) {
    Fail 'Could not find this computer''s WiFi address. Connect to WiFi, or run: start-demo.bat -Ip <your address>'
}
$baseUrl = "http://${Ip}:8080"
Say "  Computer address : $Ip"

# --- 3. Fresh start if asked ------------------------------------------------------------
$dataDir = Join-Path $backend 'data'
if ($Reset -and (Test-Path $dataDir)) {
    Remove-Item (Join-Path $dataDir 'stylebook-demo*') -Force -ErrorAction SilentlyContinue
    Say '  Demo database    : wiped, fresh demo data will be loaded' 'Cyan'
}

# --- 4. Local-only signing secret (created once, never committed) -----------------------
$secretFile = Join-Path $backend '.demo-jwt-secret'
if (-not (Test-Path $secretFile)) {
    $bytes = New-Object byte[] 48
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    [Convert]::ToBase64String($bytes) | Set-Content -NoNewline -Encoding ascii $secretFile
}
$secret = (Get-Content -Raw $secretFile).Trim()

# --- 5. Backend environment -------------------------------------------------------------
# Database settings saved with setx would override the demo database, so clear them for
# this window only. Nothing is changed outside this demo.
foreach ($name in 'SPRING_DATASOURCE_URL', 'SPRING_DATASOURCE_USERNAME', 'SPRING_DATASOURCE_PASSWORD',
                  'EMAIL_PROVIDER') {
    Remove-Item "Env:$name" -ErrorAction SilentlyContinue
}
$env:JWT_SECRET   = $secret
$env:APP_BASE_URL = $baseUrl
$env:DEMO_MODE    = 'true'
$env:DEMO_PASSWORD = 'demo123'   # only for this local demo; a hosted one sets its own

# --- 6. Point the app at this computer --------------------------------------------------
if (-not $BackendOnly) {
    "EXPO_PUBLIC_API_URL=$baseUrl/api" | Set-Content -Encoding ascii (Join-Path $mobile '.env.local')
    Say "  App will talk to : $baseUrl/api"
}

# --- 7. Start the backend ---------------------------------------------------------------
$already = $false
try {
    Invoke-WebRequest "http://localhost:8080/api/shops" -UseBasicParsing -TimeoutSec 2 | Out-Null
    $already = $true
} catch { }

if ($already) {
    Say '  Backend          : already running (close its window and run this again to restart it)' 'Yellow'
} else {
    Say '  Backend          : starting in a new window...'
    Start-Process cmd -WorkingDirectory $backend -ArgumentList @(
        '/k', 'title StyleBook backend - close this window to stop && mvn spring-boot:run -Dspring-boot.run.profiles=demo'
    )

    Say '                     waiting for it to answer (the very first run downloads libraries and can take a few minutes)'
    $deadline = (Get-Date).AddMinutes(10)
    $up = $false
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 3
        try {
            Invoke-WebRequest "http://localhost:8080/api/shops" -UseBasicParsing -TimeoutSec 3 | Out-Null
            $up = $true
            break
        } catch {
            Write-Host '.' -NoNewline
        }
    }
    Say ''
    if (-not $up) {
        Fail 'The backend did not start within 10 minutes. Look at the "StyleBook backend" window for the error.'
    }
    Say '  Backend          : running' 'Green'
}

# Make sure the phone can actually reach the backend through the firewall.
try {
    Invoke-WebRequest "$baseUrl/api/shops" -UseBasicParsing -TimeoutSec 3 | Out-Null
} catch {
    Say "  WARNING: the backend answers on localhost but not on $baseUrl" 'Yellow'
    Say '           If Windows asked about Java and the firewall, choose "Allow" for private networks.' 'Yellow'
}

# --- 8. Start the app server ------------------------------------------------------------
if (-not $BackendOnly) {
    # Also when a library added later (such as the map) isn't installed yet.
    if (-not (Test-Path (Join-Path $mobile 'node_modules\react-native-webview'))) {
        Say '  App libraries    : installing (first run only)...'
        Push-Location $mobile
        try { npm install --legacy-peer-deps } finally { Pop-Location }
    }
    Say '  App server       : starting in a new window (scan its QR code with Expo Go)'
    # --clear makes sure the app picks up the new address in .env.local.
    Start-Process cmd -WorkingDirectory $mobile -ArgumentList @(
        '/k', 'title StyleBook app - close this window to stop && npx expo start --clear'
    )
}

Say ''
Say '  ---------------------------------------------' 'Yellow'
Say '  READY' 'Green'
Say '  1. Phone on the same WiFi as this computer (or on its hotspot: start-demo.bat -Hotspot)'
Say '  2. Open Expo Go and scan the QR code in the "StyleBook app" window'
Say ''
Say '  Demo accounts (password for all: demo123)'
Say '    Customer : ama@demoshops.com'
Say '    Owner    : kofi@demoshops.com   (Kofi''s Royal Cuts)'
Say '    Owner    : adjoa@demoshops.com  (Adjoa Glam Studio, Pro plan)'
Say ''
Say '  Sign-up codes are printed in the backend window.'
Say '  To stop: close the two StyleBook windows.'
Say '  ---------------------------------------------' 'Yellow'
Say ''
Read-Host '  Press Enter to close this window (the demo keeps running)'
