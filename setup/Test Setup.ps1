# Installs, changes, repairs, updates and removes in a folder of its own and on a port of its own.
# The two music apps, and a Plaster that is really installed, are left alone.
param([string]$Setup = (Join-Path (Split-Path -Parent $PSScriptRoot) 'PlasterSetup.exe'), [string]$Folder = (Join-Path ([IO.Path]::GetTempPath()) ('plaster-test-' + [guid]::NewGuid().ToString('N'))), [int]$Port = 4199)
$ErrorActionPreference = 'Stop'; $bad = 0; $Setup = (Resolve-Path -LiteralPath $Setup).Path; $watch = [Diagnostics.Stopwatch]::StartNew()
$env:PLASTER_TEST = $Folder; $env:APPLE_MUSIC_STUDIO_PORT = "$Port"; $env:STUDIO_APPS = 'none'; $env:PLASTER_APPS = 'music=1.1795.14597.0;spotify=1.2.3'
$root = Join-Path $Folder 'Local\Programs\Plaster'; $menu = Join-Path $Folder 'Menu\Plaster'; $panel = Join-Path $root 'Plaster.exe'; $key = "HKCU:\Software\Plaster Test.$Port\Uninstall\Plaster"
function Check([string]$what, $ok) { if ($ok) { "ok    $what" } else { $script:bad++; "BAD   $what" } }
function Run([string]$exe, [string[]]$with) { $from = $watch.ElapsedMilliseconds; $p = Start-Process -FilePath $exe -ArgumentList $with -PassThru -RedirectStandardError "$Folder.err"; $null = $p.Handle; if (!$p.WaitForExit(30000)) { throw 'takes too long' }; $script:last = $watch.ElapsedMilliseconds-$from; $e = Get-Content "$Folder.err" -Raw; if ($e) { "      $($e.Substring(0, [Math]::Min(600, $e.Length)))" }; $script:code = $p.ExitCode }
function Answers { for ($i = 0; $i -lt 40; $i++) { try { return (Invoke-WebRequest "http://127.0.0.1:$Port/gallery.html" -UseBasicParsing -TimeoutSec 1).StatusCode -eq 200 } catch { Start-Sleep -Milliseconds 50 } }; $false }
function Quiet { for ($i = 0; $i -lt 20; $i++) { $c = New-Object Net.Sockets.TcpClient; try { $c.Connect('127.0.0.1', $Port); Start-Sleep -Milliseconds 100 } catch { return $true } finally { $c.Close() } }; $false }
function Link([string]$name) { if (Test-Path -LiteralPath (Join-Path $menu "$name.lnk")) { $l = (New-Object -ComObject Shell.Application).NameSpace($menu).ParseName("$name.lnk").GetLink; "$($l.Path)|$($l.Arguments)" } }
if (Test-Path -LiteralPath $Folder) { throw "$Folder is not empty" }
New-Item -ItemType Directory $Folder | Out-Null

