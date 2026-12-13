@echo off
title EduBoard Pro - USB Direct Writing Pad Bridge (2ms)
cd /d "%~dp0"
echo Starting EduBoard Pro USB Direct Bridge...
node usb-bridge/server.mjs
pause
