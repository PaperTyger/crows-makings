const cv=document.getElementById('sky'),g=cv.getContext('2d'),sl=document.getElementById('bend');
let seed=+(new URLSearchParams(location.search).get('s')||48),st,tf;
function smooth(p){g.beginPath();const n=p.length;g.moveTo(p[0][0],p[0][1]);for(let i=0;i<n;i++){const a=p[(i-1+n)%n],b=p[i],c=p[(i+1)%n],d=p[(i+2)%n],k=1/7;g.bezierCurveTo(b[0]+(c[0]-a[0])*k,b[1]+(c[1]-a[1])*k,c[0]-(d[0]-b[0])*k,c[1]-(d[1]-b[1])*k,c[0],c[1])}g.closePath()}
function draw(){const r=Fit.rng(seed+900),b=sl.value/100,p=Fit.bent(st,tf,b),f=tf.flip?-1:1,c=Math.cos(tf.r),s=Math.sin(tf.r);
 g.globalAlpha=1;g.fillStyle='#efe6d2';g.fillRect(0,0,1200,900);
 for(let i=0;i<2600;i++){g.globalAlpha=.05*r();g.fillStyle=r()<.5?'#6b5536':'#fffaf0';g.fillRect(r()*1200,r()*900,1+r()*14,1)}
 g.lineCap='round';g.lineJoin='round';g.strokeStyle='#33291c';
 // far legs, behind
 const V=(x,y)=>[tf.x+tf.k*(f*x*c-y*s),tf.y+tf.k*(f*x*s+y*c)];
 for(const L of [[[-.3,.1],[-.12,.4],[.02,.66],[-.16,.7],[-.3,.45],[-.45,.15]],[[.3,.15],[.36,.45],[.28,.66],[.46,.68],[.56,.45],[.6,.1]]]){const q=L.map(v=>V(...v));smooth(q);g.globalAlpha=.22*(1-b);g.fillStyle='#5d4a30';g.fill();g.globalAlpha=.5*(1-b);g.lineWidth=1.5;g.stroke()}
 // the tail reaches for what the body missed, thins, and stops between stars
 const out=st.filter(q=>Fit.dist(p,q)>=16&&!Fit.inside(p,q));let at=p[Fit.TAIL],left=out.slice(),len=0,max=tf.k*1.15*(1-b),way=[at];
 while(left.length&&len<max){left.sort((a,d)=>Math.hypot(a.x-at[0],a.y-at[1])-Math.hypot(d.x-at[0],d.y-at[1]));const q=left.shift(),d=Math.hypot(q.x-at[0],q.y-at[1]);
  if(len+d>max){const k=(max-len)/d;way.push([at[0]+(q.x-at[0])*k,at[1]+(q.y-at[1])*k]);break}len+=d;at=[q.x,q.y];way.push(at)}
 const N=way.length-1;let run=0;for(let i=0;i<N;i++){const A=way[i],B=way[i+1],D=Math.hypot(B[0]-A[0],B[1]-A[1]);for(let k=0;k<D;k+=1.6){const u=(run+k)/Math.max(1,max),w=13*(1-u)**1.3;const x=A[0]+(B[0]-A[0])*k/D,y=A[1]+(B[1]-A[1])*k/D+Math.sin(k/D*Math.PI)*-9;
  g.globalAlpha=.5*(1-u)+.08;g.lineWidth=.8;const a=r()*6.28;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*w,y+Math.sin(a)*w*.8);g.stroke()}run+=D}
 smooth(p);g.globalAlpha=1;g.fillStyle='#efe6d2';g.fill();g.globalAlpha=.16;g.fillStyle='#8a6a3c';g.fill();
 g.save();smooth(p);g.clip();
 for(let i=0;i<3600;i++){const u=-1.1+r()*2,v=-.6+r()*1.4,[x,y]=V(u,v),l=9+r()*13,a=.35+v*.55+(r()-.5)*.6,dx=f*Math.cos(a),dy=Math.sin(a);
  g.globalAlpha=Math.max(.05,.16+.3*v+.1*r());g.lineWidth=.6+r()*.8;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+l*.5*(dx*c-dy*s),y+l*.5*(dx*s+dy*c)-1.5,x+l*(dx*c-dy*s),y+l*(dx*s+dy*c));g.stroke()}
 g.restore();g.globalAlpha=.9;g.lineWidth=2.1;smooth(p);g.stroke();
 const e=[(p[1][0]*.45+p[2][0]*.3+p[26][0]*.25),(p[1][1]*.45+p[2][1]*.3+p[26][1]*.25)];g.globalAlpha=1;g.fillStyle='#221a10';g.beginPath();g.ellipse(e[0],e[1],4.5,3.6,tf.r,0,7);g.fill();
 g.beginPath();g.ellipse(p[0][0],p[0][1]+4,9,7,tf.r,0,7);g.fill();
 for(const q of st){const R=7+q.m*9;g.globalAlpha=1;g.fillStyle='#efe6d2';g.beginPath();for(let i=0;i<12;i++){const a=i*Math.PI/6+q.m*3,k=i%2?R*.42:R;g.lineTo(q.x+Math.cos(a)*k,q.y+Math.sin(a)*k)}g.closePath();g.fill();g.lineWidth=1.3;g.stroke();g.fillStyle='#9a2f1d';g.beginPath();g.arc(q.x,q.y,2.2,0,7);g.fill()}
 g.globalAlpha=1;window.__held=Fit.caught(st,p)}
function sky(){st=Fit.stars(seed);tf=Fit.fit(st,seed);draw()}
sl.addEventListener('input',draw);cv.addEventListener('click',()=>{seed=(seed*31+17)%9973;sky()});sky();
