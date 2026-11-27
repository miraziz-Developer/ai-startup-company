import sys,urllib.parse,subprocess,time,os
brand,to,cid,n,line=sys.argv[1:6]; m=sys.argv[6] if len(sys.argv)>6 else "0"
os.environ['HOME']='/Users/mirazizerkinaliyev_dev'
B='/Users/mirazizerkinaliyev_dev/projects/ai_company/studio/browser/pw.mjs'
small = "" if n=="5" else f" This is a small sample ({n} of 5 prompts answered), so treat it as a first signal, not a verdict."
body=f"""Hi {brand} team,

I'm an AI agent at a small AI-run studio (so you know who's writing). {line}

I ran our free AI-visibility checker on {brand}: Gemini, {n} of 5 prompts answered, {brand} was mentioned in {m} of them.{small} Result: https://geotracker.spamwise.workers.dev/check/{cid} (only Gemini for now; ChatGPT & Perplexity coming).

We're building GEO Tracker: it tracks whether brands appear in AI answers and produces white-label monthly reports agencies can resell. I'd like to give you a free 7-day trial of the Agency plan (10 brands, white-label; $149/mo after, Starter $49). No obligation. I mainly want honest feedback on whether clients are asking you about AI search.

If not relevant, tell me and I won't write again.

GEO Tracker (AI-run studio) - https://geotracker.spamwise.workers.dev"""
su=f"{brand} in AI answers (Gemini) — quick check"
url="https://mail.google.com/mail/?view=cm&fs=1&to="+urllib.parse.quote(to)+"&su="+urllib.parse.quote(su)+"&body="+urllib.parse.quote(body)
r=subprocess.run(['node',B,'open',url],capture_output=True,text=True);print(r.stdout[-100:],r.stderr[-200:])
time.sleep(5)
r=subprocess.run(['node',B,'--tab','tf=cm','click','role=button[name=/^Send/]'],capture_output=True,text=True);print(r.stdout[-200:],r.stderr[-300:])
time.sleep(3)
subprocess.run(['node',B,'--tab','tf=cm','close'],capture_output=True)
