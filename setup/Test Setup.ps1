# Installs, changes, repairs, updates and removes in folders of its own and on ports of its own. New versions
# come from a pretended GitHub inside this script. The two music apps, the real GitHub, and a Plaster that
# is really installed, are left alone. The parts don't need each other, so all of them run at the same time.
param([string]$Setup = (Join-Path (Split-Path -Parent $PSScriptRoot) 'PlasterSetup.exe'), [string]$Folder = (Join-Path ([IO.Path]::GetTempPath()) ('plaster-test-' + [guid]::NewGuid().ToString('N'))), [int]$Port = 4199,
    [ValidateSet('', 'install', 'look', 'update', 'wait', 'trouble')][string]$Part = '')
$ErrorActionPreference = 'Stop'; $bad = 0; $Setup = (Resolve-Path -LiteralPath $Setup).Path; $watch = [Diagnostics.Stopwatch]::StartNew()
if (!$Part) {
    $runs = foreach ($name in 'install', 'look', 'update', 'wait', 'trouble') {
        $p = Start-Process powershell -NoNewWindow -PassThru -RedirectStandardOutput "$Folder-$name.txt" -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"", '-Setup', "`"$Setup`"", '-Folder', "`"$Folder-$name`"", '-Port', $Port, '-Part', $name
        $Port--; $null = $p.Handle; [pscustomobject]@{ Run = $p; Says = "$Folder-$name.txt" }
    }
    foreach ($one in $runs) { $one.Run.WaitForExit(); Get-Content -LiteralPath $one.Says -Encoding Default; $bad += [Math]::Abs($one.Run.ExitCode)
        if ($env:GITHUB_ACTIONS -and $one.Run.ExitCode) { "::error::ended with $($one.Run.ExitCode), last lines: $(@(Get-Content -LiteralPath $one.Says -Encoding Default | Select-Object -Last 6) -join ' / ')" }; Remove-Item -LiteralPath $one.Says }
    "$(if ($bad) { "$bad BAD" } else { 'all good' }) in $([Math]::Round($watch.Elapsed.TotalSeconds, 1)) s"
    exit $bad
}
if (Test-Path -LiteralPath $Folder) { throw "$Folder is not empty" }
New-Item -ItemType Directory $Folder, "$Folder\Temp" | Out-Null; $usual = $env:TEMP
$env:PLASTER_TEST = $Folder; $env:APPLE_MUSIC_STUDIO_PORT = "$Port"; $env:STUDIO_APPS = 'none'; $env:PLASTER_APPS = 'music=1.1795.15105.0;spotify=1.2.3'; $env:TEMP = $env:TMP = "$Folder\Temp"
$root = Join-Path $Folder 'Local\Programs\Plaster'; $menu = Join-Path $Folder 'Menu\Plaster'; $panel = Join-Path $root 'Plaster.exe'; $key = "HKCU:\Software\Plaster Test.$Port\Uninstall\Plaster"
$version = (Get-Item -LiteralPath $Setup).VersionInfo.FileVersion -replace '\.0$'
function Check([string]$what, $ok) { if ($ok) { "ok    $what" } else { $script:bad++; "BAD   $what"; if ($env:GITHUB_ACTIONS) { "::error::$Part, $([Math]::Round($watch.Elapsed.TotalSeconds, 1)) s: $what | code $code, $last ms | $("$said".Trim())" }; if ($said) { "      $($said.Trim())" } } }
function Run([string]$exe, [string[]]$with) { $from = $watch.ElapsedMilliseconds; $p = Start-Process -FilePath $exe -ArgumentList $with -PassThru -RedirectStandardError "$Folder\Temp\said.txt"; $null = $p.Handle; if (!$p.WaitForExit(30000)) { throw 'takes too long' }; $script:last = $watch.ElapsedMilliseconds-$from; $script:said = Get-Content "$Folder\Temp\said.txt" -Raw; $script:code = $p.ExitCode }
function Answers { for ($i = 0; $i -lt 40; $i++) { try { return (Invoke-WebRequest "http://127.0.0.1:$Port/gallery.html" -UseBasicParsing -TimeoutSec 1).StatusCode -eq 200 } catch { Start-Sleep -Milliseconds 50 } }; $false }
function Quiet { for ($i = 0; $i -lt 20; $i++) { $c = New-Object Net.Sockets.TcpClient; try { $c.Connect('127.0.0.1', $Port); Start-Sleep -Milliseconds 100 } catch { return $true } finally { $c.Close() } }; $false }
# While an update goes in, a file can be missing for an instant. Then the answer is: not yet.
function Until([double]$seconds, [scriptblock]$ok) { $to = $watch.ElapsedMilliseconds+$seconds*1000; while (!$(try { & $ok } catch { $false })) { if ($watch.ElapsedMilliseconds -gt $to) { return $false }; Start-Sleep -Milliseconds 100 }; $true }
function Link([string]$name) { if (Test-Path -LiteralPath (Join-Path $menu "$name.lnk")) { $l = (New-Object -ComObject Shell.Application).NameSpace($menu).ParseName("$name.lnk").GetLink; "$($l.Path)|$($l.Arguments)" } }
function Helper([string[]]$with) { if ($with) { Start-Process "$root\Studio Helper.exe" $with } else { Start-Process "$root\Studio Helper.exe" } }
function Stop-Helper { Start-Process "$root\Studio Helper.exe" '--stop' -Wait; [void](Quiet) }
# The compiler gets the usual folder for temporary files: it cannot write to every name that a person may have.
function Compile([hashtable]$what) { $own = $env:TEMP; $env:TEMP = $env:TMP = $usual; try { Add-Type @what } finally { $env:TEMP = $env:TMP = $own } }

