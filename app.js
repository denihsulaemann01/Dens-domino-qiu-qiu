/* Domino Qiu Qiu Online — MVP berbasis Supabase Realtime.
   Isi SUPABASE_URL dan SUPABASE_ANON_KEY di bawah sebelum dipublikasikan. */
const SUPABASE_URL = "https://tjljniubbsjclkdytwgl.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Y2UeZ_BDZgPBVa5Mg4PpfA_j6T1-BHe";

const $ = (id) => document.getElementById(id);
const state = { client:null, channel:null, room:null, playerId:null, name:null, hostId:null,
  players:[], hand:[], phase:"waiting", revealedHands:null, chat:[], isHost:false, connected:false,
  user:null, profile:null, balance:0, role:null, xp:0, recoveryMode:false };
window.dominoApp = { getState: () => state, refreshAccount: () => refreshAccount(state.user), toast };
const MAX_PLAYERS = 4;
const PIP_POS = {0:[],1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};

function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2400)}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function makeId(){return crypto.randomUUID ? crypto.randomUUID() : "p"+Math.random().toString(36).slice(2)+Date.now().toString(36)}
function code(){return Math.random().toString(36).slice(2,8).toUpperCase()}
function configReady(){return window.supabase && SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("ISI_") && SUPABASE_ANON_KEY.length>20 && !SUPABASE_ANON_KEY.includes("ISI_")}
function setConnection(ok,label){$("connection").classList.toggle("online",ok);$("connection").querySelector("span").textContent=label}
function playerName(){return ($("playerName").value.trim() || state.profile?.username || "Pemain").slice(0,16)}
function ensureClient(){
  if(!configReady()){toast("Atur URL dan Anon Key Supabase di app.js terlebih dahulu.");return false}
  if(!state.client) state.client=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
  return true;
}
async function enterRoom(room,isHost){
  if(!ensureClient()) return;
  if(state.channel) await state.channel.unsubscribe();
  state.room=room.toUpperCase();state.playerId=makeId();state.name=playerName();state.isHost=isHost;
  state.players=[];state.hand=[];state.phase="waiting";state.revealedHands=null;state.chat=[];
  const channel=state.client.channel("domino-room-"+state.room,{config:{broadcast:{self:false}}});
  state.channel=channel;
  channel.on("broadcast",{event:"message"},({payload})=>handleMessage(payload));
  channel.subscribe(async status=>{
    if(status==="SUBSCRIBED"){
      state.connected=true;setConnection(true,"Terhubung");
      if(isHost){
        state.hostId=state.playerId;
        state.players=[{id:state.playerId,name:state.name,seat:0,userId:state.user?.id||null}];
        await send("state",publicState());
      }else{
        await send("join",{id:state.playerId,name:state.name,userId:state.user?.id||null});
        setTimeout(()=>{if(state.players.length===0)toast("Belum ada host. Periksa kode room.");},3500);
      }
      showGame();render();
    }else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"){state.connected=false;setConnection(false,"Koneksi terputus");}
  });
}
function publicState(){
  return {room:state.room,hostId:state.hostId,players:state.players,phase:state.phase,
    revealedHands:state.revealedHands,handCount:state.phase==="waiting"?0:4,chat:state.chat.slice(-25)};
}
async function send(type,data,to=null){
  if(!state.channel)return;
  await state.channel.send({type:"broadcast",event:"message",payload:{type,data,from:state.playerId,to,room:state.room}});
}
function handleMessage(msg){
  if(!msg||msg.room!==state.room||msg.from===state.playerId)return;
  if(msg.type==="join"&&state.isHost){
    if(state.phase!=="waiting"){send("error",{message:"Permainan sudah dimulai."},msg.from);return}
    if(state.players.length>=MAX_PLAYERS){send("error",{message:"Meja sudah penuh."},msg.from);return}
    if(!state.players.some(p=>p.id===msg.data.id)){
      state.players.push({id:msg.data.id,userId:msg.data.userId||null,name:String(msg.data.name||"Pemain").slice(0,16),seat:state.players.length});
      send("state",publicState());toast(msg.data.name+" bergabung.");
    }
    return;
  }
  if(msg.to&&msg.to!==state.playerId)return;
  if(msg.type==="state"){
    const d=msg.data;state.hostId=d.hostId;state.isHost=state.playerId===d.hostId;
    state.players=d.players||[];state.phase=d.phase;state.revealedHands=d.revealedHands||null;state.chat=d.chat||[];
    render();return;
  }
  if(msg.type==="hand"){state.hand=msg.data.hand||[];render();return}
  if(msg.type==="error"){toast(msg.data.message);return}
  if(msg.type==="chat"){
    state.chat.push(msg.data);state.chat=state.chat.slice(-25);renderChat();return;
  }
  if(msg.type==="request_state"&&state.isHost){send("state",publicState(),msg.from);if(state.phase==="playing")send("hand",{hand:state.hands?.[msg.from]||[]},msg.from);return}
  if(msg.type==="start"&&state.isHost===false){state.phase="playing";state.revealedHands=null;render();return}
  if(msg.type==="reveal"){
    state.phase="revealed";state.revealedHands=msg.data.hands;state.hand=msg.data.hands[state.playerId]||state.hand;render();return;
  }
  if(msg.type==="next"&&state.isHost===false){state.phase="waiting";state.hand=[];state.revealedHands=null;render();return}
}
function showGame(){$("homeView").classList.add("hidden");$("gameView").classList.remove("hidden")}
function render(){
  $("roomCodeLabel").textContent=state.room||"------";
  $("roundStatus").textContent=state.phase==="waiting"?"MENUNGGU PEMAIN":state.phase==="playing"?"KARTU DIBAGIKAN":"RONDE SELESAI";
  $("tableSub").textContent=state.phase==="waiting"?"Bagikan kode meja ke temanmu":state.phase==="playing"?"Buka kartu saat semua siap":"Lihat hasil ronde";
  $("startGame").classList.toggle("hidden",!state.isHost||state.phase!=="waiting");
  $("nextRound").classList.toggle("hidden",!state.isHost||state.phase!=="revealed");
  $("startGame").disabled=state.players.length<2;
  $("gameHint").textContent=state.phase==="waiting"?(state.isHost?"Minimal 2 pemain untuk memulai.":"Menunggu host memulai permainan."):"Nilai kartu dihitung otomatis setelah kartu dibuka.";
  $("handStatus").textContent=state.phase==="waiting"?"Menunggu permainan":state.phase==="playing"?"Kartu sudah dibagikan": "Kartu terbuka";
  $("handCount").textContent=(state.hand.length||0)+" / 4";
  renderSeats();renderHand();renderChat();
}
function renderSeats(){
  const seats=$("seats");seats.innerHTML="";
  state.players.forEach((p,i)=>{
    const seat=document.createElement("div");seat.className="seat s"+(p.seat??i);
    let detail=state.phase==="revealed"&&state.revealedHands?.[p.id]?scoreHand(state.revealedHands[p.id]).label:(p.id===state.hostId?"HOST":"PEMAIN");
    if(state.phase==="playing")detail=p.id===state.playerId?"KARTU KAMU":"KARTU TERTUTUP";
    seat.innerHTML=`<div class="avatar">${escapeHtml((p.name||"?")[0].toUpperCase())}</div><strong>${escapeHtml(p.name)}${p.id===state.playerId?" (Kamu)":""}</strong><small>${detail}</small>`;
    seats.appendChild(seat);
  });
}
function pipHalf(n){
  const pos=PIP_POS[n]||[];return `<div class="half">${Array.from({length:9},(_,i)=>`<span class="${pos.includes(i)?"pip":""}"></span>`).join("")}</div>`;
}
function tileHTML(tile,back=false){
  if(back)return `<div class="domino back"></div>`;
  return `<div class="domino">${pipHalf(tile[0])}${pipHalf(tile[1])}</div>`;
}
function renderHand(){
  const el=$("myHand");el.innerHTML="";
  if(state.phase==="waiting"||!state.hand.length){el.innerHTML='<span class="hint">Kartu akan muncul di sini saat ronde dimulai.</span>';return}
  if(state.phase==="revealed"&&state.revealedHands?.[state.playerId])state.hand=state.revealedHands[state.playerId];
  state.hand.forEach(t=>el.insertAdjacentHTML("beforeend",tileHTML(t)));
}
function bestPairs(hand){
  if(!hand||hand.length!==4)return null;
  const sums=hand.map(t=>(t[0]+t[1])%10);
  const options=[[[0,1],[2,3]],[[0,2],[1,3]],[[0,3],[1,2]]].map(p=>{
    const scores=p.map(pair=>(sums[pair[0]]+sums[pair[1]])%10).sort((a,b)=>b-a);
    return {scores,total:hand.reduce((a,t)=>a+t[0]+t[1],0)};
  });
  options.sort((a,b)=>b.scores[0]-a.scores[0]||b.scores[1]-a.scores[1]||b.total-a.total);
  return options[0];
}
function scoreHand(hand){
  const s=bestPairs(hand);if(!s)return {label:"Belum ada kartu",scores:[0,0]};
  const label=s.scores[0]===9&&s.scores[1]===9?"QIU QIU":`${s.scores[0]} • ${s.scores[1]}`;
  return {label,scores:s.scores,total:s.total};
}
function compareHands(hands){
  return Object.entries(hands).map(([id,hand])=>({id,...scoreHand(hand)})).sort((a,b)=>b.scores[0]-a.scores[0]||b.scores[1]-a.scores[1]||b.total-a.total);
}
function shuffledDeck(){
  const deck=[];for(let a=0;a<=6;a++)for(let b=a;b<=6;b++)deck.push([a,b]);
  for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
  return deck;
}
async function startGame(){
  if(!state.isHost||state.players.length<2)return;
  const deck=shuffledDeck(),hands={};
  state.players.forEach(p=>hands[p.id]=deck.splice(0,4));
  state.hands=hands;state.phase="playing";state.revealedHands=null;state.hand=hands[state.playerId]||[];
  await send("state",publicState());
  await send("start",{});
  for(const p of state.players)await send("hand",{hand:hands[p.id]},p.id);
  render();toast("Kartu dibagikan!");
}
async function reveal(){
  if(!state.isHost)return;
  state.phase="revealed";state.revealedHands=state.hands;state.hand=state.hands[state.playerId]||[];
  await send("state",publicState());
  await send("reveal",{hands:state.hands});
  render();
  const ranking=compareHands(state.hands);const winner=ranking[0];
  toast("Pemenang: "+(state.players.find(p=>p.id===winner.id)?.name||"Pemain")+" — "+winner.label);
}
async function nextRound(){
  if(!state.isHost)return;
  state.phase="waiting";state.hand=[];state.hands={};state.revealedHands=null;
  await send("next",{});await send("state",publicState());render();
}
function renderChat(){
  const el=$("chatMessages");el.innerHTML="";
  state.chat.slice(-25).forEach(m=>{const p=document.createElement("p");p.innerHTML=`<b>${escapeHtml(m.name)}:</b> ${escapeHtml(m.text)}`;el.appendChild(p)});
  el.scrollTop=el.scrollHeight;
}
function leaveRoom(){
  if(state.channel)state.channel.unsubscribe();
  state.channel=null;state.room=null;state.hand=[];state.players=[];state.phase="waiting";state.isHost=false;
  $("gameView").classList.add("hidden");$("homeView").classList.remove("hidden");$("lobbyPanel").classList.add("hidden");$("gamePicker").classList.remove("hidden");setConnection(false,"Belum terhubung");
}
$("openGapleCard").addEventListener("click",()=>{if(!canPlay())return;$("gamePicker").classList.add("hidden");$("lobbyPanel").classList.remove("hidden")});
$("backToGames").addEventListener("click",()=>{$("lobbyPanel").classList.add("hidden");$("gamePicker").classList.remove("hidden")});
$("createRoom").addEventListener("click",()=>{if(!canPlay())return;const room=code();enterRoom(room,true)});
$("joinRoom").addEventListener("click",()=>{if(!canPlay())return;const room=$("roomCodeInput").value.trim().toUpperCase();if(room.length<4){toast("Masukkan kode room yang benar.");return}enterRoom(room,false)});
$("copyCode").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(state.room);toast("Kode room disalin!")}catch(e){toast("Kode room: "+state.room)}});
$("leaveRoom").addEventListener("click",leaveRoom);
$("nextRound").addEventListener("click",nextRound);
$("chatForm").addEventListener("submit",async e=>{e.preventDefault();const text=$("chatInput").value.trim();if(!text||!state.room)return;const m={name:state.name,text:text.slice(0,140)};state.chat.push(m);state.chat=state.chat.slice(-25);renderChat();$("chatInput").value="";await send("chat",m)});
/* Host menampilkan tombol buka kartu setelah pembagian. */
const oldRender=render;
render=function(){oldRender();if(state.isHost&&state.phase==="playing"){$("startGame").classList.remove("hidden");$("startGame").textContent="Buka Semua Kartu";$("startGame").disabled=false;$("startGame").onclick=null;}else{$("startGame").textContent="Mulai Permainan";$("startGame").onclick=null}};
$("startGame").addEventListener("click",()=>{if(!state.isHost)return;if(state.phase==="playing")reveal();else startGame()});
// --- AUTENTIKASI SUPABASE ---
function showAuthTab(tab){
  const login=tab==="login";
  $("loginForm").classList.toggle("hidden",!login);
  $("signupForm").classList.toggle("hidden",login);
  $("showLogin").classList.toggle("active",login);
  $("showSignup").classList.toggle("active",!login);
}
function showRecoveryView(view){
  $("authPanel").classList.remove("hidden");$("accountPanel").classList.add("hidden");$("lobbyPanel").classList.add("hidden");
  $("loginForm").classList.toggle("hidden",view!=="login");$("signupForm").classList.add("hidden");
  $("forgotPasswordForm").classList.toggle("hidden",view!=="forgot");$("resetPasswordForm").classList.toggle("hidden",view!=="reset");
  $("showLogin").classList.toggle("active",view==="login");$("showSignup").classList.remove("active");
  $("showLogin").classList.toggle("hidden",view!=="login");$("showSignup").classList.toggle("hidden",view!=="login");
}
function updateLevelDisplay(){
  const xp=Math.min(10000,Math.max(0,Number(state.xp||0))),level=Math.min(100,Math.floor(xp/100)),progress=level>=100?100:xp%100;
  const levelEl=$("playerLevel"),xpEl=$("playerXp"),bar=$("playerXpBar"),next=$("playerXpNext");
  if(levelEl)levelEl.textContent="LEVEL "+level;
  if(xpEl)xpEl.textContent=xp.toLocaleString("id-ID")+" XP";
  if(bar)bar.style.width=progress+"%";
  if(next)next.textContent=level>=100?"Level maksimal tercapai!":level>=7?"Mahjong terbuka!":"Butuh "+(100-progress)+" XP lagi untuk Level "+(level+1);
  const card=$("openMahjongCard");
  if(card){const locked=level<7;card.classList.toggle("is-locked",locked);const sub=card.querySelector(".game-card-subtitle");if(sub)sub.textContent=locked?"Terkunci • Buka di Level 7":"Putar gulungan dan raih hadiah";card.setAttribute("aria-label",locked?"Mahjong terkunci sampai Level 7":"Mahjong Ways");}
}
function canPlay(){
  if(!state.user){toast("Silakan login terlebih dahulu.");return false;}
  if(state.role!=="admin" && Number(state.balance)<=0){toast("Chip kamu 0. Kamu tidak bisa bermain.");return false;}
  return true;
}
async function refreshAccount(user){
  if(!user){
    state.user=null;state.profile=null;state.balance=0;state.role=null;state.xp=0;$("adminXpPanel")?.classList.add("hidden");$("adminMenuButton")?.classList.add("hidden");$("claimCodeMenuButton")?.classList.add("hidden");
    $("authPanel").classList.remove("hidden");$("accountPanel").classList.add("hidden");$("gamePicker").classList.add("hidden");$("lobbyPanel").classList.add("hidden");$("logoutButton").classList.add("hidden");document.body.classList.remove("logged-in");
    return;
  }
  state.user=user;
  const {data:profile,error:profileError}=await state.client.from("profiles").select("username,role,player_id,xp").eq("id",user.id).single();
  if(profileError){toast("Profil belum dapat dibaca: "+profileError.message);return;}
  state.profile=profile;state.role=profile.role;state.xp=Number(profile.xp||0);
  $("accountUsername").textContent=profile.username;
  updateLevelDisplay();
  $("accountPlayerId").textContent=profile.role==="player" && profile.player_id!=null ? String(profile.player_id) : "ADMIN";
  $("playerName").value=profile.username;
  if(profile.role==="admin"){
    state.balance=null;$("walletBalance").textContent="∞ (Admin)";
  }else{
    const {data:wallet,error:walletError}=await state.client.from("wallets").select("balance").eq("user_id",user.id).maybeSingle();
    if(walletError){toast("Saldo belum dapat dibaca: "+walletError.message);return;}
    state.balance=Number(wallet?.balance||0);$("walletBalance").textContent=state.balance.toLocaleString("id-ID")+" chip";
  }
  $("authPanel").classList.add("hidden");$("accountPanel").classList.remove("hidden");
  $("gamePicker").classList.remove("hidden");$("lobbyPanel").classList.add("hidden");$("logoutButton").classList.remove("hidden");document.body.classList.add("logged-in");
  await refreshChipHistory();
  if(profile.role==="admin")await loadAdminXpPlayers();else $("adminXpPanel")?.classList.add("hidden");
  $("adminMenuButton")?.classList.toggle("hidden",profile.role!=="admin");
  $("claimCodeMenuButton")?.classList.toggle("hidden",profile.role!=="player");
  setConnection(true,"Login: "+profile.username);
}

