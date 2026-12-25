# Makes PlasterSetup.exe, the one file that people download, with the C# compiler that is part of
# every Windows 10 and 11. Nothing has to be installed or downloaded.
#   -Native   builds the part for Apple Music again as well (needs the Visual Studio 2022 Build Tools)
param([string]$Target = (Join-Path (Split-Path -Parent $PSScriptRoot) 'PlasterSetup.exe'), [switch]$Native)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$net = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $net 'csc.exe'
if (!(Test-Path -LiteralPath $compiler)) { throw 'The C# compiler of Windows is missing.' }
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$work = Join-Path ([IO.Path]::GetTempPath()) ('plaster-build-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
try {
    # The colours stand in two places: the pages and the helper read one list, the part for Apple Music has the other.
    $said = [regex]::Matches([IO.File]::ReadAllText((Join-Path $root 'colours.js')), "id:'(\w+)', name:'([^']+)', dark:(\w+)(?:, tones:'([^']+)')?") | ForEach-Object { $_.Groups[1..4].Value -join '|' }
    $built = [regex]::Matches([IO.File]::ReadAllText((Join-Path $root 'native\Colours.h')), '\{L"(\w+)", L"([^"]+)", (\w+), L"([^"]*)"\}') | ForEach-Object { $_.Groups[1..4].Value -join '|' }
    if (!$said -or ($said -join "`n") -cne ($built -join "`n")) { throw 'colours.js and native\Colours.h do not have the same colours.' }

    # ---- The parts ---------------------------------------------------------------------------
    if ($Native) { & (Join-Path $root 'native\Build Theme.ps1') }
    $helper = Join-Path $work 'Studio Helper.exe'
    & (Join-Path $root 'helper\Build Helper.ps1') -Target $helper | Out-Null

    # WPF looks for typefaces in here.
    $fonts = Join-Path $work 'fonts.resources'
    $writer = New-Object System.Resources.ResourceWriter $fonts
    $writer.AddResource('archivoblack-regular.ttf', (New-Object IO.MemoryStream (, [IO.File]::ReadAllBytes((Join-Path $root 'fonts\ArchivoBlack-Regular.ttf')))))
    $writer.Close()

    function Build-Window([string]$out, [string]$theme) {
        $name = [IO.Path]::GetFileNameWithoutExtension($out)
        $arguments = @('/nologo', '/codepage:65001', '/target:winexe', '/platform:x64', '/optimize+', '/warn:4', "/out:$out", "/win32icon:$PSScriptRoot\Plaster.ico", "/win32manifest:$PSScriptRoot\app.manifest",
            "/resource:$fonts,$name.g.resources", "/resource:$PSScriptRoot\Window.xaml,Window.xaml") +
            @(Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'look') -Filter *.jpg | ForEach-Object { "/resource:$($_.FullName),$($_.Name)" }) +
            @('WPF\PresentationCore.dll', 'WPF\PresentationFramework.dll', 'WPF\WindowsBase.dll', 'System.Xaml.dll', 'System.IO.Compression.dll' | ForEach-Object { "/reference:$(Join-Path $net $_)" }) +
            @(Get-ChildItem -LiteralPath $PSScriptRoot -Filter *.cs | ForEach-Object FullName) + @('Versions.cs', 'Json.cs' | ForEach-Object { Join-Path $root "helper\$_" })
        if ($theme) { $arguments += "/resource:$theme,theme.zip" }
        & $compiler $arguments
        if ($LASTEXITCODE -ne 0) { throw "$name could not be built ($LASTEXITCODE)." }
    }
    $panel = Join-Path $work 'Plaster.exe'
    Build-Window $panel

    # ---- Everything that goes onto the PC ----------------------------------------------------
    $files = [ordered]@{ 'Plaster.exe' = $panel; 'Studio Helper.exe' = $helper; 'Studio Helper.exe.config' = "$helper.config" }
    $pages = 'colours.js', 'gallery.html', 'gallery.css', 'gallery.js', 'gallery-lyrics.js', 'chalk.js', 'beat.js', 'lights.js', 'mainstage.js', 'square-plan.js', 'square-life.js', 'square-words.js', 'square.js', 'globe-plan.js', 'globe-life.js', 'globe.js', 'scene.js', 'fullscreen-artwork.html', 'fullscreen-artwork.css', 'fullscreen-artwork.js',
        'fullscreen-input.html', 'fullscreen-input.css', 'fullscreen-input.js', 'native\AppleMusicTheme.PlasterLight.dll'
    foreach ($name in $pages) { $files[$name] = Join-Path $root $name }
    foreach ($folder in 'fonts', 'plaster', 'plaster\dark', 'spotify') { Get-ChildItem -LiteralPath (Join-Path $root $folder) -File | Where-Object { $_.Extension } | ForEach-Object { $files["$folder\$($_.Name)"] = $_.FullName } }
    $theme = Join-Path $work 'theme.zip'
    $zip = [IO.Compression.ZipFile]::Open($theme, 'Create')
    try { foreach ($name in $files.Keys) { [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $files[$name], $name.Replace('\', '/'), 'Optimal') } } finally { $zip.Dispose() }
    $setup = Join-Path $work 'PlasterSetup.exe'
    Build-Window $setup $theme
    Copy-Item -LiteralPath $setup -Destination $Target -Force
    Get-Item -LiteralPath $Target | Select-Object FullName, Length
} finally {
    Remove-Item -LiteralPath $work -Recurse -Force
}
