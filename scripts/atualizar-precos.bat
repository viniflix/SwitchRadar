@echo off
cd /d "%~dp0.."
echo Atualizando precos ao vivo das APIs oficiais da Nintendo (eShop BR e eShop JP)...
node scripts/update-prices.mjs
echo.
pause
