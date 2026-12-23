param(
    # Leave out to use the Visual Studio 2022 Build Tools.
    [string]$Zig
)

$ErrorActionPreference = 'Stop'
$source = Join-Path $PSScriptRoot 'AppleMusicTheme.cpp'
$target = Join-Path $PSScriptRoot 'AppleMusicTheme.PlasterLight.dll'
if (!$Zig) {
    $tools = Get-ChildItem "${env:ProgramFiles(x86)}\Microsoft Visual Studio\2022", "$env:ProgramFiles\Microsoft Visual Studio\2022" -Directory -ErrorAction SilentlyContinue |
        ForEach-Object { Join-Path $_.FullName 'VC\Auxiliary\Build\vcvars64.bat' } | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if (!$tools) { throw 'Visual Studio 2022 Build Tools with C++ were not found. Install them, or pass -Zig <path to zig.exe>.' }
    $work = Join-Path ([IO.Path]::GetTempPath()) ('apple-music-theme-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $work | Out-Null
    try {
        $script = Join-Path $work 'build.cmd'
        $lines = '@echo off', "call `"$tools`" >nul || exit /b 1",
            "cl /nologo /std:c++20 /O2 /EHsc /MT /utf-8 /LD /Zc:strictStrings- /wd4190 `"$source`" /Fe:`"$target`" /Fo:`"$work\\`" /link /NOIMPLIB /NOEXP ole32.lib oleaut32.lib user32.lib gdi32.lib advapi32.lib"
        Set-Content -LiteralPath $script -Value $lines -Encoding Default
        & cmd.exe /d /c $script
        if ($LASTEXITCODE -ne 0) { throw "Native theme build failed with exit code $LASTEXITCODE." }
    } finally {
        Remove-Item -LiteralPath $work -Recurse -Force
    }
    return
}
$compiler = (Resolve-Path -LiteralPath $Zig).Path
$compilerArguments = @(
    'c++', '-target', 'x86_64-windows-gnu', '-shared', '-O2', '-g0', '-fms-extensions',
    '-Wno-dll-attribute-on-redeclaration', $source, '-o', $target, '-lole32', '-loleaut32',
    '-luser32', '-lgdi32', '-ladvapi32'
)
& $compiler @compilerArguments
if ($LASTEXITCODE -ne 0) { throw "Native theme build failed with exit code $LASTEXITCODE." }






