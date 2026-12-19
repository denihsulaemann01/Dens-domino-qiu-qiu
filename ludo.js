(()=>{'use strict';
const URL='https://tjljniubbsjclkdytwgl.supabase.co';
const KEY='sb_publishable_Y2UeZ_BDZgPBVa5Mg4PpfA_j6T1-BHe';
const $=id=>document.getElementById(id),client=window.supabase.createClient(URL,KEY);
let user=null,profile=null,roomId=null,roomChannel=null,lastDeadline=null,lastRoom=null;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n||0).toLocaleString('id-ID');
function status(s){$('ludoRoomStatus').textContent=s}
async function session(){const {data:{session},error}=await client.auth.getSession();if(error||!session){status('Silakan login di halaman utama VEXALORA terlebih dahulu.');$('ludoCreate').disabled=true;return}user=session.user;const p=await client.from('profiles').select('username,role').eq('id',user.id).single();if(p.error){status('Profil tidak dapat dimuat: '+p.error.message);return}profile=p.data;if(profile.role!=='player'){$('ludoCreate').disabled=true;status('Akun admin tidak dapat bermain.');return}await loadFriends();await loadInvites();status('Login sebagai '+profile.username+'. Pilih taruhan lalu buat room atau gabung dengan kode.')}
async function loadFriends(){const {data,error}=await client.rpc('list_friends');if(error){$('ludoFriendsList').textContent='Daftar teman belum tersedia.';return}const list=data||[];$('ludoFriendsList').innerHTML=list.length?list.map(f=>'<div class="ludo-friend-row"><div><b>'+esc(f.username)+'</b><small>ID pemain: '+esc(f.player_id)+'</small></div><button data-invite="'+esc(f.friend_user_id)+'">Undang</button></div>').join(''):'<p class="ludo-note">Belum ada teman. Tambahkan teman melalui menu Friends.</p>'}
async function loadInvites(){if(!user)return;const {data,error}=await client.rpc('list_ludo_invites');if(error){$('ludoInvitesList').textContent='Undangan belum dapat dimuat.';return}const list=data||[];$('ludoInvitesList').innerHTML=list.length?list.map(i=>'<div class="ludo-invite-row"><span><b>'+esc(i.inviter_name)+'</b><br>Room '+esc(i.room_code)+' · '+fmt(i.entry_fee)+' chip</span><span><button data-accept="'+i.invite_id+'">Terima</button><button data-decline="'+i.invite_id+'">Tolak</button></span></div>').join(''):'<p class="ludo-note">Tidak ada undangan masuk.</p>'}
function subscribeRoom(){if(roomChannel)client.removeChannel(roomChannel);roomChannel=client.channel('ludo-room-'+roomId).on('postgres_changes',{event:'*',schema:'public',table:'ludo_players',filter:'room_id=eq.'+roomId},refreshRoom).on('postgres_changes',{event:'UPDATE',schema:'public',table:'ludo_rooms',filter:'id=eq.'+roomId},refreshRoom).subscribe()}
function renderGame(room,players){
 const panel=$('ludoGamePanel'),state=room.board_state||{},playing=room.status==='playing';
 const ready=room.status==='waiting'&&room.host_id===user.id&&players.length===room.seat_limit;
 panel.hidden=!(playing||room.status==='finished'||ready);
 $('ludoStartMatch').hidden=!ready;
 if(room.status==='finished'){$('ludoTurnLabel').textContent='Pertandingan selesai. Pemenang: '+(players.find(p=>p.user_id===room.winner_id)?.profiles?.username||'Pemain');$('ludoRoll').disabled=true;document.querySelectorAll('[data-pawn]').forEach(b=>b.disabled=true);return}
 if(!playing)return;
 const current=players.find(p=>p.user_id===room.current_turn);
 $('ludoTurnLabel').textContent=(current?.profiles?.username||'Pemain')+(room.current_turn===user.id?' — GILIRAN KAMU':' sedang bermain');
 lastDeadline=room.turn_deadline;
 const mine=(state.players||[]).find(p=>p.user_id===user.id);
 const rolled=!!state.rolled,dice=Number(state.last_roll||0);
 $('ludoDice').textContent=dice||'—';
 $('ludoRoll').disabled=room.current_turn!==user.id||rolled;
 document.querySelectorAll('[data-pawn]').forEach(b=>{const ix=Number(b.dataset.pawn),pos=Number(mine?.pawns?.[ix]??-1);b.disabled=room.current_turn!==user.id||!rolled||pos===57||(pos===-1&&dice!==6)||pos>=0&&pos+dice>57;b.classList.toggle('pawn-ready',!b.disabled);});
 $('ludoPawnState').textContent=mine?'Posisi pion: '+mine.pawns.map((x,i)=>'P'+(i+1)+' '+(x<0?'Markas':x===57?'Finish':x+'/57')).join(' · '):'';
}
async function refreshRoom(){if(!roomId)return;const [r,p]=await Promise.all([client.from('ludo_rooms').select('*').eq('id',roomId).single(),client.from('ludo_players').select('seat,user_id,accepted_bet,profiles(username)').eq('room_id',roomId).order('seat')]);if(r.error||p.error)return;const room=r.data,players=p.data||[];lastRoom=room;status('ROOM '+room.room_code+' · '+players.length+'/'+room.seat_limit+' pemain · taruhan '+fmt(room.entry_fee)+' chip per pemain.\n'+players.map((x,i)=>(i+1)+'. '+(x.profiles?.username||'Pemain')+(x.user_id===user.id?' (Kamu)':'')).join('\n')+'\n'+(room.status==='waiting'?'Menunggu pemain. Bagikan kode room kepada teman.':'Status: '+room.status));renderGame(room,players)}
async function create(){const seats=Number($('ludoSeats').value),bet=Number($('ludoBet').value),code=Math.random().toString(36).slice(2,8).toUpperCase();$('ludoCreate').disabled=true;const {data,error}=await client.rpc('create_ludo_room',{p_room_code:code,p_seat_limit:seats,p_entry_fee:bet});$('ludoCreate').disabled=false;if(error){status('Gagal membuat room: '+error.message);return}roomId=data;subscribeRoom();await refreshRoom()}
async function join(code){if(!/^[A-Z0-9]{4,6}$/.test(code)){status('Masukkan kode room 4–6 karakter.');return}const {data,error}=await client.rpc('join_ludo_room',{p_room_code:code});if(error){status('Gagal bergabung: '+error.message);return}const {data:room}=await client.from('ludo_rooms').select('id').eq('id',data).single();roomId=room?.id||data;subscribeRoom();await refreshRoom()}
$('ludoCreate').addEventListener('click',create);$('ludoJoin').addEventListener('click',()=>join($('ludoRoomCode').value.trim().toUpperCase()));
function updatePot(){$('ludoPot').textContent=fmt(Number($('ludoSeats').value)*Number($('ludoBet').value))+' chip'}
$('ludoBet').addEventListener('change',updatePot);$('ludoSeats').addEventListener('change',updatePot);updatePot();
$('ludoFriendsList').addEventListener('click',async e=>{const b=e.target.closest('[data-invite]');if(!b||!roomId){if(b)status('Buat room terlebih dahulu sebelum mengundang teman.');return}b.disabled=true;const {error}=await client.rpc('invite_ludo_friend',{p_room_id:roomId,p_friend_id:b.dataset.invite});b.disabled=false;status(error?'Undangan gagal: '+error.message:'Undangan berhasil dikirim!')});
$('ludoInvitesList').addEventListener('click',async e=>{const b=e.target.closest('[data-accept],[data-decline]');if(!b)return;const accept=!!b.dataset.accept,id=b.dataset.accept||b.dataset.decline;b.disabled=true;const {data,error}=await client.rpc('respond_ludo_invite',{p_invite_id:id,p_accept:accept});if(error){status('Tidak berhasil: '+error.message);b.disabled=false;return}if(accept){await join(data)}await loadInvites()});
$('ludoStartMatch').addEventListener('click',async()=>{const b=$('ludoStartMatch');b.disabled=true;const {error}=await client.rpc('start_ludo_match',{p_room_id:roomId});b.disabled=false;if(error)status('Gagal memulai: '+error.message);else await refreshRoom()});
$('ludoRoll').addEventListener('click',async()=>{const b=$('ludoRoll');b.disabled=true;const {data,error}=await client.rpc('roll_ludo_dice',{p_room_id:roomId});if(error){status('Dadu gagal dilempar: '+error.message);await refreshRoom();return}if(data.penalty||data.no_move){status(data.message);await refreshRoom();return}await refreshRoom()});
$('ludoGamePanel').addEventListener('click',async e=>{const b=e.target.closest('[data-pawn]');if(!b)return;document.querySelectorAll('[data-pawn]').forEach(x=>x.disabled=true);const {data,error}=await client.rpc('move_ludo_pawn',{p_room_id:roomId,p_pawn_index:Number(b.dataset.pawn)});if(error)status('Gerakan ditolak: '+error.message);else if(data.winner)status('MENANG! Kamu menerima '+fmt(data.pot)+' chip.');await refreshRoom()});
setInterval(async()=>{if(!roomId||!lastRoom||lastRoom.status!=='playing'||!lastDeadline)return;const remaining=Date.parse(lastDeadline)-Date.now();$('ludoTurnClock').textContent=Math.max(0,Math.ceil(remaining/1000))+' detik';if(remaining<=0){await client.rpc('expire_ludo_turn',{p_room_id:roomId});await refreshRoom()}},500);
session();setInterval(loadInvites,12000);setInterval(refreshRoom,2500);
})();