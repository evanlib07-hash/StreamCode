Unicode true
ManifestDPIAware true
RequestExecutionLevel user
SetCompressor /SOLID zlib
SetDatablockOptimize on
!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "x64.nsh"
!include "LogicLib.nsh"

!define REG "Software\Microsoft\Windows\CurrentVersion\Uninstall\StreamCode"
!ifdef PROBE
  !define ROOT "@WORK@\isolated\Stream Code"
  !define START "@WORK@\isolated\Programs"
!else
  !define ROOT "$LOCALAPPDATA\Programs\Stream Code"
  !define START "$SMPROGRAMS"
!endif
Name "Stream Code"
OutFile "@OUT@"
InstallDir "${ROOT}"
BrandingText "Stream Code  @VERSION@  /  Windows x64"
VIProductVersion "@VERSION@.0"
VIAddVersionKey /LANG=1033 "ProductName" "Stream Code"
VIAddVersionKey /LANG=1033 "FileDescription" "Stream Code Setup"
VIAddVersionKey /LANG=1033 "FileVersion" "@VERSION@"
VIAddVersionKey /LANG=1033 "ProductVersion" "@VERSION@"
VIAddVersionKey /LANG=1033 "LegalCopyright" "Stream Code contributors"
!define MUI_ICON "@WORK@\files\public\studio\stream-code.ico"
!define MUI_UNICON "@WORK@\files\public\studio\stream-code.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "@WORK@\side.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "@WORK@\side.bmp"
!define MUI_BGCOLOR 101311
!define MUI_TEXTCOLOR F0F5EF
!define MUI_WELCOMEPAGE_TITLE "Install Stream Code"
!define MUI_WELCOMEPAGE_TEXT "Build games live. Let chat watch the agents work.$\r$\n$\r$\nSetup adds Stream Code to your Start menu for this Windows account.$\r$\n$\r$\nOn first launch, Stream Code downloads Node.js if needed. Then choose ChatGPT or Claude."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "Ready to open Stream Code"
!define MUI_FINISHPAGE_TEXT "Start a conversation or watch a sample run in Main.$\r$\n$\r$\nConnect your own ChatGPT or Claude account when asked."
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "Open Stream Code"
!define MUI_FINISHPAGE_RUN_FUNCTION Launch
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

!macro StopIfBusy
  IfFileExists "$INSTDIR\StreamCode.exe" 0 available
  ClearErrors
  FileOpen $1 "$INSTDIR\StreamCode.exe" a
  IfErrors busy
  FileClose $1
  Goto available
  busy:
    MessageBox MB_OK|MB_ICONEXCLAMATION "Close the Stream Code window before continuing. Your conversations and projects will be kept." /SD IDOK
    SetErrorLevel 32
    Abort
  available:
!macroend

Function .onInit
  SetShellVarContext current
  StrCpy $INSTDIR "${ROOT}"
  ${IfNot} ${IsNativeAMD64}
    MessageBox MB_OK|MB_ICONSTOP "This edition of Stream Code requires Windows x64." /SD IDOK
    SetErrorLevel 1633
    Abort
  ${EndIf}
  IfFileExists "$INSTDIR\.streamcode-install" ready
  IfFileExists "$INSTDIR\.streamcode-retained" ready
  IfFileExists "$INSTDIR\*.*" conflict ready
  conflict:
    MessageBox MB_OK|MB_ICONSTOP "The target folder already contains unrelated files. Move that folder before installing Stream Code.$\r$\n$\r$\n$INSTDIR" /SD IDOK
    SetErrorLevel 183
    Abort
  ready:
  !insertmacro StopIfBusy
FunctionEnd

Function un.onInit
  SetShellVarContext current
  StrCpy $INSTDIR "${ROOT}"
  IfFileExists "$INSTDIR\.streamcode-install" +3
  SetErrorLevel 2
  Abort
  !insertmacro StopIfBusy
FunctionEnd

Section "Stream Code"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  ; The old product has a separate install folder and uninstaller.
  Delete "$INSTDIR\.streamcode-retained"
  ClearErrors
  FileOpen $1 "$INSTDIR\.streamcode-install" w
  FileWrite $1 "Stream Code @VERSION@"
  FileClose $1
  File /r "@WORK@\files\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  SetOutPath "$INSTDIR"
  CreateDirectory "${START}\Stream Code"
  CreateShortcut "${START}\Stream Code\Stream Code.lnk" "$INSTDIR\StreamCode.exe" "" "$INSTDIR\StreamCode.exe"
  !ifndef PROBE
    SetRegView 64
    WriteRegStr HKCU "${REG}" "DisplayName" "Stream Code"
    WriteRegStr HKCU "${REG}" "DisplayVersion" "@VERSION@"
    WriteRegStr HKCU "${REG}" "Publisher" "Stream Code"
    WriteRegStr HKCU "${REG}" "DisplayIcon" "$INSTDIR\StreamCode.exe,0"
    WriteRegStr HKCU "${REG}" "InstallLocation" "$INSTDIR"
    WriteRegStr HKCU "${REG}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
    WriteRegStr HKCU "${REG}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
    WriteRegDWORD HKCU "${REG}" "NoModify" 1
    WriteRegDWORD HKCU "${REG}" "NoRepair" 1
    WriteRegDWORD HKCU "${REG}" "EstimatedSize" @SIZE@
  !endif
  IfErrors 0 done
  MessageBox MB_OK|MB_ICONSTOP "Stream Code setup could not complete. Check your available disk space and try again." /SD IDOK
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
    Exec '"$INSTDIR\StreamCode.exe"'
    IfErrors 0 done
    MessageBox MB_OK|MB_ICONSTOP "Open Stream Code from your Start menu to finish setup." /SD IDOK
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
  Delete "${START}\Stream Code\Stream Code.lnk"
  RMDir "${START}\Stream Code"
  !ifndef PROBE
    SetRegView 64
    DeleteRegKey HKCU "${REG}"
  !endif
  ; Remove only application files. Never remove projects or application data.
  @REMOVE@
  Delete "$INSTDIR\.streamcode-install"
  Delete "$INSTDIR\Uninstall.exe"
  SetOutPath "$TEMP"
  ClearErrors
  RMDir "$INSTDIR"
  ; A previous install can have projects. Allow reinstall without taking
  ; ownership of any unrelated folder or recursively deleting user files.
  IfErrors 0 done
  FileOpen $1 "$INSTDIR\.streamcode-retained" w
  FileWrite $1 "User files preserved after uninstalling Stream Code"
  FileClose $1
  done:
SectionEnd
