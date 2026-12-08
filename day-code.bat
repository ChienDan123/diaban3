@echo off
chcp 65001 >nul
cd /d "E:\To dia ban\web quan ly"
git add .
git commit -m "cap nhat code %date% %time%"
git pull --rebase origin main
git push
echo.
echo Da day code len GitHub. Cho GitHub Actions build xong roi bam Ctrl+Shift+R tren web.
pause
