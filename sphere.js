/* Projection 3D CPU : aucun moteur, aucune texture distante. */
const TAU=Math.PI*2, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const s=Math.hypot(...a)||1;return a.map(v=>v/s)};
const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];
const rot=(q,v)=>{const u=q.slice(1),t=cross(u,v).map(x=>2*x),d=cross(u,t);return v.map((x,i)=>x+q[0]*t[i]+d[i])};
const axis=(a,theta)=>[Math.cos(theta/2),...a.map(v=>v*Math.sin(theta/2))];
const toward=(a,b)=>{let d=clamp(dot(a,b),-1,1);if(d<-.99999)return axis(norm(cross(a,Math.abs(a[0])<.9?[1,0,0]:[0,1,0])),Math.PI);return norm([1+d,...cross(a,b)])};
const mix=(a,b,t)=>{if(a.reduce((s,x,i)=>s+x*b[i],0)<0)b=b.map(x=>-x);return norm(a.map((x,i)=>x*(1-t)+b[i]*t))};
const hex=(c,a)=>{const v=c.replace('#','');return 'rgba('+parseInt(v.slice(0,2),16)+','+parseInt(v.slice(2,4),16)+','+parseInt(v.slice(4,6),16)+','+a+')'};
const slots=n=>Array.from({length:n},(_,i)=>{const y=1-2*(i+.5)/n,r=Math.sqrt(1-y*y),a=i*Math.PI*(3-Math.sqrt(5));return [r*Math.cos(a),y,r*Math.sin(a)]});
const short=n=>n.titre.replace(/^\d+\s+—\s+Je peux\s+/,'').replace(/^créer une? /,'').replace(/^utiliser /,'');
function positions(notes,families){
 const rest=notes.filter(n=>n.id!=='centre'),pts=slots(rest.length),seeds=slots(families.length);
 const sorted=families.flatMap((f,i)=>rest.filter(n=>n.famille===f.id).map(n=>({n,seed:seeds[i]})));
 const unused=new Set(pts.keys()),assigned=[];
 for(const a of sorted){let best=-1,val=-Infinity;for(const i of unused){const d=dot(a.seed,pts[i]);if(d>val){val=d;best=i}}unused.delete(best);assigned.push(best)}
 for(let pass=0;pass<12;pass++){let changed=false;for(let i=0;i<assigned.length;i++)for(let j=i+1;j<assigned.length;j++){const a=sorted[i],b=sorted[j],p=pts[assigned[i]],q=pts[assigned[j]];if(dot(a.seed,q)+dot(b.seed,p)>dot(a.seed,p)+dot(b.seed,q)+1e-8){[assigned[i],assigned[j]]=[assigned[j],assigned[i]];changed=true}}if(!changed)break}
 return new Map([['centre',[0,0,0]],...sorted.map((a,i)=>[a.n.id,pts[assigned[i]]])]);
}
export function createSphere(canvas,data,onSelect){
 const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas indisponible');
 const nodes=data.notes,by=new Map(nodes.map(n=>[n.id,n])),coords=positions(nodes,data.familles),colors=new Map(data.familles.map(f=>[f.id,f.couleur]));colors.set('noyau','#F4D28C');
 const edges=nodes.flatMap(n=>n.liens.map(l=>[n.id,l]));
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),mobile=matchMedia('(max-width: 700px)');
 let q=mul(axis([0,1,0],.45),axis([1,0,0],-.15)),baseQ=q.slice(),target=null,zoom=1,zTarget=null,selected='centre',focusFilter=null,paused=reduce.matches,active=true,inView=true,last=0,raf=0,vel=[0,0],width=0,height=0,scale=1,projected=[],hitLabels=[],quality=reduce.matches?3:(mobile.matches||navigator.hardwareConcurrency<=4?1:0),frames=0,perfStart=0,slow=0,force=false,eye;
 const tier=['Signature','Équilibrée','Légère','Statique'];
 let points=new Map(),gesture=null;
 const ro=new ResizeObserver(()=>{ resize();wake(); });ro.observe(canvas);
 const io=new IntersectionObserver(x=>{inView=x[0].isIntersecting;if(inView){last=0;wake()}else stop()});io.observe(canvas);
 const listeners=[];
 function on(target,name,fn,opts){target.addEventListener(name,fn,opts);listeners.push(()=>target.removeEventListener(name,fn,opts))}
 function resize(){const b=canvas.getBoundingClientRect();if(!b.width||!b.height)return;width=b.width;height=b.height;scale=Math.min(devicePixelRatio||1,[2,1.5,1,1][quality]);canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);ctx.setTransform(scale,0,0,scale,0,0)}
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;last=0}
 function wake(){force=true;if(active&&inView&&!document.hidden&&!raf)raf=requestAnimationFrame(tick)}
 function turn(x,y){q=norm(mul(axis([1,0,0],y),mul(axis([0,1,0],x),q)));target=null;zTarget=null;}
 function projection(v,r,cx,cy){const x=rot(q,v),p=3.7/(3.7-x[2]);return {x:cx+x[0]*r*p,y:cy+x[1]*r*p,z:x[2],p};}
 function setCaption(){canvas.dataset.qualite=tier[quality]}
 function tick(t){raf=0;if(!active||!inView||document.hidden)return;let dt=last?Math.min(50,t-last):16;last=t;const motion=quality!==3;let dynamic=false;
  if(target){q=motion?mix(q,target,1-Math.exp(-dt/105)):target;dynamic=true;if(Math.abs(dot(q.slice(1),target.slice(1))+q[0]*target[0])>.999995){q=target;target=null}}
  if(zTarget!==null){zoom=motion?zoom+(zTarget-zoom)*(1-Math.exp(-dt/120)):zTarget;dynamic=true;if(Math.abs(zTarget-zoom)<.003){zoom=zTarget;zTarget=null}}
  if(!points.size&&motion){if(Math.hypot(...vel)>.00008){turn(vel[0]*dt,vel[1]*dt);vel=vel.map(v=>v*Math.exp(-dt/180));dynamic=true}else if(!paused){turn(dt*.00017,0);dynamic=true}}
  if(force||dynamic){draw(t);force=false}
  if(dynamic||target||zTarget!==null||(!paused&&motion)||points.size){raf=requestAnimationFrame(tick)}
  if(!perfStart)perfStart=t;frames++;if(t-perfStart>1800&&frames>5){let fps=frames*1000/(t-perfStart);if(dynamic&&!points.size&&fps<28&&quality<2){slow++;if(slow>=1){quality++;resize();setCaption();force=true;slow=0}}frames=0;perfStart=t}
 }
 function draw(t){if(!width||!height)return;const light=document.documentElement.dataset.theme==='clair';const bg=light?'#e5e9ed':'#0a1020',text=light?'#24334b':'#e9edf4',grid=light?'#546a88':'#8199c7';ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);
 const cx=width/2,cy=height*.55,r=Math.min(width*.395,(height-60)*.40)*zoom;
 eye={cx,cy,r};const outer=r*1.04;
 if(quality<2){const g=ctx.createRadialGradient(cx,cy,0,cx,cy,r*1.7);g.addColorStop(0,light?'#fdfcf2':'#25365d');g.addColorStop(.55,light?'#dce4ec':'#121d37');g.addColorStop(1,bg);ctx.fillStyle=g;ctx.fillRect(0,0,width,height)}
 // Petits repères topographiques immobiles, déterministes.
 if(quality<2){for(let i=0;i<42;i++){let x=((i*1931+87)%1009)/1009*width,y=((i*577+113)%997)/997*height;ctx.fillStyle=hex(grid,i%7===0?.37:.16);ctx.fillRect(x,y,i%7===0?1.5:1,i%7===0?1.5:1)}}
 function circle(x,y,rad,fill,stroke,line=1){ctx.beginPath();ctx.arc(x,y,Math.max(0,rad),0,TAU);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke()}}
 circle(cx,cy,outer,null,hex(grid,.36));circle(cx,cy,outer+7,null,hex(grid,.13));if(quality<2){circle(cx,cy,outer+15,null,hex(grid,.09));for(let i=0;i<60;i++){let a=i*TAU/60,rr=outer+10;ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr);ctx.lineTo(cx+Math.cos(a)*(rr+(i%5===0?6:2)),cy+Math.sin(a)*(rr+(i%5===0?6:2)));ctx.strokeStyle=hex(grid,i%5===0?.4:.16);ctx.lineWidth=1;ctx.stroke()}}
 // Méridiens et parallèles projetés dans l'espace.
 const line3=(make,steps)=>{let prev;for(let i=0;i<=steps;i++){const p=projection(make(i*TAU/steps),r,cx,cy);if(prev){ctx.beginPath();ctx.moveTo(prev.x,prev.y);ctx.lineTo(p.x,p.y);ctx.lineWidth=.6;ctx.strokeStyle=hex(grid,p.z>0?.19:.075);ctx.stroke()}prev=p}};
 const steps=quality>=2?28:48;
 for(const a of [0,Math.PI/3,2*Math.PI/3])line3(t=>[Math.cos(a)*Math.cos(t),Math.sin(t),Math.sin(a)*Math.cos(t)],steps);
 for(const y of [-.6,0,.6])line3(t=>[Math.sqrt(1-y*y)*Math.cos(t),y,Math.sqrt(1-y*y)*Math.sin(t)],steps);
 projected=nodes.map(n=>({n,...projection(coords.get(n.id),r,cx,cy),color:colors.get(n.famille)})).sort((a,b)=>a.z-b.z);
 const pm=new Map(projected.map(p=>[p.n.id,p]));const sel=by.get(selected),related=new Set([...sel.liens,...sel.retroliens,selected]);
 for(const [a,b] of edges){const p=pm.get(a),v=pm.get(b),both=selected!=='centre'&&(selected===a||selected===b),crossLink=a!=='centre'&&b!=='centre',visible=!focusFilter||p.n.famille===focusFilter||v.n.famille===focusFilter;const color=a==='centre'?v.color:p.color;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(v.x,v.y);ctx.lineWidth=both?1.65:crossLink?1.1:.7;ctx.strokeStyle=hex(color,!visible?.04:both?.82:crossLink?.75:Math.max(.055,.15+.10*(p.z+v.z)));ctx.stroke()}
 // Noyau doré, toujours repérable même lorsqu’un astre le précède.
 const core=pm.get('centre'),gold=light?'#a16a18':'#f4d28c';
 if(quality<2){const g=ctx.createRadialGradient(cx,cy,1,cx,cy,34);g.addColorStop(0,hex(gold,.84));g.addColorStop(.32,hex(gold,.35));g.addColorStop(1,hex(gold,0));circle(cx,cy,34,g)}
 circle(cx,cy,selected==='centre'?10:7,gold,light?'#6c4a14':'#fff4cd',1.3);circle(cx,cy,selected==='centre'?18:13,null,hex(gold,.42));circle(cx,cy,selected==='centre'?23:17,null,hex(gold,.18));
 hitLabels=[];let occupied=[{x:cx-13,y:cy-13,w:26,h:26}];if(selected==='centre'&&!focusFilter)occupied.push({x:cx-29,y:cy+21,w:58,h:19});
 const dim=p=>focusFilter&&p.n.famille!==focusFilter&&p.n.id!=='centre';
 for(const p of projected){if(p.n.id==='centre')continue;const front=p.z>-.06,sel=p.n.id===selected,d=dim(p),lit=selected!=='centre'&&related.has(p.n.id),rad=sel?8:front?4.7+p.p*1.2:2.4+p.p;
  p.radius=rad;let col=p.color,alpha=d?.14:sel?1:front?.97:.32;
  if(light)col=({pages:'#148575',bases:'#306ec1',vues:'#8055be',recherche:'#a7631a',fichiers:'#ae4360',lab:'#677719'})[p.n.famille]||col;
  if(sel||lit){circle(p.x,p.y,rad+8,null,hex(col,.6),1);if(quality<2){const g=ctx.createRadialGradient(p.x,p.y,rad,p.x,p.y,rad+17);g.addColorStop(0,hex(col,.27));g.addColorStop(1,hex(col,0));circle(p.x,p.y,rad+17,g)}}
  circle(p.x,p.y,rad,hex(col,alpha),sel?(light?'#1e2c42':'#fff'):null);
  if(p.n.autresLiens+p.n.autresRetroliens>0){circle(p.x+rad+2,p.y-rad-1,1.7,hex(text,d?.14:.6))}
  if(front&&!d)occupied.push({x:p.x-rad-2,y:p.y-rad-2,w:rad*2+4,h:rad*2+4});
 }
 // Étiquettes : seules les rectangles non chevauchants sont admis, les plus de face d’abord.
 const intersects=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
 const candidates=projected.filter(p=>p.n.id!=='centre'&&!dim(p)&&p.z>-.03).sort((a,b)=>(b.n.id===selected?10:0)-(a.n.id===selected?10:0)||b.z-a.z);
 const max=width<450?9:15;let shown=0;ctx.font='600 12px system-ui, sans-serif';ctx.textBaseline='middle';
 for(const p of candidates){if(shown>=max)break;const sel=p.n.id===selected;let title=p.n.id.startsWith('n')?(p.n.id.slice(1)+' · '+short(p.n)):short(p.n);let maxw=width<450?106:160;if(sel)maxw=width<450?145:215;while(title.length>5&&ctx.measureText(title).width>maxw)title=title.slice(0,-2)+'…';const w=ctx.measureText(title).width+14,h=21,gap=(p.radius||6)+4;
  const opt=[{x:p.x+gap,y:p.y-h/2,w,h},{x:p.x-gap-w,y:p.y-h/2,w,h},{x:p.x-w/2,y:p.y-gap-h,w,h},{x:p.x-w/2,y:p.y+gap,w,h}];
  const box=opt.find(b=>b.x>=6&&b.x+b.w<=width-6&&b.y>=61&&b.y+b.h<=height-4&&!occupied.some(o=>intersects(b,o)));
  if(!box)continue;occupied.push(box);hitLabels.push({...box,id:p.n.id});shown++;
  ctx.fillStyle=light?'rgba(252,253,250,.91)':'rgba(13,21,39,.88)';ctx.beginPath();ctx.roundRect(box.x,box.y,w,h,6);ctx.fill();ctx.strokeStyle=hex(p.color,light?.55:sel?.8:.33);ctx.lineWidth=1;ctx.stroke();ctx.fillStyle=text;ctx.fillText(title,box.x+7,box.y+h/2);
 }
 if(selected==='centre'&&!focusFilter){ctx.font='700 10px system-ui';ctx.textAlign='center';ctx.fillStyle=gold;ctx.fillText('NOYAU',cx,cy+32);ctx.textAlign='start'}
 canvas.dataset.labels=String(shown);canvas.dataset.rotation=q.map(x=>x.toFixed(5)).join(',');
 }
 function select(id,approach=true){if(!by.has(id))return;selected=id;paused=true;vel=[0,0];if(approach&&id!=='centre'){const a=rot(q,coords.get(id));target=norm(mul(toward(a,[0,0,1]),q));zTarget=clamp(zoom,1.13,1.42)}else if(id==='centre'&&approach){zTarget=1}if(quality===3&&target){q=target;target=null}if(quality===3&&zTarget!==null){zoom=zTarget;zTarget=null}wake()}
 function pick(x,y){for(const l of [...hitLabels].reverse())if(x>=l.x&&x<=l.x+l.w&&y>=l.y&&y<=l.y+l.h){onSelect(l.id);return}let best=null,dist=Infinity;for(const p of projected){if(p.n.id!=='centre'&&(p.z<-.38||(focusFilter&&p.n.famille!==focusFilter)))continue;let d=Math.hypot(x-p.x,y-p.y);if(d<(p.n.id==='centre'?18:19)&&d+Math.max(0,-p.z)*7<dist){best=p;dist=d+Math.max(0,-p.z)*7}}if(best)onSelect(best.n.id)}
 function pos(e){const b=canvas.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top}}
 on(canvas,'pointerdown',e=>{canvas.setPointerCapture(e.pointerId);paused=true;target=null;zTarget=null;vel=[0,0];let p=pos(e);points.set(e.pointerId,{...p,t:performance.now()});if(points.size===1)gesture={start:p,moved:false,pinch:false};else if(gesture)gesture.pinch=true;wake()});
 on(canvas,'pointermove',e=>{const old=points.get(e.pointerId);if(!old)return;const p=pos(e),now=performance.now();if(points.size===2){const other=[...points].find(([id])=>id!==e.pointerId)[1],before=Math.hypot(old.x-other.x,old.y-other.y),after=Math.hypot(p.x-other.x,p.y-other.y);if(before>5)zoom=clamp(zoom*after/before,.7,1.85)}else if(points.size===1){const dx=p.x-old.x,dy=p.y-old.y,dt=Math.max(10,now-old.t);if(gesture&&Math.hypot(p.x-gesture.start.x,p.y-gesture.start.y)>6)gesture.moved=true;if(gesture?.moved||gesture?.pinch){turn(dx*.006,dy*.006);vel=quality===3?[0,0]:[dx*.006/dt,dy*.006/dt]}}points.set(e.pointerId,{...p,t:now});wake()});
 function end(e,allow){const p=pos(e);if(!points.has(e.pointerId))return;points.delete(e.pointerId);if(!points.size){if(allow&&gesture&&!gesture.moved&&!gesture.pinch){vel=[0,0];pick(p.x,p.y)}else if(gesture?.pinch)vel=[0,0];gesture=null}wake()}
 on(canvas,'pointerup',e=>end(e,true));on(canvas,'pointercancel',e=>end(e,false));
 on(canvas,'wheel',e=>{e.preventDefault();paused=true;zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.7,1.85);wake()},{passive:false});
 on(canvas,'keydown',e=>{const actions={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]};if(actions[e.key]){e.preventDefault();paused=true;turn(...actions[e.key]);wake()}else if(e.key==='+'||e.key==='='){e.preventDefault();zoomBy(1.12)}else if(e.key==='-'){e.preventDefault();zoomBy(.88)}});
 function zoomBy(f){paused=true;zoom=clamp(zoom*f,.7,1.85);target=null;zTarget=null;wake()}
 on(document,'visibilitychange',()=>{if(document.hidden)stop();else wake()});
 on(reduce,'change',()=>{quality=reduce.matches?3:(mobile.matches?1:0);paused=reduce.matches;vel=[0,0];resize();setCaption();wake()});
 function refresh(){resize();wake()}
 resize();setCaption();wake();
 return {select,zoomBy,refresh,filter(f){focusFilter=f;if(f){const n=nodes.find(x=>x.famille===f);if(n)select(n.id,true)}wake()},reset(){q=baseQ.slice();target=null;zoom=1;zTarget=null;vel=[0,0];selected='centre';focusFilter=null;paused=reduce.matches;wake()},pause(v){paused=v;if(v)vel=[0,0];wake()},isPaused:()=>paused,isReduced:()=>reduce.matches,active(v){active=v;if(v){refresh();wake()}else{stop();canvas.width=1;canvas.height=1}},destroy(){stop();ro.disconnect();io.disconnect();listeners.forEach(f=>f());canvas.width=1;canvas.height=1},debug(){return {q,zoom,selected,quality,projected:projected.map(p=>({id:p.n.id,x:p.x,y:p.y,z:p.z})),labels:hitLabels}}};
}
