# Windows PowerShell 5.1+ and the .NET Framework compiler included with Windows.
[CmdletBinding()]
param([switch]$Offline, [string]$OutDir = (Join-Path $PSScriptRoot 'bin'))
$ErrorActionPreference = 'Stop'
$sdk = '1.0.4370.26'
$expected = '1C0DACAC84B70109B3FD42F90C53A0BA942ABC3A87590D7A4E0CCD86E4A06CF4'
$cache = Join-Path $PSScriptRoot '.cache'
$out = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutDir)
$icon = Join-Path $PSScriptRoot '..\public\studio\stream-code.ico'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (!(Test-Path -LiteralPath $compiler)) { throw 'Windows x64 with .NET Framework 4.8 is required.' }
$null = New-Item -Path $cache,$out -ItemType Directory -Force
$archive = Join-Path $cache 'webview2.nupkg'
function Test-WebViewArchive {
    return ((Test-Path -LiteralPath $archive) -and ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -eq $expected))
}
if (!(Test-WebViewArchive)) {
    if ($Offline) { throw 'The verified WebView2 SDK is missing from desktop/.cache.' }
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -UseBasicParsing -TimeoutSec 120 -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$sdk/microsoft.web.webview2.$sdk.nupkg" -OutFile $archive
    if (!(Test-WebViewArchive)) { throw 'Unexpected WebView2 SDK SHA-256. Build stopped before extraction.' }
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$package = [IO.Compression.ZipFile]::OpenRead($archive)
try {
    $contents = @{
        'lib/net462/Microsoft.Web.WebView2.Core.dll' = 'Microsoft.Web.WebView2.Core.dll'
        'lib/net462/Microsoft.Web.WebView2.WinForms.dll' = 'Microsoft.Web.WebView2.WinForms.dll'
        'runtimes/win-x64/native/WebView2Loader.dll' = 'WebView2Loader.dll'
        'LICENSE.txt' = 'WebView2-LICENSE.txt'
    }
    foreach ($entry in $contents.GetEnumerator()) {
        $dest = Join-Path $out $entry.Value
        [IO.Compression.ZipFileExtensions]::ExtractToFile($package.GetEntry($entry.Key),$dest,$true)
    }
} finally { $package.Dispose() }
$target = Join-Path $out 'StreamCode.exe'
$argsForCsc = @(
    '/nologo', '/target:winexe', '/platform:x64', '/optimize+', '/warn:4', '/utf8output',
    '/reference:System.dll', '/reference:System.Core.dll', '/reference:System.Drawing.dll',
    '/reference:System.Windows.Forms.dll', '/reference:System.Web.Extensions.dll',
    "/reference:$out\Microsoft.Web.WebView2.Core.dll",
    "/reference:$out\Microsoft.Web.WebView2.WinForms.dll",
    "/win32manifest:$PSScriptRoot\StreamCode.manifest",
    "/out:$target"
)
if (Test-Path -LiteralPath $icon) { $argsForCsc += "/win32icon:$icon" }
$argsForCsc += Join-Path $PSScriptRoot 'StreamCode.cs'
& $compiler @argsForCsc
if ($LASTEXITCODE -ne 0) { throw 'Stream Code shell compilation failed.' }
Write-Output $target
