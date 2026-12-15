# Build a per-user Windows installation. Does not run the resulting release.
[CmdletBinding()]
param(
    [switch]$Offline,
    [switch]$SkipShellBuild,
    [string]$ShellDir,
    [switch]$SmokeTest,
    [switch]$ProbeOnly
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$work = Join-Path $PSScriptRoot '.work'
$stage = Join-Path $work ('build-' + [Guid]::NewGuid().ToString('N').Substring(0,10))
$files = Join-Path $stage 'files'
$dist = Join-Path $PSScriptRoot 'dist'
$version = '2.3.0'
$shellVersion = "$version.0"
$manifest = [xml][IO.File]::ReadAllText((Join-Path $root 'desktop\LarpCode.manifest'))
if ($manifest.assembly.assemblyIdentity.version -ne $shellVersion) {
    throw "Expected desktop\LarpCode.manifest to declare Larp Code $shellVersion."
}
$null = New-Item -ItemType Directory -Path $work,$stage,$files,$dist -Force
# Build into a clean directory so an open desktop/bin/Larp Code.exe can keep running.
if ($ShellDir) {
    $ShellDir = (Resolve-Path -LiteralPath $ShellDir).Path
} elseif ($SkipShellBuild) {
    $ShellDir = Join-Path $root 'desktop\bin'
} else {
    $ShellDir = Join-Path $stage 'shell'
    & (Join-Path $root 'desktop\build.ps1') -Offline:$Offline -OutDir $ShellDir
}
$shell = Get-Item -LiteralPath (Join-Path $ShellDir 'Larp Code.exe')
if ($shell.VersionInfo.FileVersion -ne $shellVersion) {
    throw "Expected Larp Code $shellVersion. Rebuild the shell or select the correct directory with -ShellDir."
}

# Pin the compiler and extract it only into this build's private directory.
$archive = Join-Path $work 'nsis-3.13.zip'
$compilerHash = 'BA63DFFC4410EE89193E1CB5A41989991BD77C61068DA17E3156D136B7B0B3D8'
if (!(Test-Path -LiteralPath $archive)) {
    if ($Offline) { throw 'No cached NSIS compiler archive. Run once with Internet access.' }
    $source = 'https://downloads.sourceforge.net/project/nsis/NSIS%203/3.13/nsis-3.13.zip'
    & (Join-Path $env:WINDIR 'System32\curl.exe') --proto '=https' --proto-redir '=https' -fLsS --max-time 150 --retry 2 $source -o $archive
    if ($LASTEXITCODE -ne 0) { throw 'Unable to download the NSIS compiler.' }
}
if ((Get-FileHash -LiteralPath $archive).Hash -ne $compilerHash) { throw "Unexpected compiler SHA-256. Check $archive before retrying." }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory($archive,$stage)
$compiler = Join-Path $stage 'nsis-3.13\Bin\makensis.exe'

# Only package the runtime and local font/asset licenses.
function Copy-LarpRuntimeFile([string]$SourcePath,[string]$RelativeName) {
    if ($RelativeName -notmatch '^[A-Za-z0-9_ .\\/-]+$' -or $RelativeName.Contains('..')) { throw 'Invalid package filename.' }
    $dest = Join-Path $files $RelativeName
    $null = [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($dest))
    Copy-Item -LiteralPath $SourcePath -Destination $dest
}
$required = @('Start Larp Code.cmd','setup.mjs','studio.mjs','SETUP.md','Sidecar.html',
    'adapters\studio.mjs','adapters\studio-rpc.mjs','adapters\studio-events.mjs',
    'adapters\preview.mjs','adapters\preview-mcp.mjs','adapters\preview-capture.mjs',
    'adapters\preview-shapes.mjs','adapters\live.js','adapters\live-three.js',
    'adapters\dictation.mjs','adapters\speech-models.mjs','adapters\snippets.mjs',
    'shared\state.js','shared\chat.js','shared\safe.js','shared\stream-stats.js',
    'public\stream\agents.js','public\stream\agents.css','public\stream\model.js',
    'public\stream\fonts\jetbrains-mono-400.woff2','public\stream\fonts\jetbrains-mono.LICENSE')
# Keep experimental layouts and the comparison gallery in the development tree.
$studio = @('app.js','audio.js','board.css','board.js','cast.css','composer.js','crew.css','crew.js',
    'float.js','frames.js','index.html','Geist.LICENSE','geist.woff2','Inter.LICENSE','inter.woff2','lab.js','larp.ico','larp.svg',
    'mark.svg','markdown.css','markdown.js','model-picker.js','player.html','player.js','preview.js',
    'presence.js','presence.css','timeline.css',
    'race.js','Race.LICENSE','race.woff2','replay.css','resize.js','sidecar.css','sidecar.js',
    'full-talk.js','full-talk.css','talk.js','talk.css','ideas.js','ideas.css',
    'speech.js','speech.css','stream-safe.js','stream-safe.css','visualizations.css','stream-demo.js','stream-ui.js',
    'stream.html','style.css','T3-Code.LICENSE','timeline.js','ui.js','video.js')
foreach ($name in $studio) { $required += "public\studio\$name" }
foreach ($file in $required) { Copy-LarpRuntimeFile (Join-Path $root $file) $file }
# Package only the pinned speech runtime for Windows x64. Keep the optional
# native modules at their npm paths. The models are downloaded on first use.
$speech = @(
    'transcribe-cpp\package.json','transcribe-cpp\LICENSE','transcribe-cpp\dist',
    '@transcribe-cpp\win32-x64-cpu-vulkan','@koromix\koffi-win32-x64',
    'koffi\package.json','koffi\LICENSE.txt','koffi\index.js','koffi\index.cjs',
    'koffi\src\koffi\index.js','koffi\src\koffi\index.cjs',
    'koffi\src\koffi\src\static.js','koffi\src\koffi\src\static.cjs'
)
foreach ($entry in $speech) {
    $relative = Join-Path 'node_modules' $entry
    $source = Join-Path $root $relative
    if (!(Test-Path -LiteralPath $source)) { throw "Missing $relative. Run npm ci with optional dependencies on Windows x64." }
    $target = Join-Path $files $relative
    $null = [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($target))
    Copy-Item -LiteralPath $source -Destination $target -Recurse
}
# Check both server imports and client assets before assembling the installer.
foreach ($name in $required) {
    if ($name -notmatch '\.(m?js|css|html)$' -or $name -eq 'Sidecar.html') { continue }
    $source = Join-Path $files $name
    $references = [regex]::Matches([IO.File]::ReadAllText($source),
        '(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\burl\(\s*|(?:href|src)=)["''](\.{1,2}/[^"'']+|/(?:studio|stream|shared)/[^"'']+)["'']')
    foreach ($match in $references) {
        $ref = $match.Groups[1].Value
        if ($ref.StartsWith('/shared/')) { $dep = Join-Path $files $ref.TrimStart('/') }
        elseif ($ref.StartsWith('/')) { $dep = Join-Path $files ('public' + $ref) }
        else { $dep = Join-Path (Split-Path $source -Parent) $ref }
        if (!(Test-Path -LiteralPath $dep -PathType Leaf)) { throw "$name references missing asset $ref." }
    }
}
foreach ($name in @('Larp Code.exe','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll','WebView2-LICENSE.txt')) {
    Copy-LarpRuntimeFile (Join-Path $ShellDir $name) $name
}
$utf8 = New-Object System.Text.UTF8Encoding($false)
[IO.File]::WriteAllText((Join-Path $files 'package.json'),(@{ name='larp-code'; version=$version; type='module'; private=$true } | ConvertTo-Json -Compress),$utf8)
$batch = Join-Path $files 'Start Larp Code.cmd'
[IO.File]::WriteAllText($batch,([IO.File]::ReadAllText($batch) -replace '\r?\n', [Environment]::NewLine),$utf8)

# Render a high-DPI node diagram with the same mark used by the app window.
Add-Type -AssemblyName System.Drawing
$canvas = New-Object System.Drawing.Bitmap(328,628,[Drawing.Imaging.PixelFormat]::Format24bppRgb)
$g = [Drawing.Graphics]::FromImage($canvas)
$g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.Clear([Drawing.ColorTranslator]::FromHtml('#111B15'))
$pen = New-Object System.Drawing.Pen([Drawing.ColorTranslator]::FromHtml('#355630'),2)
$lit = New-Object System.Drawing.SolidBrush([Drawing.ColorTranslator]::FromHtml('#BAFF3D'))
$logo = New-Object System.Drawing.Icon((Join-Path $files 'public\studio\larp.ico'),128,128)
try {
    for ($x = 14; $x -lt 328; $x += 20) {
        for ($y=14; $y -lt 628; $y+=20) { $g.DrawLine($pen,$x,$y,($x+1),$y) }
    }
    foreach ($sign in @(-1,1)) {
        foreach ($n in @(-2,-1,0,1,2)) {
            $x = 164 + 60*$n
            $y = 314 + $sign*(90+18*[Math]::Abs($n))
            $h = [int](314 + $sign*(232+21*[Math]::Abs($n)))
            $g.DrawLine($pen,164,314,164,$y)
            $g.DrawLine($pen,164,$y,$x,($y+$sign*[Math]::Abs($n*60)))
            $g.DrawLine($pen,$x,($y+$sign*[Math]::Abs($n*60)),$x,$h)
            $g.FillEllipse($lit,($x-6),($h-6),12,12)
        }
    }
    $g.DrawIcon($logo,[Drawing.Rectangle]::new(100,250,128,128))
    $canvas.Save((Join-Path $stage 'side.bmp'),[Drawing.Imaging.ImageFormat]::Bmp)
} finally { $logo.Dispose(); $pen.Dispose(); $lit.Dispose(); $g.Dispose(); $canvas.Dispose() }

$payload = @(Get-ChildItem -LiteralPath $files -Recurse -File)
$size = [Math]::Ceiling((($payload | Measure-Object -Property Length -Sum).Sum + 160000)/1024)
$commands = @($payload | ForEach-Object { 'Delete "$INSTDIR\' + $_.FullName.Substring($files.Length+1) + '"' })
$commands += @(Get-ChildItem -LiteralPath $files -Recurse -Directory | Sort-Object FullName -Descending | ForEach-Object {
    'RMDir "$INSTDIR\' + $_.FullName.Substring($files.Length+1) + '"'
})
$template = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'Larp.nsi')).Replace('@WORK@',$stage).Replace('@VERSION@',$version).Replace('@SIZE@',"$size").Replace('@REMOVE@',($commands -join [Environment]::NewLine))
function Build-LarpInstaller([string]$OutputPath,[bool]$TestOnly) {
    $source = Join-Path $stage 'build.nsi'
    $nsi = $template.Replace('@OUT@',$OutputPath)
    if ($TestOnly) { $nsi = '!define PROBE' + [Environment]::NewLine + $nsi }
    [IO.File]::WriteAllText($source,$nsi,$utf8)
    & $compiler /V2 /INPUTCHARSET UTF8 $source
    if ($LASTEXITCODE -ne 0) { throw 'Failed to compile the installer.' }
}
function Invoke-LarpProbe([string]$FilePath,[string]$Flags = '/S',[int]$Expected = 0) {
    $child = Start-Process -FilePath $FilePath -ArgumentList $Flags -WorkingDirectory $stage -PassThru -WindowStyle Hidden
    if (!$child.WaitForExit(30000)) { throw 'Timeout running isolated installer test.' }
    if ($child.ExitCode -ne $Expected) { throw "Setup probe exited with $($child.ExitCode), expected $Expected." }
}
if ($SmokeTest -or $ProbeOnly) {
    # Test binary uses a dedicated destination, no registry, no app startup.
    $probe = Join-Path $stage 'probe.exe'
    Build-LarpInstaller $probe $true
    $installed = Join-Path $stage 'isolated\Larp Code'
    $shortcut = Join-Path $stage 'isolated\Programs\Larp Code\Larp Code.lnk'
    $uninstaller = Join-Path $installed 'Uninstall.exe'
    $oldTemp = $env:TEMP
    $oldTmp = $env:TMP
    try {
        $env:TEMP = $stage
        $env:TMP = $stage
        Invoke-LarpProbe $probe
        $launch = Join-Path $stage 'isolated\launch-requested.txt'
        if (Test-Path -LiteralPath $launch) { throw 'Unexpected launch request during silent install.' }
        if (!(Test-Path -LiteralPath $shortcut)) { throw 'Missing app shortcut.' }
        foreach ($file in $payload) {
            $copy = Join-Path $installed $file.FullName.Substring($files.Length+1)
            if ((Get-FileHash -LiteralPath $copy).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash) { throw "Bad installed copy $copy" }
        }
        $userFile = Join-Path $installed 'Projects\Fixture\my-game.txt'
        $null = [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($userFile))
        [IO.File]::WriteAllText($userFile,'keep this')
        $locked = [IO.File]::Open((Join-Path $installed 'Larp Code.exe'),[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
        try { Invoke-LarpProbe $probe '/S' 32 } finally { $locked.Dispose() }
        # Simulate a 2.0.0 upgrade alongside the user's existing project.
        $old = @('Stream Lab.html')
        foreach ($layout in @('arcade','orbit','relay','pitwall')) {
            $old += "public\studio\$layout.js","public\studio\$layout.css"
        }
        foreach ($path in $old) {
            if (Test-Path -LiteralPath (Join-Path $installed $path)) { throw "Unexpected layout in release $path" }
            [IO.File]::WriteAllText((Join-Path $installed $path),'previous release')
        }
        [IO.File]::WriteAllText((Join-Path $installed '.larp-install'),'Larp Code 2.0.0',$utf8)
        Invoke-LarpProbe $probe '/S /LAUNCH'
        foreach ($path in $old) {
            if (Test-Path -LiteralPath (Join-Path $installed $path)) { throw "Legacy layout after upgrade $path" }
        }
        if (!(Test-Path -LiteralPath (Join-Path $installed 'Sidecar.html'))) { throw 'Missing Sidecar replay.' }
        Invoke-LarpProbe $probe
        if (!(Test-Path -LiteralPath $launch)) { throw 'Missing launch request during upgrade.' }
        Invoke-LarpProbe $uninstaller
        $until = [DateTime]::UtcNow.AddSeconds(15)
        while ((Test-Path -LiteralPath $uninstaller) -and [DateTime]::UtcNow -lt $until) { Start-Sleep -Milliseconds 100 }
        foreach ($file in $payload) {
            $copy = Join-Path $installed $file.FullName.Substring($files.Length+1)
            if (Test-Path -LiteralPath $copy) { throw "Uninstaller missed $copy" }
        }
        if ((Test-Path -LiteralPath $shortcut) -or (Test-Path -LiteralPath $uninstaller)) { throw 'Uninstall left a shortcut or uninstaller.' }
        if ([IO.File]::ReadAllText($userFile) -ne 'keep this') { throw 'Uninstall modified user files.' }
        Write-Output "Isolated install, locked app, 2.0 upgrade, repair, launch flag and removal passed. Verified $($payload.Count) files, a shortcut and retained projects."
    } finally { $env:TEMP = $oldTemp; $env:TMP = $oldTmp }
}
if (!$ProbeOnly) {
    $target = Join-Path $dist 'Larp Code Setup.exe'
    Build-LarpInstaller $target $false
    $hash = (Get-FileHash -LiteralPath $target).Hash.ToLowerInvariant()
    [IO.File]::WriteAllText("$target.sha256","$hash  Larp Code Setup.exe" + [Environment]::NewLine,$utf8)
    Write-Output "$target ($($payload.Count) files)"
    Write-Output $hash
}
