Set WshShell = CreateObject("WScript.Shell")
' %~dp0 behavior isn't available in VBS, so we'll just run the hardcoded path.
batPath = "C:\Users\fukuo\.gemini\antigravity\schema\custom-broadcast-dashboard\custom-broadcast-dashboard\start-app.bat"
' 0 means hide the window
WshShell.Run chr(34) & batPath & chr(34), 0
Set WshShell = Nothing
