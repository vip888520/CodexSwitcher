@echo off
chcp 65001 >nul
cd /d %~dp0
where npm >nul 2>nul || (echo [错误] 未找到 npm，请先安装 Node.js && pause && exit /b 1)
if not exist node_modules (
  echo 首次运行，正在安装依赖（需要几分钟）...
  call npm install
  if errorlevel 1 (echo [错误] 依赖安装失败 && pause && exit /b 1)
)
start "" node_modules\.bin\electron.cmd .
