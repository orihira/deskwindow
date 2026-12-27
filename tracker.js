const $=id=>document.getElementById(id), video=$('video'), canvas=$('view'), ctx=canvas.getContext('2d',{willReadFrequently:true});
let running=false, first=null, second=null, frame=null, lastSend=0, busy=false;
const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm=a=>{let n=Math.hypot(...a);return a.map(v=>v/n)};
// Detect the largest dark connected component and estimate its four corners.
function detect(w,h){
 const d=ctx.getImageData(0,0,w,h).data, mask=new Uint8Array(w*h), stack=new Int32Array(w*h);
 for(let i=0;i<mask.length;i++)mask[i]=(d[4*i]+d[4*i+1]+d[4*i+2])/3<85?1:0;
 let best=null, bestN=300;
 for(let i=0;i<mask.length;i++)if(mask[i]){
  let n=0,top=0,cs=[],ext=[Infinity,-Infinity,Infinity,-Infinity];stack[top++]=i;mask[i]=0;
  while(top){let p=stack[--top],x=p%w,y=(p/w)|0;n++;
   for(let [j,v] of [[0,x+y],[1,x+y],[2,x-y],[3,x-y]]){
    if((j===0||j===2)?v<ext[j]:v>ext[j]){ext[j]=v;cs[j]=[x,y];}
   }
   for(let q of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1])if(q>=0&&mask[q]){mask[q]=0;stack[top++]=q;}
  }
  if(n>bestN&&cs.length===4){bestN=n;best=[cs[0],cs[2],cs[1],cs[3]];}
 }
 return best;
}
function solve(A,b){
 A=A.map((r,i)=>[...r,b[i]]);
 for(let i=0;i<b.length;i++){let k=i;for(let j=i+1;j<b.length;j++)if(Math.abs(A[j][i])>Math.abs(A[k][i]))k=j;
  [A[i],A[k]]=[A[k],A[i]];if(Math.abs(A[i][i])<1e-9)return null;
  let t=A[i][i];for(let l=i;l<=b.length;l++)A[i][l]/=t;
  for(let j=0;j<b.length;j++)if(j!==i){t=A[j][i];for(let l=i;l<=b.length;l++)A[j][l]-=t*A[i][l];}
 }return A.map(r=>r[b.length]);
}
function pose(c,w,h){
 // Black square is 6/8 of the printed width. Camera intrinsics are approximate.
 let s=Number($('size').value)/100*6/8, xy=[[-s/2,-s/2],[s/2,-s/2],[s/2,s/2],[-s/2,s/2]];
 if(s<=0)return null;
 let f=w*.9,A=[],b=[];
 for(let i=0;i<4;i++){let [x,y]=xy[i],u=(c[i][0]-w/2)/f,v=(c[i][1]-h/2)/f;
  A.push([x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]);b.push(u,v);
 }
 let H=solve(A,b);if(!H)return null;
 let a=[H[0],H[3],H[6]],d=[H[1],H[4],H[7]],t=[H[2],H[5],1],scale=2/(Math.hypot(...a)+Math.hypot(...d));
 a=norm(a);d=norm(sub(d,a.map(v=>v*dot(a,d))));let z=cross(a,d);t=t.map(v=>v*scale);
 return {p:[-dot(a,t),-dot(d,t),-dot(z,t)], axes:[a,d,z]};
}
function quaternion(m){
 let tr=m[0][0]+m[1][1]+m[2][2],q;
 if(tr>0){let s=Math.sqrt(tr+1)*2;q=[(m[2][1]-m[1][2])/s,(m[0][2]-m[2][0])/s,(m[1][0]-m[0][1])/s,s/4];}
 else {let i=0;if(m[1][1]>m[i][i])i=1;if(m[2][2]>m[i][i])i=2;
  let j=(i+1)%3,k=(i+2)%3,s=Math.sqrt(1+m[i][i]-m[j][j]-m[k][k])*2;
  q=[0,0,0,0];q[i]=s/4;q[j]=(m[j][i]+m[i][j])/s;q[k]=(m[k][i]+m[i][k])/s;q[3]=(m[k][j]-m[j][k])/s;
 }return q;
}
async function send(p){
 if(!first||!second||busy||performance.now()-lastSend<50)return;
 let z=sub(first,second);z[1]=0;if(Math.hypot(...z)<.05)return;z=norm(z);
 let y=[0,1,0],x=norm(cross(y,z)),o=first.map((v,i)=>(v+second[i])/2),rel=sub(worldPos(p),o);
 // Camera coordinates use x right, y down, z forward. Convert to right handed y up, z back.
 let basis=[x,y,z],pos=basis.map(a=>dot(a,rel));pos[2]*=-1;
 let axes=p.axes;
 let cols=[axes[0],axes[1].map(v=>-v),axes[2].map(v=>-v)].map(a=>[a[0],-a[1],-a[2]]);
 let rot=basis.map(a=>cols.map(c=>dot(a,c)));
 let q=quaternion(rot),packet=[pos[0],pos[1],-pos[2],-q[0],-q[1],q[2],q[3]];
 let url=$('url').value.replace(/\/$/,'');if(!url)return;
 busy=true;lastSend=performance.now();
 try{let r=await fetch(url+'/pose',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:$('key').value,pose:packet})});if(!r.ok)throw Error(r.status);$('status').textContent='送信中';}
 catch(e){$('status').textContent='中継に接続できない: '+e.message;}finally{busy=false;}
}
function worldPos(p){return [p.p[0],-p.p[1],-p.p[2]];}
function loop(){
 if(!running)return;
 if(video.readyState>=2){
  let w=480,h=Math.round(w*video.videoHeight/video.videoWidth);canvas.width=w;canvas.height=h;
  ctx.drawImage(video,0,0,w,h);let c=detect(w,h);frame=c?pose(c,w,h):null;
  if(frame&&frame.p.every(Number.isFinite)){
   ctx.strokeStyle='#0f0';ctx.lineWidth=3;ctx.beginPath();c.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.stroke();
   if(first&&second)send(frame);else $('status').textContent='マーカー検出。基準点を記録してね';
  }else $('status').textContent='マーカーを映してね';
 }requestAnimationFrame(loop);
}
$('start').onclick=async()=>{try{if(running)return;video.srcObject=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});await video.play();running=true;loop();}catch(e){$('status').textContent='カメラを開始できない: '+e.message;}};
$('cal1').onclick=()=>{if(frame)first=worldPos(frame);};
$('cal2').onclick=()=>{if(frame)second=worldPos(frame);};
$('reset').onclick=()=>{first=second=null;$('status').textContent='基準点をリセット';};
