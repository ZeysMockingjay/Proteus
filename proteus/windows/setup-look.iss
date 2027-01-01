// The window of the setup, in the look of the app: one page, drawn by setup-look.py, in front of the normal wizard.
//
// The wizard does everything as always and stays behind it. This only shows something else, and presses its
// buttons. So if anything here goes wrong, or if Inno Setup wants to show a page that isn't known here, the
// normal wizard is there, dark and complete. Included in the [Code] section of JellyfinDesktop.iss.in.

const
  LookGround = $120d09;                    // GROUND in setup-look.py, as $bbggrr
  LookWidth = 640;
  LookHeight = 480;
  LookLogo = 300;
  CellWidth = 220;
  CellHeight = 56;
  CellSteps = 6;
  WordWidth = 158;                         // as much of a cell as a word gets, so that three fit next to each other
  LineWidth = 340;
  // The rows of the parts*.png
  RowInstall = 0;
  RowUpdate = 1;
  RowOpen = 2;
  RowGoOn = 3;
  RowRemove = 4;
  RowIcon = 5;
  RowFolder = 7;
  RowEveryone = 8;
  RowSettings = 9;
  RowCancel = 11;
  RowClose = 12;
  RowCross = 13;
  RowPoint = 14;
  RowGlow = 15;
  // What can be clicked
  PartMain = 0;
  PartSwitch = 1;
  PartFolder = 2;
  PartEveryone = 3;
  PartLow = 4;
  PartCross = 5;

type
  TLookSpot = record
    X, Y: Longint;
  end;
  TLookPart = record
    Control: TBitmapButton;
    Row, Shown, Left, Top, Width, Height: Integer;
    Lit: Extended;                         // from 0 to 1
  end;

var
  LookForm: TSetupForm;                    // nil: the normal wizard is shown
  LookPanel: TPanel;
  LookPages: String;                       // the folder with the pictures
  LookScale: Extended;
  LookSheet: TBitmap;
  LookSheetScale: Extended;
  LookCells: array of TBitmap;
  LookParts: array of TLookPart;
  LookLights: array of TBitmap;
  LookLightNames: array of String;
  LookFace, LookLine: TBitmapImage;
  LookDrawn, LookPoint, LookGlow: TBitmap;
  LookTitle, LookDetail: TLabel;
  LookGauge: TNewProgressBar;
  LookTimer: NativeUInt;
  LookTurn, LookDone: Extended;
  LookLight, LookReady, LookLineAt, LookStill, LookStart: Integer;
  LookSpot: TLookSpot;
  LookShown: LongWord;                     // when this page came
  LookWasDown, LookKeys, LookSwitch, LookIsUpdate, LookIsQuestion, LookAgreed: Boolean;

function SetTimer(Window, Id: NativeUInt; Milliseconds: LongWord; Action: NativeUInt): NativeUInt;
  external 'SetTimer@user32.dll stdcall';
function KillTimer(Window, Id: NativeUInt): Boolean;
  external 'KillTimer@user32.dll stdcall';
function GetCursorPos(var Spot: TLookSpot): Boolean;
  external 'GetCursorPos@user32.dll stdcall';
function ScreenToClient(Window: HWND; var Spot: TLookSpot): Boolean;
  external 'ScreenToClient@user32.dll stdcall';
function GetAsyncKeyState(Key: Integer): Smallint;
  external 'GetAsyncKeyState@user32.dll stdcall';
function GetForegroundWindow: HWND;
  external 'GetForegroundWindow@user32.dll stdcall';
function ReleaseCapture: Boolean;
  external 'ReleaseCapture@user32.dll stdcall';
function GetWindowLong(Window: HWND; Index: Integer): Longint;
  external 'GetWindowLongW@user32.dll stdcall';
function SetWindowLong(Window: HWND; Index: Integer; Value: Longint): Longint;
  external 'SetWindowLongW@user32.dll stdcall';
function AddFontResourceEx(Name: String; Flags: LongWord; Reserved: NativeUInt): Integer;
  external 'AddFontResourceExW@gdi32.dll stdcall';
function SetStretchBltMode(Canvas: NativeUInt; Mode: Integer): Integer;
  external 'SetStretchBltMode@gdi32.dll stdcall';