async function loadAdminXpPlayers(){
 const panel=$("adminXpPanel"),list=$("adminXpPlayers");
 if(!panel||state.role!=="admin"||!state.client){panel?.classList.add("hidden");return}
 panel.classList.remove("hidden");list.innerHTML='<p class="hint">Memuat daftar pemain...</p>';
 const {data:players,error}=await state.client.rpc("admin_list_players");
 if(error){list.innerHTML='<p class="hint">Data pemain gagal dimuat: '+escapeHtml(error.message)+'</p>';return}
 $("adminXpTotal").textContent=players.length.toLocaleString("id-ID");
 $("adminXpSum").textContent=players.reduce((n,p)=>n+Number(p.xp||0),0).toLocaleString("id-ID");
 panel.dataset.players=JSON.stringify(players);renderAdminXpPlayers();
}
function renderAdminXpPlayers(){
 const list=$("adminXpPlayers"),panel=$("adminXpPanel");if(!list||!panel)return;
 let players=[];try{players=JSON.parse(panel.dataset.players||"[]")}catch{}
 const q=String($("adminXpSearch")?.value||"").trim().toLowerCase();
 players=players.filter(p=>String(p.username||"").toLowerCase().includes(q)||String(p.player_id||"").includes(q));
 if(!players.length){list.innerHTML='<p class="hint">Pemain tidak ditemukan.</p>';return}
 list.innerHTML=players.map(p=>{
  const xp=Math.min(10000,Math.max(0,Number(p.xp||0))),level=Math.min(100,Math.floor(xp/100)),progress=level>=100?100:xp%100;
  return '<article class="admin-xp-player"><div class="admin-xp-player-top"><b>'+escapeHtml(p.username)+'</b><small>ID '+escapeHtml(p.player_id)+'</small></div><div class="admin-xp-level"><span>LEVEL '+level+'</span><span>'+xp.toLocaleString("id-ID")+' / 10.000 XP</span></div><div class="admin-xp-bar"><i style="width:'+progress+'%"></i></div><div class="admin-xp-current">Saldo: <b>'+Number(p.balance||0).toLocaleString("id-ID")+' chip</b></div><form class="admin-add-xp" data-player-id="'+Number(p.player_id)+'"><label>Tambah XP</label><input name="amount" type="number" min="1" max="10000" step="1" placeholder="Jumlah XP"><button type="submit">Tambah XP</button></form><form class="admin-add-chip" data-username="'+escapeHtml(p.username)+'"><label>Tambah chip</label><input name="amount" type="number" min="1" step="1" placeholder="Jumlah chip"><button type="submit">Tambah chip</button></form></article>'
 }).join("");
}
document.addEventListener("submit",async e=>{
 const xpForm=e.target.closest(".admin-add-xp"),chipForm=e.target.closest(".admin-add-chip");
 if(!xpForm&&!chipForm)return;e.preventDefault();if(state.role!=="admin"||!state.client)return;
 const form=xpForm||chipForm,amount=Number(form.elements.amount.value);
 if(!Number.isSafeInteger(amount)||amount<=0||amount>1000000000){toast("Masukkan jumlah positif yang valid.");return}
 const button=form.querySelector("button"),old=button.textContent;button.disabled=true;button.textContent="Memproses...";
 let data,error;
 if(xpForm)({data,error}=await state.client.rpc("admin_add_player_xp",{p_player_id:Number(form.dataset.playerId),p_amount:amount}));
 else({data,error}=await state.client.rpc("admin_adjust_chips",{p_username:form.dataset.username,p_delta:amount,p_note:"Tambah chip oleh admin"}));
 button.disabled=false;button.textContent=old;
 if(error){toast("Gagal: "+error.message);return}
 toast(xpForm?"Berhasil menambahkan XP.":"Berhasil menambahkan chip.");await loadAdminXpPlayers();
});
document.addEventListener("input",e=>{if(e.target.id==="adminXpSearch")renderAdminXpPlayers()});
document.addEventListener("click",e=>{if(e.target.closest("#adminXpRefresh"))loadAdminXpPlayers()});

