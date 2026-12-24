# bash build.sh <name> : compiles <name>.cpp with Microsoft's compiler
cd "$(dirname "$0")"; cat > b_$1.cmd <<C
@echo off
call "C:\\Program Files (x86)\\Microsoft Visual Studio\\2022\\BuildTools\\VC\\Auxiliary\\Build\\vcvars64.bat" >nul
cl /nologo /std:c++17 /O2 /fp:fast /arch:AVX2 /EHsc /GS- /wd4244 /wd4267 /wd4305 $1.cpp /Fe:$1.exe /Fo:$1.obj
C
cmd.exe //c ".\\b_$1.cmd" 2>&1 | grep -v "^$1.cpp" | head -${2:-25}
