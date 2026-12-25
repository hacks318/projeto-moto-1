@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === PROJETO MOTO 1 - Gerar APK ===
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-apk.ps1" %*
if %ERRORLEVEL% neq 0 (
  echo.
  echo ERRO ao gerar APK. Veja as mensagens acima.
  pause
  exit /b %ERRORLEVEL%
)
echo.
echo APK pronto em: ..\downloads\PROJETO-MOTO-1.apk
explorer "%~dp0..\downloads"
pause
