<#
.SYNOPSIS
  Golden Time dev commands (Windows PowerShell 5.1+ / PowerShell 7).

.EXAMPLE
  .\dev.ps1 docker-up    # whole app in Docker (db + migrations + app) on http://localhost:3000
  .\dev.ps1 setup        # local development: .env, npm install, database, migrations, seed
  .\dev.ps1 up           # start Postgres
  .\dev.ps1 dev          # run the app on http://localhost:3000
  .\dev.ps1 e2e -Browser msedge
#>
param(
  [Parameter(Position = 0)]
  [string]$Command = 'help',

  # Browser for Playwright: msedge or chrome use an installed browser; empty uses Playwright's own Chromium.
  [string]$Browser = '',

  # Extra arguments passed through to the underlying tool (e.g. a test file filter).
  [Parameter(ValueFromRemainingArguments = $true)]
  [string[]]$Rest = @()
)

$ErrorActionPreference = 'Stop'
Set-Location -Path $PSScriptRoot

function Run([string]$Exe, [string[]]$Arguments) {
  Write-Host "> $Exe $($Arguments -join ' ')" -ForegroundColor DarkGray
  & $Exe @Arguments
  if ($LASTEXITCODE -ne 0) { throw "'$Exe $($Arguments -join ' ')' failed with exit code $LASTEXITCODE" }
}

# Not named "Npm": PowerShell names are case-insensitive, so it would shadow npm itself.
function Invoke-Npm([string[]]$Arguments) { Run 'npm' $Arguments }

function New-Secret {
  $bytes = New-Object byte[] 32
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  return [Convert]::ToBase64String($bytes)
}

function Ensure-Env {
  if (Test-Path '.env') {
    Write-Host '.env already exists, keeping it.'
    return
  }
  $content = (Get-Content '.env.example' -Raw) -replace 'AUTH_SECRET=.*', "AUTH_SECRET=$(New-Secret)"
  # UTF-8 without BOM, so dotenv and Next.js read the first key correctly.
  [System.IO.File]::WriteAllText((Join-Path $PSScriptRoot '.env'), $content, (New-Object System.Text.UTF8Encoding $false))
  Write-Host 'Created .env with a random AUTH_SECRET.'
}

function Show-Users {
  Write-Host ''
  Write-Host 'Test users:' -ForegroundColor Cyan
  Write-Host '  demo@goldentime.local / goldentime   (English, 60 nights of sample data)'
  Write-Host '  test@goldentime.local / test12345    (Vietnamese, empty account)'
}

function Wait-AppHealthy([int]$TimeoutSeconds = 240) {
  Write-Host 'Waiting for the app container to become healthy...'
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    $status = (& docker inspect -f '{{.State.Health.Status}}' golden-time-app 2>$null)
    if ($status -eq 'healthy') { return }
    if ($status -eq 'unhealthy') { break }
    Start-Sleep -Seconds 3
  }
  Run 'docker' @('compose', 'logs', '--tail', '50', 'migrate', 'app')
  throw 'The app did not become healthy. See the logs above.'
}

function Show-Help {
  Write-Host @'
Golden Time dev commands:  .\dev.ps1 <command>

Whole app in Docker (app + db, production build):
  docker-up     Build and start db + migrations + app at http://localhost:3000
  docker-seed   Create the test users and sample data in the Docker database
  docker-logs   Follow the app logs
  docker-down   Stop everything (data is kept)
  docker-reset  Wipe the database, rebuild, start and seed

Local development (only Postgres in Docker, app with hot reload):
  setup       First run: create .env, npm install, start DB, migrate, seed
  up          Start only Postgres (port 5433) and wait until healthy
  down        Stop all containers (data is kept)
  reset       Wipe the database, then migrate and seed again
  logs        Follow the Postgres container logs
  psql        Open a psql shell in the database container

  migrate     Apply migrations
  generate    Create a migration from src/db/schema.ts changes
  seed        (Re)create the test users and sample data
  users       Show the test users
  studio      Browse the database in Drizzle Studio

  dev         Run the app at http://localhost:3000
  build       Production build
  start       Run the production build

  test        Unit tests (Vitest)
  e2e         Playwright tests (needs the DB up). -Browser msedge|chrome to use an installed browser
  check       Typecheck + lint + unit tests
'@
}

switch ($Command.ToLower()) {
  'help'     { Show-Help }
  'setup'    {
    Ensure-Env
    Invoke-Npm @('install')
    Invoke-Npm @('run', 'db:up')
    Invoke-Npm @('run', 'db:migrate')
    Invoke-Npm @('run', 'db:seed')
    Show-Users
    Write-Host ''
    Write-Host 'Ready. Run: .\dev.ps1 dev' -ForegroundColor Green
  }
  'docker-up' {
    Ensure-Env
    Run 'docker' @('compose', 'up', '-d', '--build')
    Wait-AppHealthy
    Write-Host ''
    Write-Host 'Running at http://localhost:3000' -ForegroundColor Green
    Write-Host 'First time? Add the test users with: .\dev.ps1 docker-seed'
  }
  'docker-seed' {
    Run 'docker' @('compose', 'run', '--rm', 'migrate', 'npm', 'run', 'db:seed')
    Show-Users
  }
  'docker-logs' { Run 'docker' @('compose', 'logs', '-f', 'app') }
  'docker-down' { Run 'docker' @('compose', 'down') }
  'docker-reset' {
    Ensure-Env
    Run 'docker' @('compose', 'down', '-v')
    Run 'docker' @('compose', 'up', '-d', '--build')
    Wait-AppHealthy
    Run 'docker' @('compose', 'run', '--rm', 'migrate', 'npm', 'run', 'db:seed')
    Show-Users
    Write-Host ''
    Write-Host 'Running at http://localhost:3000' -ForegroundColor Green
  }
  'up'       { Ensure-Env; Invoke-Npm @('run', 'db:up') }
  'down'     { Invoke-Npm @('run', 'db:down') }
  'reset'    {
    Ensure-Env
    Run 'docker' @('compose', 'down', '-v')
    Invoke-Npm @('run', 'db:up')
    Invoke-Npm @('run', 'db:migrate')
    Invoke-Npm @('run', 'db:seed')
    Show-Users
  }
  'logs'     { Run 'docker' @('compose', 'logs', '-f', 'db') }
  'psql'     { Run 'docker' @('compose', 'exec', 'db', 'psql', '-U', 'golden', '-d', 'golden_time') }
  'migrate'  { Invoke-Npm @('run', 'db:migrate') }
  'generate' { Invoke-Npm (@('run', 'db:generate', '--') + $Rest) }
  'seed'     { Invoke-Npm @('run', 'db:seed'); Show-Users }
  'users'    { Show-Users }
  'studio'   { Invoke-Npm @('run', 'db:studio') }
  'dev'      { Invoke-Npm @('run', 'dev') }
  'build'    { Invoke-Npm @('run', 'build') }
  'start'    { Invoke-Npm @('run', 'start') }
  'test'     { Invoke-Npm (@('test', '--') + $Rest) }
  'e2e'      {
    if ($Browser) { $env:PW_CHANNEL = $Browser }
    try { Invoke-Npm (@('run', 'test:e2e', '--') + $Rest) }
    finally { if ($Browser) { Remove-Item Env:PW_CHANNEL -ErrorAction SilentlyContinue } }
  }
  'check'    {
    Invoke-Npm @('run', 'typecheck')
    Invoke-Npm @('run', 'lint')
    Invoke-Npm @('test')
  }
  default    {
    Write-Host "Unknown command: $Command" -ForegroundColor Red
    Show-Help
    exit 1
  }
}
