(()=>{
'use strict';
const $=id=>document.getElementById(id);
const app=()=>window.dominoApp?.getState?.();
let bet=10,busy=false,turbo=false,lastGrid=null,freeSpins=0;
const symbols={"CHARACTER_1":"一萬","BAMBOO_1":"🎋一","CIRCLE_1":"●","CHARACTER_2":"二萬","BAMBOO_2":"🎋二","CIRCLE_2":"●●","CHARACTER_3":"三萬","BAMBOO_3":"🎋三","CIRCLE_3":"●●●","CHARACTER_4":"四萬","BAMBOO_4":"🎋四","CIRCLE_4":"●●●●","CHARACTER_5":"五萬","BAMBOO_5":"🎋五","CIRCLE_5":"●●●●●","CHARACTER_6":"六萬","BAMBOO_6":"🎋六","CIRCLE_6":"●●●●●●","CHARACTER_7":"七萬","BAMBOO_7":"🎋七","CIRCLE_7":"●●●●●●●","CHARACTER_8":"八萬","BAMBOO_8":"🎋八","CIRCLE_8":"●●●●●●●●","CHARACTER_9":"九萬","BAMBOO_9":"🎋九","CIRCLE_9":"●●●●●●●●●","WIND_EAST":"東","WIND_SOUTH":"南","WIND_WEST":"西","WIND_NORTH":"北","DRAGON_RED":"中","DRAGON_GREEN":"發","DRAGON_WHITE":"白","FLOWER_PLUM":"🌸","FLOWER_ORCHID":"蘭","FLOWER_CHRYSANTHEMUM":"菊","FLOWER_BAMBOO":"竹","SEASON_SPRING":"春","SEASON_SUMMER":"夏","SEASON_AUTUMN":"秋","SEASON_WINTER":"冬","WILD":"⭐","SCATTER":"🌺"};
const tileImages={
 "BAMBOO_1":"bamboo_1.png","BAMBOO_2":"bamboo_2.png","BAMBOO_3":"bamboo_3.png","BAMBOO_4":"bamboo_4.png","BAMBOO_5":"bamboo_5.png",
 "CIRCLE_1":"circle_1.png","CIRCLE_2":"circle_2.png","CIRCLE_3":"circle_3.png","CIRCLE_4":"circle_4.png","CIRCLE_5":"circle_5.png",
 "DRAGON_GREEN":"dragon_green.png","DRAGON_RED":"dragon_red.png",
 "WIND_EAST":"wind_east.png","WIND_SOUTH":"wind_south.png","WIND_WEST":"wind_west.png","WIND_NORTH":"wind_north.png",
 "FLOWER_PLUM":"flower_plum.png","FLOWER_CHRYSANTHEMUM":"flower_chrysanthemum.png","FLOWER_ORCHID":"flower_peony.png",
 "SEASON_SPRING":"season_spring.png","SEASON_SUMMER":"season_summer.png","SEASON_AUTUMN":"season_autumn.png","SEASON_WINTER":"season_winter.png",
 "WILD":"wild.png","SCATTER":"scatter.png"
};
const money=n=>Number(n||0).toLocaleString('id-ID');
function setTileVisual(cell,sym){
 const file=tileImages[sym];
 if(file){
  const img=document.createElement('img');
  img.className='mahjong-tile-img';img.src='assets/mahjong/'+file;img.alt=sym;img.draggable=false;
  img.onerror=()=>{cell.textContent=symbols[sym]||'牌';};
  cell.appendChild(img);
 }else cell.textContent=symbols[sym]||'牌';
}
function paint(grid){
 const el=$('mahjongGrid');if(!el||!Array.isArray(grid))return;
 el.innerHTML='';
 grid.forEach(row=>row.forEach(sym=>{
  const cell=document.createElement('div');
  cell.className='mahjong-cell'+(sym==='WILD'?' wild':sym==='SCATTER'?' scatter':'');
  cell.title=sym;setTileVisual(cell,sym);
  el.appendChild(cell);
 }));
 lastGrid=grid;
}
function updateMultiplier(value){
 const m=Number(value)||0;
 const head=document.querySelector('.mahjong-multiplier-head');
 const bar=document.querySelector('.mahjong-multipliers');
 if(head)head.style.display='flex';
 if(bar)bar.style.display='grid';
 const display=$('mahjongMultiplierValue');if(display)display.textContent=m>0?'x'+m:'';
 document.querySelectorAll('.mahjong-multipliers [data-multiplier]').forEach(el=>{
  const tier=Number(el.dataset.multiplier);
  el.classList.toggle('reached',m>0&&m>=tier);
  el.classList.toggle('active',m>0&&tier===m);
 });
}
async function animateWin(payout,multiplier,previousFreeSpins,nextFreeSpins){
 const grid=$('mahjongGrid');
 if(grid){
  grid.classList.add('celebrating');
  grid.querySelectorAll('.mahjong-cell').forEach((cell,i)=>{
   cell.style.setProperty('--win-delay',(i*22)+'ms');
   if(cell.title==='WILD')cell.classList.add('wild-glow');
  });
 }
 const tiers=[1,2,3,5];
 if(Number(payout)>0){
  for(const tier of tiers){
   document.querySelectorAll('.mahjong-multipliers [data-multiplier]').forEach(el=>el.classList.toggle('rolling',Number(el.dataset.multiplier)===tier));
   await delay(turbo?65:115);
  }
 }
 document.querySelectorAll('.mahjong-multipliers [data-multiplier]').forEach(el=>el.classList.remove('rolling'));
 updateMultiplier(Number(payout)>0?multiplier:0);
 const winEl=$('mahjongWin'),winValue=$('mahjongWinValue');
 const target=Number(payout)||0;
 if(target>0){
  const duration=turbo?350:850,start=performance.now();
  await new Promise(resolve=>{
   const step=now=>{
    const p=Math.min(1,(now-start)/duration);
    const eased=1-Math.pow(1-p,3),value=Math.round(target*eased);
    if(winEl)winEl.textContent=value.toFixed(2);
    if(winValue)winValue.textContent=money(value);
    if(p<1)requestAnimationFrame(step);else resolve();
   };requestAnimationFrame(step);
  });
 }else{
  if(winEl)winEl.textContent='0.00';
  if(winValue)winValue.textContent='0';
 }
 if(Number(nextFreeSpins)>Number(previousFreeSpins)){
  const free=$('mahjongFreeSpins');
  if(free){free.classList.remove('free-spin-pop');void free.offsetWidth;free.classList.add('free-spin-pop');}
 }
 await delay(turbo?80:280);
 if(grid){grid.classList.remove('celebrating');grid.querySelectorAll('.wild-glow').forEach(el=>el.classList.remove('wild-glow'));}
}
function showBalance(n){$('mahjongBalance').textContent='Saldo: '+money(n)+' chip';if($('mahjongBalanceValue'))$('mahjongBalanceValue').textContent=money(n)}
function updateControls(){
 const s=app(),balance=Number(s?.balance||0);
 $('mahjongBet').textContent=money(bet);if($('mahjongBetValue'))$('mahjongBetValue').textContent=money(bet);
 $('betMinus').disabled=busy||bet<=10;
 $('betPlus').disabled=busy||bet>=2000;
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
 showBalance(s.balance);updateMultiplier(0);updateControls();loadState();
}
async function loadState(){
 const s=app();if(!s?.client||!s.user)return;
 const {data,error}=await s.client.from('mahjong_player_state').select('free_spins').eq('user_id',s.user.id).maybeSingle();
 if(!error){freeSpins=Number(data?.free_spins||0);updateControls()}
}
function delay(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
async function animateReels(finalGrid){
 if(!Array.isArray(finalGrid)||!finalGrid.length){paint(finalGrid);return}
 const rows=finalGrid.length,cols=finalGrid[0].length,el=$('mahjongGrid');paint(finalGrid);
 const cells=Array.from(el.children),pool=Object.keys(symbols);
 for(let col=0;col<cols;col++){
  for(let tick=0;tick<(turbo?5:12);tick++){
   for(let row=0;row<rows;row++){
    const cell=cells[row*cols+col];if(!cell)continue;
    const sym=pool[Math.floor(Math.random()*pool.length)];cell.title=sym;setTileVisual(cell,sym);
    cell.className='mahjong-cell reel-spinning'+(sym==='WILD'?' wild':sym==='SCATTER'?' scatter':'');
   }
   await delay(turbo?28:48);
  }
  for(let row=0;row<rows;row++){
   const cell=cells[row*cols+col],sym=finalGrid[row][col];if(!cell)continue;
   cell.title=sym;setTileVisual(cell,sym);cell.className='mahjong-cell'+(sym==='WILD'?' wild':sym==='SCATTER'?' scatter':'');
  }
  await delay(turbo?18:100);
 }
}
async function spin(){
 const s=app();
 if(busy||!s?.user||!s.client)return;
 if(freeSpins===0&&Number(s.balance)<bet){window.dominoApp?.toast('Chip tidak cukup.');return}
 busy=true;updateControls();
 $('mahjongStatus').textContent='Mengacak simbol...';
 updateMultiplier(0);$('mahjongResult').textContent='SEMOGA BERUNTUNG!';if($('mahjongWin'))$('mahjongWin').textContent='0.00';if($('mahjongWinValue'))$('mahjongWinValue').textContent='0.00';
 try{
  const {data,error}=await s.client.rpc('mahjong_spin',{p_bet:bet});
  if(error)throw error;
  if(!data?.success)throw new Error('Hasil spin tidak valid.');
  if(data.initial_grid)paint(data.initial_grid);
  $('mahjongStatus').textContent='Gulungan berputar dari kiri ke kanan...';
  await animateReels(data.grid);
  const previousFreeSpins=freeSpins;freeSpins=Number(data.free_spins||0);
  showBalance(data.balance);
  s.balance=Number(data.balance||0);
  const parts=[];
  if(data.cascade_count>0)parts.push(data.cascade_count+'x Tumble');
  if(Number(data.payout)>0&&Number(data.multiplier)>0)parts.push('Multiplier x'+data.multiplier);await animateWin(data.payout,data.multiplier,previousFreeSpins,freeSpins);
  $('mahjongResult').textContent=data.payout>0?'MENANG '+money(data.payout)+' CHIP'+(parts.length?' · '+parts.join(' · '):''):'BELUM MENANG'+(parts.length?' · '+parts.join(' · '):'');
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
$('openMahjongCard')?.addEventListener('click',openGame);
$('backMahjong')?.addEventListener('click',()=>{$('mahjongView').classList.add('hidden');$('homeView').classList.remove('hidden')});
$('betMinus')?.addEventListener('click',()=>{if(!busy)bet=Math.max(10,bet-10);updateControls()});
$('betPlus')?.addEventListener('click',()=>{if(!busy)bet=Math.min(2000,bet+10);updateControls()});
$('mahjongSpin')?.addEventListener('click',spin);
$('mahjongTurbo')?.addEventListener('click',()=>{turbo=!turbo;updateControls()});
})();
