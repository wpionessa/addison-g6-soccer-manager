// Addison G6 Girls Soccer Manager. Configure Supabase URL and anon key below.
const SUPABASE_URL = "https://lekzilredpolazrytmjo.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_RyIQsdF1t6jenCUuGId1Yw_dopCMXXr";
const $ = id => document.getElementById(id);
const roster = [
["Aiken","16","GL"],["Bean","2","GM"],["Bottum","99","GM"],["Carr","3","GM"],["Decamp","22","GM"],["Goho","5","GL"],["Herrington","21","WM"],["Hyde","24","GM"],["Knickerbocker","13","GM"],["Knight","11","GXL"],["Magnuson","12","WS"],["Makarick","14","GXL"],["Monroe","4","GL"],["Mourhess","31","GM"],["Phelan","29","GXL"],["Pionessa","20","GXL"],["Risley","00","GM"],["Sindlinger","9","WM"],["Vance","10","GL"]];
const paid = new Set(["Goho","Herrington","Knight","Monroe","Mourhess","Phelan","Pionessa","Risley","Sindlinger","Vance"]);
let sb=null, season=null, players=[], txs=[], events=[];
const money=n=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(Number(n||0));
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function msg(id,t){$(id).textContent=t}
function setupTabs(){document.querySelectorAll("#tabs button").forEach(b=>b.onclick=()=>{document.querySelectorAll("#tabs button").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".tab").forEach(x=>x.classList.add("hidden"));$(b.dataset.tab).classList.remove("hidden")})}
function showApp(){ $("setup").classList.add("hidden");$("app").classList.remove("hidden");$("logout").classList.remove("hidden"); }
function showLogin(){ $("setup").classList.remove("hidden");$("app").classList.add("hidden");$("logout").classList.add("hidden"); }
async function auth(mode){if(!sb){msg("authmsg","First connect the app to your Supabase project using the setup guide.");return}
 const email=$("email").value.trim(),password=$("password").value;if(!email||password.length<8){msg("authmsg","Enter your email and a password with at least 8 characters.");return}
 msg("authmsg","Please wait…");const r=mode==="signup"?await sb.auth.signUp({email,password}):await sb.auth.signInWithPassword({email,password});
 if(r.error){msg("authmsg",r.error.message);return} if(mode==="signup"&&!r.data.session){msg("authmsg","Account created. Check your email to confirm, then sign in.");return} await loadApp();}
async function loadApp(){showApp();const u=(await sb.auth.getUser()).data.user;
 let q=await sb.from("seasons").select("*").eq("owner_id",u.id).eq("is_active",true).limit(1).maybeSingle();
 if(q.error){alert(q.error.message);return}
 if(!q.data){q=await sb.from("seasons").insert({owner_id:u.id,name:"Current Season",is_active:true}).select().single();if(q.error){alert(q.error.message);return}}
 season=q.data;
 let p=await sb.from("players").select("*").eq("season_id",season.id).order("last_name");
 if(p.error){alert(p.error.message);return} players=p.data||[];
 if(players.length===0){const seed=roster.map(([last_name,jersey_number,jersey_size])=>({owner_id:u.id,season_id:season.id,last_name,jersey_number,jersey_size}));p=await sb.from("players").insert(seed).select();if(p.error){alert(p.error.message);return}players=p.data;
 const initial=players.filter(x=>paid.has(x.last_name)).map(x=>({owner_id:u.id,season_id:season.id,player_id:x.id,kind:"payment",description:"Initial team payment",amount:50,method:"Not specified",transaction_date:new Date().toISOString().slice(0,10)}));
 const ins=await sb.from("transactions").insert(initial);if(ins.error)alert("Roster saved, but initial payments need attention: "+ins.error.message);
 }
 await refresh();}
async function refresh(){const u=(await sb.auth.getUser()).data.user;
 const [p,t,e]=await Promise.all([sb.from("players").select("*").eq("season_id",season.id).order("last_name"),sb.from("transactions").select("*,players(last_name,jersey_number)").eq("season_id",season.id).order("transaction_date",{ascending:false}),sb.from("events").select("*").eq("season_id",season.id).order("event_date")]);
 if(p.error||t.error||e.error){alert((p.error||t.error||e.error).message);return}players=p.data;txs=t.data;events=e.data;render();}