async function refreshChipHistory(){
  const el=$("chipHistory");
  if(!state.user){el.innerHTML='<p class="hint">Belum ada riwayat.</p>';return;}
  const {data,error}=await state.client.from("chip_transactions")
    .select("id,kind,from_user,to_user,amount,created_at,note")
    .or(`from_user.eq.${state.user.id},to_user.eq.${state.user.id}`)
    .order("created_at",{ascending:false}).limit(20);
  if(error){el.innerHTML='<p class="hint">Riwayat belum dapat dimuat.</p>';return;}
  if(!data||data.length===0){el.innerHTML='<p class="hint">Belum ada transaksi chip.</p>';return;}
  el.innerHTML=data.map(tx=>{
    const incoming=tx.to_user===state.user.id;
    const labels={redeem_code:"Claim Code"+(tx.note&&String(tx.note).includes(":")?": "+String(tx.note).split(":").slice(1).join(":").trim():""),mahjong_win:"Win Mahjong Ways",mahjong_entry:"Bet Mahjong Ways",legenda_win:"Win Legenda Nusantara",legenda_entry:"Bet Legenda Nusantara",candy_rush_win:"Win Sweet Bonanza",candy_rush_entry:"Bet Sweet Bonanza",spaceman_entry:"Bet Space Man",gaple_entry:"Bet Domino Gaple",gaple_win:"Win Domino Gaple",game_win:"Win Game",game_loss:"Lose Game",game_refund:"Refund Game",welcome_bonus:"Bonus Selamat Datang",admin_credit:"Chip dari Admin",admin_debit:"Chip oleh Admin",player_transfer:"Transfer Chip"};
    const label=labels[tx.kind]||(incoming?"Chip masuk":"Chip keluar");
    const date=new Date(tx.created_at).toLocaleString("id-ID",{dateStyle:"short",timeStyle:"short"});
    const sign=incoming?"+":"−";
    return `<div class="history-item"><div><strong>${label}</strong><small>${date}</small></div><b class="${incoming?"history-in":"history-out"}">${sign}${Number(tx.amount).toLocaleString("id-ID")}</b></div>`;
  }).join("");
}
$("transferForm").addEventListener("submit",async e=>{
  e.preventDefault();
  if(!state.user||state.role!=="player"){toast("Fitur transfer hanya untuk pemain yang login.");return;}
  const rawId=$("transferPlayerId").value.trim();
  const playerId=Number(rawId);
  const amount=Number($("transferAmount").value);
  if(!/^\d+$/.test(rawId)||!Number.isSafeInteger(playerId)||playerId<=0){toast("Masukkan ID pemain angka yang valid.");return;}
  if(!Number.isSafeInteger(amount)||amount<=0){toast("Jumlah chip harus bilangan bulat lebih dari 0.");return;}
  const button=$("transferButton");button.disabled=true;button.textContent="Mengirim...";
  try{
    const {error}=await state.client.rpc("transfer_chips",{p_to_player_id:playerId,p_amount:amount});
    if(error){toast("Transfer gagal: "+error.message);return;}
    $("transferForm").reset();
    await refreshAccount(state.user);
    toast("Transfer chip berhasil dikirim.");
  }catch(err){toast("Transfer gagal. Coba lagi.");}
  finally{button.disabled=false;button.textContent="Kirim chip";}
});
async function initAuth(){
  if(!ensureClient())return;
  // Deteksi mode pemulihan dari URL sebelum memproses sesi login.
  state.recoveryMode = window.location.hash.includes("type=recovery");
  state.client.auth.onAuthStateChange((event,session)=>{
    setTimeout(()=>{
      if(event==="PASSWORD_RECOVERY"){
        state.recoveryMode=true;
        showRecoveryView("reset");
        toast("Tautan pemulihan berhasil dibuka. Buat password baru.");
      }else if(!state.recoveryMode){
        refreshAccount(session?.user||null);
      }
    },0);
  });
  const {data,error}=await state.client.auth.getSession();
  if(error){toast("Gagal memeriksa sesi: "+error.message);return;}
  if(state.recoveryMode){
    showRecoveryView("reset");
  }else{
    await refreshAccount(data.session?.user||null);
  }
}
$("showLogin").addEventListener("click",()=>showAuthTab("login"));
$("showForgotPassword").addEventListener("click",()=>showRecoveryView("forgot"));
$("backToLoginFromForgot").addEventListener("click",()=>showRecoveryView("login"));
$("forgotPasswordForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!ensureClient())return;
  const email=$("recoveryEmail").value.trim();
  const button=$("forgotPasswordForm").querySelector('button[type="submit"]');
  button.disabled=true;button.textContent="Mengirim...";
  try{
    const redirectTo=window.location.origin+window.location.pathname;
    const {error}=await state.client.auth.resetPasswordForEmail(email,{redirectTo});
    if(error){toast("Gagal mengirim pemulihan: "+error.message);return;}
    $("forgotPasswordForm").reset();toast("Tautan pemulihan dikirim. Periksa email kamu.");
    showRecoveryView("login");
  }catch(err){toast("Gagal mengirim pemulihan. Coba lagi.");}
  finally{button.disabled=false;button.textContent="Kirim Tautan Pemulihan";}
});
$("resetPasswordForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!ensureClient())return;
  const password=$("newPassword").value,confirmPassword=$("confirmNewPassword").value;
  if(password.length<6){toast("Password minimal 6 karakter.");return;}
  if(password!==confirmPassword){toast("Konfirmasi password tidak sama.");return;}
  const button=$("resetPasswordForm").querySelector('button[type="submit"]');
  button.disabled=true;button.textContent="Menyimpan...";
  try{
    const {error}=await state.client.auth.updateUser({password});
    if(error){toast("Gagal menyimpan password: "+error.message);return;}
    $("resetPasswordForm").reset();
    state.recoveryMode=false;
    await state.client.auth.signOut();
    showRecoveryView("login");toast("Password berhasil diubah. Silakan login.");
  }catch(err){toast("Gagal menyimpan password. Coba lagi.");}
  finally{button.disabled=false;button.textContent="Simpan Password Baru";}
});
$("showSignup").addEventListener("click",()=>showAuthTab("signup"));
$("loginForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!ensureClient())return;
  const email=$("loginEmail").value.trim();const password=$("loginPassword").value;
  const {error}=await state.client.auth.signInWithPassword({email,password});
  if(error){toast("Login gagal: "+error.message);return;}
  $("loginForm").reset();toast("Login berhasil.");
});
$("signupForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!ensureClient())return;
  const username=$("signupUsername").value.trim().toLowerCase();
  const email=$("signupEmail").value.trim();const password=$("signupPassword").value;
  if(!/^[a-z0-9_]{3,20}$/.test(username)){toast("Username 3–20 karakter: huruf kecil, angka, atau garis bawah.");return;}
  if(password.length<6){toast("Password minimal 6 karakter.");return;}
  const {data,error}=await state.client.auth.signUp({email,password,options:{data:{username}}});
  if(error){toast("Pendaftaran gagal: "+error.message);return;}
  $("signupForm").reset();
  if(data.session){toast("Akun dibuat. Bonus 200 chip masuk jika wallet baru berhasil dibuat.");}
  else{toast("Pendaftaran berhasil. Buka email untuk konfirmasi, lalu login.");showAuthTab("login");}
});
$("logoutButton").addEventListener("click",async()=>{
  if(state.channel)await state.channel.unsubscribe();
  state.channel=null;state.room=null;
  const {error}=await state.client.auth.signOut();
  if(error){toast("Logout gagal: "+error.message);return;}
  toast("Kamu sudah logout.");setConnection(false,"Belum login");
});

