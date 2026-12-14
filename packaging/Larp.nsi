Unicode true
ManifestDPIAware true
RequestExecutionLevel user
SetCompressor /SOLID zlib
SetDatablockOptimize on
!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "x64.nsh"
!include "LogicLib.nsh"

!define REG "Software\Microsoft\Windows\CurrentVersion\Uninstall\LarpCode"
!ifdef PROBE
  !define ROOT "@WORK@\isolated\Larp Code"
  !define START "@WORK@\isolated\Programs"
!else
  !define ROOT "$LOCALAPPDATA\Programs\Larp Code"
  !define START "$SMPROGRAMS"
!endif
Name "Larp Code"
OutFile "@OUT@"
InstallDir "${ROOT}"
BrandingText "Larp Code  @VERSION@  /  Windows x64"
VIProductVersion "@VERSION@.0"
VIAddVersionKey /LANG=1033 "ProductName" "Larp Code"
VIAddVersionKey /LANG=1033 "FileDescription" "Larp Code Setup"
VIAddVersionKey /LANG=1033 "FileVersion" "@VERSION@"
VIAddVersionKey /LANG=1033 "ProductVersion" "@VERSION@"
VIAddVersionKey /LANG=1033 "LegalCopyright" "Larp Code contributors"
!define MUI_ICON "@WORK@\files\public\studio\larp.ico"
!define MUI_UNICON "@WORK@\files\public\studio\larp.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "@WORK@\side.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "@WORK@\side.bmp"
!define MUI_BGCOLOR 101311
!define MUI_TEXTCOLOR F0F5EF
!define MUI_WELCOMEPAGE_TITLE "Install Larp Code"
!define MUI_WELCOMEPAGE_TEXT "Preview your game alongside Codex and watch agents work in Sidecar. See live token counts and file changes as you work or stream.$\r$\n$\r$\nSetup adds Larp Code to your Start menu for this Windows account.$\r$\n$\r$\nOn first launch, Larp Code checks for Node.js and Codex and downloads them if needed."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "Ready to open Larp Code"
!define MUI_FINISHPAGE_TEXT "Start a conversation or watch a sample run in Sidecar.$\r$\n$\r$\nIf prompted, sign in to ChatGPT in your own browser."
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "Open Larp Code"
!define MUI_FINISHPAGE_RUN_FUNCTION Launch
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

!macro StopIfBusy
  IfFileExists "$INSTDIR\Larp Code.exe" 0 available
  ClearErrors
  FileOpen $1 "$INSTDIR\Larp Code.exe" a
  IfErrors busy
  FileClose $1
  Goto available
  busy:
    MessageBox MB_OK|MB_ICONEXCLAMATION "Close the Larp Code window before continuing. Your conversations and projects will be kept." /SD IDOK
    SetErrorLevel 32
    Abort
  available:
!macroend

Function .onInit
  SetShellVarContext current
  StrCpy $INSTDIR "${ROOT}"
  ${IfNot} ${IsNativeAMD64}
    MessageBox MB_OK|MB_ICONSTOP "This edition of Larp Code requires Windows x64." /SD IDOK
    SetErrorLevel 1633
    Abort
  ${EndIf}
  IfFileExists "$INSTDIR\.larp-install" ready
  IfFileExists "$INSTDIR\.larp-retained" ready
  IfFileExists "$INSTDIR\*.*" conflict ready
  conflict:
    MessageBox MB_OK|MB_ICONSTOP "The target folder already contains unrelated files. Move that folder before installing Larp Code.$\r$\n$\r$\n$INSTDIR" /SD IDOK
    SetErrorLevel 183
    Abort
  ready:
  !insertmacro StopIfBusy
FunctionEnd

Function un.onInit
  SetShellVarContext current
  StrCpy $INSTDIR "${ROOT}"
  IfFileExists "$INSTDIR\.larp-install" +3
  SetErrorLevel 2
  Abort
  !insertmacro StopIfBusy
FunctionEnd

