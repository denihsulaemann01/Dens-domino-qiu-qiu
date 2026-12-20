(()=>{'use strict';
const $=id=>document.getElementById(id),app=()=>window.dominoApp?.getState?.();
const bets=[100,500,2000,5000,10000,100000,300000,500000];
const money=n=>Number(n||0).toLocaleString('id-ID');
let bet=100,roundId=null,busy=false,flightToken=0,multiplier=1,admin=false;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function balanceText(v){const s=app();$('spacemanBalance').textContent=s?.role==='admin'?'Saldo: ∞ (Admin)':'Saldo: '+money(v??s?.balance)+' chip'}
function controls(){const active=!!roundId;$('spacemanBetInput').value=bet;$('spacemanBetInput').disabled=active||busy;$('spacemanBetMinus').disabled=active||busy||bet<=100;$('spacemanBetPlus').disabled=active||busy||bet>=500000;$('spacemanStart').disabled=active||busy|| (app()?.role!=='admin'&&Number(app()?.balance||0)<bet);$('spacemanCashout').disabled=!active||busy;$('spacemanStart').textContent=busy?'MENYIAPKAN...':'MULAI MISI';}
function showView(){const s=app();if(!s?.user||!s?.client){window.dominoApp?.toast('Login terlebih dahulu untuk bermain.');return}['mahjongView','legendaView','gameView'].forEach(id=>$(id)?.classList.add('hidden'));$('homeView').classList.add('hidden');$('spacemanView').classList.remove('hidden');admin=s.role==='admin';balanceText(s.balance);controls()}
function endView(){flightToken++;roundId=null;busy=false;$('spacemanMachine').classList.remove('flying','crashed');$('spaceFlight').style.transform='';$('spacemanMultiplier').textContent='x1.00';$('spacemanStatus').textContent='SIAP LEPAS ATERRISSAGEM';$('spacemanMessage').textContent='Siapkan taruhan dan mulai misi!';controls()}
async function start(){
 const s=app();if(busy||roundId||!s?.user||!s?.client)return;
 if(s.role!=='admin'&&Number(s.balance)<bet){window.dominoApp?.toast('Chip tidak cukup.');return}
 busy=true;controls();$('spacemanStatus').textContent='PERSIAPAN LEPAS LANDAS';$('spacemanMessage').textContent='Mesin roket sedang dinyalakan...';$('spacemanResult').textContent='Hadiah: 0 chip';
 try{
  const {data,error}=await s.client.rpc('spaceman_start',{p_bet:bet});if(error)throw error;if(!data?.success)throw new Error('Gagal memulai misi.');
  roundId=data.round_id;multiplier=1;const token=++flightToken;
  if(s.role!=='admin'){s.balance=Math.max(0,Number(s.balance)-bet);balanceText(s.balance);await window.dominoApp.refreshAccount()}
  $('spacemanMachine').classList.remove('crashed');$('spacemanMachine').classList.add('flying');$('spacemanStatus').textContent='ASTRONAUT SEDANG TERBANG';$('spacemanMessage').textContent='Ambil hadiah kapan saja sebelum astronot menghilang.';busy=false;controls();
  while(roundId&&token===flightToken){
   const {data:check,error:checkError}=await s.client.rpc('spaceman_check',{p_round_id:roundId});
   if(checkError)throw checkError;
   if(check?.status==='crashed'){roundId=null;$('spacemanMachine').classList.remove('flying');$('spacemanMachine').classList.add('crashed');$('spacemanStatus').textContent='MISI GAGAL';$('spacemanMessage').textContent='Astronot menghilang! Coba lagi di misi berikutnya.';$('spacemanResult').textContent='Taruhan hilang: '+money(bet)+' chip';await window.dominoApp.refreshAccount();balanceText();break}
   multiplier=Number(check?.multiplier||1);$('spacemanMultiplier').textContent='x'+multiplier.toFixed(2);$('spaceFlight').style.transform='translateY('+(-Math.min(90,(multiplier-1)*5))+'px)';$('spacemanResult').textContent='Potensi hadiah: '+money(Math.floor(bet*multiplier))+' chip';
   await wait(170);
  }
 }catch(e){roundId=null;$('spacemanMachine').classList.remove('flying');$('spacemanStatus').textContent='KONEKSI MISI TERPUTUS';$('spacemanMessage').textContent=e.message||'Terjadi kesalahan.';window.dominoApp?.toast('Space Man: '+(e.message||'coba lagi'))}
 finally{busy=false;controls()}
}
async function cashout(){
 const s=app();if(!roundId||busy||!s?.client)return;busy=true;controls();
 try{
  const id=roundId;const {data,error}=await s.client.rpc('spaceman_cashout',{p_round_id:id});if(error)throw error;
  roundId=null;flightToken++;$('spacemanMachine').classList.remove('flying');
  if(data?.success){$('spacemanStatus').textContent='HADIAH BERHASIL DIAMBIL';$('spacemanMessage').textContent='Pendaratan berhasil! Selamat, pilot.';$('spacemanResult').textContent='+'+money(data.payout)+' chip · x'+Number(data.multiplier).toFixed(2);$('spacemanMultiplier').textContent='x'+Number(data.multiplier).toFixed(2)}
  else{$('spacemanMachine').classList.add('crashed');$('spacemanStatus').textContent='TERLAMBAT';$('spacemanMessage').textContent=data?.message||'Astronot sudah menghilang.';$('spacemanResult').textContent='Taruhan hilang: '+money(bet)+' chip'}
  await window.dominoApp.refreshAccount();balanceText();
 }catch(e){window.dominoApp?.toast('Gagal mengambil hadiah: '+(e.message||'coba lagi'))}
 finally{busy=false;controls()}
}
$('openSpacemanCard')?.addEventListener('click',showView);
$('backSpaceman')?.addEventListener('click',()=>{if(roundId){window.dominoApp?.toast('Selesaikan misi terlebih dahulu sebelum keluar.');return}$('spacemanView').classList.add('hidden');$('homeView').classList.remove('hidden')});
$('spacemanStart')?.addEventListener('click',start);$('spacemanCashout')?.addEventListener('click',cashout);
$('spacemanBetMinus')?.addEventListener('click',()=>{if(!roundId&&!busy){bet=bets.filter(x=>x<bet).at(-1)||100;controls()}});
$('spacemanBetPlus')?.addEventListener('click',()=>{if(!roundId&&!busy){bet=bets.find(x=>x>bet)||500000;controls()}});
$('spacemanBetInput')?.addEventListener('change',e=>{bet=Math.min(500000,Math.max(100,Math.floor(Number(e.target.value)||100)));controls()});
controls();
})();