function StretchBlt(Canvas: NativeUInt; X, Y, Width, Height: Integer; From: NativeUInt; FromX, FromY, FromWidth, FromHeight: Integer; How: LongWord): Boolean;
  external 'StretchBlt@gdi32.dll stdcall';
function CreateRectRgn(Left, Top, Right, Bottom: Integer): NativeUInt;
  external 'CreateRectRgn@gdi32.dll stdcall';
function SetWindowRgn(Window: HWND; Region: NativeUInt; Redraw: Boolean): Integer;
  external 'SetWindowRgn@user32.dll stdcall';
function GetTickCount: LongWord;
  external 'GetTickCount@kernel32.dll stdcall';
function GetDpiForSystem: LongWord;
  external 'GetDpiForSystem@user32.dll stdcall';
function DwmSetWindowAttribute(Window: HWND; Attribute: LongWord; var Value: Integer; Size: LongWord): Integer;
  external 'DwmSetWindowAttribute@dwmapi.dll stdcall delayload';

function Sized(Value: Extended): Integer;
begin
  Result := Round(Value * LookScale);
end;

function LookIsOn: Boolean;
begin
  Result := LookForm <> nil;
end;

// (cut out of the TPngImage itself, a picture would lose its table of colors)
function LookPicture(const Name: String): TBitmap;
var
  Packed: TPngImage;
begin
  Packed := TPngImage.Create;
  Packed.LoadFromFile(LookPages + Name);
  Result := TBitmap.Create;
  Result.Assign(Packed);
  Packed.Free;
end;

// ---- What is seen

// A piece of a picture, in another size
function LookPiece(Picture: TBitmap; X, Y, Width, Height, ToWidth, ToHeight: Integer): TBitmap;
begin
  Result := TBitmap.Create;
  Result.Width := ToWidth;
  Result.Height := ToHeight;
  SetStretchBltMode(Result.Canvas.Handle, 4);
  StretchBlt(Result.Canvas.Handle, 0, 0, ToWidth, ToHeight, Picture.Canvas.Handle, X, Y, Width, Height, $cc0020);
end;

// The middle of one cell of the large picture, in the size of this screen
function LookCut(Row, Step, Width, Height: Integer): TBitmap;
begin
  Result := LookPiece(LookSheet, Step * Round(CellWidth * LookSheetScale) + Round((CellWidth - Width) * LookSheetScale / 2),
    Row * Round(CellHeight * LookSheetScale) + Round((CellHeight - Height) * LookSheetScale / 2),
    Round(Width * LookSheetScale), Round(Height * LookSheetScale), Sized(Width), Sized(Height));
end;

// The logo with its light in one direction. Everything here happens between two files that are unpacked, and so
// makes the installation wait: each picture is read and shrunk once, and from then on only copied.
function LookLit(Number: Integer): TBitmap;
var
  Picture: TBitmap;
begin
  if LookLights[Number] = nil then
  begin
    Picture := LookPicture(LookLightNames[Number]);
    LookLights[Number] := LookPiece(Picture, 0, 0, Picture.Width, Picture.Height, Sized(LookLogo), Sized(LookLogo));
    Picture.Free;
  end;
  Result := LookLights[Number];
end;

// One picture of a button or word. It is cut out when it is needed for the first time.
function LookCell(Row, Step, Width: Integer): TBitmap;
var
  Number: Integer;
begin
  Number := Row * CellSteps + Step;
  if LookCells[Number] = nil then
    LookCells[Number] := LookCut(Row, Step, Width, CellHeight);
  Result := LookCells[Number];
end;

procedure LightPart(Number: Integer; Lit: Extended);
var
  Step: Integer;
begin
  LookParts[Number].Lit := Lit;
  Step := LookParts[Number].Row * CellSteps + Round(Lit * (CellSteps - 1));
  if LookParts[Number].Shown = Step then
    Exit;
  LookParts[Number].Shown := Step;
  LookParts[Number].Control.Bitmap := LookCell(LookParts[Number].Row, Round(Lit * (CellSteps - 1)), LookParts[Number].Width);
end;

