# Uses the window without a mouse or a keyboard, off the screen, so that nobody is disturbed.
#   pwsh tools/window.ps1 start TRIAL     fills TRIAL with tools/seed.mjs, starts a fake model and the window
#   pwsh tools/window.ps1 empty TRIAL     the same with an empty home, as after the first start
#   pwsh tools/window.ps1 again TRIAL     opens the window once more on what is there
#   pwsh tools/window.ps1 do TRIAL "press 100 200" "type hello" "key Enter" "look one"
#   pwsh tools/window.ps1 stop TRIAL
# Places are in the pixels of a picture made with "look", which is 1280 wide by default. Actions:
#   look NAME      saves TRIAL/NAME.png        shot NAME      the same with every pixel of the screen
#   press X Y      right X Y      double X Y   hover X Y      drag X Y X2 Y2      wheel X Y NOTCHES (minus is down, 0.1 is a touchpad)
#   hold X Y       move X Y       letgo X Y    the parts of a long press      down KEY      up KEY      the same with a key
#   type TEXT      key NAME, such as Enter, Escape, Tab, Down, ctrl+k, ctrl+Enter, shift+Left
#   close          the close button, which may only hide the window      clock     a click on the icon next to the clock
#   ask            opens the bar over other programs, and what follows happens in it. Its window underneath is Bloody's own.
#   main           goes back to the window
#   seen           says whether the window is there
#   size W H       wait MILLISECONDS           drop PATH      drops a file on the window
param([Parameter(Mandatory)][string]$Verb, [Parameter(Mandatory)][string]$Trial, [Parameter(ValueFromRemainingArguments)][string[]]$Actions)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type @'
using System; using System.Runtime.InteropServices;
[ComImport, Guid("56FDF342-FD6D-11d0-958A-006097C9A090"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface ITaskbar { void Start(); void Add(IntPtr h); void Delete(IntPtr h); }
public static class W {
 // Without a button in the taskbar nobody takes the window of a trial for their own.
 public static void OffTaskbar(IntPtr h) { var t = (ITaskbar)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("56FDF344-FD6D-11d0-958A-006097C9A090"))); t.Start(); t.Delete(h); }
 [StructLayout(LayoutKind.Sequential)] public struct R { public int L,T,Rr,B; }
 [DllImport("user32.dll")] public static extern bool PostMessageW(IntPtr h, uint m, IntPtr w, IntPtr l);
 [DllImport("user32.dll")] public static extern IntPtr SendMessageW(IntPtr h, uint m, IntPtr w, IntPtr l);
 [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint f);
 [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out R r);
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
 [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int hh, uint f);
 [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern bool SetPropW(IntPtr h, string name, IntPtr v);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindowExW(IntPtr p, IntPtr a, string c, IntPtr t);
 public static IntPtr Other(IntPtr h) { var x=IntPtr.Zero; uint own=GetWindowThreadProcessId(h,IntPtr.Zero);
  while ((x=FindWindowExW(IntPtr.Zero,x,"BloodUiWindowClass",IntPtr.Zero))!=IntPtr.Zero) if (x!=h && GetWindowThreadProcessId(x,IntPtr.Zero)==own) return x; return x; }
 [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint a, uint b, bool on);
 [DllImport("user32.dll")] public static extern bool SetKeyboardState(byte[] s);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, IntPtr p);
 [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
 [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr h);
 [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr v);
 [DllImport("kernel32.dll")] public static extern IntPtr GlobalAlloc(uint f, UIntPtr n);
 [DllImport("kernel32.dll")] public static extern IntPtr GlobalLock(IntPtr m);
 [DllImport("kernel32.dll")] public static extern bool GlobalUnlock(IntPtr m);
 public static void Drop(IntPtr h, string path) {
  var name=System.Text.Encoding.Unicode.GetBytes(path+"\0\0"); var m=GlobalAlloc(0x42,(UIntPtr)(20+name.Length)); var p=GlobalLock(m);
  Marshal.WriteInt32(p,0,20); Marshal.WriteInt32(p,16,1); Marshal.Copy(name,0,IntPtr.Add(p,20),name.Length); GlobalUnlock(m); PostMessageW(h,0x233,m,IntPtr.Zero); }
 public static void Held(IntPtr h, int[] held, uint m, IntPtr w, IntPtr l) {
  uint a=GetCurrentThreadId(), b=GetWindowThreadProcessId(h,IntPtr.Zero); AttachThreadInput(a,b,true);
  var s=new byte[256]; foreach (var k in held) s[k]=0x80; SetKeyboardState(s);
  SendMessageW(h,m,w,l); SetKeyboardState(new byte[256]); AttachThreadInput(a,b,false); }
}
'@
[void][W]::SetProcessDpiAwarenessContext([IntPtr](-4))
$repo = Split-Path $PSScriptRoot
$Trial = [IO.Path]::GetFullPath($Trial, $PWD.Path)
$note = Join-Path $Trial 'run.json'

if ($Verb -in 'start', 'empty', 'again' -and (Test-Path $note)) {
  # Only what this folder started before, and only if the number still belongs to it.
  $old = Get-Content $note | ConvertFrom-Json
  Get-Process -Id $old.app -ErrorAction Ignore | Where-Object Name -eq 'bloody-desktop' | Stop-Process
  Get-Process -Id $old.model -ErrorAction Ignore | Where-Object Name -eq 'node' | Stop-Process
  Remove-Item $note
}
if ($Verb -in 'start', 'empty', 'again') {
  [void](New-Item -ItemType Directory -Force $Trial)
  $port = Get-Random -Minimum 20000 -Maximum 40000
  $bhome = Join-Path $Trial 'home'
  if ($Verb -ne 'again') { [void](node "$repo/tools/seed.mjs" $Trial $port) }
  else {
    # The fake model listens somewhere else each time.
    $file = Join-Path $bhome 'config.json'; $config = Get-Content $file | ConvertFrom-Json -AsHashtable
    $config.base_url = "http://127.0.0.1:$port/v1"; $config | ConvertTo-Json -Depth 9 | Set-Content $file
  }
  if ($Verb -eq 'empty') { $bhome = Join-Path $Trial 'empty'; if (Test-Path $bhome) { Remove-Item -Recurse -Force $bhome }; [void](New-Item -ItemType Directory $bhome) }
  $model = Start-Process node -ArgumentList "`"$repo/tools/fake-model.mjs`"", $port -PassThru -WindowStyle Hidden
  # The real programs of the makers have the plans of a person.
  node "$repo/tools/fake-maker.mjs" install (Join-Path $Trial 'makers')
  $env:PATH = "$(Join-Path $Trial 'makers');$env:PATH"
  $env:BLOODY_HOME = $bhome
  # A trial leaves nothing in the Credential Manager.
  $env:BLOODY_KEYS = 'file'
  # What is read out goes its whole way, only without a sound.
  $env:BLOODY_ALOUD = 'hush'
  $env:BLOODY_BROWSER_WINDOW = 'none'
  # What the window saves must not end up among the files of a person.
  $env:USERPROFILE = $Trial
  # Codex finds the home of the person without that, so both get an empty one.
  $env:CODEX_HOME = $env:CLAUDE_CONFIG_DIR = (New-Item -ItemType Directory -Force (Join-Path $Trial 'nobody')).FullName
  # curl gets no further than this computer, so that a trial fetches nothing real. TRIAL_WEB lets it out.
  if (!$env:TRIAL_WEB) { $env:https_proxy = 'http://127.0.0.1:9'; $env:NO_PROXY = '127.0.0.1,localhost' }
  # Another program of the person, such as Hex, is not there for a trial.
  $env:APPDATA = Join-Path $Trial 'AppData/Roaming'
  [void](New-Item -ItemType Directory -Force $env:APPDATA)
  # Edge does not start for a bot without this folder.
  [void](New-Item -ItemType Directory -Force (Join-Path $Trial 'AppData/Local'))
  foreach ($k in 'OPENCODE_API_KEY','OPENAI_API_KEY','ANTHROPIC_API_KEY','GEMINI_API_KEY','OPENROUTER_API_KEY') { Remove-Item "Env:$k" -ErrorAction Ignore }
  $p = Start-Process "$repo/dist/bloody-desktop.exe" -ArgumentList "`"$(Join-Path $Trial 'bloody')`"" -PassThru -RedirectStandardError "$Trial/window.err"
  foreach ($i in 1..100) { Start-Sleep -m 50; $p.Refresh(); if ($p.MainWindowHandle -ne 0 -or $p.HasExited) { break } }
  if ($p.MainWindowHandle -eq 0) { $model.Kill(); "no window, exit code $($p.ExitCode)"; Get-Content "$Trial/window.err"; exit 1 }
  [void][W]::SetWindowPos($p.MainWindowHandle, 0, -6000, 100, 0, 0, 0x15)
  Start-Sleep -m 300; [W]::OffTaskbar($p.MainWindowHandle)
  @{ window = [long]$p.MainWindowHandle; app = $p.Id; model = $model.Id; port = $port } | ConvertTo-Json | Set-Content $note
  Start-Sleep -m 900
  "started, model at http://127.0.0.1:$port/v1"
}
if (!(Test-Path $note)) { "nothing runs in $Trial"; exit 1 }
$run = Get-Content $note | ConvertFrom-Json
$h = [IntPtr]$run.window
$app = Get-Process -Id $run.app -ErrorAction Ignore

if ($Verb -eq 'stop') {
  # Closing may only hide the window, so this says first that it is meant.
  if ($app) { [void][W]::SetPropW($h, 'BloodyStay', 0); [void][W]::PostMessageW($h, 0x10, 0, 0); if (!$app.WaitForExit(6000)) { 'did not close by itself'; $app.Kill() } else { "closed" } }
  Stop-Process -Id $run.model -ErrorAction Ignore; Remove-Item $note; Get-Content "$Trial/window.err"; exit
}
if (!$app) { "the window is gone"; Get-Content "$Trial/window.err"; exit 1 }

$k = [W]::GetDpiForWindow($h) / 96.0
function At($x, $y) { [IntPtr]([int]([double]$x * $k) -bor ([int]([double]$y * $k) -shl 16)) }
function Mouse($m, $w, $x, $y) { [void][W]::PostMessageW($h, $m, $w, (At $x $y)); Start-Sleep -m 50 }
function Save-Picture($path, $scale) {
  $r = New-Object W+R; [void][W]::GetClientRect($h, [ref]$r); $b = [Drawing.Bitmap]::new($r.Rr, $r.B)
  $g = [Drawing.Graphics]::FromImage($b); $dc = $g.GetHdc(); [void][W]::PrintWindow($h, $dc, 3); $g.ReleaseHdc($dc); $g.Dispose()
  if ($scale -ne 1) { $s = [Drawing.Bitmap]::new([int]($r.Rr * $scale), [int]($r.B * $scale)); $g = [Drawing.Graphics]::FromImage($s); $g.InterpolationMode = 'HighQualityBicubic'; $g.DrawImage($b, 0, 0, $s.Width, $s.Height); $g.Dispose(); $b.Dispose(); $b = $s }
  $b.Save($path); "$path $($b.Width)x$($b.Height)"; $b.Dispose()
}
$codes = @{ Enter = 0x0D; Escape = 0x1B; Tab = 0x09; Back = 0x08; Delete = 0x2E; Up = 0x26; Down = 0x28; Left = 0x25; Right = 0x27; Home = 0x24; F10 = 0x79; End = 0x23; Space = 0x20; PageUp = 0x21; PageDown = 0x22; ',' = 0xBC }
foreach ($action in $Actions) {
  $name, $rest = $action -split ' ', 2; $a = @("$rest" -split ' ')
  switch ($name) {
    'look' { Save-Picture "$Trial/$rest.png" (1 / $k) }
    'shot' { Save-Picture "$Trial/$rest.png" 1 }
    'close' { [void][W]::PostMessageW($h, 0x10, 0, 0); Start-Sleep -m 700; $app.Refresh() }
    'clock' { [void][W]::PostMessageW($h, 0x8042, 1, 0x202); Start-Sleep -m 700 }
    'ask' {
      # Only the keys count from outside, so this sends what they would, and says that the bar has to stay off the screen.
      [void][W]::SetPropW([IntPtr]$run.window, 'BloodyAway', 1); [void][W]::SendMessageW([IntPtr]$run.window, 0x312, [IntPtr]1, [IntPtr]0x200001)
      [void][W]::SetPropW([IntPtr]$run.window, 'BloodyBehind', [IntPtr]$run.window)
      foreach ($i in 1..40) { Start-Sleep -m 50; $h = [W]::Other([IntPtr]$run.window); if ($h -ne 0 -and [W]::IsWindowVisible($h)) { break } }
      if ($h -eq 0) { $h = [IntPtr]$run.window; 'no bar' } else { $r = New-Object W+R; [void][W]::GetWindowRect($h, [ref]$r); "the bar is at $($r.L) $($r.T), $($r.Rr - $r.L)x$($r.B - $r.T)" }; Start-Sleep -m 400 }
    'main' { $h = [IntPtr]$run.window }
    'seen' { if ([W]::IsWindowVisible($h)) { 'the window is there' } else { 'the window is hidden' } }
    'wait' { Start-Sleep -m ([int]$rest) }
    'hover' { Mouse 0x200 0 @a; Start-Sleep -m 150 }
    'press' { Mouse 0x200 0 @a; Mouse 0x201 1 @a; Mouse 0x202 0 @a; Start-Sleep -m 150 }
    'hold' { Mouse 0x200 0 @a; Mouse 0x201 1 @a }
    'move' { Mouse 0x200 1 @a }
    'letgo' { Mouse 0x202 0 @a; Start-Sleep -m 150 }
    'down' { [W]::Held($h, [int[]]@(), 0x100, [IntPtr]$codes[$rest], [IntPtr]1); if ($rest -ne 'Space') { [void][W]::PostMessageW($h, 0x102, [IntPtr]$codes[$rest], 1) }; Start-Sleep -m 60 }
    'up' { [W]::Held($h, [int[]]@(), 0x101, [IntPtr]$codes[$rest], [IntPtr]0xC0000001L); Start-Sleep -m 100 }
    'double' { Mouse 0x200 0 @a; Mouse 0x201 1 @a; Mouse 0x202 0 @a; Mouse 0x203 1 @a; Mouse 0x202 0 @a; Start-Sleep -m 150 }
    'right' { Mouse 0x200 0 @a; Mouse 0x204 2 @a; Mouse 0x205 0 @a; Start-Sleep -m 150 }
    'drag' { Mouse 0x200 0 $a[0] $a[1]; Mouse 0x201 1 $a[0] $a[1]; foreach ($i in 1..6) { Mouse 0x200 1 ([double]$a[0] + ([double]$a[2] - $a[0]) * $i / 6) ([double]$a[1] + ([double]$a[3] - $a[1]) * $i / 6) }; Mouse 0x202 0 $a[2] $a[3] }
    'wheel' { $r = New-Object W+R; [void][W]::GetWindowRect($h, [ref]$r); Mouse 0x200 0 $a[0] $a[1]; $x = [int]([double]$a[0] * $k) + $r.L; $y = [int]([double]$a[1] * $k) + $r.T
      [void][W]::PostMessageW($h, 0x20A, [IntPtr]([long](([int]([double]$a[2] * 120)) -band 0xFFFF) -shl 16), [IntPtr]([long]($x -band 0xFFFF) -bor ([long]($y -band 0xFFFF) -shl 16))); Start-Sleep -m 300 }
    'type' { $n = 0; foreach ($c in $rest.ToCharArray()) { [void][W]::PostMessageW($h, 0x102, [IntPtr][int]$c, 1); if (++$n % 40 -eq 0) { Start-Sleep -m 40 } }; Start-Sleep -m 200 }
    'drop' { [W]::Drop($h, (Resolve-Path $rest).Path); Start-Sleep -m 300 }
    'size' { [void][W]::SetWindowPos($h, 0, 0, 0, [int]([double]$a[0] * $k), [int]([double]$a[1] * $k), 0x16); Start-Sleep -m 400 }
    'key' {
      $parts = $rest -split '\+'; $last = $parts[-1]; $held = @(foreach ($p in $parts[0..($parts.Count - 2)]) { if ($parts.Count -gt 1) { @{ ctrl = 0x11; shift = 0x10; alt = 0x12 }[$p] } })
      $code = if ($codes.ContainsKey($last)) { $codes[$last] } else { [int][char]$last.ToUpper() }
      [W]::Held($h, [int[]]$held, 0x100, [IntPtr]$code, [IntPtr]1)
      if (!$held.Count -and $last -in 'Enter', 'Tab', 'Back', 'Escape') { [void][W]::PostMessageW($h, 0x102, [IntPtr]$code, 1) }
      [W]::Held($h, [int[]]$held, 0x101, [IntPtr]$code, [IntPtr]0xC0000001L); Start-Sleep -m 200
    }
    default { throw "unknown action: $action. The rest was not done." }
  }
  if ($app.HasExited) { "the window closed after: $action"; Get-Content "$Trial/window.err"; exit 1 }
}
