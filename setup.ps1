# Optional PowerShell entry point. The .cmd launcher also works on machines
# where local PowerShell scripts are disabled.
& (Join-Path $PSScriptRoot 'Start Stream Code.cmd') @args
exit $LASTEXITCODE