// Shows a button or word with its middle at X, Y. Name is for those who can't see it.
procedure ShowPart(Number, Row, X, Y, Width: Integer; const Name: String);
begin
  LookParts[Number].Row := Row;
  LookParts[Number].Width := Width;
  LookParts[Number].Height := CellHeight;
  LookParts[Number].Left := X - Width div 2;
  LookParts[Number].Top := Y - CellHeight div 2;
  LookParts[Number].Shown := -1;
  // It keeps 2 pixels on each side for a dotted frame that shows the focus of the keyboard. That is cut off, and
  // light shows the focus instead, see MoveLook.
  LookParts[Number].Control.SetBounds(Sized(LookParts[Number].Left) - 2, Sized(LookParts[Number].Top) - 2, Sized(Width) + 4, Sized(CellHeight) + 4);
  SetWindowRgn(LookParts[Number].Control.Handle, CreateRectRgn(2, 2, Sized(Width) + 2, Sized(CellHeight) + 2), False);
  LookParts[Number].Control.Caption := Name;
  LightPart(Number, 0);
  LookParts[Number].Control.Visible := True;
end;

procedure HideParts;
var
  I: Integer;
begin
  for I := 0 to GetArrayLength(LookParts) - 1 do
    LookParts[I].Control.Visible := False;
  LookLine.Visible := False;
  LookTitle.Caption := '';
  LookDetail.Caption := '';
end;

procedure ShowSwitch(Row, X: Integer; const Name: String);
var
  Width: Integer;
begin
  Width := WordWidth;
  // These words are longer, and there is only one next to them
  if Row = RowSettings then
    Width := CellWidth;
  if LookSwitch then
    ShowPart(PartSwitch, Row, X, 424, Width, Name + ': on')
  else
    ShowPart(PartSwitch, Row + 1, X, 424, Width, Name + ': off');
end;

// How far it is, as the timeline of the player shows it. The point comes with a piece of the line on both sides.
procedure DrawLine;
var
  At, Half, Over: Integer;
  Whole: TRect;
begin
  At := Sized(LineWidth * LookDone);
  if At = LookLineAt then
    Exit;
  LookLineAt := At;
  Half := LookPoint.Width div 2;
  Whole.Left := 0;
  Whole.Top := 0;
  Whole.Right := LookDrawn.Width;
  Whole.Bottom := LookDrawn.Height;
  LookDrawn.Canvas.Brush.Color := LookGround;
  LookDrawn.Canvas.FillRect(Whole);
  StretchBlt(LookDrawn.Canvas.Handle, At, 0, LookPoint.Width, LookPoint.Height, LookPoint.Canvas.Handle, 0, 0, LookPoint.Width, LookPoint.Height, $cc0020);
  // The rest of the line is the edge of that piece, pulled long. So it fits at every size.
  if At > Half then
    StretchBlt(LookDrawn.Canvas.Handle, Half, 0, At - Half, LookPoint.Height, LookPoint.Canvas.Handle, 0, 0, 1, LookPoint.Height, $cc0020);
  Over := LookDrawn.Width - Half - (At + 2 * Half);
  if Over > 0 then
    StretchBlt(LookDrawn.Canvas.Handle, At + 2 * Half, 0, Over, LookPoint.Height, LookPoint.Canvas.Handle, 2 * Half - 1, 0, 1, LookPoint.Height, $cc0020);
  // Beyond the ends of the line there is only the glow
  if At < Half then
    StretchBlt(LookDrawn.Canvas.Handle, At, 0, Half - At, LookGlow.Height, LookGlow.Canvas.Handle, 0, 0, Half - At, LookGlow.Height, $cc0020);
  Over := At + 2 * Half - (LookDrawn.Width - Half);
  if Over > 0 then
    StretchBlt(LookDrawn.Canvas.Handle, LookDrawn.Width - Half, 0, Over, LookGlow.Height, LookGlow.Canvas.Handle, 2 * Half - Over, 0, Over, LookGlow.Height, $cc0020);
  LookLine.Bitmap := LookDrawn;
end;

// ---- What moves

procedure TurnLight;
var
  I, Best: Integer;
  X, Y, C, S, Next, Most, Far: Extended;
