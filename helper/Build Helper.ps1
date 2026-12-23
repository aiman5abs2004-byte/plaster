# Makes "Studio Helper.exe" from the files next to this script, with the C# compiler that is
# part of every Windows 10 and 11. Nothing has to be installed or downloaded.
param([string]$Target = (Join-Path (Split-Path -Parent $PSScriptRoot) 'Studio Helper.exe'))
$ErrorActionPreference = 'Stop'
$net = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $net 'csc.exe'
if (!(Test-Path -LiteralPath $compiler)) { throw 'The C# compiler of Windows is missing.' }
$known = Join-Path $env:WINDIR 'System32\WinMetadata'
$from = @('System.Runtime.dll', 'System.Runtime.InteropServices.WindowsRuntime.dll', 'System.Runtime.WindowsRuntime.dll', 'System.Threading.Tasks.dll', 'System.IO.dll') |
    ForEach-Object { Join-Path $net $_ } | Where-Object { Test-Path -LiteralPath $_ }
$from += @('UIAutomationClient.dll', 'UIAutomationTypes.dll') | ForEach-Object { Join-Path $net "WPF\$_" }
$from += @('Windows.Foundation.winmd', 'Windows.Media.winmd', 'Windows.Storage.winmd') | ForEach-Object { Join-Path $known $_ }
$config = Join-Path $PSScriptRoot 'Studio Helper.exe.config'
$arguments = @('/nologo', '/codepage:65001', '/target:winexe', '/platform:x64', '/optimize+', '/warn:4', '/warnaserror-', "/out:$Target") + ($from | ForEach-Object { "/reference:$_" }) +
    @(Get-ChildItem -LiteralPath $PSScriptRoot -Filter *.cs | ForEach-Object FullName)
& $compiler $arguments
if ($LASTEXITCODE -ne 0) { throw "The helper could not be built ($LASTEXITCODE)." }
Copy-Item -LiteralPath $config -Destination "$Target.config" -Force
Get-Item -LiteralPath $Target | Select-Object FullName, Length
