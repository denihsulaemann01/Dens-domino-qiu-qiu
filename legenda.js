(()=>{'use strict';
const $=id=>document.getElementById(id);
const app=()=>window.dominoApp?.getState?.();
const money=n=>Number(n||0).toLocaleString('id-ID');
const symbols={
 GARUDA:{image:'garuda-wild.png',name:'GARUDA'},CANDI:{image:'candi-scatter.png',name:'CANDI'},NAGA:{image:'naga.png',name:'NAGA'},
 RELIC:{image:'pusaka.png',name:'PUSAKA'},CHEST:{image:'peti-harta.png',name:'PETI HARTA'},Keris:{image:'keris.png',name:'KERIS'},
 Wayang:{image:'wayang.png',name:'WAYANG'},Batik:{image:'batik.png',name:'BATIK'}
};
const symbolImage=sym=>'<img src="assets/legenda-nusantara/'+sym.image+'" alt="" loading="eager" draggable="false">';
const bets=[100,500,2000,5000,10000,100000,300000,500000];
let bet=100,busy=false,turbo=false,freeSpins=0,relicProgress=0;
const audioContext=()=>{const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;try{const c=window.__vexaloraAudio||(window.__vexaloraAudio=new C());if(c.state==='suspended')c.resume();return c}catch(e){return null}};
function slotSound(kind,index=0){
 const c=audioContext();if(!c)return;
 const now=c.currentTime,osc=c.createOscillator(),gain=c.createGain();
 osc.connect(gain);gain.connect(c.destination);
 if(kind==='spin'){osc.type='sawtooth';osc.frequency.setValueAtTime(240,now);osc.frequency.exponentialRampToValueAtTime(75,now+.72);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.055,now+.06);gain.gain.exponentialRampToValueAtTime(.0001,now+.76);osc.start(now);osc.stop(now+.78);}
 else{osc.type='sine';const win=kind==='win';osc.frequency.setValueAtTime(win?660:420+index*55,now);osc.frequency.exponentialRampToValueAtTime(win?990:260+index*35,now+(win?.24:.12));gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(win?.09:.055,now+.012);gain.gain.exponentialRampToValueAtTime(.0001,now+(win?.34:.16));osc.start(now);osc.stop(now+(win?.36:.18));}
}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function renderGrid(grid){
 const el=$('legendaGrid');if(!el)return;
 el.innerHTML='';
 for(let r=0;r<3;r++)for(let c=0;c<5;c++){
  const key=grid?.[c]?.[r]||'Batik',sym=symbols[key]||symbols.Batik;
  const cell=document.createElement('div');cell.className='legenda-symbol '+(key==='GARUDA'?'is-wild':key==='CANDI'?'is-scatter':key==='RELIC'?'is-relic':'');
  cell.innerHTML=symbolImage(sym);el.appendChild(cell);
 }
}
function randomGrid(){const keys=Object.keys(symbols);return Array.from({length:5},()=>Array.from({length:3},()=>keys[Math.floor(Math.random()*keys.length)]))}
function update(){
 if($('legendaBet'))$('legendaBet').textContent=money(bet);
 if($('legendaBetInput'))$('legendaBetInput').value=bet;
 if($('legendaSpin'))$('legendaSpin').disabled=busy;
 if($('legendaSpin'))$('legendaSpin').textContent=busy?'BERPUTAR...':freeSpins>0?'LANJUT FREE SPIN':'PUTAR';
 if($('legendaTurbo'))$('legendaTurbo').textContent='TURBO: '+(turbo?'ON':'OFF');
 if($('legendaFreeSpins'))$('legendaFreeSpins').textContent='FREE SPIN: '+freeSpins;
 if($('legendaRelicText'))$('legendaRelicText').textContent=relicProgress+'/50 PUSAKA';
 if($('legendaRelicFill'))$('legendaRelicFill').style.width=Math.min(100,relicProgress/50*100)+'%';
 if($('legendaBetMinus'))$('legendaBetMinus').disabled=busy||bet<=bets[0];
 if($('legendaBetPlus'))$('legendaBetPlus').disabled=busy||bet>=bets[bets.length-1];
 if($('legendaSpin'))$('legendaSpin').disabled=busy||(app()?.role!=='admin'&&freeSpins===0&&Number(app()?.balance||0)<bet);
}
function renderColumn(grid,column){
 const el=$('legendaGrid');if(!el)return;
 for(let r=0;r<3;r++){
  const key=grid?.[column]?.[r]||'Batik',sym=symbols[key]||symbols.Batik;
  const cell=el.children[r*5+column];if(!cell)continue;
  cell.className='legenda-symbol '+(key==='GARUDA'?'is-wild':key==='CANDI'?'is-scatter':key==='RELIC'?'is-relic':'');
  cell.innerHTML=symbolImage(sym);
 }
}
async function animate(grid){
 const el=$('legendaGrid');if(!el)return;
 const tick=turbo?62:88,spinDuration=turbo?560:980;
 slotSound('spin');const spinStarted=Date.now();
 renderGrid(randomGrid());
 [...el.children].forEach(cell=>cell.classList.add('reel-spinning'));
 while(Date.now()-spinStarted<spinDuration){
  renderGrid(randomGrid());
  [...el.children].forEach(cell=>cell.classList.add('reel-spinning'));
  await delay(tick);
 }
 /* Setiap gulungan berhenti sendiri-sendiri, dari kiri ke kanan. */
 for(let column=0;column<5;column++){
  renderColumn(grid,column);slotSound('stop',column);
  for(let r=0;r<3;r++){
   const cell=el.children[r*5+column];if(!cell)continue;
   cell.classList.remove('reel-spinning','reel-stop');
   cell.style.animationDelay='0ms';void cell.offsetWidth;cell.classList.add('reel-stop');
  }
  await delay(turbo?105:175);
 }
 el.classList.remove('legenda-hit');void el.offsetWidth;el.classList.add('legenda-hit');
 await delay(turbo?220:300);
 [...el.children].forEach(cell=>{cell.classList.remove('reel-spinning','reel-stop');cell.style.animationDelay=''});
}
async function open(){
 const s=app();
 if(!s?.user||!s?.client){window.dominoApp?.toast('Login terlebih dahulu untuk bermain.');return}
 
 $('homeView').classList.add('hidden');$('mahjongView')?.classList.add('hidden');$('gameView')?.classList.add('hidden');$('legendaView').classList.remove('hidden');
 $('legendaBalance').textContent=s.role==='admin'?'Saldo: ∞ (Admin)':'Saldo: '+money(s.balance)+' chip';if($('legendaBalanceValue'))$('legendaBalanceValue').textContent=s.role==='admin'?'∞':money(s.balance);
 renderGrid(randomGrid());update();
 try{
  const {data,error}=await s.client.from('legenda_player_state').select('free_spins,relic_progress').maybeSingle();
  if(!error&&data){freeSpins=Number(data.free_spins||0);relicProgress=Number(data.relic_progress||0);update()}
 }catch(e){}
}
async function spin(){
 const s=app();if(busy||!s?.user||!s?.client)return;
 if(s.role!=='admin'&&freeSpins===0&&Number(s.balance)<bet){window.dominoApp?.toast('Chip tidak cukup.');return}
 busy=true;let total=0,spinCount=0,bonusList=[];let usedFree=false;update();
 $('legendaWin').textContent='0';$('legendaResult').textContent='MENGACAK SIMBOL...';
 try{
  do{
   $('legendaStatus').textContent=freeSpins>0?'MISI BONUS BERJALAN':'SEMOGA BERUNTUNG!';
   const {data,error}=await s.client.rpc('legenda_spin',{p_bet:bet});
   if(error)throw error;
   if(!data?.success)throw new Error('Hasil putaran tidak valid.');
   await animate(data.grid);
   if(Number(data.payout)>0)slotSound('win');
   freeSpins=Number(data.free_spins||0);relicProgress=Number(data.relic_progress||0);
   total+=Number(data.payout||0);spinCount++;usedFree=usedFree||!!data.used_free_spin;
   if(data.bonus)bonusList.push(data.bonus);
   $('legendaWin').textContent=money(total);
   $('legendaResult').textContent=Number(data.payout)>0?'MENANG '+money(data.payout)+' CHIP':'BELUM MENANG';
   $('legendaStatus').textContent=data.bonus||'PUTARAN SELESAI';
   $('legendaBalance').textContent=s.role==='admin'?'Saldo: ∞ (Admin)':'Saldo: '+money(data.balance)+' chip';
   $('legendaBalanceValue').textContent=s.role==='admin'?'∞':money(data.balance);
   $('legendaLastBet').textContent=money(data.bet);
   $('legendaFreeSpins').textContent='FREE SPIN: '+freeSpins;
   $('legendaRelicText').textContent=relicProgress+'/50 PUSAKA';
   $('legendaRelicFill').style.width=Math.min(100,relicProgress/50*100)+'%';
   if(freeSpins>0){await delay(turbo?150:550)}
  }while(freeSpins>0);
  await window.dominoApp.refreshAccount();
  const fresh=app();if(fresh)$('legendaBalance').textContent=fresh.role==='admin'?'Saldo: ∞ (Admin)':'Saldo: '+money(fresh.balance)+' chip';
  $('legendaBalanceValue').textContent=fresh?.role==='admin'?'∞':money(fresh?.balance);
  $('legendaResult').textContent=total>0?'TOTAL MENANG '+money(total)+' CHIP':'PUTARAN SELESAI';
  if(bonusList.length)$('legendaStatus').textContent=[...new Set(bonusList)].join(' · ');
  if(usedFree)$('legendaStatus').textContent+=' · '+spinCount+' PUTARAN BONUS';
 }catch(e){
  $('legendaStatus').textContent='PUTARAN GAGAL';
  $('legendaResult').textContent=e.message||'Terjadi kesalahan.';
  window.dominoApp?.toast('Legenda Nusantara: '+(e.message||'coba lagi'));
 }finally{busy=false;update()}
}
document.addEventListener('click',e=>{
 const target=e.target.closest('#openLegendaCard,#backLegenda,#legendaSpin,#legendaBetMinus,#legendaBetPlus,#legendaTurbo');
 if(!target)return;
 if(target.id==='openLegendaCard'){e.preventDefault();open();return}
 if(target.id==='backLegenda'){$('legendaView').classList.add('hidden');$('homeView').classList.remove('hidden');return}
 if(target.id==='legendaSpin'){e.preventDefault();if(!busy)spin();return}
 if(target.id==='legendaBetMinus'){e.preventDefault();if(!busy){bet=bets.filter(x=>x<bet).at(-1)||bets[0];update()}return}
 if(target.id==='legendaBetPlus'){e.preventDefault();if(!busy){bet=bets.find(x=>x>bet)||bets[bets.length-1];update()}return}
 if(target.id==='legendaTurbo'){e.preventDefault();turbo=!turbo;update()}
},true);
$('legendaBetInput')?.addEventListener('input',e=>{
 const raw=String(e.target.value||'').replace(/[^0-9]/g,'');
 if(raw==='')return;
 bet=Math.min(500000,Math.max(100,Math.floor(Number(raw))));
 if($('legendaBet'))$('legendaBet').textContent=money(bet);
});
$('legendaBetInput')?.addEventListener('change',e=>{
 const n=Number(e.target.value);
 bet=Math.min(500000,Math.max(100,Number.isFinite(n)?Math.floor(n):100));
 update();
});
renderGrid(randomGrid());update();
})();