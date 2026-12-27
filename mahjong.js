(()=>{
'use strict';
const $=id=>document.getElementById(id);
const app=()=>window.dominoApp?.getState?.();
let bet=100,busy=false,turbo=false,lastGrid=null,freeSpins=0,freeSpinTotal=0,freeSpinSummary=false;
const betOptions=[100,500,2000,5000,10000,100000,300000,500000];
const symbols={"CHARACTER_1":"一萬","BAMBOO_1":"一索","CIRCLE_1":"●","CHARACTER_2":"二萬","BAMBOO_2":"二索","CIRCLE_2":"●●","CHARACTER_3":"三萬","BAMBOO_3":"三索","CIRCLE_3":"●●●","CHARACTER_4":"四萬","BAMBOO_4":"四索","CIRCLE_4":"●●●●","CHARACTER_5":"五萬","BAMBOO_5":"五索","CIRCLE_5":"●●●●●","CHARACTER_6":"六萬","BAMBOO_6":"六索","CIRCLE_6":"●●●●●●","CHARACTER_7":"七萬","BAMBOO_7":"七索","CIRCLE_7":"●●●●●●●","CHARACTER_8":"八萬","BAMBOO_8":"八索","CIRCLE_8":"●●●●●●●●","CHARACTER_9":"九萬","BAMBOO_9":"九索","CIRCLE_9":"●●●●●●●●●","WIND_EAST":"東","WIND_SOUTH":"南","WIND_WEST":"西","WIND_NORTH":"北","DRAGON_RED":"中","DRAGON_GREEN":"發","DRAGON_WHITE":"白","FLOWER_PLUM":"梅","FLOWER_ORCHID":"蘭","FLOWER_CHRYSANTHEMUM":"菊","FLOWER_BAMBOO":"竹","SEASON_SPRING":"春","SEASON_SUMMER":"夏","SEASON_AUTUMN":"秋","SEASON_WINTER":"冬","WILD":"萬","SCATTER":"蓮"};
const money=n=>Number(n||0).toLocaleString('id-ID');
function setTileVisual(cell,sym){
 const parts=sym.split('_'),kind=parts[0],n=Number(parts[1])||0;
 const digits=['','一','二','三','四','五','六','七','八','九'];
 cell.innerHTML='';
 const art=document.createElement('span');art.className='mahjong-symbol '+kind.toLowerCase();
 if(kind==='BAMBOO'){
  art.classList.add('bamboo-set');
  const count=n===1?1:n;
  for(let i=0;i<count;i++){
   const stalk=document.createElement('i');stalk.className='bamboo-stalk';
   stalk.innerHTML='<i></i><i></i><i></i><b></b>';
   art.appendChild(stalk);
  }
 }else if(kind==='CIRCLE'){
  const count=Math.max(1,Math.min(9,n));art.classList.add('dots-'+count);
  const layouts={1:[5],2:[1,9],3:[1,5,9],4:[1,3,7,9],5:[1,3,5,7,9],6:[1,3,4,6,7,9],7:[1,3,4,5,6,7,9],8:[1,2,4,5,6,8,9,3],9:[1,2,3,4,5,6,7,8,9]};
  (layouts[count]||[]).forEach((pos,i)=>{const dot=document.createElement('i');dot.style.gridArea=Math.floor((pos-1)/3)+1+'/'+((pos-1)%3+1);dot.classList.add(i%3===0?'red':i%3===1?'green':'blue');art.appendChild(dot);});
 }else if(kind==='CHARACTER'){
  art.innerHTML='<b>'+digits[n]+'</b><small>萬</small>';
 }else if(kind==='WIND'){
  const chars={EAST:'東',SOUTH:'南',WEST:'西',NORTH:'北'};art.textContent=chars[parts[1]]||'風';art.classList.add('wind-'+parts[1].toLowerCase());
 }else if(kind==='DRAGON'){
  const chars={RED:'中',GREEN:'發',WHITE:'白'};art.textContent=chars[parts[1]]||'龍';art.classList.add('dragon-'+parts[1].toLowerCase());
 }else if(kind==='FLOWER'){
  const chars={PLUM:'梅',ORCHID:'蘭',CHRYSANTHEMUM:'菊',BAMBOO:'竹'};art.textContent=chars[parts[1]]||'花';
 }else if(kind==='SEASON'){
  const chars={SPRING:'春',SUMMER:'夏',AUTUMN:'秋',WINTER:'冬'};art.textContent=chars[parts[1]]||'季';
 }else if(sym==='WILD'){art.innerHTML='<b>萬</b><small>WILD</small>';}
 else if(sym==='SCATTER'){art.innerHTML='<b>蓮</b><small>SCATTER</small>';}
 else art.textContent=symbols[sym]||'牌';
 cell.appendChild(art);
}
function paint(grid){
 const el=$('mahjongGrid');if(!el||!Array.isArray(grid))return;
 el.innerHTML='';
 grid.forEach(row=>row.forEach(sym=>{
  const cell=document.createElement('div');
  cell.className='mahjong-cell'+(sym==='WILD'?' wild':sym==='SCATTER'?' scatter':'');
  setTileVisual(cell,sym);cell.title=sym;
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
async function animateWin(payout,multiplier,previousFreeSpins,nextFreeSpins,displayAmount){
 const grid=$('mahjongGrid');
 if(grid){
  grid.classList.add('celebrating');
  grid.querySelectorAll('.mahjong-cell').forEach((cell,i)=>{
   cell.style.setProperty('--win-delay',(i*22)+'ms');
   if(cell.title==='WILD')cell.classList.add('wild-glow');
  });
 }
 const tiers=[1,2,3,5];
 if(Number(payout)>0){slotSound('win');
  for(const tier of tiers){
   document.querySelectorAll('.mahjong-multipliers [data-multiplier]').forEach(el=>el.classList.toggle('rolling',Number(el.dataset.multiplier)===tier));
   await delay(turbo?65:115);
  }
 }
 document.querySelectorAll('.mahjong-multipliers [data-multiplier]').forEach(el=>el.classList.remove('rolling'));
 updateMultiplier(Number(payout)>0?multiplier:0);
 const winEl=$('mahjongWin'),winValue=$('mahjongWinValue');
 const target=Number(displayAmount??payout)||0;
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
function showBalance(n){const admin=app()?.role==='admin';$('mahjongBalance').textContent=admin?'Saldo: ∞ (Admin)':'Saldo: '+money(n)+' chip';if($('mahjongBalanceValue'))$('mahjongBalanceValue').textContent=admin?'∞':money(n)}
function updateControls(){
 const s=app(),balance=Number(s?.balance||0);
 if($('mahjongBet'))$('mahjongBet').textContent=money(bet);
 if($('mahjongBetValue'))$('mahjongBetValue').textContent=money(bet);
 const betInput=$('mahjongBetInput');if(betInput&&document.activeElement!==betInput)betInput.value=String(bet);
 if($('betMinus'))$('betMinus').disabled=busy||bet<=100;
 if($('betPlus'))$('betPlus').disabled=busy||bet>=500000;
 document.querySelectorAll('[data-bet-option]').forEach(el=>el.classList.toggle('selected',Number(el.dataset.betOption)===bet));
 if($('mahjongSpin')){
  $('mahjongSpin').disabled=busy||(s?.role!=='admin'&&freeSpins===0&&balance<bet);
  $('mahjongSpin').textContent=busy?'MEMUTAR...':freeSpins>0?'FREE SPIN':'SPIN';
 }
 if($('mahjongTurbo'))$('mahjongTurbo').textContent='TURBO: '+(turbo?'ON':'OFF');
 if($('mahjongFreeSpins'))$('mahjongFreeSpins').textContent=freeSpinSummary?'FREE SPIN SELESAI · TOTAL WIN: '+money(freeSpinTotal):'Free Spin: '+freeSpins+(freeSpins>0?' · Total Win: '+money(freeSpinTotal):'');
}
function paintIdleGrid(){
 const pool=Object.keys(symbols).filter(sym=>sym!=='WILD'&&sym!=='SCATTER');
 const grid=Array.from({length:7},()=>Array.from({length:5},()=>pool[Math.floor(Math.random()*pool.length)]));
 paint(grid);
}
function openGame(){
 const s=app();
 if(!s?.user){window.dominoApp?.toast('Silakan login terlebih dahulu.');return}
 
  if(s.role!=='admin'&&Number(s.xp||0)<700){window.dominoApp?.toast('Mahjong terkunci. Mainkan Domino Gaple sampai Level 7 (700 XP).');return}
 $('homeView').classList.add('hidden');$('gameView').classList.add('hidden');$('mahjongView').classList.remove('hidden');
 if(!lastGrid)paintIdleGrid();
 showBalance(s.balance);updateMultiplier(0);updateControls();loadState();
}
async function loadState(){
 const s=app();if(!s?.client||!s.user)return;
 const {data,error}=await s.client.from('mahjong_player_state').select('free_spins').eq('user_id',s.user.id).maybeSingle();
 if(!error){freeSpins=Number(data?.free_spins||0);updateControls()}
}
const audioContext=()=>{const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;try{const c=window.__vexaloraAudio||(window.__vexaloraAudio=new C());if(c.state==='suspended')c.resume();return c}catch(e){return null}};
function slotSound(kind,index=0){
 const c=audioContext();if(!c)return;
 const now=c.currentTime,osc=c.createOscillator(),gain=c.createGain();
 osc.connect(gain);gain.connect(c.destination);
 if(kind==='spin'){osc.type='sawtooth';osc.frequency.setValueAtTime(240,now);osc.frequency.exponentialRampToValueAtTime(75,now+.72);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.055,now+.06);gain.gain.exponentialRampToValueAtTime(.0001,now+.76);osc.start(now);osc.stop(now+.78);}
 else{osc.type='sine';const win=kind==='win';osc.frequency.setValueAtTime(win?660:420+index*55,now);osc.frequency.exponentialRampToValueAtTime(win?990:260+index*35,now+(win?.24:.12));gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(win?.09:.055,now+.012);gain.gain.exponentialRampToValueAtTime(.0001,now+(win?.34:.16));osc.start(now);osc.stop(now+(win?.36:.18));}
}
function delay(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
async function animateCascade(finalGrid,count){
 const el=$('mahjongGrid');if(!el)return;
 el.classList.add('tumbling');
 const cells=Array.from(el.children);
 cells.forEach((cell,i)=>{cell.style.setProperty('--fall-delay',(i%5)*35+'ms');cell.classList.add('tile-win-flash')});
 $('mahjongStatus').textContent='TUMBLE BERLANJUT · '+count+' KALI';
 await delay(turbo?180:420);
 el.classList.remove('tumbling');
 cells.forEach(cell=>{cell.classList.remove('tile-win-flash');cell.style.removeProperty('--fall-delay')});
 await animateReels(finalGrid);
}
async function animateReels(finalGrid){
 if(!Array.isArray(finalGrid)||!finalGrid.length)return;
 const rows=finalGrid.length,cols=finalGrid[0].length,el=$('mahjongGrid');
 if(!el)return;
 slotSound('spin');
 let cells=Array.from(el.children);
 if(cells.length!==rows*cols){paintIdleGrid();cells=Array.from(el.children);}
 const pool=Object.keys(symbols);
 const fast=turbo;
 const baseDuration=fast?900:2200;
 const stagger=fast?145:260;
 el.classList.add('spinning');
 const reels=Array.from({length:cols},(_,col)=>new Promise(resolve=>{
  const reelCells=Array.from({length:rows},(_,row)=>cells[row*cols+col]).filter(Boolean);
  reelCells.forEach((cell,row)=>{
   cell.classList.remove('reel-settle','reel-spinning');
   cell.style.setProperty('--tile-row-delay',(row*18)+'ms');
   cell.classList.add('reel-spinning');
  });
  const started=performance.now(),duration=baseDuration+col*stagger;
  let interval=null;
  const tick=()=>{
   const elapsed=performance.now()-started;
   const progress=Math.min(1,elapsed/duration);
   const eased=progress<.72?progress*.72:(.72*.72+(1-Math.pow(1-(progress-.72)/.28,3))*.28);
   const tickMs=fast?65:Math.round(58+eased*125);
   reelCells.forEach(cell=>{
    const sym=pool[Math.floor(Math.random()*pool.length)];
    setTileVisual(cell,sym);cell.title=sym;
    cell.className='mahjong-cell reel-spinning'+(sym==='WILD'?' wild':'')+(sym==='SCATTER'?' scatter':'');
    cell.style.setProperty('--tile-row-delay',(reelCells.indexOf(cell)*18)+'ms');
   });
   if(elapsed<duration)interval=setTimeout(tick,tickMs);
   else{
    reelCells.forEach((cell,row)=>{
     const sym=finalGrid[row][col];
     setTileVisual(cell,sym);cell.title=sym;
     cell.className='mahjong-cell reel-settle'+(sym==='WILD'?' wild':'')+(sym==='SCATTER'?' scatter':'');
    });
    slotSound('stop',col);
    setTimeout(()=>resolve(),fast?170:360);
   }
  };
  tick();
 }));
 await Promise.all(reels);
 el.classList.remove('spinning');
 cells.forEach(cell=>{
  cell.classList.remove('reel-settle','reel-spinning');
  cell.style.removeProperty('--tile-row-delay');
 });
 lastGrid=finalGrid;
}
async function spin(){
 const s=app();
 if(busy||window.__vexaloraMahjongSpinLock||!s?.user||!s.client)return;
 if(s.role!=='admin'&&freeSpins===0&&Number(s.balance)<bet){window.dominoApp?.toast('Chip tidak cukup.');return}
 window.__vexaloraMahjongSpinLock=true;
 busy=true;freeSpinSummary=false;if(freeSpins===0){freeSpinTotal=0;if($('mahjongWin'))$('mahjongWin').textContent='0.00';if($('mahjongWinValue'))$('mahjongWinValue').textContent='0.00';}updateControls();
 const batch={spins:0,wins:0,losses:0,total:0,bestMultiplier:0,usedFree:false};
 try{
  do{
   $('mahjongStatus').textContent=freeSpins>0?'Free Spin otomatis berjalan...':'Mengacak simbol...';
   updateMultiplier(0);
   $('mahjongResult').textContent=freeSpins>0?'FREE SPIN BERJALAN':'SEMOGA BERUNTUNG!';
   const {data,error}=await s.client.rpc('mahjong_spin',{p_bet:bet});
   if(error)throw error;
   if(!data?.success)throw new Error('Hasil spin tidak valid.');
   $('mahjongStatus').textContent='Gulungan berputar dari kiri ke kanan...';
   if(Array.isArray(data.initial_grid))await animateReels(data.initial_grid);
   if(Number(data.cascade_count)>0)await animateCascade(data.grid,Number(data.cascade_count));
   else await animateReels(data.grid);
   const previousFreeSpins=freeSpins;
   freeSpins=Number(data.free_spins||0);
   const payout=Number(data.payout)||0,multiplier=Number(data.multiplier)||0;
   if(data.used_free_spin){
    batch.spins++;batch.total+=payout;freeSpinTotal+=payout;
    if(payout>0)batch.wins++;else batch.losses++;
    batch.bestMultiplier=Math.max(batch.bestMultiplier,multiplier);
    batch.usedFree=true;
   }
   showBalance(data.balance);s.balance=Number(data.balance||0);
   const parts=[];
   if(data.cascade_count>0)parts.push(data.cascade_count+'x Tumble');
   if(payout>0&&multiplier>0)parts.push('Multiplier x'+multiplier);
   await animateWin(payout,multiplier,previousFreeSpins,freeSpins,data.used_free_spin?freeSpinTotal:payout);
   $('mahjongResult').textContent=payout>0?'MENANG '+money(payout)+' CHIP'+(parts.length?' · '+parts.join(' · '):''):'BELUM MENANG'+(parts.length?' · '+parts.join(' · '):'');
   $('mahjongStatus').textContent=data.used_free_spin?'Free Spin digunakan':'Spin selesai';
   updateControls();
   if(freeSpins>0){$('mahjongStatus').textContent='Free Spin otomatis: tersisa '+freeSpins;await delay(turbo?180:500);}
  }while(freeSpins>0);
  await window.dominoApp.refreshAccount();
  const fresh=app();if(fresh?.balance!==undefined)showBalance(fresh.balance);
  if(batch.usedFree){
   const outcome=batch.wins>batch.losses?'LEBIH BANYAK MENANG':batch.wins<batch.losses?'LEBIH BANYAK KALAH':'HASIL SEIMBANG';
   $('mahjongResult').textContent='TOTAL HADIAH FREE SPIN: '+money(batch.total)+' CHIP';
   $('mahjongStatus').textContent='Selesai · '+batch.spins+' putaran · '+batch.wins+' menang / '+batch.losses+' kalah · '+outcome+' · Pengali tertinggi x'+(batch.bestMultiplier||0);
   freeSpinSummary=true;
   if($('mahjongWin'))$('mahjongWin').textContent=money(batch.total);
   if($('mahjongWinValue'))$('mahjongWinValue').textContent=money(batch.total);
   if($('mahjongFreeSpins'))$('mahjongFreeSpins').textContent='FREE SPIN SELESAI · TOTAL WIN: '+money(batch.total);
  }
 }catch(e){
  $('mahjongStatus').textContent='Spin gagal';
  $('mahjongResult').textContent=e.message||'Terjadi kesalahan.';
  window.dominoApp?.toast('Spin gagal: '+(e.message||'coba lagi'));
 }finally{busy=false;window.__vexaloraMahjongSpinLock=false;updateControls();}
}
$('openMahjongCard')?.addEventListener('click',openGame);
$('backMahjong')?.addEventListener('click',()=>{$('mahjongView').classList.add('hidden');$('homeView').classList.remove('hidden')});
$('betMinus')?.addEventListener('click',()=>{if(!busy){bet=betOptions.filter(v=>v<bet).at(-1)||betOptions[0];updateControls()}});
$('betPlus')?.addEventListener('click',()=>{if(!busy){bet=betOptions.find(v=>v>bet)||betOptions[betOptions.length-1];updateControls()}});
$('mahjongBetInput')?.addEventListener('input',e=>{const raw=e.target.value.replace(/[^0-9]/g,'');if(raw==='')return;const n=Math.min(500000,Math.max(100,Number(raw)));bet=n;updateControls()});
$('mahjongBetInput')?.addEventListener('change',e=>{const n=Number(e.target.value);bet=Number.isFinite(n)?Math.min(500000,Math.max(100,Math.floor(n))):100;updateControls()});

$('mahjongSpin')?.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();if(window.__vexaloraMahjongSpinLock)return;spin();},{capture:true});
$('mahjongTurbo')?.addEventListener('click',()=>{turbo=!turbo;updateControls()});
})();