# A GitHub with one release. It writes down what it is asked for.
Compile @{ TypeDefinition = @'
using System; using System.Collections.Generic; using System.IO; using System.Net; using System.Net.Sockets; using System.Text; using System.Threading;
public static class PretendedGitHub
{
    public static string Answer = "", Asked = ""; public static byte[] Setup; public static int Status = 200, Missing;
    // Looks into a file, as a virus scanner does, until the setup has come so far that another file is there or gone, and a little longer.
    public static void Look(string file, string sign, bool there)
    {
        var look = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.Read);
        var other = new Thread(() => { for (int i = 0; i < 2000 && File.Exists(sign) != there; i++) Thread.Sleep(10); Thread.Sleep(600); look.Close(); }); other.IsBackground = true; other.Start();
    }
    public static int Open()
    {
        var door = new TcpListener(IPAddress.Loopback, 0); door.Start();
        new Thread(() => { while (true) { var one = door.AcceptTcpClient(); ThreadPool.QueueUserWorkItem(x => { try { Talk(one); } catch (IOException) { } }); } }) { IsBackground = true }.Start();
        return ((IPEndPoint)door.LocalEndpoint).Port;
    }
    static void Talk(TcpClient one)
    {
        using (one) using (var line = one.GetStream())
        {
            var head = new StringBuilder(); int b; while (!head.ToString().EndsWith("\r\n\r\n") && (b = line.ReadByte()) >= 0) head.Append((char)b);
            bool file = head.ToString().StartsWith("GET /PlasterSetup.exe "); Asked += file ? "f" : "a";
            byte[] body = file ? Setup : Encoding.UTF8.GetBytes(Answer), top = Encoding.ASCII.GetBytes("HTTP/1.1 "+Status+" x\r\nContent-Length: "+body.Length+"\r\nConnection: close\r\n\r\n");
            line.Write(top, 0, top.Length); line.Write(body, 0, body.Length-(file ? Missing : 0));
        }
    }
}
'@ }
$github = "http://127.0.0.1:$([PretendedGitHub]::Open())"; $env:PLASTER_RELEASES = "$github/latest"
[PretendedGitHub]::Setup = [IO.File]::ReadAllBytes($Setup); $sum = (Get-FileHash -LiteralPath $Setup).Hash.ToLower()
function Offer([string]$new, [string]$with = "sha256:$sum", [string]$at = "$github/PlasterSetup.exe") {
    [PretendedGitHub]::Asked = ''; [PretendedGitHub]::Status = 200; [PretendedGitHub]::Missing = 0
    [PretendedGitHub]::Answer = ConvertTo-Json -Depth 4 @{ tag_name = "v$new"; assets = @(@{ name = 'other.txt'; size = 3 }, @{ name = 'PlasterSetup.exe'; size = [PretendedGitHub]::Setup.Length; digest = $with; browser_download_url = $at }) }
}
Offer $version

$here = "$root\version.txt"; $new = "$root\update\PlasterSetup.exe"; $noted = "$root\update\last.txt"; $tried = "$root\update\tried.txt"
function Old { Set-Content $here '1.0.5'; [IO.File]::WriteAllText("$root\gallery.js", 'old'); Remove-Item $noted, $new, $tried -ErrorAction SilentlyContinue }
function Updated { (Get-Content $here) -eq $version -and (Get-Item "$root\gallery.js").Length -gt 60000 }
if ($Part -ne 'install') { Run $Setup '--quiet','--music','--spotify'; Stop-Helper }

