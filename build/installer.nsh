; Realism Wallpapers — custom NSIS hooks for electron-builder.
; Make sure no app or helper process survives an update or an uninstall,
; and remove the "start with Windows" entry on uninstall.

!macro rwKillAll
  nsExec::Exec 'taskkill /F /T /IM "Realism Wallpapers.exe"'
  nsExec::Exec 'taskkill /F /IM "RealismDesktopHost.exe"'
  Sleep 500
!macroend

!macro customInit
  !insertmacro rwKillAll
!macroend

!macro customUnInit
  !insertmacro rwKillAll
  ; Repaint the desktop in case a live wallpaper frame was left behind.
  IfFileExists "$INSTDIR\resources\native\RealismDesktopHost.exe" 0 +2
    nsExec::Exec '"$INSTDIR\resources\native\RealismDesktopHost.exe" refresh'
!macroend

!macro customUnInstall
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.realism.wallpapers"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "com.realism.wallpapers"
!macroend
