; What dist/Bloody-Setup.exe does. tools/setup.mjs makes it.
; It asks nothing, needs no administrator, puts Bloody among the programs of this person and leaves the bots alone when it is taken out.
#define From "..\dist\Bloody"
#define Version GetStringFileInfo(From + "\Bloody.exe", "ProductVersion")
#define Last 40

[Setup]
AppId={{7274094A-3A35-4F51-BBD2-A47DDF246D82}
AppName=Bloody
AppVersion={#Version}
AppVerName=Bloody
AppPublisher=Giton22
AppPublisherURL=https://github.com/Giton22/Bloody
VersionInfoVersion={#Version}
PrivilegesRequired=lowest
DefaultDirName={localappdata}\Programs\Bloody
DisableWelcomePage=yes
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableReadyPage=yes
DisableFinishedPage=yes
ShowLanguageDialog=no
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
CloseApplications=force
RestartApplications=no
SetupIconFile=..\web\assets\bloody.ico
UninstallDisplayIcon={app}\Bloody.exe
WizardStyle=modern dark
Compression=lzma2/max
SolidCompression=yes
OutputDir=..\dist
OutputBaseFilename=Bloody-Setup

[Messages]
SetupAppTitle=Bloody
SetupWindowTitle=Bloody
UninstallAppTitle=Bloody
UninstallAppFullTitle=Bloody
ConfirmUninstall=Take Bloody off this computer? Your bots, sessions and files stay in the folder .bloody.
UninstalledAll=Bloody is gone. Your bots and sessions are still in the folder .bloody, in case you come back.

[InstallDelete]
Type: filesandordirs; Name: "{app}\client"

[Files]
; The pictures come first, because the window shows them before anything is unpacked.
Source: "..\dist\setup\*.png"; Flags: dontcopy
Source: "{#From}\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion

[Icons]
Name: "{userprograms}\Bloody"; Filename: "{app}\Bloody.exe"

[Run]
Filename: "{app}\Bloody.exe"; Flags: nowait skipifsilent

[UninstallRun]
; Bloody may still run next to the clock, and what runs cannot be deleted.
Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -Command ""Get-Process Bloody -ErrorAction Ignore | Where-Object Path -eq '{code:Here}\Bloody.exe' | Stop-Process -Force -PassThru | Wait-Process -Timeout 10"""; Flags: runhidden; RunOnceId: "close"

[Code]
type
  TMsg = record Wnd: HWND; Msg, W, L, Time: LongWord; X, Y: Integer; end;

function SetTimer(Wnd: HWND; Id, Every: LongWord; Proc: LongWord): LongWord; external 'SetTimer@user32.dll stdcall';
function KillTimer(Wnd: HWND; Id: LongWord): Boolean; external 'KillTimer@user32.dll stdcall';
function PeekMessage(var Msg: TMsg; Wnd: HWND; First, Last, Remove: LongWord): Boolean; external 'PeekMessageW@user32.dll stdcall';
function PostMessage(Wnd: HWND; Msg, W, L: LongWord): Boolean; external 'PostMessageW@user32.dll stdcall';
function GetWindowLong(Wnd: HWND; Index: Integer): Integer; external 'GetWindowLongW@user32.dll stdcall';
function SetWindowLong(Wnd: HWND; Index, New: Integer): Integer; external 'SetWindowLongW@user32.dll stdcall';
function DwmSetWindowAttribute(Wnd: HWND; What: LongWord; var Value: LongWord; Size: LongWord): LongWord; external 'DwmSetWindowAttribute@dwmapi.dll stdcall delayload';

var
  Cover: TPanel;
  Pictures: array of TBitmapImage;
  Shown, Wanted: Integer;
  Begun: Boolean;
  Timer: LongWord;

function Here(Param: String): String;
begin
  Result := ExpandConstant('{app}');
  StringChangeEx(Result, '''', '''''', True);
end;

procedure Next;
begin
  if Shown >= Wanted then Exit;
  Shown := Shown + 1;
  Pictures[Shown].Visible := True;
  Pictures[Shown - 1].Visible := False;
end;

procedure Tick(Wnd: HWND; Msg, Id, Time: LongWord);
begin
  Next;
  // Nobody has to press "Install": the window does it itself, once it is on the screen.
  if not Begun and (WizardForm.CurPageID = wpReady) then begin
    Begun := True;
    PostMessage(WizardForm.NextButton.Handle, $F5, 0, 0);
  end;
end;

procedure InitializeWizard;
var
  I: Integer;
  Name: String;
  Round: LongWord;
begin
  if WizardSilent then Exit;
  WizardForm.BorderStyle := bsNone;
  WizardForm.ClientWidth := ScaleX(460);
  WizardForm.ClientHeight := ScaleY(320);
  WizardForm.Color := $0B0A0A;
  WizardForm.Position := poScreenCenter;
  Cover := TPanel.Create(WizardForm);
  Cover.Parent := WizardForm;
  Cover.BevelOuter := bvNone;
  Cover.StyleElements := [];
  Cover.Color := $0B0A0A;
  Cover.SetBounds(0, 0, WizardForm.ClientWidth, WizardForm.ClientHeight);
  if ScaleX(100) > 100 then Name := 'b' else Name := 'a';
  SetArrayLength(Pictures, {#Last} + 1);
  for I := 0 to {#Last} do begin
    ExtractTemporaryFile(Name + IntToStr(I) + '.png');
    Pictures[I] := TBitmapImage.Create(WizardForm);
    Pictures[I].Parent := Cover;
    Pictures[I].Visible := I = 0;
    Pictures[I].Stretch := True;
    Pictures[I].SetBounds(0, 0, Cover.Width, Cover.Height);
    Pictures[I].PngImage.LoadFromFile(ExpandConstant('{tmp}\') + Name + IntToStr(I) + '.png');
  end;
  // What a wizard has is still there and works, but out of sight.
  WizardForm.OuterNotebook.Left := -9000;
  Cover.BringToFront;
  // The window is painted in one piece, so that nothing flickers, and has the round corners of Windows 11.
  SetWindowLong(WizardForm.Handle, -20, GetWindowLong(WizardForm.Handle, -20) or $02000000);
  Round := 2;
  try DwmSetWindowAttribute(WizardForm.Handle, 33, Round, 4); except end;
  Timer := SetTimer(0, 0, 25, CreateCallback(@Tick));
end;

procedure CurPageChanged(Page: Integer);
begin
  if not WizardSilent then Cover.BringToFront;
end;

procedure CurInstallProgressChanged(Done, All: Integer);
begin
  if not WizardSilent and (All > 0) then Wanted := Done * ({#Last} - 4) / All;
end;

procedure CurStepChanged(Step: TSetupStep);
var
  I: Integer;
  Msg: TMsg;
begin
  if WizardSilent or (Step <> ssPostInstall) then Exit;
  // The rest of the way, and a moment to see that it woke up.
  KillTimer(0, Timer);
  Wanted := {#Last};
  while Shown < Wanted do begin Next; WizardForm.Refresh; PeekMessage(Msg, 0, 0, 0, 0); Sleep(18); end;
  for I := 1 to 20 do begin WizardForm.Refresh; PeekMessage(Msg, 0, 0, 0, 0); Sleep(25); end;
end;
