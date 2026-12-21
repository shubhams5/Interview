; Stop any running Interview Assistant app and its bundled Python sidecar
; inside $INSTDIR before NSIS overwrites or deletes files (prevents locked
; .pyd / .dll errors like resources\python-runtime\DLLs\_asyncio.pyd).

!macro _IA_StopInstDirProcesses
  nsExec::Exec '"$SYSDIR\taskkill.exe" /F /IM "${MAINBINARYNAME}.exe" /T'
  Pop $0
  ${If} ${FileExists} "$INSTDIR\*.*"
    System::Call 'Kernel32::SetEnvironmentVariable(t "IA_INSTDIR", t "$INSTDIR")'
    nsExec::Exec '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -Command "$$d = [System.IO.Path]::GetFullPath($$env:IA_INSTDIR).TrimEnd([char]92) + [char]92; Get-Process | Where-Object { $$_.Path -and $$_.Path.StartsWith($$d, [System.StringComparison]::OrdinalIgnoreCase) } | Stop-Process -Force -ErrorAction SilentlyContinue; Start-Sleep -Milliseconds 500"'
    Pop $0
  ${EndIf}
!macroend

!macro NSIS_HOOK_PREINSTALL
  !insertmacro _IA_StopInstDirProcesses
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro _IA_StopInstDirProcesses
!macroend
