-- AI Ofis: start/stop the AI agents' office with one click.
-- Stay-open app: while it runs the agents may work; quitting it (Cmd+Q) lets them rest.

property ofisCmd : "/bin/sh \"$HOME/.paperclip-studio/ofis\""
property logFile : "\"$HOME/.paperclip-studio/logs/app.log\""

on run
	showMenu()
end run

on reopen
	showMenu()
end reopen

on showMenu()
	set statusText to do shell script ofisCmd & " status 2>&1 | head -2 || true"
	try
		set choice to button returned of (display dialog "AI Ofis" & return & return & statusText ¬
			buttons {"To'xtatish", "Ofisni ochish", "Ishga tushirish"} default button "Ishga tushirish" ¬
			with title "AI Ofis")
	on error number -128 -- dialog closed
		return
	end try
	if choice is "Ishga tushirish" then
		do shell script "mkdir -p \"$HOME/.paperclip-studio/logs\"; " & ofisCmd & " start >> " & logFile & " 2>&1 &"
		display notification "Agentlar ishga tushyapti (1-2 daqiqa). Ilova ochiq tursa, ishlashadi." with title "AI Ofis"
	else if choice is "To'xtatish" then
		do shell script ofisCmd & " stop >> " & logFile & " 2>&1 || true"
		display notification "Agentlar dam olyapti." with title "AI Ofis"
	else
		open location "http://127.0.0.1:3100/office.html?c=TES"
	end if
end showMenu

on quit
	do shell script ofisCmd & " stop >> " & logFile & " 2>&1 || true"
	continue quit
end quit