if ($Part -eq 'install') {
    '1 fresh, both apps, with Windows'
    Run $Setup '--quiet','--music','--spotify','--always'
    Check "ends well ($last ms)" ($code -eq 0)
    $list = Get-Content (Join-Path $root 'files.txt'); $there = @(Get-ChildItem $root -Recurse -File | ForEach-Object { $_.FullName.Substring($root.Length+1) })
    Check "all $($list.Count) files are there" (@($list | Where-Object { $there -notcontains $_ }).Count -eq 0)
    Check 'no font without a licence' (@($list -match 'Pillar|StudioNarrow').Count -eq 0)
    Check 'nothing half written' (@($there -match '\.new$').Count -eq 0)
    Check 'both switched on' (!(Test-Path "$root\native\off") -and !(Test-Path "$root\spotify\off"))
    Check 'helper answers' (Answers)
    $page = "http://127.0.0.1:$Port/"; $parts = @([regex]::Matches((Invoke-WebRequest "${page}gallery.html" -UseBasicParsing).Content, '(?:src|href)="([\w./-]+\.(?:js|css))"') | ForEach-Object { $_.Groups[1].Value })
    Check "all $($parts.Count) parts of the player's page are handed out" ($parts.Count -gt 5 -and !($parts | Where-Object { try { (Invoke-WebRequest "$page$_" -UseBasicParsing).StatusCode -ne 200 } catch { $true } }))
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
    Compile @{ Name = 'Lib'; Namespace = 'T'; MemberDefinition = '[DllImport("kernel32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr LoadLibraryEx(string p, IntPtr r, uint f); [DllImport("kernel32.dll")] public static extern bool FreeLibrary(IntPtr l);' }
    $dll = "$root\native\AppleMusicTheme.PlasterLight.dll"; $good = (Get-FileHash $dll).Hash
    [IO.File]::WriteAllText("$root\gallery.js", 'broken'); $b = [IO.File]::ReadAllBytes($dll); $b[1000] = $b[1000] -bxor 1; [IO.File]::WriteAllBytes($dll, $b); Remove-Item "$root\plaster\bar.png"
    [IO.File]::WriteAllText("$root\old-part.js", 'x'); Add-Content "$root\files.txt" 'old-part.js'; Set-Content "$root\version.txt" '0.9.0'; [IO.File]::WriteAllText("$root\spotify\mine.txt", 'somebody put this here')
    $held = [T.Lib]::LoadLibraryEx($dll, [IntPtr]::Zero, 1); Check 'part is held' ($held -ne [IntPtr]::Zero)
    Run $Setup '--quiet','--music','--spotify'
    Check "ends well ($last ms)" ($code -eq 0)
    Check 'all repaired' ((Get-Item "$root\gallery.js").Length -gt 60000 -and (Get-FileHash $dll).Hash -eq $good -and (Test-Path "$root\plaster\bar.png") -and (Get-Content "$root\version.txt") -eq $version)
    Check 'old part gone, foreign file stays' (!(Test-Path "$root\old-part.js") -and (Test-Path "$root\spotify\mine.txt"))
    Check 'both on again' (!(Test-Path "$root\native\off") -and !(Test-Path "$root\spotify\off"))
    [void][T.Lib]::FreeLibrary($held); $held = [T.Lib]::LoadLibraryEx($dll, [IntPtr]::Zero, 1)

    '4 remove, from the copy inside the folder itself'
    Run $panel '--quiet','--remove'
    Check "ends well ($last ms)" ($code -eq 0)
    $left = @(Get-ChildItem $Folder -Recurse -File | Where-Object { $_.FullName -notlike "$Folder\Temp\*" } | ForEach-Object { $_.FullName.Substring($Folder.Length+1) })
    Check "only the foreign file is left: $left" ($left.Count -eq 1 -and $left[0] -like '*mine.txt')
    Check 'not listed in Windows any more' (!(Test-Path $key))
    Check 'helper ended' (Quiet)
    [void][T.Lib]::FreeLibrary($held); Remove-Item "$root\spotify\mine.txt"

    '5 only Apple Music, then removed with the downloaded file'
    Run $Setup '--quiet','--music'
    Check 'Spotify off, Apple Music on' ($code -eq 0 -and (Test-Path "$root\spotify\off") -and !(Test-Path "$root\native\off"))
    Check 'helper answers' (Answers)
    Run $Setup '--quiet','--remove'
    Check 'nothing is left' ($code -eq 0 -and @(Get-ChildItem $Folder -Recurse -File | Where-Object { $_.Name -ne 'said.txt' }).Count -eq 0 -and !(Test-Path $root) -and !(Test-Path $menu))
    Check 'nothing is left in the temporary folder' (@(Get-ChildItem ([IO.Path]::GetTempPath()) -Filter 'plaster-*.old').Count -eq 0)
    Check 'helper ended' (Quiet)
}
if ($Part -eq 'look') {
    '6 looking for a newer version'
    function Look([string]$what, [int]$expected, [string]$asked) {
        Run $panel '--check'; $left = @(Get-ChildItem "$root\update" -File | Where-Object { $_.Name -notmatch '^(last|tried)\.txt$' }).Count; $got = [PretendedGitHub]::Asked
        Check $what ($code -eq $expected -and $got -eq $asked -and $left -eq [int]($expected -eq 10)); [PretendedGitHub]::Asked = ''; Remove-Item $new, $noted, $tried -ErrorAction SilentlyContinue
    }
    Run $panel '--check'; Check 'nothing newer: only asked, and written down when' ($code -eq 0 -and [PretendedGitHub]::Asked -eq 'a' -and (Test-Path $noted) -and !(Test-Path $new))
    Set-Content $here '1.0.5'
    Offer $version; Run $panel '--check'
    Check 'a newer one is brought whole' ($code -eq 10 -and (Get-FileHash $new).Hash -eq $sum -and @(Get-ChildItem "$root\update" -Filter *.part).Count -eq 0)
    Run $panel '--check'; Check 'and not a second time' ($code -eq 10 -and [PretendedGitHub]::Asked -eq 'afa')
    Offer $version; $env:PLASTER_METERED = '1'; Run $panel '--check'; Check 'it still lies ready with a data limit' ($code -eq 10 -and [PretendedGitHub]::Asked -eq 'a'); $env:PLASTER_METERED = $null
    Offer '1.0.4'; Look 'withdrawn before it went in: thrown away' 0 'a'
    Offer $version; [IO.File]::WriteAllText($new, 'the one before'); Run $panel '--check'; Check 'a newer one takes its place' ($code -eq 10 -and (Get-FileHash $new).Hash -eq $sum -and [PretendedGitHub]::Asked -eq 'af'); Remove-Item $new
    Offer $version ('sha256:' + '0'*64); Look 'another checksum: thrown away' 1 'af'
    Offer $version ''; Look 'no checksum: not brought at all' 1 'a'
    Offer $version; [PretendedGitHub]::Missing = 5000; Look 'cut off: thrown away' 1 'af'
    Offer '99.0.0'; Look 'a setup of another version: thrown away' 1 'af'
    Offer $version -at 'http://example.com/PlasterSetup.exe'; Look 'an address without https: not used' 1 'a'
    Offer $version; [PretendedGitHub]::Status = 403; Look 'GitHub refuses: nothing happens' 1 'a'
    Offer $version; [PretendedGitHub]::Answer = '<html>please sign in</html>'; Look 'some other page answers: nothing happens' 1 'a'
    Offer $version; $env:PLASTER_METERED = '1'; Look 'a connection with a data limit: it waits' 0 'a'; $env:PLASTER_METERED = $null
    Offer $version; Set-Content $tried $version, $version, $version; Look 'did not go in three times: left out' 0 'a'
}
if ($Part -eq 'update') {
    '7 the helper updates by itself'
    Old; Offer $version; $env:PLASTER_ASK_AFTER = '0'; Remove-Item "$menu\Spotify with Plaster.lnk"
    Helper; Check 'asks, brings it and puts it in' (Until 30 { Updated }); Check 'the new helper answers' (Answers)
    Check 'the used setup is thrown away' (Until 10 { !(Test-Path $new) -and !(Test-Path $tried) })
    Check 'choices and shortcuts stay as they were left' (!(Test-Path "$root\native\off") -and !(Test-Path "$root\spotify\off") -and !(Test-Path "$root\update\off") -and !(Link 'Spotify with Plaster') -and (Link 'Plaster') -and !(Test-Path "$Folder\Startup\Plaster theme.lnk"))
    Check 'Windows lists the new version' ((Get-ItemProperty $key).DisplayVersion -eq $version)
    Stop-Helper; Old; [IO.File]::WriteAllText("$root\update\off", ''); Offer $version; Helper; Start-Sleep -Milliseconds 2500
    Check 'switched off: asks nobody' ([PretendedGitHub]::Asked -eq ''); Remove-Item "$root\update\off"
    Check 'switched on again: asks, without a new start' (Until 20 { Updated }); Stop-Helper
    Old; Copy-Item -LiteralPath $Setup $new; Helper '--spotify'; [void](Until 20 { Updated })
    $order = (Get-CimInstance Win32_Process -Filter "Name='Studio Helper.exe'" | Where-Object { $_.ExecutablePath -eq "$root\Studio Helper.exe" }).CommandLine
    Check 'one that lies ready goes in first, then comes what was asked for' ((Updated) -and $order -match '--spotify --since \d+$'); [void](Until 10 { !(Test-Path $new) }); Stop-Helper
}
if ($Part -eq 'wait') {
    '8 while an app wears the look'
    $fake = "$Folder\Fake\Spotify.exe"; New-Item -ItemType Directory (Split-Path $fake) | Out-Null
    $made = Join-Path $usual "$([guid]::NewGuid().ToString('N')).exe"; Compile @{ OutputAssembly = $made; OutputType = 'WindowsApplication'; TypeDefinition = 'static class App { static void Main() { System.Threading.Thread.Sleep(60000); } }' }; Move-Item -LiteralPath $made $fake
    $env:PLASTER_ASK_AFTER = '0'; $env:STUDIO_APPS = 'spotify'; $env:STUDIO_APPS_IN = Split-Path $fake; $app = Start-Process $fake '--remote-debugging-port=9' -PassThru
    Old; Copy-Item -LiteralPath $Setup $new; Offer '1.0.4'; Helper; Check 'one that lies ready is withdrawn: thrown away' ((Until 20 { !(Test-Path $new) }) -and (Get-Content $here) -eq '1.0.5'); Stop-Helper
    Old; Offer $version; Helper; Check 'it is brought' (Until 20 { Test-Path $noted }); Start-Sleep -Seconds 7
    Check 'and waits' ((Get-Content $here) -eq '1.0.5' -and (Test-Path $new)); $app.Kill()
    Check 'and goes in once the app is closed' (Until 20 { Updated }); Stop-Helper; $env:STUDIO_APPS = 'none'; $env:STUDIO_APPS_IN = $null
}
if ($Part -eq 'trouble') {
    '9 something is in the way'
    function Sums { Get-ChildItem $root -Recurse -File | Where-Object { $_.FullName -notmatch '\.log$|\\update\\' } | Sort-Object FullName | ForEach-Object { $_.FullName + (Get-FileHash -LiteralPath $_.FullName).Hash } }
    Old; Add-Content "$root\files.txt" 'old-part.js'; [IO.File]::WriteAllText("$root\old-part.js", 'x'); [IO.File]::WriteAllText("$root\spotify\theme.css", 'old'); $env:PLASTER_ASK_AFTER = '999'; Helper; [void](Answers); $before = Sums
    $lock = [IO.File]::Open("$root\spotify\theme.css", 'Open', 'Read', 'Read'); Run $Setup '--quiet','--update'; $lock.Close()
    Check "one file cannot change its place: all stay the old ones ($last ms)" ($code -eq 1 -and !(Compare-Object $before (Sums)))
    Check 'and the helper is back' (Answers); Check 'the log says why' ((Get-Content "$root\native\studio-helper.log") -match "version $([regex]::Escape($version)) did not go in")
    Run $Setup '--quiet','--update'; Check 'the next try works' ($code -eq 0 -and (Updated) -and !(Test-Path "$root\old-part.js") -and (Get-Item "$root\spotify\theme.css").Length -gt 1000)

    '10 an old setup is opened again, and a virus scanner looks at the shortcut'
    Set-Content $here '99.0.0'; [IO.File]::WriteAllText("$root\gallery.js", 'newer')
    [PretendedGitHub]::Look("$menu\Plaster.lnk", "$root\native\off", $true); Run $Setup '--quiet','--spotify','--no-updates'
    Check 'it changes the choice, and nothing goes back' ($code -eq 0 -and (Test-Path "$root\native\off") -and (Test-Path "$root\update\off") -and [IO.File]::ReadAllText("$root\gallery.js") -eq 'newer' -and (Get-ItemProperty $key).DisplayVersion -eq '99.0.0')
    [PretendedGitHub]::Look("$menu\Plaster.lnk", $here, $false)
}

if ($Part -ne 'install') { Run $Setup '--quiet','--remove'; Check 'removed, and nothing is left' ($code -eq 0 -and !(Test-Path $root) -and !(Test-Path $menu)) }
[void](Until 5 { @(Get-Process Spotify, 'Studio Helper', Plaster, PlasterSetup -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$Folder*" }).Count -eq 0 })
Remove-Item -LiteralPath $Folder -Recurse; Remove-Item "HKCU:\Software\Plaster Test.$Port" -Recurse -ErrorAction SilentlyContinue
"      $Part took $([Math]::Round($watch.Elapsed.TotalSeconds, 1)) s"; ''
exit $bad