begin
  X := LookSpot.X / LookScale - LookWidth / 2;
  Y := LookSpot.Y / LookScale - LookLogo / 2;
  if (LookStill < 60) and (X * X + Y * Y > 400) then
  begin
    // The lamp goes to where the pointer is. There is no arctangent here, so all directions are tried.
    C := 1;
    S := 0;
    Most := -1000000;
    Best := 0;
    for I := 0 to 59 do
    begin
      if X * C + Y * S > Most then
      begin
        Most := X * C + Y * S;
        Best := I;
      end;
      Next := C * 0.9945218954 - S * 0.1045284633;
      S := S * 0.9945218954 + C * 0.1045284633;
      C := Next;
    end;
    Far := Best - LookTurn;
    if Far > 30 then
      Far := Far - 60;
    if Far < -30 then
      Far := Far + 60;
    LookTurn := LookTurn + Far * 0.14;
  end
  else
    LookTurn := LookTurn + 0.4;
  if LookTurn >= 60 then
    LookTurn := LookTurn - 60;
  if LookTurn < 0 then
    LookTurn := LookTurn + 60;
  I := Trunc(LookTurn * GetArrayLength(LookLights) / 60) mod GetArrayLength(LookLights);
  if I <> LookLight then
  begin
    LookLight := I;
    LookFace.Bitmap := LookLit(I);
  end;
end;

procedure MoveLook(Window: NativeUInt; Message: LongWord; Id: NativeUInt; Time: LongWord);
var
  I: Integer;
  Spot: TLookSpot;
  X, Y, Goal: Extended;
  IsDown, IsOver, IsHere: Boolean;
begin
  if (LookForm = nil) or (LookTimer = 0) then
    Exit;
  try
    GetCursorPos(Spot);
    ScreenToClient(LookForm.Handle, Spot);
    X := Spot.X / LookScale;
    Y := Spot.Y / LookScale;
    IsHere := (GetForegroundWindow = LookForm.Handle) and (X >= 0) and (Y >= 0) and (X < LookWidth) and (Y < LookHeight);
    if not IsHere or (Spot.X = LookSpot.X) and (Spot.Y = LookSpot.Y) then
      LookStill := LookStill + 1
    else
      LookStill := 0;
    LookSpot := Spot;
    if LookStill = 0 then
      LookKeys := False
    else if GetAsyncKeyState(9) < 0 then
      LookKeys := True;
    TurnLight;
    // While there is nothing else to do, the next pictures are made ready
    if (LookGauge = nil) and (LookReady < GetArrayLength(LookLights)) then
    begin
      LookLit(LookReady);
      LookReady := LookReady + 1;
    end;
    IsOver := False;
    for I := 0 to GetArrayLength(LookParts) - 1 do
      if LookParts[I].Control.Visible then
      begin
        Goal := 0;
        if IsHere and (X >= LookParts[I].Left + 8) and (X < LookParts[I].Left + LookParts[I].Width - 8) and
           (Y >= LookParts[I].Top + 6) and (Y < LookParts[I].Top + LookParts[I].Height - 6) then
        begin
          Goal := 1;
          IsOver := True;
        end
        else if LookKeys and LookParts[I].Control.Focused then
          Goal := 1;
        if LookParts[I].Lit < Goal - 0.01 then
          LightPart(I, LookParts[I].Lit + 0.2)
        else if LookParts[I].Lit > Goal + 0.01 then
          LightPart(I, LookParts[I].Lit - 0.1);
      end;
    if (LookGauge <> nil) and LookLine.Visible and (LookGauge.Max > 0) then
    begin
      Goal := LookGauge.Position;
      LookDone := LookDone + (Goal / LookGauge.Max - LookDone) * 0.3;
      DrawLine;
    end;
    // The window has no bar, so it can be moved by everything that isn't a button
    IsDown := GetAsyncKeyState(1) < 0;
    if IsDown and not LookWasDown and IsHere and not IsOver then
    begin
      ReleaseCapture;
      PostMessage(LookForm.Handle, $A1, 2, 0);
    end;
    LookWasDown := IsDown;
  except
    KillTimer(0, LookTimer);
    LookTimer := 0;
  end;
end;

// ---- Putting it up

procedure LookClick(Sender: TObject); forward;

function LookLabel(Y, Height, Size, Color: Integer): TLabel;
begin
  Result := TLabel.Create(LookForm);
  Result.Parent := LookPanel;
  Result.AutoSize := False;
  Result.Alignment := taCenter;
  Result.ShowAccelChar := False;
  Result.WordWrap := True;
  Result.Transparent := True;
  Result.StyleElements := [];
  if FontExists('Geist') then
    Result.Font.Name := 'Geist'
  else
    Result.Font.Name := 'Segoe UI';
  Result.Font.Height := -Sized(Size);
  Result.Font.Color := Color;
  Result.SetBounds(Sized(50), Sized(Y), Sized(LookWidth - 100), Sized(Height));
