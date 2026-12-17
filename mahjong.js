(()=>{
'use strict';
const $=id=>document.getElementById(id);
const app=()=>window.dominoApp?.getState?.();
let bet=10,busy=false,turbo=false,lastGrid=null,freeSpins=0;
const symbols={DRAGON:'🐉',RED:'🀄',GREEN:'🀅',BAMBOO:'🎋',CIRCLE:'🔴',NUMBER:'🀆',WILD:'⭐',SCATTER:'🌸'};
const money=n=>Number(n||0).toLocaleString('id-ID');
function paint(grid){
 const el=$('mahjongGrid');if(!el||!Array.isArray(grid))return;
 el.innerHTML='';
 grid.forEach(row=>row.forEach(sym=>{
  const cell=document.createElement('div');
  cell.className='mahjong-cell'+(sym==='WILD'?' wild':sym==='SCATTER'?' scatter':'');
  cell.textContent=symbols[sym]||'？';cell.title=sym;
  el.appendChild(cell);
 }));
 lastGrid=grid;
}
function showBalance(n){$('mahjongBalance').textContent='Saldo: '+money(n)+' chip'}
function updateControls(){
 const s=app(),balance=Number(s?.balance||0);
 $('mahjongBet').textContent=money(bet);
 $('betMinus').disabled=busy||bet<=10||freeSpins>0;
 $('betPlus').disabled=busy||bet>=2000||freeSpins>0;
 $('mahjongSpin').disabled=busy||(freeSpins===0&&balance<bet);
 $('mahjongSpin').textContent=busy?'MEMUTAR...':freeSpins>0?'FREE SPIN':'SPIN';
 $('mahjongTurbo').textContent='TURBO: '+(turbo?'ON':'OFF');
 $('mahjongFreeSpins').textContent='Free Spin: '+freeSpins;
}
function openGame(){
 const s=app();
 if(!s?.user){window.dominoApp?.toast('Silakan login terlebih dahulu.');return}
 if(s.role!=='player'){window.dominoApp?.toast('Akun admin tidak dapat bermain.');return}
 $('homeView').classList.add('hidden');$('gameView').classList.add('hidden');$('mahjongView').classList.remove('hidden');
 showBalance(s.balance);updateControls();loadState();
}
async function loadState(){
 const s=app();if(!s?.client||!s.user)return;
 const {data,error}=await s.client.from('mahjong_player_state').select('free_spins').eq('user_id',s.user.id).maybeSingle();
 if(!error){freeSpins=Number(data?.free_spins||0);updateControls()}
}
function displayGrid(grid,fast){
 paint(grid);
 const el=$('mahjongGrid');
 if(!fast){el.classList.add('spinning');setTimeout(()=>el.classList.remove('spinning'),420)}
}
async function spin(){
 const s=app();
 if(busy||!s?.user||!s.client)return;
 if(freeSpins===0&&Number(s.balance)<bet){window.dominoApp?.toast('Chip tidak cukup.');return}
 busy=true;updateControls();
 $('mahjongStatus').textContent='Mengacak simbol...';
 $('mahjongResult').textContent='Semoga beruntung!';
 try{
  const {data,error}=await s.client.rpc('mahjong_spin',{p_bet:bet});
  if(error)throw error;
  if(!data?.success)throw new Error('Hasil spin tidak valid.');
  if(data.initial_grid)displayGrid(data.initial_grid,true);
  $('mahjongStatus').textContent='Menghitung kemenangan...';
  await new Promise(resolve=>setTimeout(resolve,turbo?100:650));
  displayGrid(data.grid,!!turbo);
  freeSpins=Number(data.free_spins||0);
  showBalance(data.balance);
  s.balance=Number(data.balance||0);
  const parts=[];
  if(data.cascade_count>0)parts.push(data.cascade_count+'x Tumble');
  if(data.multiplier>1)parts.push('Multiplier '+data.multiplier+'x');
  $('mahjongResult').textContent=data.payout>0?'MENANG '+money(data.payout)+' CHIP'+(parts.length?' · '+parts.join(' · '):''):'Belum menang'+(parts.length?' · '+parts.join(' · '):'');
  $('mahjongStatus').textContent=data.used_free_spin?'Free Spin digunakan':'Spin selesai';
  $('mahjongFreeSpins').textContent='Free Spin: '+freeSpins;
  await window.dominoApp.refreshAccount();
  showBalance(data.balance);
 }catch(e){
  $('mahjongStatus').textContent='Spin gagal';
  $('mahjongResult').textContent=e.message||'Terjadi kesalahan.';
  window.dominoApp?.toast('Spin gagal: '+(e.message||'coba lagi'));
 }finally{
  busy=false;updateControls();
 }
}
$('openMahjong')?.addEventListener('click',()=>{ $('quickMenu').classList.add('hidden');openGame()});
$('backMahjong')?.addEventListener('click',()=>{$('mahjongView').classList.add('hidden');$('homeView').classList.remove('hidden')});
$('betMinus')?.addEventListener('click',()=>{if(!busy&&freeSpins===0)bet=Math.max(10,bet-10);updateControls()});
$('betPlus')?.addEventListener('click',()=>{if(!busy&&freeSpins===0)bet=Math.min(2000,bet+10);updateControls()});
$('mahjongSpin')?.addEventListener('click',spin);
$('mahjongTurbo')?.addEventListener('click',()=>{turbo=!turbo;updateControls()});
document.querySelector('[data-menu-page="mahjong"]')?.addEventListener('click',()=>{
 $('menuOptions').classList.add('hidden');$('menuPage-mahjong').classList.remove('hidden');
});
const menu=$('quickMenu');
menu?.querySelectorAll('.menu-back').forEach(b=>b.addEventListener('click',()=>{
 $('menuPage-mahjong')?.classList.add('hidden');$('menuOptions')?.classList.remove('hidden');
}));
})();
