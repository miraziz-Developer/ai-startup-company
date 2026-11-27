import { page } from "./layout.js";
import { esc } from "../lib/util.js";
import { CONSENT_TEXT } from "../checker.js";

export const checkPage = (engineNote, preload = null) => page({
  title: "Free AI visibility check — does Gemini recommend your brand? | GEO Tracker",
  desc: "Free one-minute check: ask Gemini 5 buyer-style questions about your category and see whether your brand and competitors are mentioned.",
  path: "/check",
  body: `<main class="wrap"><section class="hero"><h1>Free AI visibility check</h1>
<p>Enter a brand and its category. We ask Gemini 5 buyer-style questions and show whether the brand is mentioned. No login needed.</p></section>
<div class="note" id="engines">${esc(engineNote)} Answers vary between runs — treat this as a sample.</div>
<form class="f" id="f"><label>Brand name</label><input name="brand" maxlength="60" placeholder="Acme CRM" required>
<label>Website</label><input name="website" placeholder="acmecrm.com" required>
<label>Category</label><input name="category" maxlength="80" placeholder="CRM software for small agencies" required>
<label>Up to 2 competitors (optional, comma separated)</label><input name="competitors" placeholder="HubSpot, Pipedrive">
<p><button class="btn" id="go">Run the check</button></p><div id="err"></div><div id="prog" class="mut" hidden>Asking the AI engines… this takes 20–60 seconds.</div></form>
<div id="out"></div></main>
<script>window.__PRELOAD__=${JSON.stringify(preload).replace(/</g, "\\u003c")};window.__CONSENT__=${JSON.stringify(CONSENT_TEXT)};</script>
<script>${CLIENT_JS}</script>`,
});

const CLIENT_JS = `
const $=s=>document.querySelector(s);
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let cur=null;
function render(d){
  cur=d;const o=$('#out');
  let h='<h2>Result for '+E(d.brand)+'</h2><div class="card"><div class="big">Mentioned in '+d.mentioned+'/'+d.total+'</div><p class="mut">Engines checked: '+d.engines.map(E).join(', ')+'. Answers vary between runs.</p></div>';
  d.rows.forEach((r,i)=>{
    h+='<div class="row"><div>'+E(r.prompt)+'</div><div>'+(!r.answered?'<span class="mut">No answer (engine busy)</span>':r.mentioned?'<span class="yes">✓ Mentioned</span>':'<span class="no">✗ Not mentioned</span>')+'</div>';
    if(r.competitors&&r.competitors.length)h+='<div class="small">Your competitors named: '+r.competitors.map(c=>'<span class="badge">'+E(c)+'</span>').join('')+'</div>';
    if(r.others&&r.others.length)h+='<div class="small">Brands named instead: '+r.others.map(c=>'<span class="badge">'+E(c)+'</span>').join('')+'</div>';
    if(d.unlocked){h+='<details><summary>Full answer and sources</summary><pre class="ans">'+E(r.answer)+'</pre>'+((r.citations||[]).length?'<div class="small">Sources: '+r.citations.map(u=>'<div>'+E(u)+'</div>').join('')+'</div>':'<div class="small mut">No sources were returned for this answer.</div>')+'</details>';}
    h+='</div>';});
  if(!d.unlocked){h+='<div class="card"><h3>Unlock the full report</h3><p class="mut">See every full answer and its sources. Enter your email and we keep a link to this report.</p><form class="f" id="u"><label>Email</label><input type="email" name="email" required><p><label style="font-weight:400"><input type="checkbox" name="consent"> '+E(window.__CONSENT__)+'</label></p><button class="btn">Show full report</button><div id="uerr"></div></form></div>';}
  else h+='<div class="note">Permanent link to this report (valid 7 days): <a href="/check/'+E(d.id)+'">/check/'+E(d.id)+'</a></div>';
  h+='<div class="card" style="margin-top:16px"><h3>Track this every week and send white-label reports</h3><p class="mut">Start the 7-day trial — no card needed.</p><a class="btn" href="/app">Start 7-day trial</a></div>';
  o.innerHTML=h;o.scrollIntoView({behavior:'smooth'});
  const u=$('#u');if(u)u.onsubmit=async e=>{e.preventDefault();const f=new FormData(u);$('#uerr').innerHTML='';
    const r=await fetch('/api/check/'+cur.id+'/unlock',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:f.get('email'),consent:f.get('consent')==='on'})});
    const j=await r.json();if(!r.ok){$('#uerr').innerHTML='<div class="err">'+E(j.error)+'</div>';return;}
    j.id=cur.id;render(j);};
}
$('#f').onsubmit=async e=>{e.preventDefault();const f=new FormData($('#f'));$('#err').innerHTML='';$('#go').disabled=true;$('#prog').hidden=false;
  try{const r=await fetch('/api/check',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...Object.fromEntries(f),src:new URLSearchParams(location.search).get('src')||''})});
    const j=await r.json();if(!r.ok)$('#err').innerHTML='<div class="err">'+E(j.error||'Something went wrong. Please try again.')+'</div>';else render(j);
  }catch(x){$('#err').innerHTML='<div class="err">Network error. Please try again.</div>';}
  $('#go').disabled=false;$('#prog').hidden=true;};
if(window.__PRELOAD__)render(window.__PRELOAD__);
`;