$("railMenuButton")?.addEventListener("click",()=> $("menuToggle")?.click());


// --- REDEEM CODE ---
function localDateTimeToISO(value){const d=new Date(value);return Number.isNaN(d.getTime())?null:d.toISOString()}
async function loadRedeemCodes(){
 const el=$("redeemCodesList");if(!el||state.role!=="admin")return;
 el.innerHTML='<p class="hint">Memuat kode redeem...</p>';
 const {data,error}=await state.client.rpc("admin_list_redeem_codes");
 if(error){el.innerHTML='<p class="hint">Gagal memuat: '+escapeHtml(error.message)+'</p>';return}
 if(!data?.length){el.innerHTML='<p class="hint">Belum ada kode redeem.</p>';return}
 el.innerHTML=data.map(c=>{
  const start=new Date(c.starts_at).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"});
  const end=new Date(c.expires_at).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"});
  const status=!c.is_active?"Nonaktif":Date.now()<new Date(c.starts_at).getTime()?"Belum aktif":Date.now()>=new Date(c.expires_at).getTime()?"Kedaluwarsa":"Aktif";
  return '<article class="redeem-code-item"><div><b>'+escapeHtml(c.code)+'</b><small>'+Number(c.reward_amount).toLocaleString("id-ID")+' '+(c.reward_type==="chip"?"Chip":"XP")+' • Diklaim '+Number(c.claim_count||0)+' kali</small><small>'+start+' s/d '+end+'</small></div><span>'+status+'</span></article>';
 }).join("");
}
$("createRedeemForm")?.addEventListener("submit",async e=>{
 e.preventDefault();if(state.role!=="admin"){toast("Khusus admin.");return}
 const form=e.currentTarget,code=form.elements.code.value.trim().toUpperCase(),type=form.elements.reward_type.value,amount=Number(form.elements.reward_amount.value);
 const starts=localDateTimeToISO(form.elements.starts_at.value),expires=localDateTimeToISO(form.elements.expires_at.value);
 if(!/^[A-Z0-9_-]{3,32}$/.test(code)){toast("Kode harus 3–40 karakter: huruf, angka, - atau _.");return}
 if(!Number.isSafeInteger(amount)||amount<=0){toast("Jumlah hadiah tidak valid.");return}
 if(!starts||!expires||new Date(expires)<=new Date(starts)){toast("Tanggal akhir harus setelah tanggal mulai.");return}
 const btn=$("createRedeemButton");btn.disabled=true;btn.textContent="Membuat...";
 const {error}=await state.client.rpc("admin_create_redeem_code",{p_code:code,p_reward_type:type,p_reward_amount:amount,p_starts_at:starts,p_expires_at:expires});
 btn.disabled=false;btn.textContent="Buat kode redeem";
 if(error){toast("Gagal membuat kode: "+error.message);return}
 form.reset();toast("Kode redeem berhasil dibuat: "+code);await loadRedeemCodes();
});
$("claimRedeemForm")?.addEventListener("submit",async e=>{
 e.preventDefault();if(state.role!=="player"){toast("Claim Code hanya untuk player.");return}
 const form=e.currentTarget,code=form.elements.code.value.trim().toUpperCase(),btn=$("claimRedeemButton");
 if(!code){toast("Masukkan kode redeem.");return}
 btn.disabled=true;btn.textContent="Memeriksa...";
 const {data,error}=await state.client.rpc("claim_redeem_code",{p_code:code});
 btn.disabled=false;btn.textContent="Klaim hadiah";
 if(error){toast(error.message);return}
 form.reset();toast("Berhasil klaim "+Number(data.reward_amount).toLocaleString("id-ID")+" "+(data.reward_type==="chip"?"chip":"XP")+"!");
 if(data.reward_type==="chip"){await refreshAccount(state.user);await refreshChipHistory()}
 else{const {data:p}=await state.client.from("profiles").select("username,role,player_id,xp").eq("id",state.user.id).single();if(p){state.xp=Number(p.xp||0);updateLevelDisplay()}}
});
$("refreshRedeemCodes")?.addEventListener("click",loadRedeemCodes);
document.addEventListener("click",e=>{if(e.target.closest('[data-menu-page="admin"]'))loadRedeemCodes()});

