# Install Stream Code under the current account and open Main.
[CmdletBinding()]
param([switch]$CheckOnly)
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT' -or ![Environment]::Is64BitOperatingSystem -or
    ($env:PROCESSOR_ARCHITECTURE -ne 'AMD64' -and $env:PROCESSOR_ARCHITEW6432 -ne 'AMD64')) {
    throw 'This installer requires Windows x64. See SETUP.md for browser setup on other platforms.'
}
$exe = Join-Path $PSScriptRoot 'packaging\dist\Stream Code Setup.exe'
if (!(Test-Path -LiteralPath $exe -PathType Leaf)) {
    $exe = Join-Path $PSScriptRoot 'install\Stream Code Setup.exe'
}
if (!(Test-Path -LiteralPath $exe -PathType Leaf) -or !(Test-Path -LiteralPath ($exe + '.sha256') -PathType Leaf)) {
    throw 'Stream Code Setup.exe and its SHA-256 file are required. Run npm run release on Windows x64 or use Start Stream Code.cmd to open the browser version.'
}
$checksum = (Get-Content -LiteralPath ($exe + '.sha256') -Raw).Trim()
if ($checksum -notmatch '^([0-9a-fA-F]{64})  Stream Code Setup\.exe$') { throw 'Invalid installer checksum file.' }
$expected = $Matches[1]
if ((Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash -ne $expected) {
    throw 'The installer does not match the packaged checksum. Obtain a fresh release or rebuild from a trusted checkout.'
}
Write-Output 'Verified the SHA-256 checksum of the unsigned Stream Code 2.3.4 installer.'
if ($CheckOnly) { return }
$target = Join-Path $env:LOCALAPPDATA 'Programs\Stream Code\StreamCode.exe'
if (Test-Path -LiteralPath $target) {
    $installed = [version](Get-Item -LiteralPath $target).VersionInfo.FileVersion
    if ($installed -gt [version]'2.3.4.0') { throw 'A newer version is already installed. Keep the newer version.' }
}
$process = Start-Process -FilePath $exe -ArgumentList '/S','/LAUNCH' -WindowStyle Hidden -PassThru
$process.WaitForExit()
switch ($process.ExitCode) {
    0 { if (!(Test-Path -LiteralPath $target)) { throw 'Setup did not create the expected app.' } }
    32 { throw 'Stream Code is open. Save your work and close the app before updating.' }
    183 { throw 'The destination contains unrelated files. Nothing has been replaced.' }
    default { throw "Setup returned $($process.ExitCode). Run the setup wizard for details." }
}
Write-Output 'Installed Stream Code for this Windows account and requested launch. Complete any ChatGPT sign-in in your own browser.'
