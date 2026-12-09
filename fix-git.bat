@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ========================================
echo   DANG SUA LOI GIT REBASE...
echo ========================================
echo.

echo [1/6] Dang huy rebase dang do...
git rebase --abort 2>nul
if exist ".git\rebase-merge" (
    echo    - Xoa thu muc rebase-merge...
    rmdir /s /q ".git\rebase-merge"
)
if exist ".git\rebase-apply" (
    rmdir /s /q ".git\rebase-apply"
)

echo [2/6] Chuyen ve nhanh main...
git checkout main 2>nul
git checkout -B main 2>nul

echo [3/6] Lay code moi nhat tu GitHub...
git fetch origin
git reset --hard origin/main

echo [4/6] Them tat ca thay doi hien tai...
git add .

echo [5/6] Tao commit moi...
git commit -m "cap nhat code %date% %time%" 2>nul
if errorlevel 1 (
    echo    - Khong co thay doi moi de commit (binh thuong)
)

echo [6/6] Day code len GitHub...
git push origin main

echo.
echo ========================================
echo   HOAN TAT!
echo ========================================
echo.
echo Bay gio ban co the chay lai day-code.bat binh thuong.
echo.
pause