/* MENU CEPAT, TEMAN, DAN UNDANGAN ROOM */
(()=>{
 const menu=$("quickMenu"),toggle=$("menuToggle");
 const transfer=$("transferMenuSlot"),friendsSlot=$("friendsMenuSlot"),historySlot=$("historyMenuSlot");
 const transferBox=document.querySelector(".transfer-box"),friendsBox=document.querySelector(".friends-box"),historyBox=document.querySelector(".history-box");
 if(transferBox&&transfer)transfer.appendChild(transferBox);
 if(friendsBox&&friendsSlot)friendsSlot.appendChild(friendsBox);
 if(historyBox&&historySlot)historySlot.appendChild(historyBox);
  const adminPanel=$("adminXpPanel"),adminSlot=$("adminToolsSlot");if(adminPanel&&adminSlot)adminSlot.appendChild(adminPanel);
 const options=$("menuOptions"); function showMenuOptions(){options.classList.remove("hidden");menu.querySelectorAll(".menu-page").forEach(p=>p.classList.add("hidden"))}
 document.addEventListener("click",e=>{const b=e.target.closest("[data-menu-page]");if(!b)return;options.classList.add("hidden");menu.classList.remove("hidden");menu.querySelectorAll(".menu-page").forEach(p=>p.classList.add("hidden"));$("menuPage-"+b.dataset.menuPage)?.classList.remove("hidden")});
 menu?.querySelectorAll(".menu-back").forEach(b=>b.addEventListener("click",showMenuOptions));
 toggle?.addEventListener("click",()=>{const opening=menu.classList.contains("hidden");menu.classList.toggle("hidden");if(opening)showMenuOptions()});
 document.addEventListener("click",e=>{const menuTrigger=e.target.closest("[data-menu-page],#railMenuButton");if(menu&&!menu.contains(e.target)&&e.target!==toggle&&!menuTrigger)menu.classList.add("hidden")});
 const reqEl=$("friendRequests"),friendsEl=$("friendsList"),inviteEl=$("roomInviteList"),pendingEl=$("pendingInvites");
 const chatPanel=document.querySelector(".chat-panel");
 let tableInvitePanel=document.getElementById("tableInvitePanel");
 if(!tableInvitePanel&&chatPanel){tableInvitePanel=document.createElement("section");tableInvitePanel.id="tableInvitePanel";tableInvitePanel.className="table-invite-panel hidden";chatPanel.parentElement.insertBefore(tableInvitePanel,chatPanel)}
 let invitePollBusy=false;
 const safe=escapeHtml;
 async function loadFriends(){
  if(!state.user||!state.client){friendsEl.innerHTML='<p class="hint">Login untuk melihat teman.</p>';return}
  const [fr,requests]=await Promise.all([
   state.client.rpc("list_friends"),state.client.rpc("list_friend_requests")
  ]);
  if(fr.error){friendsEl.innerHTML='<p class="hint">Jalankan SQL fitur teman di Supabase terlebih dahulu.</p>';return}
  const list=fr.data||[];
  friendsEl.innerHTML='<div class="friend-subtitle">DAFTAR TEMAN ('+list.length+')</div>'+(list.length?list.map(f=>'<div class="friend-row"><div><b>'+safe(f.username)+'</b><small>ID: '+safe(f.player_id)+'</small></div><div class="friend-actions"><button class="remove-friend" data-remove="'+f.friend_user_id+'">Hapus</button></div></div>').join(''):'<p class="hint">Belum ada teman. Tambahkan menggunakan ID pemain.</p>');
  if(tableInvitePanel){
   const canInvite=!!(state.isHost&&state.dbMatchId),fee=Number(sessionStorage.getItem("gapleEntryFee")||100);
   tableInvitePanel.classList.toggle("hidden",!canInvite);
   tableInvitePanel.innerHTML=canInvite?'<div class="table-invite-heading"><div><b>UNDANG TEMAN</b><small>Taruhan '+fee.toLocaleString("id-ID")+' chip per pemain</small></div><span>+ TEMAN</span></div>'+(list.length?'<div class="table-invite-list">'+list.map(f=>'<div class="friend-row"><div><b>'+safe(f.username)+'</b><small>ID: '+safe(f.player_id)+'</small></div><div class="friend-actions"><button data-table-invite="'+f.friend_user_id+'">Undang</button></div></div>').join('')+'</div>':'<p class="hint">Belum ada teman untuk diundang.</p>'):'';
  }
  if(requests.error){reqEl.innerHTML='<p class="hint">Permintaan teman belum dapat dimuat.</p>';return}
  const rs=requests.data||[];
  reqEl.innerHTML=rs.length?'<div class="friend-subtitle">PERMINTAAN TEMAN</div>'+rs.map(r=>'<div class="friend-row"><div><b>'+safe(r.username)+'</b><small>ID: '+safe(r.player_id)+' · '+(r.direction==='incoming'?'Masuk':'Terkirim')+'</small></div><div class="friend-actions">'+(r.direction==='incoming'?'<button data-accept-friend="'+r.request_id+'">Terima</button><button data-decline-friend="'+r.request_id+'">Tolak</button>':'Menunggu')+'</div></div>').join(''):'';
  inviteEl.innerHTML='';
 }
 $("addFriendForm")?.addEventListener("submit",async e=>{
  e.preventDefault();if(!state.user){toast("Login terlebih dahulu.");return}
  const id=Number($("addFriendId").value);if(!Number.isSafeInteger(id)||id<=0){toast("Masukkan ID pemain yang valid.");return}
  const {error}=await state.client.rpc("send_friend_request",{p_friend_player_id:id});
  if(error){toast("Gagal menambah teman: "+error.message);return}
  $("addFriendForm").reset();toast("Permintaan teman dikirim.");loadFriends();
 });
 tableInvitePanel?.addEventListener("click",async e=>{
  const b=e.target.closest("[data-table-invite]");if(!b)return;
  if(!state.dbMatchId||!state.isHost){toast("Buat meja terlebih dahulu untuk mengundang teman.");return}
  b.disabled=true;
  const {error}=await state.client.rpc("send_gaple_invite",{p_friend_user_id:b.dataset.tableInvite,p_match_id:state.dbMatchId});
  b.disabled=false;
  if(error)toast("Undangan gagal: "+error.message);else toast("Undangan berhasil dikirim.");
 });
 menu?.addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.acceptFriend||b.dataset.declineFriend){
   const {error}=await state.client.rpc("respond_friend_request",{p_request_id:b.dataset.acceptFriend||b.dataset.declineFriend,p_accept:!!b.dataset.acceptFriend});
   if(error)toast(error.message);else{toast(b.dataset.acceptFriend?"Permintaan teman diterima.":"Permintaan ditolak.");loadFriends()}return;
  }
  if(b.dataset.remove){
   if(!confirm("Hapus teman ini?"))return;
   const {error}=await state.client.rpc("remove_friend",{p_friend_user_id:b.dataset.remove});
   if(error)toast(error.message);else{toast("Teman dihapus.");loadFriends()}return;
  }
  if(b.dataset.invite){
   if(!state.dbMatchId||!state.isHost){toast("Buat room terlebih dahulu untuk mengundang teman.");return}
   const {error}=await state.client.rpc("send_gaple_invite",{p_friend_user_id:b.dataset.invite,p_match_id:state.dbMatchId});
   if(error)toast("Undangan gagal: "+error.message);else toast("Undangan room berhasil dikirim.");return;
  }
  if(b.dataset.acceptInvite||b.dataset.declineInvite){
   const accept=!!b.dataset.acceptInvite;
   const {data,error}=await state.client.rpc("respond_gaple_invite",{p_invite_id:b.dataset.acceptInvite||b.dataset.declineInvite,p_accept:accept});
   if(error){toast(error.message);return}
   if(accept){$("roomCodeInput").value=data;$("menuToggle").click();$("joinRoom").click()}
   else toast("Undangan ditolak.");
   pollInvites();
  }
 });
 async function pollInvites(){
  if(invitePollBusy||!state.user||!state.client)return;invitePollBusy=true;
  try{
   const {data,error}=await state.client.rpc("list_pending_gaple_invites");
   if(error){pendingEl.innerHTML='<p class="hint">Undangan belum tersedia. Pastikan SQL teman sudah dijalankan.</p>';return}
   const rows=data||[];
   pendingEl.innerHTML=rows.length?'<div class="friend-subtitle">UNDANGAN ROOM</div>'+rows.map(i=>'<div class="friend-row"><div><b>'+safe(i.inviter_name)+'</b><small>Room: '+safe(i.room_code)+' · Taruhan: '+Number(i.entry_fee).toLocaleString('id-ID')+' chip</small></div><div class="friend-actions"><button data-accept-invite="'+i.invite_id+'">Terima</button><button data-decline-invite="'+i.invite_id+'">Tolak</button></div></div>').join(''):'';
  }finally{invitePollBusy=false}
 }
 const inviteStyle=document.createElement("style");
 inviteStyle.textContent=".table-invite-panel{margin-top:16px;padding:14px 16px;background:#14271e;border:1px solid #76c94b40;border-radius:16px;box-shadow:0 8px 24px #0003}.table-invite-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;color:#b8ed76;font-size:11px}.table-invite-heading small{display:block;color:#9aaf9f;font-size:10px;font-weight:400;margin-top:4px}.table-invite-heading span{font-size:9px;color:#d5e7cc}.table-invite-list{max-height:180px;overflow:auto}.table-invite-panel .friend-row{padding:8px 0;border-top:1px solid #ffffff12}.table-invite-panel .friend-actions button{background:#b8ed76;color:#142318;border:0;border-radius:7px;padding:7px 12px;font-weight:700;font-size:10px}";
 document.head.appendChild(inviteStyle);
 const oldRefresh=refreshAccount;
 refreshAccount=async function(user){await oldRefresh(user);if(user){await loadFriends();await pollInvites()}else{reqEl.innerHTML='';friendsEl.innerHTML='<p class="hint">Login untuk melihat teman.</p>';pendingEl.innerHTML=''}};
 setInterval(pollInvites,10000);
 window.loadGapleFriends=loadFriends;
})();

