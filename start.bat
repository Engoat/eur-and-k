@echo off
rem Lance la boutique Eur and K en local : installe, compile si besoin, ouvre le navigateur.
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 24 ou plus est requis : https://nodejs.org & pause & exit /b 1)
if not exist node_modules (call npm install || (pause & exit /b 1))
if not exist dist\index.html (call npm run build || (pause & exit /b 1))
set NODE_ENV=production
set HOST=127.0.0.1
start "" http://localhost:3000
call npm start
pause
