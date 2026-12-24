# Install the built release for this account and start it as a new user would.
# Meant for a disposable build machine. It never signs in or sends a prompt.
$ErrorActionPreference = 'Stop'
$setup = Join-Path $PSScriptRoot 'dist\Stream Code Setup.exe'
$app = Join-Path $env:LOCALAPPDATA 'Programs\Stream Code'
if (Test-Path -LiteralPath $app) { throw 'Stream Code is already installed on this machine.' }
$install = Start-Process -FilePath $setup -ArgumentList '/S' -PassThru
if (!$install.WaitForExit(120000) -or $install.ExitCode -ne 0) { throw 'The installer failed.' }
# Hide any preinstalled Node, Codex and Claude Code.
$env:PATH = "$env:SystemRoot\System32;$env:SystemRoot;$env:SystemRoot\System32\WindowsPowerShell\v1.0"
$env:ProgramFiles = Join-Path $env:RUNNER_TEMP 'no-programs'
$env:APPDATA = Join-Path $env:RUNNER_TEMP 'no-npm'
$log = Join-Path $env:RUNNER_TEMP 'first-run.txt'
$run = Start-Process -FilePath "$env:SystemRoot\System32\cmd.exe" -ArgumentList '/d /s /c "".\Start Stream Code.cmd" --no-open"' -WorkingDirectory $app -PassThru -NoNewWindow -RedirectStandardOutput $log
if (!$run.WaitForExit(240000)) { throw 'First run timed out.' }
$output = Get-Content -LiteralPath $log -Raw
Write-Output $output
if ($output -notmatch 'Stream Code ready at (http://127\.0\.0\.1:\d+)/') { throw 'The app did not start.' }
$base = $Matches[1]
$page = (Invoke-WebRequest -UseBasicParsing "$base/").Content
if ($page -notmatch 'name="studio" content="([^"]+)"') { throw 'Main did not load.' }
$headers = @{ Origin = $base; 'X-Studio' = $Matches[1] }
function Invoke-StreamCode([string]$Method) {
    Invoke-RestMethod -Uri "$base/api/$Method" -Method Post -Headers $headers -ContentType 'application/json' -Body '{}' -TimeoutSec 60
}
function Wait-StreamCode([scriptblock]$Ready,[int]$Seconds) {
    $until = [DateTime]::UtcNow.AddSeconds($Seconds)
    do { $state = Invoke-StreamCode 'state'; if (& $Ready $state) { return $state }; Start-Sleep -Milliseconds 500 } while ([DateTime]::UtcNow -lt $until)
    throw "Unexpected account state: $($state.account | ConvertTo-Json -Compress), Claude $($state.claude)."
}
$null = Wait-StreamCode { param($s) $s.account.state -eq 'missing' -and $s.claude -eq 'missing' -and $s.claudeChat } 60
Write-Output 'The app opened without Codex or Claude and offered both.'
$null = Invoke-StreamCode 'install-codex'
$null = Wait-StreamCode { param($s) $s.account.state -eq 'signedOut' } 400
Write-Output 'Stream Code added Codex, which is ready for sign-in.'
$null = Invoke-StreamCode 'install-claude'
$script:seen = @()
$clock = [Diagnostics.Stopwatch]::StartNew()
$null = Wait-StreamCode {
    param($s)
    $p = $s.claudeProgress
    if ($p) { $script:seen += [pscustomobject]@{ At=[int]$clock.Elapsed.TotalSeconds; Phase=$p.phase; Received=$p.received; Total=$p.total } }
    $s.claude -eq 'signedOut'
} 400
$script:seen | Format-Table | Out-String | Write-Output
# A fast machine can finish between two readings. The installing phase starts only
# once the file reaches its published size, so it proves the size was known.
if (!($script:seen | Where-Object { $_.Phase -eq 'downloading' -and $_.Received -gt 0 }) -or
    !($script:seen | Where-Object { $_.Phase -eq 'installing' })) { throw 'Claude Code setup did not report its download.' }
Write-Output 'Stream Code added Claude Code, which is ready for sign-in.'

# Update in place while the app window and its server are both running.
$window = Start-Process -FilePath (Join-Path $app 'StreamCode.exe') -PassThru
Start-Sleep -Seconds 12
if ($window.HasExited) { throw 'The app window did not stay open.' }
$server = (Get-NetTCPConnection -LocalPort ([Uri]$base).Port -State Listen).OwningProcess
$data = Join-Path $env:LOCALAPPDATA 'Stream Code\updates'
$null = New-Item -ItemType Directory -Path $data -Force
Copy-Item -LiteralPath $setup -Destination (Join-Path $data 'Stream Code Setup.exe')
Copy-Item -LiteralPath (Join-Path $app 'adapters\apply-update.mjs') -Destination $data
Set-Content -LiteralPath (Join-Path $app 'setup.mjs') -Value 'old version'
$result = Join-Path $data 'result.json'
$job = @{ platform='win32'; app=$app; file=(Join-Path $data 'Stream Code Setup.exe'); result=$result; version='9.9.9'; pid=$server } | ConvertTo-Json
[IO.File]::WriteAllText((Join-Path $data 'job.json'),$job)
$node = (Get-Process -Id $server).Path
Start-Process -FilePath $node -ArgumentList ('"' + (Join-Path $data 'apply-update.mjs') + '" "' + (Join-Path $data 'job.json') + '"') -WorkingDirectory $data -WindowStyle Hidden
$until = [DateTime]::UtcNow.AddSeconds(90)
while (!(Test-Path -LiteralPath $result) -and [DateTime]::UtcNow -lt $until) { Start-Sleep -Milliseconds 300 }
if (!(Test-Path -LiteralPath $result) -or !(Get-Content -LiteralPath $result -Raw | ConvertFrom-Json).ok) { throw 'The update was not installed.' }
if (!$window.HasExited -or (Get-Process -Id $server -ErrorAction SilentlyContinue)) { throw 'The old app was still running during the update.' }
if ((Get-Content -LiteralPath (Join-Path $app 'setup.mjs') -Raw) -match '^old version') { throw 'The update did not replace the app.' }
$until = [DateTime]::UtcNow.AddSeconds(60)
do { Start-Sleep -Seconds 1; $health = try { Invoke-RestMethod "$base/health" -TimeoutSec 3 } catch { $null } } while (!$health -and [DateTime]::UtcNow -lt $until)
if ($health.app -ne 'stream-code' -or !(Get-Process StreamCode -ErrorAction SilentlyContinue)) { throw 'The updated app did not reopen.' }
Write-Output 'The app closed, updated itself and reopened.'