function totals(){const sum=k=>txs.filter(t=>t.kind===k).reduce((a,t)=>a+Number(t.amount),0);return {payments:sum("payment"),expenses:sum("expense"),fundraising:sum("fundraiser")}}
function ensureReportButton(){
 let panel=$("reportPanel");
 if(!panel){panel=document.createElement("div");panel.id="reportPanel";panel.className="panel";panel.innerHTML='<h3>Parent financial report</h3><p class="tiny">Generate one report for the whole team or a statement for a specific player.</p><label for="reportPlayer">Report for</label><select id="reportPlayer"><option value="all">Complete team</option></select> <button id="teamReport">Generate report / PDF</button><p id="reportmsg" class="notice"></p>';const finances=$("finances");finances.insertBefore(panel,finances.firstChild.nextSibling);}
 const picker=$("reportPlayer");
 if(picker){const selected=picker.value||"all";picker.innerHTML='<option value="all">Complete team</option>'+players.map(p=>`<option value="${p.id}">${esc(p.last_name)} #${esc(p.jersey_number)}</option>`).join("");picker.value=players.some(p=>p.id===selected)?selected:"all";}
 $("teamReport").onclick=generateTeamReport;
}
function generateTeamReport(){
 const z=totals(),count=Math.max(players.length,1),expenseShare=z.expenses/count,fundShare=z.fundraising/count;
 const fmt=n=>money(n),today=new Date().toLocaleDateString("en-US");
 const selectedId=$("reportPlayer")?.value||"all", selectedPlayer=players.find(p=>p.id===selectedId)||null, reportPlayers=selectedPlayer?[selectedPlayer]:players;
 const paymentRows=reportPlayers.map(p=>{const items=txs.filter(t=>t.kind==="payment"&&t.player_id===p.id);const paidTotal=items.reduce((a,t)=>a+Number(t.amount||0),0);const due=expenseShare-fundShare-paidTotal;return {p,items,paidTotal,due};});
 const itemRows=(kind)=>txs.filter(t=>t.kind===kind).slice().sort((a,b)=>String(a.transaction_date).localeCompare(String(b.transaction_date))).map(t=>`<tr><td>${esc(t.transaction_date||"")}</td><td>${esc(t.description||kind)}</td><td class="num">${fmt(t.amount)}</td>${selectedPlayer&&kind==="expense"?`<td class="num">${fmt(Number(t.amount||0)/count)}</td>`:""}</tr>`).join("")||`<tr><td colspan="${selectedPlayer&&kind==="expense"?4:3}">None recorded</td></tr>`;
 const playerRows=paymentRows.map(x=>`<tr><td>${esc(x.p.last_name)} #${esc(x.p.jersey_number)}</td><td class="num">${fmt(expenseShare)}</td><td class="num">${fmt(fundShare)}</td><td class="num">${fmt(x.paidTotal)}</td><td class="num"><b>${fmt(x.due)}</b></td></tr>`).join("");
 const paymentDetails=paymentRows.filter(x=>x.items.length).map(x=>`<h3>${esc(x.p.last_name)} #${esc(x.p.jersey_number)} — ${fmt(x.paidTotal)}</h3><table><thead><tr><th>Date</th><th>Description</th><th>Method</th><th class="num">Amount</th></tr></thead><tbody>${x.items.map(t=>`<tr><td>${esc(t.transaction_date||"")}</td><td>${esc(t.description||"Payment")}</td><td>${esc(t.method||"")}</td><td class="num">${fmt(t.amount)}</td></tr>`).join("")}</tbody></table>`).join("")||'<p>No player payments recorded.</p>';
 const reportTitle=selectedPlayer?`PLAYER FINANCIAL STATEMENT — ${esc(selectedPlayer.last_name)} #${esc(selectedPlayer.jersey_number)}`:"TEAM FINANCIAL REPORT";
 const summary=selectedPlayer?`<div>Expense share<b>${fmt(expenseShare)}</b></div><div>Fundraising credit<b>${fmt(fundShare)}</b></div><div>Payments received<b>${fmt(paymentRows[0].paidTotal)}</b></div><div>Balance due / (credit)<b>${fmt(paymentRows[0].due)}</b></div>`:`<div>Payments received<b>${fmt(z.payments)}</b></div><div>Team expenses<b>${fmt(z.expenses)}</b></div><div>Fundraising income<b>${fmt(z.fundraising)}</b></div><div>Team cash balance<b>${fmt(z.payments+z.fundraising-z.expenses)}</b></div>`;
 const html=`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Addison G6 Team Financial Report</title><style>
 body{font:14px Arial,sans-serif;color:#222;margin:28px}h1{color:#641f35;margin-bottom:4px}h2{color:#641f35;border-bottom:2px solid #641f35;padding-bottom:6px;margin-top:28px}h3{font-size:14px;margin:18px 0 6px}.sub{color:#555;margin-top:0}.summary{display:flex;flex-wrap:wrap;gap:12px;margin:18px 0}.summary div{border:1px solid #bbb;padding:10px;min-width:135px;flex:1}.summary b{display:block;font-size:18px;margin-top:5px}table{width:100%;border-collapse:collapse;margin:8px 0 20px;font-size:12px}th{background:#641f35;color:white;text-align:left}th,td{padding:8px 6px;border:1px solid #ccc}.num{text-align:right;white-space:nowrap}.note{font-size:11px;color:#555;margin-top:20px}.actions{margin:20px 0}button{background:#641f35;color:white;border:0;padding:12px 18px;border-radius:6px;font-size:15px}@media print{body{margin:12mm}.actions{display:none}h2{break-after:avoid}tr{break-inside:avoid}table{break-inside:auto}}
 </style></head><body><div class="actions"><button onclick="window.print()">Print / Save as PDF</button></div><h1>ADDISON G6 GIRLS SOCCER</h1><p class="sub">${reportTitle} · ${esc(season.name)} · Prepared ${today}</p><div class="summary">${summary}</div><h2>Player balances</h2><table><thead><tr><th>Player</th><th class="num">Expense share</th><th class="num">Fundraising credit</th><th class="num">Paid</th><th class="num">Balance due / (credit)</th></tr></thead><tbody>${playerRows}</tbody></table><p class="note">Team expenses and fundraising income are divided equally among all ${players.length} rostered players. All recorded player payments, including the initial $50 contribution, are deducted from that player’s share; the initial contribution is not charged again. A negative balance indicates a credit. This report reflects transactions entered in the team manager as of ${today}.</p><h2>Itemized team expenses</h2><table><thead><tr><th>Date</th><th>Description</th><th class="num">Team amount</th>${selectedPlayer?'<th class="num">Player portion</th>':""}</tr></thead><tbody>${itemRows("expense")}</tbody><tfoot><tr><th colspan="2">Total expenses</th><th class="num">${fmt(z.expenses)}</th>${selectedPlayer?`<th class="num">${fmt(expenseShare)}</th>`:""}</tr></tfoot></table><h2>Fundraising income</h2><table><thead><tr><th>Date</th><th>Description</th><th class="num">Amount</th></tr></thead><tbody>${itemRows("fundraiser")}</tbody><tfoot><tr><th colspan="2">Total fundraising</th><th class="num">${fmt(z.fundraising)}</th></tr></tfoot></table><h2>Player payment details</h2>${paymentDetails}</body></html>`;
 const w=window.open("","_blank");if(!w){msg("reportmsg","Safari blocked the report window. Allow pop-ups for this site and try again.");return;}w.document.open();w.document.write(html);w.document.close();msg("reportmsg","Report opened in a new tab. Use Print / Save as PDF to create a PDF to share.");
}
function render(){ensureReportButton();const z=totals(),cash=z.payments+z.fundraising-z.expenses,owed=Math.max(0,players.length*50-z.payments);
 $("seasonlabel").textContent=season.name;$("balance").textContent=money(cash);$("outstanding").textContent=money(owed);$("playercount").textContent=players.length;
 $("received").textContent=$("fReceived").textContent=money(z.payments);$("expenses").textContent=$("fExpenses").textContent=money(z.expenses);$("fundraising").textContent=$("fFundraising").textContent=money(z.fundraising);
 $("players").innerHTML=players.map(p=>`<div class="player"><span class="number">#${esc(p.jersey_number)}</span><div style="flex:1"><strong>${esc(p.last_name)}</strong><small>Jersey size ${esc(p.jersey_size||"—")}</small></div><button class="secondary editPlayer" data-id="${p.id}" style="padding:8px 10px;min-height:36px">Edit</button></div>`).join("");
 $("txPlayer").innerHTML='<option value="">Choose player</option>'+players.map(p=>`<option value="${p.id}">${esc(p.last_name)} #${esc(p.jersey_number)}</option>`).join("");
 $("balances").innerHTML=players.map(p=>{const paid=txs.filter(t=>t.kind==="payment"&&t.player_id===p.id).reduce((a,t)=>a+Number(t.amount),0);const due=(z.expenses/Math.max(players.length,1))-(z.fundraising/Math.max(players.length,1))-paid;return `<div class="balance"><span>${esc(p.last_name)} <small>#${esc(p.jersey_number)}</small></span><b class="money">${money(due)}</b></div>`}).join("");
 $("transactions").innerHTML=txs.length?txs.map(t=>`<div class="tx"><div style="flex:1"><b>${esc(t.description||t.kind)}</b><small>${esc(t.transaction_date)} · ${esc(t.method||"")} ${t.players?"· "+esc(t.players.last_name):""}</small></div><b class="money">${t.kind==="expense"?"−":"+"}${money(t.amount)}</b><div class="rowActions"><button class="secondary editTx" data-id="${t.id}">Edit</button></div></div>`).join(""):'<p class="muted">No transactions yet.</p>';
 const upcoming=events.filter(e=>e.event_date>=new Date().toISOString().slice(0,10));$("nextEvents").innerHTML=upcoming.length?upcoming.slice(0,3).map(e=>`<div class="event"><div><strong>${esc(e.name)}</strong><small>${esc(e.event_type)} · ${esc(e.event_date)} ${esc(e.event_time||"")}</small></div></div>`).join(""):'No upcoming events added yet.';
 $("events").innerHTML=events.length?events.map(e=>`<div class="panel event"><div style="flex:1"><strong>${esc(e.name)}</strong><small>${esc(e.event_type)} · ${esc(e.event_date)} ${esc(e.event_time||"")}</small></div><div class="rowActions"><button class="secondary editEvent" data-id="${e.id}">Edit</button></div></div>`).join(""):'<p class="muted">No events added yet.</p>';
 document.querySelectorAll(".editPlayer").forEach(b=>b.onclick=()=>editPlayer(b.dataset.id));
 document.querySelectorAll(".editTx").forEach(b=>b.onclick=()=>editTx(b.dataset.id));
 document.querySelectorAll(".editEvent").forEach(b=>b.onclick=()=>editEvent(b.dataset.id));
}
async function editPlayer(id){const p=players.find(x=>x.id===id);const name=prompt("Last name",p.last_name);if(name===null)return;const size=prompt("Jersey size",p.jersey_size||"");if(size===null)return;const num=prompt("Jersey number",p.jersey_number);if(num===null)return;const r=await sb.from("players").update({last_name:name.trim(),jersey_size:size.trim(),jersey_number:num.trim()}).eq("id",id);if(r.error)alert(r.error.message);else refresh();}

