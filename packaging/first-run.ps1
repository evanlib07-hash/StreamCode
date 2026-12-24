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
$null = Wait-StreamCode { param($s) $s.claude -eq 'signedOut' } 400
Write-Output 'Stream Code added Claude Code, which is ready for sign-in.'
