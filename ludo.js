(()=>{'use strict';
const URL='https://tjljniubbsjclkdytwgl.supabase.co';
const KEY='sb_publishable_Y2UeZ_BDZgPBVa5Mg4PpfA_j6T1-BHe';
const $=id=>document.getElementById(id),client=window.supabase.createClient(URL,KEY);
let user=null,profile=null,roomId=null,roomChannel=null,lastDeadline=null,lastRoom=null,botBusy=false,autoFilling=false;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n||0).toLocaleString('id-ID');
function status(s){$('ludoRoomStatus').textContent=s}
async function session(){const {data:{session},error}=await client.auth.getSession();if(error||!session){status('Silakan login di halaman utama VEXALORA terlebih dahulu.');$('ludoCreate').disabled=true;return}user=session.user;const p=await client.from('profiles').select('username,role').eq('id',user.id).single();if(p.error){status('Profil tidak dapat dimuat: '+p.error.message);return}profile=p.data;if(profile.role!=='player'){$('ludoCreate').disabled=true;status('Akun admin tidak dapat bermain.');return}await loadFriends();await loadInvites();status('Login sebagai '+profile.username+'. Pilih taruhan lalu buat room atau gabung dengan kode.')}
async function loadFriends(){const {data,error}=await client.rpc('list_friends');if(error){$('ludoFriendsList').textContent='Daftar teman belum tersedia.';return}const list=data||[];$('ludoFriendsList').innerHTML=list.length?list.map(f=>'<div class="ludo-friend-row"><div><b>'+esc(f.username)+'</b><small>ID pemain: '+esc(f.player_id)+'</small></div><button data-invite="'+esc(f.friend_user_id)+'">Undang</button></div>').join(''):'<p class="ludo-note">Belum ada teman. Tambahkan teman melalui menu Friends.</p>'}
async function loadInvites(){if(!user)return;const {data,error}=await client.rpc('list_ludo_invites');if(error){$('ludoInvitesList').textContent='Undangan belum dapat dimuat.';return}const list=data||[];$('ludoInvitesList').innerHTML=list.length?list.map(i=>'<div class="ludo-invite-row"><span><b>'+esc(i.inviter_name)+'</b><br>Room '+esc(i.room_code)+' · '+fmt(i.entry_fee)+' chip</span><span><button data-accept="'+i.invite_id+'">Terima</button><button data-decline="'+i.invite_id+'">Tolak</button></span></div>').join(''):'<p class="ludo-note">Tidak ada undangan masuk.</p>'}
function subscribeRoom(){if(roomChannel)client.removeChannel(roomChannel);roomChannel=client.channel('ludo-room-'+roomId).on('postgres_changes',{event:'*',schema:'public',table:'ludo_players',filter:'room_id=eq.'+roomId},refreshRoom).on('postgres_changes',{event:'UPDATE',schema:'public',table:'ludo_rooms',filter:'id=eq.'+roomId},refreshRoom).subscribe()}

const LB_COLORS=['red','green','blue','yellow'];
const LB_PATH=(()=>{const a=[];for(let c=0;c<=13;c++)a.push([0,c]);for(let r=1;r<=13;r++)a.push([r,13]);for(let c=12;c>=0;c--)a.push([13,c]);for(let r=12;r>=1;r--)a.push([r,0]);return a.slice(6).concat(a.slice(0,6))})();
const LB_BASES=[[[2,2],[2,4],[4,2],[4,4]],[[2,10],[2,12],[4,10],[4,12]],[[10,2],[10,4],[12,2],[12,4]],[[10,10],[10,12],[12,10],[12,12]]];
const LB_LANES=[[[7,1],[7,2],[7,3],[7,4],[7,5]],[[1,7],[2,7],[3,7],[4,7],[5,7]],[[7,13],[7,12],[7,11],[7,10],[7,9]],[[13,7],[12,7],[11,7],[10,7],[9,7]]];
function renderBoard(room){
 const root=$('ludoBoardGrid');if(!root)return;
 const cells=Array.from({length:225},(_,i)=>{const r=Math.floor(i/15),c=i%15;return '<div class="lb-cell" data-cell="'+r+'-'+c+'"></div>'});
 root.innerHTML=cells.join('');
 const cell=(r,c)=>root.querySelector('[data-cell="'+r+'-'+c+'"]');
 LB_PATH.forEach(([r,c],i)=>{const el=cell(r,c);if(el){el.classList.add('lb-track');if([2,7,15,20,28,33,41,46].includes(i))el.classList.add('lb-safe')}});
 [[0,0,'red'],[0,9,'green'],[9,0,'blue'],[9,9,'yellow']].forEach(([r,c,color])=>{const el=document.createElement('div');el.className='lb-base '+color;el.innerHTML='<div class="lb-base-inner"><i></i><i></i><i></i><i></i></div>';root.appendChild(el)});
 const center=cell(7,7);if(center)center.classList.add('lb-center');
 const brand=document.createElement('div');brand.className='lb-board-brand';brand.innerHTML='V<small>VEXALORA</small>';root.appendChild(brand);
 const state=room.board_state||{},players=state.players||[];
 [[0,0,'red'],[0,9,'green'],[9,0,'blue'],[9,9,'yellow']].forEach(([r,c,color],seat)=>{const base=root.querySelector('.lb-base.'+color);if(!base)return;const inner=base.querySelector('.lb-base-inner');inner.innerHTML='';const player=players.find(p=>Number(p.seat)===seat);(player?.pawns||[-1,-1,-1,-1]).forEach((pos,ix)=>{if(Number(pos)<0){const token=document.createElement('i');token.className='lb-home-token '+color;token.textContent=String(ix+1);inner.appendChild(token)}})});
 const buckets=new Map();
 players.forEach(p=>{const seat=Number(p.seat),color=LB_COLORS[seat]||'red';(p.pawns||[-1,-1,-1,-1]).forEach((pos,ix)=>{
  if(Number(pos)<0)return;
  let coord;if(pos>=57)coord=[7,7];else if(pos>=52)coord=LB_LANES[seat][Math.min(4,pos-52)];else coord=LB_PATH[(seat*13+Number(pos))%52];
  const key=coord.join('-');if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push({p,seat,color,ix,pos});
 })});
 buckets.forEach((tokens,key)=>{const [r,c]=key.split('-').map(Number),el=cell(r,c);if(!el)return;const wrap=document.createElement('div');wrap.className='lb-token-stack';tokens.forEach(t=>{const b=document.createElement('button');b.type='button';b.className='lb-token '+t.color+(t.p.user_id===user?.id?' mine':'');b.textContent=String(t.ix+1);b.title=(t.p.display_name||'Pemain')+' · Pion '+(t.ix+1);b.dataset.pawn=String(t.ix);b.dataset.seat=String(t.seat);const dice=Number(state.last_roll||0),pos=Number(t.pos),legal=state.rolled&&(pos<0?dice===6:pos<57&&pos+dice<=57);b.disabled=!!t.p.is_bot||t.p.user_id!==user?.id||room.current_turn!==user?.id||!legal;b.addEventListener('click',()=>movePawn(t.ix));wrap.appendChild(b)});el.appendChild(wrap)});
}
async function movePawn(index){const {data,error}=await client.rpc('move_ludo_pawn',{p_room_id:roomId,p_pawn_index:index});if(error)status('Gerakan ditolak: '+error.message);else if(data.winner)status('MENANG! Kamu menerima '+fmt(data.pot)+' chip.');await refreshRoom()}

function renderGame(room,players,bots=[]){
 const panel=$('ludoGamePanel'),state=room.board_state||{},playing=room.status==='playing';renderBoard(room);
 const ready=room.status==='waiting'&&room.host_id===user.id&&players.length===room.seat_limit;
 panel.hidden=!(playing||room.status==='finished'||ready);
 $('ludoStartMatch').hidden=!ready;
 if(room.status==='finished'){const humanWinner=players.find(p=>p.user_id===room.winner_id);const botWinner=bots.find(p=>p.seat===room.winner_bot_seat);$('ludoTurnLabel').textContent='Pertandingan selesai. Pemenang: '+(humanWinner?.profiles?.username||botWinner?.display_name||'Pemain');$('ludoRoll').disabled=true;document.querySelectorAll('[data-pawn]').forEach(b=>b.disabled=true);return}
 if(!playing)return;
 const botTurn=room.current_turn_bot_seat!==null&&room.current_turn_bot_seat!==undefined;
 const current=players.find(p=>p.user_id===room.current_turn),currentBot=bots.find(p=>p.seat===room.current_turn_bot_seat);
 $('ludoTurnLabel').textContent=(botTurn?(currentBot?.display_name||'Bot'):(current?.profiles?.username||'Pemain'))+(room.current_turn===user.id?' — GILIRAN KAMU':botTurn?' sedang bermain':' sedang bermain');
 lastDeadline=room.turn_deadline;
 const mine=(state.players||[]).find(p=>p.user_id===user.id);
 const rolled=!!state.rolled,dice=Number(state.last_roll||0);
 $('ludoDice').textContent=dice||'—';
 $('ludoRoll').disabled=botTurn||room.current_turn!==user.id||rolled;
 document.querySelectorAll('[data-pawn]').forEach(b=>{const ix=Number(b.dataset.pawn),pos=Number(mine?.pawns?.[ix]??-1);b.disabled=botTurn||room.current_turn!==user.id||!rolled||pos===57||(pos===-1&&dice!==6)||pos>=0&&pos+dice>57;b.classList.toggle('pawn-ready',!b.disabled);});
 $('ludoPawnState').textContent=mine?'Posisi pion: '+mine.pawns.map((x,i)=>'P'+(i+1)+' '+(x<0?'Markas':x===57?'Finish':x+'/57')).join(' · '):'';
}
async function refreshRoom(){if(!roomId)return;const [r,p,b]=await Promise.all([client.from('ludo_rooms').select('*').eq('id',roomId).single(),client.from('ludo_players').select('seat,user_id,accepted_bet,profiles(username)').eq('room_id',roomId).order('seat'),client.from('ludo_room_bots').select('seat,display_name').eq('room_id',roomId).order('seat')]);if(r.error||p.error)return;const room=r.data,players=p.data||[],bots=b.data||[];lastRoom=room;const roster=[...players.map(x=>({seat:x.seat,name:x.profiles?.username||'Pemain',user_id:x.user_id})),...bots.map(x=>({seat:x.seat,name:x.display_name,is_bot:true}))].sort((a,b)=>a.seat-b.seat);status('ROOM '+room.room_code+' · '+roster.length+'/'+room.seat_limit+' pemain · '+(room.entry_fee===0?'GRATIS':fmt(room.entry_fee)+' chip per pemain')+'.\\n'+roster.map((x,i)=>(i+1)+'. '+x.name+(x.user_id===user.id?' (Kamu)':'')).join('\\n')+'\\n'+(room.status==='waiting'?'Menunggu pemain. Bagikan kode room kepada teman.':'Status: '+room.status));updateLobbyCountdown();renderGame(room,players,bots)}
function updateLobbyCountdown(){const box=$('ludoLobbyCountdown');if(!lastRoom||lastRoom.status!=='waiting'){box.hidden=true;return}box.hidden=false;const elapsed=Math.floor((Date.now()-Date.parse(lastRoom.created_at))/1000),left=Math.max(0,30-elapsed);$('ludoLobbyClock').textContent=left;$('ludoLobbyHint').textContent=lastRoom.entry_fee===0?(left>0?'Mode Gratis: bot akan mengisi kursi kosong setelah hitung mundur.':'Menyiapkan bot dan memulai pertandingan...'):(left>0?'Bagikan kode room kepada teman.':'Waktu tunggu selesai. Room berbayar tetap menunggu pemain manusia.')}
async function create(){const seats=Number($('ludoSeats').value),bet=Number($('ludoBet').value),code=Math.random().toString(36).slice(2,8).toUpperCase();$('ludoCreate').disabled=true;const {data,error}=await client.rpc('create_ludo_room',{p_room_code:code,p_seat_limit:seats,p_entry_fee:bet});$('ludoCreate').disabled=false;if(error){status('Gagal membuat room: '+error.message);return}roomId=data;subscribeRoom();await refreshRoom()}
async function join(code){if(!/^[A-Z0-9]{4,6}$/.test(code)){status('Masukkan kode room 4–6 karakter.');return}const {data,error}=await client.rpc('join_ludo_room',{p_room_code:code});if(error){status('Gagal bergabung: '+error.message);return}const {data:room}=await client.from('ludo_rooms').select('id').eq('id',data).single();roomId=room?.id||data;subscribeRoom();await refreshRoom()}
$('ludoCreate').addEventListener('click',create);$('ludoJoin').addEventListener('click',()=>join($('ludoRoomCode').value.trim().toUpperCase()));
function updatePot(){const bet=Number($('ludoBet').value);$('ludoPot').textContent=bet===0?'GRATIS · TANPA TARUHAN':fmt(Number($('ludoSeats').value)*bet)+' chip'}
$('ludoBet').addEventListener('change',updatePot);$('ludoSeats').addEventListener('change',updatePot);updatePot();
$('ludoFriendsList').addEventListener('click',async e=>{const b=e.target.closest('[data-invite]');if(!b||!roomId){if(b)status('Buat room terlebih dahulu sebelum mengundang teman.');return}b.disabled=true;const {error}=await client.rpc('invite_ludo_friend',{p_room_id:roomId,p_friend_id:b.dataset.invite});b.disabled=false;status(error?'Undangan gagal: '+error.message:'Undangan berhasil dikirim!')});
$('ludoInvitesList').addEventListener('click',async e=>{const b=e.target.closest('[data-accept],[data-decline]');if(!b)return;const accept=!!b.dataset.accept,id=b.dataset.accept||b.dataset.decline;b.disabled=true;const {data,error}=await client.rpc('respond_ludo_invite',{p_invite_id:id,p_accept:accept});if(error){status('Tidak berhasil: '+error.message);b.disabled=false;return}if(accept){await join(data)}await loadInvites()});
$('ludoStartMatch').addEventListener('click',async()=>{const b=$('ludoStartMatch');b.disabled=true;const {error}=await client.rpc('start_ludo_match',{p_room_id:roomId});b.disabled=false;if(error)status('Gagal memulai: '+error.message);else await refreshRoom()});
$('ludoRoll').addEventListener('click',async()=>{const b=$('ludoRoll');b.disabled=true;const {data,error}=await client.rpc('roll_ludo_dice',{p_room_id:roomId});if(error){status('Dadu gagal dilempar: '+error.message);await refreshRoom();return}if(data.penalty||data.no_move){status(data.message);await refreshRoom();return}await refreshRoom()});
$('ludoGamePanel').addEventListener('click',async e=>{const b=e.target.closest('[data-pawn]');if(!b)return;document.querySelectorAll('[data-pawn]').forEach(x=>x.disabled=true);const {data,error}=await client.rpc('move_ludo_pawn',{p_room_id:roomId,p_pawn_index:Number(b.dataset.pawn)});if(error)status('Gerakan ditolak: '+error.message);else if(data.winner)status('MENANG! Kamu menerima '+fmt(data.pot)+' chip.');await refreshRoom()});
setInterval(async()=>{if(lastRoom?.status==='waiting'){updateLobbyCountdown();if(lastRoom.entry_fee===0&&user?.id===lastRoom.host_id&&Date.now()-Date.parse(lastRoom.created_at)>=30000&&!autoFilling){autoFilling=true;const fill=await client.rpc('fill_ludo_free_bots',{p_room_id:roomId});if(!fill.error){await client.rpc('start_ludo_match',{p_room_id:roomId})}autoFilling=false;await refreshRoom()}}if(!roomId||!lastRoom||lastRoom.status!=='playing'||!lastDeadline)return;const remaining=Date.parse(lastDeadline)-Date.now();$('ludoTurnClock').textContent=Math.max(0,Math.ceil(remaining/1000))+' detik';if(lastRoom.current_turn_bot_seat!==null&&lastRoom.current_turn_bot_seat!==undefined){if(!botBusy){botBusy=true;try{await client.rpc('run_ludo_bot_turn',{p_room_id:roomId})}finally{botBusy=false}await refreshRoom()}}else if(remaining<=0){await client.rpc('expire_ludo_turn',{p_room_id:roomId});await refreshRoom()}},500);
session();setInterval(loadInvites,12000);setInterval(refreshRoom,2500);
})();