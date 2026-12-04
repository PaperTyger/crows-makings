// The stars come first. The bear is fitted to them afterwards and may not be stretched to cover them.
(function(root){
function rng(s){return function(){s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const BEAR=[[-1.08,.0],[-.9,-.2],[-.78,-.32],[-.74,-.46],[-.64,-.44],[-.58,-.3],[-.42,-.36],[-.2,-.5],[.15,-.4],[.52,-.46],[.76,-.28],[.82,-.08],[.79,.2],[.73,.5],[.76,.74],[.52,.76],[.52,.5],[.4,.24],[.1,.2],[-.16,.2],[-.2,.46],[-.17,.74],[-.45,.76],[-.45,.46],[-.5,.16],[-.66,.08],[-.86,.18],[-1.04,.12]];
const TAIL=11;
function stars(seed){const r=rng(seed),a=[];while(a.length<24){const cx=600+(r()+r()-1)*520,cy=440+(r()+r()-1)*330;
  if(a.every(s=>Math.hypot(s.x-cx,s.y-cy)>58))a.push({x:cx,y:cy,m:Math.pow(r(),2)})}return a}
function place(p,t){const c=Math.cos(t.r),s=Math.sin(t.r),f=t.flip?-1:1;return BEAR.map(([x,y])=>[t.x+t.k*(f*x*c-y*s),t.y+t.k*(f*x*s+y*c)])}
function seg(px,py,a,b){const dx=b[0]-a[0],dy=b[1]-a[1];let u=((px-a[0])*dx+(py-a[1])*dy)/(dx*dx+dy*dy);u=Math.max(0,Math.min(1,u));return Math.hypot(px-a[0]-u*dx,py-a[1]-u*dy)}
function dist(poly,s){let d=1e9;for(let i=0;i<poly.length;i++)d=Math.min(d,seg(s.x,s.y,poly[i],poly[(i+1)%poly.length]));return d}
function score(st,t){const p=place(BEAR,t);let v=0;for(const s of st){const d=dist(p,s);v+=Math.exp(-d*d/200)}return v}
function fit(st,seed){const r=rng(seed*7+1);let best=null,bv=-1;
 for(let i=0;i<1500;i++){const t={x:420+r()*360,y:360+r()*180,k:210+r()*120,r:(r()-.5)*.7,flip:r()<.5},v=score(st,t);if(v>bv){bv=v;best=t}}
 let h=1;for(let i=0;i<1500;i++){h*=.998;const t={x:best.x+(r()-.5)*70*h,y:best.y+(r()-.5)*70*h,k:Math.max(200,Math.min(340,best.k+(r()-.5)*50*h)),r:Math.max(-.4,Math.min(.4,best.r+(r()-.5)*.25*h)),flip:best.flip},v=score(st,t);if(v>bv){bv=v;best=t}}
 return best}
function inside(p,s){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>s.y)!=(b[1]>s.y)&&s.x<(b[0]-a[0])*(s.y-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
function bent(st,t,b){const p=place(BEAR,t),free=new Set(p.map((_,i)=>i)),pull={};
 for(const s of st.filter(s=>dist(p,s)>=16&&!inside(p,s)).sort((a,c)=>dist(p,a)-dist(p,c))){let k=-1,d=1e9;for(const i of free){const e=Math.hypot(p[i][0]-s.x,p[i][1]-s.y);if(e<d){d=e;k=i}}if(k>=0){free.delete(k);pull[k]=s}}
 return p.map((q,i)=>pull[i]?[q[0]+(pull[i].x-q[0])*b,q[1]+(pull[i].y-q[1])*b]:q)}
const held=(st,p)=>st.filter(s=>dist(p,s)<16).length;
const caught=(st,p)=>st.filter(s=>dist(p,s)<16||inside(p,s)).length;
root.Fit={caught,rng,stars,fit,bent,dist,inside,held,TAIL,place,BEAR};
})(typeof window!=='undefined'?window:globalThis);