async function editTx(id){
 const t=txs.find(x=>x.id===id);if(!t)return;
 const kind=prompt("Type: payment, expense, or fundraiser",t.kind);if(kind===null)return;
 const k=kind.trim().toLowerCase();if(!["payment","expense","fundraiser"].includes(k)){alert("Type must be payment, expense, or fundraiser.");return}
 let player_id=null;
 if(k==="payment"){
  const choices=players.map((p,i)=>`${i+1}. ${p.last_name} #${p.jersey_number}`).join("\n");
  const currentIndex=Math.max(0,players.findIndex(p=>p.id===t.player_id))+1;
  const picked=prompt("Choose the player by entering their list number:\n"+choices,String(currentIndex));if(picked===null)return;
  const index=Number(picked)-1;if(!Number.isInteger(index)||index<0||index>=players.length){alert("That player number was not found. No changes were made.");return}
  player_id=players[index].id;
 }
 const description=prompt("Description",t.description||"");if(description===null)return;
 const amount=prompt("Amount in dollars",String(t.amount));if(amount===null)return;
 if(!Number.isFinite(Number(amount))||Number(amount)<=0){alert("Enter an amount greater than zero.");return}
 const method=prompt("Payment method (Venmo, PayPal, Cash, Check, Other)",t.method||"Other");if(method===null)return;
 const date=prompt("Date (YYYY-MM-DD)",t.transaction_date);if(date===null)return;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())){alert("Use the date format YYYY-MM-DD.");return}
 const r=await sb.from("transactions").update({kind:k,player_id,description:description.trim()||k,amount:Number(amount),method:method.trim(),transaction_date:date.trim()}).eq("id",id);
 if(r.error)alert(r.error.message);else await refresh();
}
async function editEvent(id){
 const e=events.find(x=>x.id===id);if(!e)return;
 const name=prompt("Event name",e.name);if(name===null)return;
 const date=prompt("Date (YYYY-MM-DD)",e.event_date);if(date===null)return;
 if(!name.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())){alert("Enter an event name and date in YYYY-MM-DD format.");return}
 const time=prompt("Time (24-hour HH:MM, or leave blank)",e.event_time||"");if(time===null)return;
 if(time.trim()&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time.trim())){alert("Use 24-hour time, such as 18:30.");return}
 const type=prompt("Event type (Game, Practice, Tournament, Other)",e.event_type||"Game");if(type===null)return;
 const r=await sb.from("events").update({name:name.trim(),event_date:date.trim(),event_time:time.trim()||null,event_type:type.trim()||"Other"}).eq("id",id);
 if(r.error)alert(r.error.message);else await refresh();
}
async function addTx(){const kind=$("txType").value,amount=Number($("txAmount").value),player_id=$("txPlayer").value;if(!amount||amount<=0){msg("txmsg","Enter an amount greater than zero.");return}if(kind==="payment"&&!player_id){msg("txmsg","Choose the player who made this payment.");return}
 const u=(await sb.auth.getUser()).data.user;const r=await sb.from("transactions").insert({owner_id:u.id,season_id:season.id,player_id:kind==="payment"?player_id:null,kind,description:$("txDesc").value.trim()||kind,amount,method:$("txMethod").value,transaction_date:new Date().toISOString().slice(0,10)});
 if(r.error){msg("txmsg",r.error.message);return}$("txAmount").value="";$("txDesc").value="";msg("txmsg","Transaction saved.");await refresh();}
async function addEvent(){const name=$("evName").value.trim(),date=$("evDate").value;if(!name||!date){msg("evmsg","Enter an event name and date.");return}const u=(await sb.auth.getUser()).data.user;const r=await sb.from("events").insert({owner_id:u.id,season_id:season.id,name,event_date:date,event_time:$("evTime").value||null,event_type:$("evType").value});if(r.error){msg("evmsg",r.error.message);return}$("evName").value="";msg("evmsg","Event added.");await refresh();}
$("signin").onclick=()=>auth("signin");$("signup").onclick=()=>auth("signup");$("logout").onclick=async()=>{await sb?.auth.signOut();showLogin()};
$("addTx").onclick=addTx;$("addEvent").onclick=addEvent;$("txType").onchange=()=>{$("txPlayer").disabled=$("txType").value!=="payment"};
setupTabs();
if(SUPABASE_URL.startsWith("https://")&&SUPABASE_ANON_KEY.length>20){sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);sb.auth.getSession().then(({data})=>data.session?loadApp():showLogin());sb.auth.onAuthStateChange((event,session)=>{if(event==="SIGNED_IN"&&session&&!season)loadApp()});}else showLogin();
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