end;

procedure LookEdge(Left, Top, Width, Height: Integer);
var
  Edge: TPanel;
begin
  Edge := TPanel.Create(LookForm);
  Edge.Parent := LookPanel;
  Edge.BevelOuter := bvNone;
  Edge.StyleElements := [];
  Edge.ParentBackground := False;
  Edge.Color := $2a241f;
  Edge.SetBounds(Left, Top, Width, Height);
end;

// Form is the one of the wizard, or one of the uninstaller. Folder has the pictures.
procedure PutUpLook(Form: TSetupForm; const Folder: String);
var
  I, Lights, Round2: Integer;
  Back: TBitmapImage;
  Ground: TBitmap;
  Version: TWindowsVersion;
  Name: String;
begin
  LookPages := Folder;
  // ScaleX goes by the font, and is a little off: 1.29 at 125 percent. The pictures are only sharp at the exact size.
  LookScale := GetDpiForSystem;
  LookScale := LookScale / 96;
  LookForm := Form;
  // The pictures that fit, or the next larger ones
  LookSheetScale := 2;
  if LookScale <= 1.5 then
    LookSheetScale := 1.5;
  if LookScale <= 1.25 then
    LookSheetScale := 1.25;
  if LookScale <= 1 then
    LookSheetScale := 1;
  Name := 'parts' + IntToStr(Round(LookSheetScale * 100)) + '.png';
  if not FileExists(Folder + Name) then
  begin
    LookSheetScale := 1.5;
    Name := 'parts150.png';
  end;
  LookSheet := LookPicture(Name);
  SetArrayLength(LookCells, (RowGlow + 1) * CellSteps);
  Lights := 0;
  SetArrayLength(LookLightNames, 60);
  for I := 0 to 59 do
    if FileExists(Folder + Format('light%.2d.png', [I])) then
    begin
      LookLightNames[Lights] := Format('light%.2d.png', [I]);
      Lights := Lights + 1;
    end;
  SetArrayLength(LookLights, Lights);
  AddFontResourceEx(Folder + 'Geist.ttf', $10, 0);

  Form.BorderStyle := bsNone;
  Form.Color := LookGround;
  Form.ClientWidth := Sized(LookWidth);
  Form.ClientHeight := Sized(LookHeight);
  GetWindowsVersionEx(Version);
  if Version.Build >= 22000 then
  begin
    Round2 := 2;
    DwmSetWindowAttribute(Form.Handle, 33, Round2, 4);
    Round2 := $2a241f;
    DwmSetWindowAttribute(Form.Handle, 34, Round2, 4);
  end;

  LookPanel := TPanel.Create(Form);
  LookPanel.Parent := Form;
  LookPanel.BevelOuter := bvNone;
  LookPanel.StyleElements := [];
  LookPanel.ParentBackground := False;
  LookPanel.Color := LookGround;
  LookPanel.SetBounds(0, 0, Form.ClientWidth, Form.ClientHeight);
  // Everything on it appears at once (WS_EX_COMPOSITED), so that nothing flickers while it moves
  SetWindowLong(LookPanel.Handle, -20, GetWindowLong(LookPanel.Handle, -20) or $2000000);

  Back := TBitmapImage.Create(Form);
  Back.Parent := LookPanel;
  Back.BackColor := LookGround;
  Ground := LookPicture('ground.png');
  Back.Bitmap := LookPiece(Ground, 0, 0, Ground.Width, Ground.Height, LookPanel.Width, LookPanel.Height);
  Back.SetBounds(0, 0, LookPanel.Width, LookPanel.Height);
  LookFace := TBitmapImage.Create(Form);
  LookFace.Parent := LookPanel;
  LookFace.BackColor := LookGround;
  LookFace.SetBounds((LookPanel.Width - Sized(LookLogo)) div 2, 0, Sized(LookLogo), Sized(LookLogo));
  LookLight := -1;
  LookTurn := 8;
  LookStill := 1000;

  LookPoint := LookCut(RowPoint, 0, 56, 32);
  LookGlow := LookCut(RowGlow, 0, 56, 32);
  LookDrawn := TBitmap.Create;
  LookDrawn.Width := Sized(LineWidth) + LookPoint.Width;
  LookDrawn.Height := LookPoint.Height;
  LookLine := TBitmapImage.Create(Form);
  LookLine.Parent := LookPanel;
  LookLine.BackColor := LookGround;
  LookLine.SetBounds((LookPanel.Width - LookDrawn.Width) div 2, Sized(334) - LookDrawn.Height div 2, LookDrawn.Width, LookDrawn.Height);
  LookLineAt := -1;

  LookTitle := LookLabel(360, 24, 15, $dcd0c4);
  LookDetail := LookLabel(376, 20, 12, $8e8276);

  SetArrayLength(LookParts, 6);
  for I := 0 to 5 do
  begin
    LookParts[I].Control := TBitmapButton.Create(Form);
    LookParts[I].Control.Parent := LookPanel;
    LookParts[I].Control.StyleElements := [];
    LookParts[I].Control.BackColor := LookGround;
    LookParts[I].Control.Cursor := crHand;
    LookParts[I].Control.TabOrder := I;
    LookParts[I].Control.OnClick := @LookClick;
  end;
  LookParts[PartMain].Control.Default := True;
  LookParts[PartCross].Control.Cancel := True;
  // Windows 11 draws a fine edge itself
  if Version.Build < 22000 then
  begin
    LookEdge(0, 0, LookPanel.Width, 1);
    LookEdge(0, LookPanel.Height - 1, LookPanel.Width, 1);
    LookEdge(0, 0, 1, LookPanel.Height);
    LookEdge(LookPanel.Width - 1, 0, 1, LookPanel.Height);
  end;
  HideParts;
  TurnLight;
  LookTimer := SetTimer(0, 0, 33, CreateCallback(@MoveLook));
