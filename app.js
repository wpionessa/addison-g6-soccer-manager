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
function render(){const z=totals(),cash=z.payments+z.fundraising-z.expenses,owed=Math.max(0,players.length*50-z.payments);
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
