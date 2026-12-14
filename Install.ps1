# Install Larp Code under the current account and open Sidecar.
[CmdletBinding()]
param([switch]$CheckOnly)
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT' -or ![Environment]::Is64BitOperatingSystem -or
    ($env:PROCESSOR_ARCHITECTURE -ne 'AMD64' -and $env:PROCESSOR_ARCHITEW6432 -ne 'AMD64')) {
    throw 'This installer requires Windows x64. See SETUP.md for browser setup on other platforms.'
}
$exe = Join-Path $PSScriptRoot 'install\Larp Code Setup.exe'
$checksum = (Get-Content -LiteralPath ($exe + '.sha256') -Raw).Trim()
if ($checksum -notmatch '^([0-9a-fA-F]{64})  Larp Code Setup\.exe$') { throw 'Invalid installer checksum file.' }
$expected = $Matches[1]
if ((Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash -ne $expected) {
    throw 'The installer does not match the packaged checksum. Download a clean copy from this repository.'
}
Write-Output 'Verified the SHA-256 checksum of the unsigned Larp Code 2.3.0 installer.'
if ($CheckOnly) { return }
$target = Join-Path $env:LOCALAPPDATA 'Programs\Larp Code\Larp Code.exe'
if (Test-Path -LiteralPath $target) {
    $installed = [version](Get-Item -LiteralPath $target).VersionInfo.FileVersion
    if ($installed -gt [version]'2.3.0.0') { throw 'A newer version is already installed. Keep the newer version.' }
}
$process = Start-Process -FilePath $exe -ArgumentList '/S','/LAUNCH' -WindowStyle Hidden -PassThru
$process.WaitForExit()
switch ($process.ExitCode) {
    0 { if (!(Test-Path -LiteralPath $target)) { throw 'Setup did not create the expected app.' } }
    32 { throw 'Larp Code is open. Save your work and close the app before updating.' }
    183 { throw 'The destination contains unrelated files. Nothing has been replaced.' }
    default { throw "Setup returned $($process.ExitCode). Run the setup wizard for details." }
}
Write-Output 'Installed Larp Code for this Windows account and requested launch. Complete any ChatGPT sign-in in your own browser.'