end;

procedure TakeDownLook;
begin
  if LookTimer <> 0 then
    KillTimer(0, LookTimer);
  LookTimer := 0;
  LookForm := nil;
end;

procedure ShowLine(Gauge: TNewProgressBar);
begin
  // Drawing the bar of the wizard behind this took almost half of the time of an installation. It still counts.
  Gauge.Visible := False;
  LookGauge := Gauge;
  LookDone := 0;
  LookLineAt := -1;
  DrawLine;
  LookLine.Visible := True;
end;

// ---- The pages of the setup

procedure CoverWizard(IsCovered: Boolean);
begin
  LookPanel.Visible := IsCovered;
  // What is behind it can't be reached with the keyboard either
  WizardForm.OuterNotebook.Enabled := not IsCovered;
  WizardForm.NextButton.TabStop := not IsCovered;
  WizardForm.BackButton.TabStop := not IsCovered;
  WizardForm.CancelButton.TabStop := not IsCovered;
end;

// On, unless somebody took it away in an earlier setup. (The wizard itself only knows that one page later.)
function WantedIcon: Boolean;
var
  Names: String;
begin
  Result := not (RegQueryStringValue(HKA, 'Software\Microsoft\Windows\CurrentVersion\Uninstall\' + ExpandConstant('{#MyAppGUID}') + '_is1',
    'Inno Setup: Deselected Tasks', Names) and (Pos('desktopicon', Names) > 0));
end;

procedure TakeSwitch;
begin
  if LookSwitch then
    WizardSelectTasks('desktopicon')
  else
    WizardSelectTasks('!desktopicon');
end;

procedure ShowFolder;
begin
  LookDetail.Caption := MinimizePathName(WizardForm.DirEdit.Text, LookDetail.Font, LookDetail.Width);
end;

procedure ShowLook(Page: Integer);
var
  At: Integer;
begin
  HideParts;
  LookShown := GetTickCount;
  LookGauge := nil;
  LookTitle.Top := Sized(360);
  CoverWizard(True);
  case Page of
    wpSelectDir, wpSelectTasks:
      begin
        // An update stays where it is
        LookIsUpdate := Page = wpSelectTasks;
        if LookStart = 0 then
          LookSwitch := WantedIcon;
        LookStart := Page;
        At := 320;
        if LookIsUpdate then
          ShowPart(PartMain, RowUpdate, 320, 334, CellWidth, 'Update')
        else
        begin
          ShowPart(PartMain, RowInstall, 320, 334, CellWidth, 'Install');
          if IsAdminInstallMode then
          begin
            At := 240;
            ShowPart(PartFolder, RowFolder, 400, 424, WordWidth, 'Other folder');
          end
          else
          begin
            At := 160;
            ShowPart(PartFolder, RowFolder, 320, 424, WordWidth, 'Other folder');
            ShowPart(PartEveryone, RowEveryone, 480, 424, WordWidth, 'Install for everyone on this computer');
          end;
        end;
        ShowSwitch(RowIcon, At, 'Desktop icon');
        ShowPart(PartCross, RowCross, 616, 24, 48, 'Close');
        ShowFolder;
      end;
    wpPreparing:
      begin
        LookTitle.Top := Sized(293);
        if WizardForm.PreparingYesRadio.Visible then
        begin
          LookTitle.Caption := 'Proteus is still open.';
          ShowPart(PartMain, RowGoOn, 320, 354, CellWidth, 'Close Proteus and go on');
          ShowPart(PartLow, RowCancel, 320, 424, WordWidth, 'Cancel');
        end
        else
          // Something else that only the wizard can explain
          CoverWizard(False);
      end;
    wpInstalling:
      begin
        ShowLine(WizardForm.ProgressGauge);
        WizardForm.StatusLabel.Visible := False;
        WizardForm.FilenameLabel.Visible := False;
        if LookIsUpdate then
          LookTitle.Caption := 'Updating'
        else
          LookTitle.Caption := 'Installing';
        ShowPart(PartLow, RowCancel, 320, 424, WordWidth, 'Cancel');
      end;
    wpFinished:
      if WizardForm.YesRadio.Visible or (WizardForm.RunList.Items.Count = 0) then
        CoverWizard(False)
      else
      begin
        if LookIsUpdate then
          LookTitle.Caption := 'Proteus is up to date.'
        else
          LookTitle.Caption := 'Proteus is installed.';
        LookTitle.Top := Sized(374);
        ShowPart(PartMain, RowOpen, 320, 334, CellWidth, 'Open Proteus');
        ShowPart(PartLow, RowClose, 320, 424, WordWidth, 'Close');
        ShowPart(PartCross, RowCross, 616, 24, 48, 'Close');
      end;
  else
    CoverWizard(False);
  end;
  if LookPanel.Visible and LookParts[PartMain].Control.Visible then
    WizardForm.ActiveControl := LookParts[PartMain].Control;
end;

procedure PressNext;
begin
  WizardForm.NextButton.OnClick(WizardForm.NextButton);
end;

procedure ChooseFolder;
var
  Folder: String;
begin
  Folder := WizardForm.DirEdit.Text;
  if BrowseForFolder('Where should Proteus go?', Folder, True) then
  begin
    if CompareText(ExtractFileName(RemoveBackslash(Folder)), 'Proteus') <> 0 then
      Folder := AddBackslash(Folder) + 'Proteus';
    WizardForm.DirEdit.Text := Folder;
    ShowFolder;
  end;
end;

// Starts again with the rights for it, which Windows asks for
procedure InstallForEveryone;
var
  Code: Integer;
begin
  if ShellExec('runas', ExpandConstant('{srcexe}'), '/ALLUSERS /SP-', '', SW_SHOWNORMAL, ewNoWait, Code) then
    WizardForm.Close
  else
    Log('For everyone: ' + SysErrorMessage(Code));
end;

procedure LookClick(Sender: TObject);
var
  I, Number: Integer;
begin
  // The second half of a double click belongs to the page before
  if GetTickCount - LookShown < 400 then
    Exit;
  Number := -1;
  for I := 0 to GetArrayLength(LookParts) - 1 do
    if LookParts[I].Control = Sender then
      Number := I;
  if Number = PartSwitch then
  begin
    LookSwitch := not LookSwitch;
    if LookIsQuestion then
      ShowSwitch(RowSettings, LookParts[PartSwitch].Left + CellWidth div 2, 'Remove my settings too')
    else
      ShowSwitch(RowIcon, LookParts[PartSwitch].Left + WordWidth div 2, 'Desktop icon');
    LightPart(PartSwitch, 1);
  end
  else if LookIsQuestion then
  begin
    LookAgreed := Number = PartMain;
    LookForm.Close;
  end
  else if Number = PartMain then
  begin
    if WizardForm.CurPageID = wpPreparing then
      WizardForm.PreparingYesRadio.Checked := True;
    if WizardForm.CurPageID = wpFinished then
      WizardForm.RunList.Checked[0] := True;
    PressNext;
  end
  else if Number = PartFolder then
    ChooseFolder
  else if Number = PartEveryone then
    InstallForEveryone
  else if WizardForm.CurPageID = wpFinished then
  begin
    WizardForm.RunList.Checked[0] := False;
    PressNext;
  end
  else
    WizardForm.Close;
end;

procedure InitializeWizard;
var
  Width, Height, I: Integer;
begin
  // (an update from within Proteus shows nothing at all)
  if Pos('/VERYSILENT', Uppercase(GetCmdTail)) > 0 then
    Exit;
  Width := WizardForm.ClientWidth;
  Height := WizardForm.ClientHeight;
  try
    ExtractTemporaryFile('ground.png');
    ExtractTemporaryFile('Geist.ttf');
    ExtractTemporaryFile('parts100.png');
    ExtractTemporaryFile('parts125.png');
    ExtractTemporaryFile('parts150.png');
    ExtractTemporaryFile('parts200.png');
    for I := 0 to 59 do
      ExtractTemporaryFile(Format('light%.2d.png', [I]));
    PutUpLook(WizardForm, ExpandConstant('{tmp}\'));
  except
    Log('The look: ' + GetExceptionMessage);
    TakeDownLook;
    if LookPanel <> nil then
      LookPanel.Visible := False;
    WizardForm.BorderStyle := bsDialog;
    WizardForm.ClientWidth := Width;
    WizardForm.ClientHeight := Height;
  end;
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  if LookIsOn then
    ShowLook(CurPageID);
end;

function ShouldSkipPage(PageID: Integer): Boolean;
begin
  Result := LookIsOn and (PageID = wpSelectTasks) and (LookStart = wpSelectDir);
  if Result then
    TakeSwitch;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  if LookIsOn and (CurPageID = wpSelectTasks) then
    TakeSwitch;
  Result := True;
end;

// It takes a few seconds, and nothing is lost: no second question
procedure CancelButtonClick(CurPageID: Integer; var Cancel, Confirm: Boolean);
begin
  if LookIsOn then
    Confirm := False;
end;

procedure DeinitializeSetup;
begin
  TakeDownLook;
end;

// ---- Removing it

// Asks in the same window, and then starts the uninstaller again without its own questions
function InitializeUninstall: Boolean;
var
  Form: TSetupForm;
  Code: Integer;
  Folder, Options: String;
begin
  Result := True;
  Folder := ExpandConstant('{app}\setup\');
  if UninstallSilent or not FileExists(Folder + 'ground.png') then
    Exit;
  try
    Form := CreateCustomForm(ScaleX(LookWidth), ScaleY(LookHeight), False, False);
    Form.Caption := 'Proteus';
    LookIsQuestion := True;
    PutUpLook(Form, Folder);
    LookTitle.Top := Sized(293);
    LookTitle.Caption := 'Remove Proteus from this computer?';
    ShowPart(PartMain, RowRemove, 320, 354, CellWidth, 'Remove');
    ShowSwitch(RowSettings, 230, 'Remove my settings too');
    ShowPart(PartLow, RowCancel, 420, 424, WordWidth, 'Cancel');
    ShowPart(PartCross, RowCross, 616, 24, 48, 'Close');
    Form.ActiveControl := LookParts[PartLow].Control;
    Form.ShowModal;
    TakeDownLook;
    Result := False;
    Options := '/SILENT /LOOK=1';
    if LookSwitch then
      Options := Options + ' /SETTINGS=1';
    if LookAgreed then
      Result := not Exec(ExpandConstant('{uninstallexe}'), Options, '', SW_SHOWNORMAL, ewNoWait, Code);
  except
    Log('The look: ' + GetExceptionMessage);
    TakeDownLook;
  end;
end;

procedure InitializeUninstallProgressForm;
var
  Folder: String;
begin
  Folder := ExpandConstant('{app}\setup\');
  if (ExpandConstant('{param:LOOK|0}') <> '1') or not FileExists(Folder + 'ground.png') then
    Exit;
  try
    PutUpLook(UninstallProgressForm, Folder);
    LookTitle.Caption := 'Removing';
    ShowLine(UninstallProgressForm.ProgressBar);
  except
    Log('The look: ' + GetExceptionMessage);
    TakeDownLook;
    if LookPanel <> nil then
      LookPanel.Visible := False;
  end;
end;

procedure DeinitializeUninstall;
begin
  TakeDownLook;
end;