Section "Larp Code"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  ; Only the marked 2.0.0 release shipped these files. No wildcard removal.
  IfFileExists "$INSTDIR\.larp-install" 0 fresh
  FileOpen $1 "$INSTDIR\.larp-install" r
  FileRead $1 $2
  FileClose $1
  StrCmp $2 "Larp Code 2.0.0" 0 fresh
  Delete "$INSTDIR\Stream Lab.html"
  Delete "$INSTDIR\public\studio\arcade.css"
  Delete "$INSTDIR\public\studio\arcade.js"
  Delete "$INSTDIR\public\studio\orbit.css"
  Delete "$INSTDIR\public\studio\orbit.js"
  Delete "$INSTDIR\public\studio\relay.css"
  Delete "$INSTDIR\public\studio\relay.js"
  Delete "$INSTDIR\public\studio\pitwall.css"
  Delete "$INSTDIR\public\studio\pitwall.js"
  fresh:
  Delete "$INSTDIR\.larp-retained"
  ClearErrors
  FileOpen $1 "$INSTDIR\.larp-install" w
  FileWrite $1 "Larp Code @VERSION@"
  FileClose $1
  File /r "@WORK@\files\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  SetOutPath "$INSTDIR"
  CreateDirectory "${START}\Larp Code"
  CreateShortcut "${START}\Larp Code\Larp Code.lnk" "$INSTDIR\Larp Code.exe" "" "$INSTDIR\Larp Code.exe"
  !ifndef PROBE
    SetRegView 64
    WriteRegStr HKCU "${REG}" "DisplayName" "Larp Code"
    WriteRegStr HKCU "${REG}" "DisplayVersion" "@VERSION@"
    WriteRegStr HKCU "${REG}" "Publisher" "Larp Code"
    WriteRegStr HKCU "${REG}" "DisplayIcon" "$INSTDIR\Larp Code.exe,0"
    WriteRegStr HKCU "${REG}" "InstallLocation" "$INSTDIR"
    WriteRegStr HKCU "${REG}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
    WriteRegStr HKCU "${REG}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
    WriteRegDWORD HKCU "${REG}" "NoModify" 1
    WriteRegDWORD HKCU "${REG}" "NoRepair" 1
    WriteRegDWORD HKCU "${REG}" "EstimatedSize" @SIZE@
  !endif
  IfErrors 0 done
  MessageBox MB_OK|MB_ICONSTOP "Larp Code setup could not complete. Check your available disk space and try again." /SD IDOK
  SetErrorLevel 1
  Abort
  done:
SectionEnd

Function Launch
  !ifdef PROBE
    FileOpen $1 "@WORK@\isolated\launch-requested.txt" w
    FileWrite $1 "Launch requested"
    FileClose $1
  !else
    SetOutPath "$INSTDIR"
    Exec '"$INSTDIR\Larp Code.exe"'
    IfErrors 0 done
    MessageBox MB_OK|MB_ICONSTOP "Open Larp Code from your Start menu to finish setup." /SD IDOK
    SetErrorLevel 1
    done:
  !endif
FunctionEnd

Function .onInstSuccess
  IfSilent 0 done
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/LAUNCH" $1
  IfErrors done
  Call Launch
  done:
FunctionEnd

Section "Uninstall"
  SetShellVarContext current
  Delete "${START}\Larp Code\Larp Code.lnk"
  RMDir "${START}\Larp Code"
  !ifndef PROBE
    SetRegView 64
    DeleteRegKey HKCU "${REG}"
  !endif
  ; Remove only application files. Never remove projects or application data.
  @REMOVE@
  Delete "$INSTDIR\.larp-install"
  Delete "$INSTDIR\Uninstall.exe"
  SetOutPath "$TEMP"
  ClearErrors
  RMDir "$INSTDIR"
  ; A previous install can have projects. Allow reinstall without taking
  ; ownership of any unrelated folder or recursively deleting user files.
  IfErrors 0 done
  FileOpen $1 "$INSTDIR\.larp-retained" w
  FileWrite $1 "User files preserved after uninstalling Larp Code"
  FileClose $1
  done:
SectionEnd