'1 fresh, both apps, with Windows'
Run $Setup '--quiet','--music','--spotify','--always'
Check "ends well ($last ms)" ($code -eq 0)
$list = Get-Content (Join-Path $root 'files.txt'); $there = @(Get-ChildItem $root -Recurse -File | ForEach-Object { $_.FullName.Substring($root.Length+1) })
Check "all $($list.Count) files are there" (@($list | Where-Object { $there -notcontains $_ }).Count -eq 0)
Check 'no font without a licence' (@($list -match 'Pillar|StudioNarrow').Count -eq 0)
Check 'nothing half written' (@($there -match '\.new$').Count -eq 0)
Check 'both switched on' (!(Test-Path "$root\native\off") -and !(Test-Path "$root\spotify\off"))
Check 'helper answers' (Answers)
Check 'shortcuts' ((Link 'Apple Music with Plaster') -eq "$root\Studio Helper.exe|--music" -and (Link 'Spotify with Plaster') -eq "$root\Studio Helper.exe|--spotify" -and (Link 'Plaster') -eq "$panel|")
Check 'starts with Windows' (Test-Path "$Folder\Startup\Plaster theme.lnk")
$entry = Get-ItemProperty $key
Check "listed in Windows: $($entry.DisplayName), $($entry.DisplayVersion), $([Math]::Round($entry.EstimatedSize/1024,1)) MB" ($entry.UninstallString -eq "`"$panel`" --remove")

'2 change: only Spotify, not with Windows, from the copy that stays'
Run $panel '--quiet','--spotify'
Check "ends well ($last ms)" ($code -eq 0)
Check 'Apple Music off, Spotify on' ((Test-Path "$root\native\off") -and !(Test-Path "$root\spotify\off"))
Check 'its shortcut and the start with Windows are gone' (!(Link 'Apple Music with Plaster') -and (Link 'Spotify with Plaster') -and !(Test-Path "$Folder\Startup\Plaster theme.lnk"))
Check 'helper answers' (Answers)

'3 setup again over a damaged, older version, while Apple Music holds its part'
Add-Type -Name Lib -Namespace T -MemberDefinition '[DllImport("kernel32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr LoadLibraryEx(string p, IntPtr r, uint f); [DllImport("kernel32.dll")] public static extern bool FreeLibrary(IntPtr l);'
$dll = "$root\native\AppleMusicTheme.PlasterLight.dll"; $good = (Get-FileHash $dll).Hash
[IO.File]::WriteAllText("$root\gallery.js", 'broken'); $b = [IO.File]::ReadAllBytes($dll); $b[1000] = $b[1000] -bxor 1; [IO.File]::WriteAllBytes($dll, $b); Remove-Item "$root\plaster\bar.png"
[IO.File]::WriteAllText("$root\old-part.js", 'x'); Add-Content "$root\files.txt" 'old-part.js'; Set-Content "$root\version.txt" '0.9.0'; [IO.File]::WriteAllText("$root\spotify\mine.txt", 'somebody put this here')
$held = [T.Lib]::LoadLibraryEx($dll, [IntPtr]::Zero, 1); Check 'part is held' ($held -ne [IntPtr]::Zero)
Run $Setup '--quiet','--music','--spotify'
Check "ends well ($last ms)" ($code -eq 0)
Check 'all repaired' ((Get-Item "$root\gallery.js").Length -gt 60000 -and (Get-FileHash $dll).Hash -eq $good -and (Test-Path "$root\plaster\bar.png") -and (Get-Content "$root\version.txt") -eq '1.0.0')
Check 'old part gone, foreign file stays' (!(Test-Path "$root\old-part.js") -and (Test-Path "$root\spotify\mine.txt"))
Check 'both on again' (!(Test-Path "$root\native\off") -and !(Test-Path "$root\spotify\off"))
[void][T.Lib]::FreeLibrary($held); $held = [T.Lib]::LoadLibraryEx($dll, [IntPtr]::Zero, 1)

'4 remove, from the copy inside the folder itself'
Run $panel '--quiet','--remove'
Check "ends well ($last ms)" ($code -eq 0)
$left = @(Get-ChildItem $Folder -Recurse -File | ForEach-Object { $_.FullName.Substring($Folder.Length+1) })
Check "only the foreign file is left: $left" ($left.Count -eq 1 -and $left[0] -like '*mine.txt')
Check 'not listed in Windows any more' (!(Test-Path $key))
Check 'helper ended' (Quiet)
[void][T.Lib]::FreeLibrary($held); Remove-Item "$root\spotify\mine.txt"

'5 only Apple Music, then removed with the downloaded file'
Run $Setup '--quiet','--music'
Check 'Spotify off, Apple Music on' ($code -eq 0 -and (Test-Path "$root\spotify\off") -and !(Test-Path "$root\native\off"))
Check 'helper answers' (Answers)
Run $Setup '--quiet','--remove'
Check 'nothing is left' ($code -eq 0 -and @(Get-ChildItem $Folder -Recurse -File).Count -eq 0 -and !(Test-Path $root) -and !(Test-Path $menu))
Check 'nothing is left in the temporary folder' (@(Get-ChildItem ([IO.Path]::GetTempPath()) -Filter 'plaster-*.old').Count -eq 0)
Check 'helper ended' (Quiet)
Remove-Item -LiteralPath $Folder -Recurse; Remove-Item "$Folder.err"
Remove-Item "HKCU:\Software\Plaster Test.$Port" -Recurse -ErrorAction SilentlyContinue
"$(if ($bad) { "$bad BAD" } else { 'all good' }) in $([Math]::Round($watch.Elapsed.TotalSeconds,1)) s"
exit $bad
