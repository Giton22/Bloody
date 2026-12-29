# Makes a folder to use or to give away on Windows: Bloody.exe with its icon and its name, and the web client in the folder client.
#   pwsh tools/pack.ps1 [FOLDER]     from dist/bloody-desktop.exe, into dist/Bloody by default
param([string]$To)
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot
if (!$To) { $To = Join-Path $repo 'dist/Bloody' }
Add-Type @'
using System; using System.IO; using System.Text; using System.Runtime.InteropServices;
public static class Pack {
 [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)] static extern IntPtr BeginUpdateResourceW(string file, bool clear);
 [DllImport("kernel32.dll", SetLastError=true)] static extern bool UpdateResourceW(IntPtr h, IntPtr type, IntPtr name, ushort lang, byte[] data, int size);
 [DllImport("kernel32.dll", SetLastError=true)] static extern bool EndUpdateResourceW(IntPtr h, bool discard);
 static void Check(bool ok) { if (!ok) throw new System.ComponentModel.Win32Exception(); }
 static byte[] Bytes(Action<BinaryWriter> fill) { var m = new MemoryStream(); fill(new BinaryWriter(m)); return m.ToArray(); }
 static void Pad(BinaryWriter w) { while (w.BaseStream.Length % 4 != 0) w.Write((byte)0); }
 // One block of the version information: its size, the size of its value, whether that is text, its name, the value and its blocks.
 static byte[] Block(string name, byte[] value, bool text, params byte[][] inside) {
  var all = Bytes(w => { w.Write((ushort)0); w.Write((ushort)(text ? value.Length / 2 : value.Length)); w.Write((ushort)(text ? 1 : 0)); w.Write(Encoding.Unicode.GetBytes(name + "\0")); Pad(w); w.Write(value); foreach (var b in inside) { Pad(w); w.Write(b); } });
  BitConverter.GetBytes((ushort)all.Length).CopyTo(all, 0); return all;
 }
 static byte[] Text(string name, string value) { return Block(name, Encoding.Unicode.GetBytes(value + "\0"), true); }
 public static void Sign(string file, string icon, string version, string[] names) {
  var h = BeginUpdateResourceW(file, false); Check(h != IntPtr.Zero);
  var ico = File.ReadAllBytes(icon); int count = BitConverter.ToUInt16(ico, 4);
  var group = Bytes(w => { w.Write(ico, 0, 6); for (int i = 0; i < count; i++) { w.Write(ico, 6 + i * 16, 12); w.Write((ushort)(i + 1)); } });
  for (int i = 0; i < count; i++) {
   int size = BitConverter.ToInt32(ico, 6 + i * 16 + 8), at = BitConverter.ToInt32(ico, 6 + i * 16 + 12); var one = new byte[size]; Array.Copy(ico, at, one, 0, size);
   Check(UpdateResourceW(h, (IntPtr)3, (IntPtr)(i + 1), 0x409, one, size));
  }
  Check(UpdateResourceW(h, (IntPtr)14, (IntPtr)1, 0x409, group, group.Length));
  var texts = new byte[names.Length / 2][]; for (int i = 0; i < texts.Length; i++) texts[i] = Text(names[i * 2], names[i * 2 + 1]);
  var v = Version.Parse(version); uint high = (uint)(v.Major << 16 | v.Minor), low = (uint)(v.Build << 16);
  var head = Bytes(w => { foreach (var n in new uint[] { 0xFEEF04BD, 0x10000, high, low, high, low, 0x3F, 0, 0x40004, 1, 0, 0, 0 }) w.Write(n); });
  var about = Block("VS_VERSION_INFO", head, false,
   Block("StringFileInfo", new byte[0], true, Block("040904B0", new byte[0], true, texts)),
   Block("VarFileInfo", new byte[0], true, Block("Translation", new byte[] { 9, 4, 0xB0, 4 }, false)));
  Check(UpdateResourceW(h, (IntPtr)16, (IntPtr)1, 0x409, about, about.Length));
  Check(EndUpdateResourceW(h, false));
 }
}
'@
[void](New-Item -ItemType Directory -Force $To)
$fresh = Join-Path $To 'Bloody.new.exe'
Copy-Item (Join-Path $repo 'dist/bloody-desktop.exe') $fresh
$version = [regex]::Match((Get-Content -Raw (Join-Path $repo 'core/version.blood')), 'VERSION: str = "(.+?)"').Groups[1].Value
[Pack]::Sign((Resolve-Path $fresh).Path, (Join-Path $repo 'web/assets/bloody.ico'), $version, @('FileVersion', $version, 'ProductVersion', $version, 'FileDescription', 'Bloody', 'ProductName', 'Bloody', 'InternalName', 'Bloody', 'OriginalFilename', 'Bloody.exe'))
Move-Item -Force $fresh (Join-Path $To 'Bloody.exe')
# Only what changed, because Windows locks the typefaces of a Bloody that runs.
$web = Join-Path $repo 'web'
foreach ($file in Get-ChildItem -Recurse -File $web) {
  $there = Join-Path $To "client/$([IO.Path]::GetRelativePath($web, $file.FullName))"
  if ((Test-Path $there) -and (Get-FileHash $there).Hash -eq (Get-FileHash $file.FullName).Hash) { continue }
  [void](New-Item -ItemType Directory -Force (Split-Path $there)); Copy-Item -Force $file.FullName $there
}
# A Windows without other programs of this kind does not have the runtime of Visual C++.
$runtime = Get-Item "$env:ProgramFiles*/Microsoft Visual Studio/*/*/VC/Redist/MSVC/*/x64/Microsoft.VC*.CRT/vcruntime140.dll" -ErrorAction Ignore | Sort-Object { $_.VersionInfo.FileVersionRaw } | Select-Object -Last 1
$there = Join-Path $To 'vcruntime140.dll'
if (!$runtime) { "No vcruntime140.dll of Visual Studio found. This folder may not start on another computer" } elseif (!(Test-Path $there)) { Copy-Item $runtime.FullName $there }
foreach ($file in 'LICENSE', 'docs/licences.txt') { Copy-Item -Force (Join-Path $repo $file) (Join-Path $To ((Split-Path -Leaf $file) -replace '^LICENSE$', 'licence.txt')) }
"$To is ready"