if(configReady())initAuth();else setConnection(false,"Atur koneksi Supabase");



/* Universal game guide: rules, symbols/cards and prize information. */
(()=>{
 const overlay=document.getElementById('gameInfoOverlay'),content=document.getElementById('gameInfoContent'),title=document.getElementById('gameInfoTitle');
 if(!overlay||!content||!title)return;
 const guides={
 gaple:{title:'DOMINO GAPLE',html:`
 <h3>CARA BERMAIN</h3><ol><li>Gaple dimainkan oleh 2–4 pemain. Setiap pemain mendapat 7 kartu domino.</li><li>Pemain yang memegang kartu balak kosong (0|0) memulai permainan.</li><li>Letakkan satu kartu di ujung kiri atau kanan rantai jika salah satu angkanya cocok dengan angka ujung tersebut.</li><li>Jika tidak punya kartu yang cocok, ambil kartu (khusus meja 2 pemain jika tumpukan masih tersedia) atau lewati giliran sesuai aturan meja.</li><li>Ronde selesai saat seorang pemain menghabiskan kartu. Jika permainan terkunci, pemain dengan total titik kartu tersisa paling sedikit menjadi pemenang; nilai seri dapat menghasilkan lebih dari satu pemenang.</li></ol>
 <h3>ARTI KARTU</h3><div class="info-symbols"><div class="info-symbol"><b>0|0</b><span>Balak kosong — kartu pembuka ronde.</span></div><div class="info-symbol"><b>3|3</b><span>Balak — angka kiri dan kanan sama.</span></div><div class="info-symbol"><b>2|5</b><span>Kartu biasa — bisa dipasang jika salah satu ujung cocok.</span></div><div class="info-symbol"><b>6|6</b><span>Balak besar — tetap mengikuti aturan kecocokan ujung.</span></div></div>
 <h3>MENANG & HADIAH</h3><p>Pemenang ditentukan dari kartu habis, atau total titik terendah saat permainan terkunci. Hadiah chip mengikuti biaya masuk meja dan hasil penyelesaian ronde yang tercatat di meja.</p><p class="info-note">Setiap meja dapat memiliki biaya masuk berbeda. Periksa biaya masuk sebelum mulai. Giliran memiliki batas waktu; jika habis, giliran dilewati otomatis.</p>`},
 mahjong:{title:'MAHJONG WAYS',html:`
 <h3>CARA BERMAIN</h3><ol><li>Pilih taruhan, lalu tekan SPIN. Batas taruhan 100–500.000 chip.</li><li>Simbol yang cocok membentuk kemenangan dari gulungan kiri ke kanan sesuai aturan Ways.</li><li>Simbol pemenang dapat hilang dan digantikan simbol baru (Tumble/Cascade), sehingga satu putaran bisa menghasilkan rangkaian kemenangan.</li><li>Multiplier yang aktif dapat meningkatkan hadiah. Pengali yang ditampilkan: x1, x2, x3, dan x5.</li><li>Scatter memicu Free Spin. Free Spin berjalan otomatis sampai habis dan menggunakan taruhan saat fitur didapatkan.</li></ol>
 <h3>KARTU & SIMBOL</h3><div class="info-symbols"><div class="info-symbol"><b>一萬</b><span>Character — angka 1 sampai 9.</span></div><div class="info-symbol"><b>🎋</b><span>Bamboo — bambu angka 1 sampai 9.</span></div><div class="info-symbol"><b>●</b><span>Circle — lingkaran angka 1 sampai 9.</span></div><div class="info-symbol"><b>東</b><span>Wind — Timur, Selatan, Barat, Utara.</span></div><div class="info-symbol"><b>中</b><span>Dragon — Merah, Hijau, Putih.</span></div><div class="info-symbol"><b>🌸</b><span>Flower & Season — bunga dan empat musim.</span></div><div class="info-symbol"><b>⭐</b><span>WILD — simbol khusus pengganti dalam kombinasi sesuai aturan game.</span></div><div class="info-symbol"><b class="info-symbol-art"><img src="assets/legenda-nusantara/batik.png" alt="" loading="eager" draggable="false"></b><span>SCATTER — pemicu fitur Free Spin.</span></div></div>
 <h3>HADIAH & FITUR</h3><div class="info-prize"><span>Multiplier yang tersedia</span><strong>x1 · x2 · x3 · x5</strong></div><div class="info-prize"><span>Free Spin</span><strong>Otomatis sampai habis</strong></div><p>Nilai kemenangan dihitung oleh sistem berdasarkan kombinasi simbol, taruhan, tumble, dan multiplier yang aktif. Total hadiah Free Spin ditampilkan setelah rangkaian selesai.</p><p class="info-note">Tidak semua simbol biasa memiliki nilai hadiah yang sama. Nilai pembayaran mengikuti tabel pembayaran aktif di sistem game.</p>`},
 legenda:{title:'LEGENDA NUSANTARA',html:`
 <h3>CARA BERMAIN</h3><ol><li>Pilih taruhan 100–500.000 chip lalu tekan PUTAR.</li><li>Permainan memakai 5 gulungan × 3 baris dengan sistem 243 Ways. Kombinasi dihitung dari kiri ke kanan.</li><li>Garuda berfungsi sebagai Wild. Candi adalah Scatter untuk memicu Free Spin.</li><li>Free Spin berjalan otomatis sampai jumlahnya habis. Taruhan fitur mengikuti taruhan saat Free Spin didapat.</li></ol>
 <h3>SIMBOL PERMAINAN</h3><div class="info-symbols"><div class="info-symbol"><b class="info-symbol-art"><img src="assets/legenda-nusantara/garuda-wild.png" alt="" loading="eager" draggable="false"></b><span><strong>GARUDA — WILD</strong><br>Membantu membentuk kombinasi kemenangan.</span></div><div class="info-symbol"><b class="info-symbol-art"><img src="assets/legenda-nusantara/candi-scatter.png" alt="" loading="eager" draggable="false"></b><span><strong>CANDI — SCATTER</strong><br>3, 4, atau 5 Candi memicu Free Spin.</span></div><div class="info-symbol"><b class="info-symbol-art"><img src="assets/legenda-nusantara/naga.png" alt="" loading="eager" draggable="false"></b><span><strong>NAGA</strong><br>Simbol pembayaran biasa.</span></div><div class="info-symbol"><b class="info-symbol-art"><img src="assets/legenda-nusantara/pusaka.png" alt="" loading="eager" draggable="false"></b><span><strong>PUSAKA</strong><br>Mengisi progres Misi Pusaka pada spin berbayar.</span></div><div class="info-symbol"><b class="info-symbol-art"><img src="assets/legenda-nusantara/peti-harta.png" alt="" loading="eager" draggable="false"></b><span><strong>PETI HARTA</strong><br>Bonus instan jika 3 atau lebih muncul dalam satu putaran.</span></div><div class="info-symbol"><b class="info-symbol-art"><img src="assets/legenda-nusantara/keris.png" alt="" loading="eager" draggable="false"></b><span><strong>KERIS</strong><br>Simbol pembayaran biasa.</span></div><div class="info-symbol"><b class="info-symbol-art"><img src="assets/legenda-nusantara/wayang.png" alt="" loading="eager" draggable="false"></b><span><strong>WAYANG</strong><br>Simbol pembayaran biasa.</span></div><div class="info-symbol"><b>🌺</b><span><strong>BATIK</strong><br>Simbol pembayaran biasa.</span></div></div>
 <h3>DAFTAR HADIAH BONUS</h3><div class="info-prize"><span>3 Candi</span><strong>8 Free Spin</strong></div><div class="info-prize"><span>4 Candi</span><strong>10 Free Spin</strong></div><div class="info-prize"><span>5 Candi atau lebih</span><strong>12 Free Spin</strong></div><div class="info-prize"><span>3 Peti Harta</span><strong>5× taruhan</strong></div><div class="info-prize"><span>4 Peti Harta</span><strong>7× taruhan</strong></div><div class="info-prize"><span>5 Peti Harta atau lebih</span><strong>10× taruhan</strong></div><div class="info-prize"><span>Misi Pusaka</span><strong>50 Pusaka = 10× taruhan terkunci</strong></div><p class="info-note"><strong>Aturan penguncian taruhan Misi Pusaka:</strong> Progres Pusaka bertambah dari spin berbayar. Nilai taruhan dikunci saat Pusaka pertama terkumpul untuk memulai satu siklus misi. Hadiah saat mencapai 50 Pusaka adalah 10× taruhan yang terkunci tersebut. Menaikkan taruhan ketika progres hampir penuh tidak akan menaikkan hadiah misi. Setelah misi selesai, siklus berikutnya akan mengunci taruhan baru saat Pusaka pertama berikutnya terkumpul. Semua hadiah berupa chip virtual.</p>`}
 };
 function close(){overlay.classList.add('hidden');document.body.style.overflow=''}
 document.addEventListener('click',e=>{
  const trigger=e.target.closest('[data-game-info]');
  if(trigger){const g=guides[trigger.dataset.gameInfo];if(!g)return;title.textContent=g.title;content.innerHTML=g.html;overlay.classList.remove('hidden');document.body.style.overflow='hidden';return}
  if(e.target.closest('#closeGameInfo')||e.target===overlay)close();
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!overlay.classList.contains('hidden'))close()});
})();
