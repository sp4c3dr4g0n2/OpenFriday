; Up to 3.22 the program was spelled "OpenFryday" and Windows knew it under another identity: without this step both copies would stay installed.
; Its data are not touched here: OpenFriday moves them the first time it starts.
!macro customInstall
  ReadRegStr $R7 HKCU "Software\c8c4a125-392d-5438-b995-46703ffe2975" "InstallLocation"
  ${if} $R7 != ""
  ${andIf} ${FileExists} "$R7\Uninstall OpenFryday.exe"
    nsExec::Exec 'taskkill /F /IM OpenFryday.exe'
    Pop $R8
    Sleep 2500
    ExecWait '"$R7\Uninstall OpenFryday.exe" /S /currentuser _?=$R7'
    Delete "$R7\Uninstall OpenFryday.exe"
    RMDir "$R7"
  ${endIf}
!macroend
