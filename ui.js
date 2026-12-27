const badge=$('badge'), progress=$('progress');
function refreshUI(){
 const on=running, ready=!!frame;
 badge.textContent=on?(ready?'マーカー検出':'探索中'):'停止中';
 $('start').textContent=on?'カメラ停止':'カメラ開始';
 $('view').hidden=!on;
 $('placeholder').hidden=on;
 $('mark1').textContent=first?'✓':'›';
 $('mark2').textContent=second?'✓':'›';
 progress.textContent=(Number(!!first)+Number(!!second))+' / 2';
 $('cal1').disabled=!ready;
 $('cal2').disabled=!ready||!first;
 $('sensorState').textContent=typeof DeviceOrientationEvent!=='undefined'?'利用可能性あり':'非対応';
}
$('start').onclick=async()=>{
 if(running){
  running=false;video.srcObject?.getTracks().forEach(t=>t.stop());
  video.srcObject=null;frame=null;first=second=null;
  $('status').textContent='停止中';refreshUI();return;
 }
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw Error('HTTPSで開いてね');
  video.srcObject=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
  await video.play();running=true;loop();refreshUI();
 }catch(e){$('status').textContent='カメラを開始できない: '+e.message;}
};
$('cal1').onclick=()=>{if(frame){first=worldPos(frame);second=null;$('status').textContent='正面を記録したよ';}refreshUI();};
$('cal2').onclick=()=>{if(frame&&first){second=worldPos(frame);$('status').textContent='校正完了';}refreshUI();};
$('reset').onclick=()=>{first=second=null;$('status').textContent='校正をリセット';refreshUI();};
$('motion').onclick=async()=>{
 try{
  if(typeof DeviceOrientationEvent==='undefined')throw Error('非対応');
  if(typeof DeviceOrientationEvent.requestPermission==='function'){
   const p=await DeviceOrientationEvent.requestPermission();
   if(p!=='granted')throw Error('許可されていないよ');
  }
  $('motionStatus').textContent='向きセンサーの権限を確認したよ。現在の追跡計算では使用していないよ。';
 }catch(e){$('motionStatus').textContent=e.message;}
};
refreshUI();
setInterval(refreshUI,300);