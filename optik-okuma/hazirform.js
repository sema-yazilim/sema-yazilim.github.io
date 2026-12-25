/* ===== Hazır form: PDF / fotoğraftan optik form düzenini otomatik çıkarır ve okur =====
   Ana dosyadaki omrBlobs, omrQuad, omrHom, omrMap, omrS, dersSync, dersAr, D, save, draw, esc, $, L, TRL fonksiyon/değişkenlerini kullanır. */
var HF_W=1240,HF_SG=[24,34];

/* --- Yardımcılar --- */
function hfMed(a){var s=a.slice().sort(function(x,y){return x-y});return s.length?s[s.length>>1]:0}
function hfClus(v,tol){var s=v.slice().sort(function(a,b){return a-b}),c=[],cur=[s[0]];for(var i=1;i<s.length;i++){if(s[i]-s[i-1]>tol){c.push(cur);cur=[]}cur.push(s[i])}c.push(cur);return c.map(function(z){return z.reduce(function(a,b){return a+b},0)/z.length})}
function hfNear(c,v){var b=0;for(var i=1;i<c.length;i++)if(Math.abs(c[i]-v)<Math.abs(c[b]-v))b=i;return b}
function hfTitle(s){return s.split(/\s+/).filter(Boolean).map(function(w){if(/\./.test(w)&&w.length<=5)return w.toLocaleUpperCase("tr");var l=w.toLocaleLowerCase("tr");return l.charAt(0).toLocaleUpperCase("tr")+l.slice(1)}).join(" ").replace(/ (Ve|İle|Ile) /g,function(m){return m.toLocaleLowerCase("tr")})}
function hfUp(s){return String(s||"").toLocaleUpperCase("tr")}

/* --- Görüntüdeki balonları (halka şeklindeki daireleri) bul --- */
function hfRing(dk,cx,cy,rad,k){var miss=0,wh=0,NA=36,ed=[];
for(var a=0;a<NA;a++){var t=2*Math.PI*a/NA,c=Math.cos(t),s=Math.sin(t),e=-1;for(var rr=rad+1;rr>=.4*rad;rr-=.5)if(dk(cx+rr*c,cy+rr*s)){e=rr;break}if(e<0){miss++;continue}ed.push(e);var q=e;while(q>.3*rad&&dk(cx+q*c,cy+q*s))q-=.5;var wt=true;for(var z=q;z>q-1.2*k;z-=.5)if(dk(cx+z*c,cy+z*s)){wt=false;break}if(wt&&e-q<.35*rad)wh++}
if(miss>1||wh<26)return 0;ed.sort(function(a,b){return a-b});var lo=ed[Math.floor(ed.length*.08)],hi=ed[Math.floor(ed.length*.92)];if(hi-lo>Math.max(1.6*k,.14*rad))return 0;return hfMed(ed)-.8*k}
function hfCircles(R,W,H,k){k=k||1;var bin=new Uint8Array(W*H),i;for(i=0;i<W*H;i++)bin[i]=R[i]<210?1:0;
var lab=new Uint8Array(W*H),st=new Int32Array(W*H),out=[];
function dk(x,y){x=Math.round(x);y=Math.round(y);return x>=0&&y>=0&&x<W&&y<H&&bin[y*W+x]===1}
for(var p=0;p<W*H;p++){if(bin[p]!==1||lab[p])continue;var sp=0,x1=W,x2=0,y1=H,y2=0,n=0;st[sp++]=p;lab[p]=1;
while(sp){var q=st[--sp],qx=q%W,qy=(q/W)|0;n++;if(qx<x1)x1=qx;if(qx>x2)x2=qx;if(qy<y1)y1=qy;if(qy>y2)y2=qy;
if(qx>0&&bin[q-1]&&!lab[q-1]){lab[q-1]=1;st[sp++]=q-1}if(qx<W-1&&bin[q+1]&&!lab[q+1]){lab[q+1]=1;st[sp++]=q+1}if(qy>0&&bin[q-W]&&!lab[q-W]){lab[q-W]=1;st[sp++]=q-W}if(qy<H-1&&bin[q+W]&&!lab[q+W]){lab[q+W]=1;st[sp++]=q+W}}
var bw=x2-x1+1,bh=y2-y1+1;if(bw<9*k||bh<9*k||bw>280*k||bh>280*k)continue;
var ar=bw/bh,cands=[];if(ar>=.75&&ar<=1.33)cands.push([(x1+x2)/2,(y1+y2)/2,(bw+bh)/4]);
else if(ar<.75){var m=Math.round(bh/bw);if(m>=2&&m<=6&&bw<=70*k){var st2=(bh-bw)/(m-1);for(var q2=0;q2<m;q2++)cands.push([(x1+x2)/2,y1+bw/2+q2*st2,bw/2])}}
else{var m=Math.round(bw/bh);if(m>=2&&m<=6&&bh<=70*k){var st2=(bw-bh)/(m-1);for(var q2=0;q2<m;q2++)cands.push([x1+bh/2+q2*st2,(y1+y2)/2,bh/2])}}
cands.forEach(function(cd){if(cd[2]*2<9*k||cd[2]*2>70*k)return;var r0=hfRing(dk,cd[0],cd[1],cd[2],k);if(r0)out.push({x:cd[0]/k,y:cd[1]/k,r:Math.max(3,r0/k)})})}
out.sort(function(a,b){return b.r-a.r});var keep=[];out.forEach(function(c){if(!keep.some(function(k){return Math.hypot(k.x-c.x,k.y-c.y)<k.r}))keep.push(c)});return keep}

/* --- Balonları bloklara ayır ve satır/sütun ızgarası çıkar --- */
function hfGroups(cs){var n=cs.length,par=[],i,j;for(i=0;i<n;i++)par.push(i);function f(i){while(par[i]!==i){par[i]=par[par[i]];i=par[i]}return i}
var ix=cs.map(function(_,i){return i}).sort(function(a,b){return cs[a].x-cs[b].x}),RM=Math.max.apply(null,cs.map(function(c){return c.r}));
for(var a=0;a<n;a++){var A=cs[ix[a]];for(var b=a+1;b<n;b++){var B=cs[ix[b]],mr=Math.max(A.r,B.r);if(B.x-A.x>3.3*RM)break;if(Math.max(A.r,B.r)/Math.min(A.r,B.r)>1.3)continue;if(Math.hypot(A.x-B.x,A.y-B.y)<3.3*mr){var ra=f(ix[a]),rb=f(ix[b]);if(ra!==rb)par[ra]=rb}}}
var m={};cs.forEach(function(c,i){(m[f(i)]=m[f(i)]||[]).push(c)});
return Object.keys(m).map(function(k){var b=m[k],r=hfMed(b.map(function(c){return c.r})),xs=hfClus(b.map(function(c){return c.x}),.9*r),ys=hfClus(b.map(function(c){return c.y}),.9*r);
return{b:b.map(function(c){return[hfNear(ys,c.y),hfNear(xs,c.x),Math.round(c.x*10)/10,Math.round(c.y*10)/10]}),R:ys.length,C:xs.length,r:Math.round(r*10)/10,
x0:Math.min.apply(null,xs),x1:Math.max.apply(null,xs),y0:Math.min.apply(null,ys),y1:Math.max.apply(null,ys),n:b.length,xs:xs,ys:ys}})}
/* Izgara tamamlama: arada okunamayan satırlar yüzünden bölünen sütunları birleştir, eksik balonları doldur */
function hfFix(G){var ch=true;while(ch){ch=false;for(var i=0;i<G.length&&!ch;i++)for(var j=0;j<G.length&&!ch;j++){var A=G[i],B=G[j];if(A===B||A.C!==B.C||A.C<2||A.R<2)continue;
if(Math.abs(A.x0-B.x0)>A.r||Math.abs(A.x1-B.x1)>A.r||Math.abs(A.r-B.r)>.2*A.r||B.y0<=A.y1)continue;var sp=(A.y1-A.y0)/(A.R-1),m=(B.y0-A.y1)/sp,mr=Math.round(m);if(mr<2||mr>5||Math.abs(m-mr)>.25)continue;
var off=A.R+mr-1;B.b.forEach(function(z){A.b.push([z[0]+off,z[1],z[2],z[3]])});for(var k=1;k<mr;k++){A.ys.push(A.y1+k*sp);for(var ci=0;ci<A.C;ci++){A.b.push([A.R+k-1,ci,Math.round(A.xs[ci]*10)/10,Math.round((A.y1+k*sp)*10)/10]);A.n++}}A.ys=A.ys.concat(B.ys);A.R=off+B.R;A.y1=B.y1;A.n+=B.n;G.splice(j,1);ch=true}}
G.forEach(function(g){if(g.R<2||g.C<2||g.n<.8*g.R*g.C||g.n>=g.R*g.C)return;var has={};g.b.forEach(function(z){has[z[0]+"_"+z[1]]=1});
for(var ri=0;ri<g.R;ri++)for(var ci=0;ci<g.C;ci++)if(!has[ri+"_"+ci]){g.b.push([ri,ci,Math.round(g.xs[ci]*10)/10,Math.round(g.ys[ri]*10)/10]);g.n++}});
G.forEach(function(g){delete g.xs;delete g.ys});return G}

/* --- Bloğun üstündeki başlık yazısı (PDF metninden) --- */
function hfHead(txt,g){if(!txt||!txt.length)return"";var r=g.r,x0=g.x0-4.5*r,x1=g.x1+2.5*r,top=g.y0-r;
var c=txt.filter(function(t){var cx=t.x+t.w/2;return cx>=x0&&cx<=x1&&t.y<top&&t.y>top-320&&String(t.s).trim()&&!/^\s*\d+\s*$/.test(t.s)});if(!c.length)return"";
c.sort(function(a,b){return b.y-a.y});var lines=[],cur=null;c.forEach(function(t){if(cur&&Math.abs(cur.y-t.y)<7)cur.it.push(t);else{cur={y:t.y,it:[t]};lines.push(cur)}});
var use=[lines[0]];for(var i=1;i<lines.length;i++){if(use[use.length-1].y-lines[i].y>36)break;use.push(lines[i])}
return use.reverse().map(function(l){return l.it.sort(function(a,b){return a.x-b.x}).map(function(t){return String(t.s).trim()}).join(" ")}).join(" ").replace(/\s+/g," ").trim()}

/* --- Ana tespit: gri görüntü (+ isteğe bağlı PDF metni) -> şablon --- */
function hfDetect(gray,w,h,txt,ad){var P=omrQuad(omrBlobs(gray,w,h),w,h);
if(!P)return{err:"Formun dört köşesindeki siyah kareler bulunamadı. Bu özellik köşelerinde siyah kare bulunan optik formlarla çalışır."};
var dd=function(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])},ratio=(dd(P[0],P[3])+dd(P[1],P[2]))/(dd(P[0],P[1])+dd(P[3],P[2])),W=HF_W,H=Math.round(120+(W-120)*ratio);
var F=[[60,60],[W-60,60],[W-60,H-60],[60,H-60]],Hm=omrHom(F,P),Hi=omrHom(P,F);if(!Hm||!Hi)return{err:"Form köşeleri geçersiz."};
var K=2,Wd=W*K,Hd=H*K,Rd=new Uint8Array(Wd*Hd),R=new Uint8Array(W*H),x,y;for(y=0;y<Hd;y++)for(x=0;x<Wd;x++){var m=omrMap(Hm,x/K,y/K);Rd[y*Wd+x]=omrS(gray,w,h,m[0],m[1])}for(y=0;y<H;y++)for(x=0;x<W;x++)R[y*W+x]=(Rd[2*y*Wd+2*x]+Rd[2*y*Wd+2*x+1]+Rd[(2*y+1)*Wd+2*x]+Rd[(2*y+1)*Wd+2*x+1])>>2;
var T=(txt||[]).map(function(t){var a=omrMap(Hi,t.x,t.y),b=omrMap(Hi,t.x+t.w,t.y);return{s:t.s,x:a[0],y:a[1],w:Math.max(1,b[0]-a[0])}});
var cs=hfCircles(Rd,Wd,Hd,K);Rd=null;if(cs.length<8)return{err:"Formda yeterli kodlama balonu bulunamadı ("+cs.length+")."};
var G=hfFix(hfGroups(cs)),sing=G.filter(function(g){return g.n===1}),gs=G.filter(function(g){return g.n>1});
gs.forEach(function(g){g.hd=hfHead(T,g);var u=hfUp(g.hd);
if(/SORU|TEST|DERS/.test(u))g.t=g.R===1?"1":"q";else if(/SOYAD|[İI]S[İI]M|\bAD[Iİ]?\b/.test(u)&&g.R>=20)g.t="nm";else if(g.R>=24&&g.R<=32&&g.C>=6)g.t="nm";else if(g.R===10&&g.C<=12&&!/SORU/.test(u))g.t="10";else if(g.R===1&&g.C>=2&&g.C<=5)g.t="1";else if(g.C>=2&&g.C<=6&&g.R>=2)g.t="q";else g.t="x";
if(/K[İI]TAP[ÇC]IK/.test(u)&&g.R===1)g.t="1"});
function ansY(ex){var v=gs.filter(function(g){return g!==ex&&(g.t==="q"||g.t==="10")}).map(function(g){return g.y0});return v.length?Math.min.apply(null,v):1e9}
/* öğrenci no */
var tens=gs.filter(function(g){return g.t==="10"}).sort(function(a,b){return a.y0-b.y0||a.x0-b.x0}),noG=null;
noG=tens.find(function(g){return/ÖĞRENC[İI]\s*N|NUMARA|OKUL\s*NO|\bNO\b/.test(hfUp(g.hd))})||tens.find(function(g){return g.y1<ansY(g)-g.r})||null;
tens.forEach(function(g){g.t=g===noG?"no":"q"});
/* ad / soyad */
var nms=gs.filter(function(g){return g.t==="nm"}).sort(function(a,b){return Math.abs(a.y0-b.y0)>4*a.r?a.y0-b.y0:a.x0-b.x0});
nms.forEach(function(g,i){var u=hfUp(g.hd);g.t=(/SOYAD/.test(u)&&!/AD[Iİ]?\s+SOYAD/.test(u))?"sy":(/\bAD/.test(u)?"ad":(i===0?"ad":i===1?"sy":"x"))});
if(nms.length>=2&&nms[0].t===nms[1].t){nms[0].t="ad";nms[1].t="sy"}
/* kitapçık */
var ktDone=false;gs.filter(function(g){return g.t==="1"}).forEach(function(g){if(!ktDone&&(/K[İI]TAP[ÇC]IK/.test(hfUp(g.hd))||g.y1<ansY(g))){g.t="kt";ktDone=true}else g.t="x"});
var qr=hfMed(gs.filter(function(g){return g.t==="q"}).map(function(g){return g.r}))||10;
if(!ktDone){sing.sort(function(a,b){return a.x0-b.x0});for(var i=0;i<sing.length&&!ktDone;i++){var row=[sing[i]];for(var j=0;j<sing.length;j++){var l=row[row.length-1],s=sing[j];if(s.x0>l.x0&&s.x0-l.x0<6*l.r&&Math.abs(s.y0-l.y0)<.4*l.r&&Math.abs(s.r-l.r)<.2*l.r)row.push(s)}
if(row.length>=2&&row.length<=4){var hd=hfHead(T,{r:row[0].r,x0:row[0].x0,x1:row[row.length-1].x0,y0:row[0].y0});if(/K[İI]TAP[ÇC]IK/.test(hfUp(hd))||(!T.length&&row[0].r>=1.15*qr&&row[0].y0<ansY(null))){ktDone=true;gs.push({t:"kt",hd:hd,R:1,C:row.length,r:row[0].r,x0:row[0].x0,x1:row[row.length-1].x0,y0:row[0].y0,y1:row[0].y0,n:row.length,b:row.map(function(s,k){return[0,k,s.b[0][2],s.b[0][3]]})})}}}}
/* ders blokları: önce bant (üst-alt), sonra soldan sağa */
var Q=gs.filter(function(g){return g.t==="q"});if(!Q.length)return{err:"Formda cevap (soru) bölümü bulunamadı."};
var ys=Q.map(function(g){return g.y0}).sort(function(a,b){return a-b}),band=[],bi=0;ys.forEach(function(v,i){if(i&&v-ys[i-1]>6*qr)bi++;band.push([v,bi])});
function bOf(g){for(var i=0;i<band.length;i++)if(band[i][0]===g.y0)return band[i][1];return 0}
Q.sort(function(a,b){return bOf(a)-bOf(b)||a.x0-b.x0});
Q.forEach(function(g,i){var hd=g.hd||"",mm=hd.match(/\(?\s*(\d+)\s*soru\s*\)?/i);g.say=mm?+mm[1]:0;g.ad=hfTitle(hd.replace(/\(?\s*\d+\s*soru\s*\)?/ig,"").replace(/[()]/g,"").trim())});
/* aynı başlığı taşıyan yan yana bloklar tek ders olsun */
for(var k=Q.length-1;k>0;k--){var A=Q[k-1],B=Q[k];if(A.ad&&A.ad===B.ad&&A.C===B.C&&bOf(A)===bOf(B)){B.b.forEach(function(z){A.b.push([z[0]+A.R,z[1],z[2],z[3]])});A.R+=B.R;A.n+=B.n;B.t="del"}}
var all=gs.filter(function(g){return g.t!=="del"}),qi=0;all.forEach(function(g){if(g.t==="q")g.o=Q.indexOf(g)});
all.sort(function(a,b){var ta=a.t==="q"?1:0,tb=b.t==="q"?1:0;return ta-tb||(ta?a.o-b.o:a.y0-b.y0||a.x0-b.x0)});
all.forEach(function(g){if(g.t==="q"){qi++;if(!g.ad)g.ad="Ders "+qi}delete g.o;delete g.n});
/* yön imzası ve önizleme */
var gx=HF_SG[0],gy=HF_SG[1],sig=[],cw=(W-120)/gx,ch=(H-120)/gy;for(var b=0;b<gy;b++)for(var a=0;a<gx;a++){var s=0,c=0;for(y=Math.round(60+b*ch);y<Math.round(60+(b+1)*ch);y+=2)for(x=Math.round(60+a*cw);x<Math.round(60+(a+1)*cw);x+=2){s+=R[y*W+x];c++}sig.push(Math.round(s/Math.max(1,c)))}
var pw=620,ph=Math.round(H*pw/W),cv=document.createElement("canvas");cv.width=pw;cv.height=ph;var cx=cv.getContext("2d"),im=cx.createImageData(pw,ph);
for(y=0;y<ph;y++)for(x=0;x<pw;x++){var v=R[Math.min(H-1,Math.round(y*H/ph))*W+Math.min(W-1,Math.round(x*W/pw))],o=4*(y*pw+x);im.data[o]=im.data[o+1]=im.data[o+2]=v;im.data[o+3]=255}cx.putImageData(im,0,0);
return{v:1,ad:ad||"Hazır form",W:W,H:H,F:F,sig:sig,img:cv.toDataURL("image/jpeg",.7),g:all.filter(function(g){return g.t!=="x"}).map(function(g){var o={t:g.t,R:g.R,C:g.C,r:g.r,b:g.b,hd:g.hd||""};if(g.t==="q"){o.ad=g.ad;o.say=g.say}return o})}}

/* --- Sınava uygula: ders listesi, soru sayıları, öğrenci no hanesi, ad/soyad --- */
function hfApply(d){var g=d.hf.g,Q=g.filter(function(z){return z.t==="q"}),no=g.find(function(z){return z.t==="no"}),old=d.dersler||[];
d.dersOn=Q.length>0;d.dersler=Q.map(function(z,i){return{ad:z.ad||("Ders "+(i+1)),say:z.R,tip:"cs"}});
d.sik=Math.max(2,Math.min(5,Math.max.apply(null,Q.map(function(z){return z.C}).concat([2]))));d.no=no?no.C:0;
d.isim=g.some(function(z){return z.t==="ad"});d.soyad=g.some(function(z){return z.t==="sy"});d.sinifOn=false;
if(d.dersOn)dersSync(d)}
function hfAdSet(i,v){var d=D(),Q=d.hf.g.filter(function(z){return z.t==="q"});if(Q[i])Q[i].ad=v;if(d.dersler[i])d.dersler[i].ad=v;save()}

/* --- Okuma için düzen (ana programdaki layout() ile aynı biçim) --- */
var HF_NAD="ABCDEFGHIJKLMNOPQRSTUVWXYZ";
function hfLayout(d){var hf=d.hf,ar=dersAr(d),qi=0,lay={W:hf.W,H:hf.H,F:hf.F,mx:60,no:[],q:[],qn:[],ad:[],sy:[],sn:[],sb:[],yz:[],kt:[],blk:[],hd:[],adN:10,syN:10,hfm:1};
hf.g.forEach(function(g,gi){var lt=g.R===29?TRL:g.R===26?HF_NAD:TRL.slice(0,g.R);
if(g.t==="q"){var z=ar[qi++];if(!z)return;g.b.forEach(function(b){if(b[0]>=z.say)return;lay.q.push({i:z.bas+b[0],k:b[1],c:L.charAt(b[1]),x:b[2],y:b[3],r:g.r,rg:"h"+gi+"_"+Math.floor(b[0]/4)})})}
else if(g.t==="no")g.b.forEach(function(b){lay.no.push({j:b[1],n:b[0],x:b[2],y:b[3],r:g.r,rg:"hn"+(b[0]>4?1:0)})});
else if(g.t==="ad"||g.t==="sy"){lay[g.t+"N"]=g.C;g.b.forEach(function(b){lay[g.t].push({j:b[1],n:b[0],c:lt.charAt(b[0]),x:b[2],y:b[3],r:g.r,rg:"h"+g.t+Math.floor(b[0]/6)})})}
else if(g.t==="kt")g.b.forEach(function(b){lay.kt.push({k:b[1],c:L.charAt(b[1]),x:b[2],y:b[3],r:g.r,rg:"hk"})})});
return lay}

/* --- Fotoğraftaki formun yönü: 4 olası dönüşten şablona en çok benzeyeni --- */
function hfOrient(g,w,h,P,hf,raw){var F=hf.F,gx=HF_SG[0],gy=HF_SG[1],cw=(hf.W-120)/gx,ch=(hf.H-120)/gy,sig=hf.sig,res=[],rt;
var ms=0;sig.forEach(function(v){ms+=v});ms/=sig.length;
for(rt=0;rt<4;rt++){var Q=[0,1,2,3].map(function(k){return P[(k+rt)%4]}),Hm=omrHom(F,Q);if(!Hm)continue;var v=[],mv=0;
for(var b=0;b<gy;b++)for(var a=0;a<gx;a++){var s=0;[[.3,.3],[.7,.3],[.5,.5],[.3,.7],[.7,.7]].forEach(function(o){var m=omrMap(Hm,60+(a+o[0])*cw,60+(b+o[1])*ch);s+=omrS(g,w,h,m[0],m[1])});v.push(s/5);mv+=s/5}
mv/=v.length;var sxy=0,sxx=0,syy=0;for(var i=0;i<v.length;i++){var p=sig[i]-ms,q=v[i]-mv;sxy+=p*q;sxx+=p*p;syy+=q*q}res.push({sc:sxy/Math.sqrt(sxx*syy+1e-9),H:Hm})}
res.sort(function(a,b){return b.sc-a.sc});if(!res.length)return null;res[0].mg=res[1]?res[0].sc-res[1].sc:1;if(raw)return res[0];if(res[0].sc<.3||res[0].mg<.06)return null;return res[0]}

/* --- Hazır formda mürekkep rengini yok sayan gri görüntü (renkli baskı kaybolur, kurşun kalem kalır) --- */
function hfG2(id,n,d){if(!d||!d.hf)return null;var g=new Uint8ClampedArray(n);for(var i=0;i<n;i++){var r=id[4*i],gg=id[4*i+1],b=id[4*i+2];g[i]=r>gg?(r>b?r:b):(gg>b?gg:b)}return g}

/* --- Dosya yükleme (PDF veya fotoğraf) --- */
function hfBusy(on,t){var e=$("hfBusy");if(!on){if(e)e.remove();return}if(!e){e=document.createElement("div");e.id="hfBusy";e.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9998;display:flex;align-items:center;justify-content:center";document.body.appendChild(e)}e.innerHTML='<div class="card" style="max-width:300px;text-align:center">⏳ '+esc(t||"Form inceleniyor…")+"</div>"}
function hfScript(){return new Promise(function(res,rej){if(window.pdfjsLib)return res();var s=document.createElement("script");s.src="pdf.min.js";s.onload=function(){try{pdfjsLib.GlobalWorkerOptions.workerSrc="pdf.worker.min.js"}catch(e){}res()};s.onerror=function(){rej(new Error("PDF okuyucu yüklenemedi"))};document.head.appendChild(s)})}
async function hfFromPdf(buf){await hfScript();var pdf=await pdfjsLib.getDocument({data:new Uint8Array(buf)}).promise,pg=await pdf.getPage(1),v0=pg.getViewport({scale:1}),sc=2480/Math.min(v0.width,v0.height),vp=pg.getViewport({scale:sc});
var c=document.createElement("canvas");c.width=Math.round(vp.width);c.height=Math.round(vp.height);var x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);await pg.render({canvasContext:x,viewport:vp}).promise;
var tc=await pg.getTextContent(),txt=[];tc.items.forEach(function(it){if(!it.str||!it.str.trim())return;var p=vp.convertToViewportPoint(it.transform[4],it.transform[5]);txt.push({s:it.str,x:p[0],y:p[1],w:(it.width||0)*sc})});return{c:c,txt:txt}}
function hfFromImg(file){return new Promise(function(res,rej){var u=URL.createObjectURL(file),im=new Image();im.onload=function(){var s=Math.min(1,2400/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);res({c:c,txt:[]})};im.onerror=function(){URL.revokeObjectURL(u);rej(new Error("Görüntü açılamadı"))};im.src=u})}
async function hfDosya(inp,yeniSinav){var f=inp.files[0];inp.value="";if(!f)return;hfBusy(1,"Form inceleniyor…");
try{var isPdf=/pdf/i.test(f.type)||/\.pdf$/i.test(f.name),src=isPdf?await hfFromPdf(await f.arrayBuffer()):await hfFromImg(f);
await new Promise(function(r){setTimeout(r,30)});var c=src.c,id=c.getContext("2d").getImageData(0,0,c.width,c.height).data,n=c.width*c.height,g=new Uint8ClampedArray(n);
for(var i=0;i<n;i++)g[i]=(id[4*i]*77+id[4*i+1]*150+id[4*i+2]*29)>>8;
var t=hfDetect(g,c.width,c.height,src.txt,f.name.replace(/\.[^.]+$/,""));hfBusy(0);if(t.err){alert(t.err);return}
if(yeniSinav){yeni();var d=D()}else{var d=D();if(d.hf&&!confirm("Bu sınavdaki hazır form değiştirilsin mi?"))return;if(!d.hf&&d.res.length&&!confirm("Bu sınavda okutulmuş formlar var. Form düzeni değişeceği için cevap anahtarı yeniden düzenlenir. Devam edilsin mi?"))return}
d.hf=t;hfApply(d);tab="frm";save();draw();var o=hfOzet(d);alert("Hazır form tanındı:\n"+o+(isPdf?"":"\n\nDers adlarını Form sekmesinden düzenleyebilirsin."))}
catch(e){hfBusy(0);alert("Form işlenemedi: "+(e&&e.message||e))}}
function hfOzet(d){var g=d.hf.g,s=[];var no=g.find(function(z){return z.t==="no"});if(no)s.push("• Öğrenci no: "+no.C+" hane");g.forEach(function(z){if(z.t==="ad")s.push("• Ad: "+z.C+" harf");if(z.t==="sy")s.push("• Soyad: "+z.C+" harf");if(z.t==="kt")s.push("• Kitapçık türü: "+L.slice(0,z.C).split("").join("/"))});
g.filter(function(z){return z.t==="q"}).forEach(function(z){s.push("• "+z.ad+": "+z.R+" soru, "+z.C+" şık"+(z.say&&z.say!==z.R?" (başlıkta "+z.say+" yazıyor!)":""))});return s.join("\n")}
function hfKaldir(){var d=D();if(!confirm("Hazır form kaldırılsın mı? Sınav uygulamanın kendi formuna döner (dersler korunur)."))return;delete d.hf;save();draw()}
var HF_TN={q:"Ders (sorular)",no:"Öğrenci no",ad:"Ad",sy:"Soyad",kt:"Kitapçık türü",x:"Kullanma"};
function hfTip(gi,v){var d=D();d.hf.g[gi].t=v;if(v==="q"&&!d.hf.g[gi].ad)d.hf.g[gi].ad="Ders";hfApply(d);save();draw()}

/* --- Form sekmesi (hazır form) --- */
function vHf(d){var g=d.hf.g,h='<div class="card"><div class="row sp"><b>📄 Hazır form: '+esc(d.hf.ad)+'</b></div><div class="mu" style="margin-top:4px">Soru sayıları, şıklar, öğrenci no ve ad/soyad alanları formdan otomatik alındı. Formu kendi PDF’inden %100 ölçekte yazdır. Ders adlarını aşağıdan düzeltebilirsin.</div>'+
'<div class="row" style="margin-top:10px"><label class="fb" style="margin:0;flex:1;padding:10px">🔄 Başka form yükle<input type="file" accept="application/pdf,.pdf,image/*" onchange="hfDosya(this)" hidden></label><button class="no" onclick="hfKaldir()">Kaldır</button></div></div>';
var qi=0;h+='<div class="card"><b>Bulunan bölümler</b>';g.forEach(function(z,gi){var isQ=z.t==="q",idx=isQ?qi++:-1;
h+='<div class="dr"><div class="row" style="flex-wrap:nowrap">'+(isQ?'<input value="'+esc(z.ad||"")+'" onchange="hfAdSet('+idx+',this.value)">':'<b style="flex:1">'+HF_TN[z.t]+'</b>')+'<select style="width:150px;flex:none" onchange="hfTip('+gi+',this.value)">'+Object.keys(HF_TN).map(function(k){return'<option value="'+k+'"'+(z.t===k?" selected":"")+'>'+HF_TN[k]+'</option>'}).join("")+'</select></div>'+
'<div class="mu" style="margin-top:4px">'+(isQ?z.R+" soru · "+z.C+" şık"+(z.say&&z.say!==z.R?' · <span class="no">başlıkta '+z.say+' soru yazıyor</span>':""):z.t==="no"?z.C+" hane":z.t==="ad"||z.t==="sy"?z.C+" harf":z.t==="kt"?L.slice(0,z.C).split("").join(" / "):z.R+"×"+z.C+" balon")+(z.hd&&!isQ?" · “"+esc(z.hd.slice(0,40))+"”":"")+'</div></div>'});
h+='</div><div class="card"><div class="g2">'+f("Doluluk eşiği (%)","esik",d.esik,"number",1)+'</div><div class="mu" style="margin-top:6px">Önerilen: %25–35.</div></div>';
h+='<div class="card"><b>Form önizleme</b><div class="mu">Renkli halkalar uygulamanın okuyacağı balonlardır.</div><div style="height:8px"></div><canvas id="hfcv" style="width:100%;border:1px solid var(--bd);border-radius:6px;background:#fff"></canvas></div>';return h}
function hfPaint(){var d=D(),c=$("hfcv");if(!c||!d||!d.hf)return;var im=new Image();im.onload=function(){c.width=im.width;c.height=im.height;var x=c.getContext("2d"),s=im.width/d.hf.W;x.drawImage(im,0,0);
var col={q:"#e31e24",no:"#2f9e44",ad:"#1f2433",sy:"#ff6b70",kt:"#f59f00",x:"#999"};d.hf.g.forEach(function(z){x.strokeStyle=col[z.t]||"#999";x.lineWidth=1.6;z.b.forEach(function(b){x.beginPath();x.arc(b[2]*s,b[3]*s,(z.r+1.5)*s,0,7);x.stroke()})})};im.src=d.hf.img}

/* --- Hazır form için köşe seçimi: masadaki koyu nesneleri / dolu balonları ayıklar ---
   Her köşe yönünde en uç 6 aday kare alınır, form oranına uyan ve şablona en çok benzeyen dörtlü seçilir. */
function hfQuad(g,w,h,hf){var b=omrBlobs(g,w,h,.0035);if(b.length<4)return null;
var A=(hf.H-120)/(hf.W-120),fn=[function(p){return-(p.x+p.y)},function(p){return p.x-p.y},function(p){return p.x+p.y},function(p){return-(p.x-p.y)}],
C=fn.map(function(f){return b.slice().sort(function(p,q){return f(q)-f(p)}).slice(0,6)}),cand=[],i,j,k,l;
function dd(a,c){return Math.hypot(a.x-c.x,a.y-c.y)}
function cr(a,c,e){return(c.x-a.x)*(e.y-a.y)-(c.y-a.y)*(e.x-a.x)}
for(i=0;i<C[0].length;i++)for(j=0;j<C[1].length;j++)for(k=0;k<C[2].length;k++)for(l=0;l<C[3].length;l++){var Q=[C[0][i],C[1][j],C[2][k],C[3][l]];
if(Q[0]===Q[1]||Q[0]===Q[2]||Q[0]===Q[3]||Q[1]===Q[2]||Q[1]===Q[3]||Q[2]===Q[3])continue;
var ss=Q.map(function(p){return p.s}),mx=Math.max.apply(null,ss),mn=Math.min.apply(null,ss);if(mx/mn>1.8)continue;
var c1=cr(Q[0],Q[1],Q[2]),c2=cr(Q[1],Q[2],Q[3]),c3=cr(Q[2],Q[3],Q[0]),c4=cr(Q[3],Q[0],Q[1]);if(!((c1>0&&c2>0&&c3>0&&c4>0)||(c1<0&&c2<0&&c3<0&&c4<0)))continue;
var top=dd(Q[0],Q[1]),bot=dd(Q[3],Q[2]),le=dd(Q[0],Q[3]),ri=dd(Q[1],Q[2]),r=(le+ri)/(top+bot);
if(Math.max(top,bot)/Math.min(top,bot)>1.6||Math.max(le,ri)/Math.min(le,ri)>1.6)continue;
var dev=Math.min(Math.abs(Math.log(r/A)),Math.abs(Math.log(r*A)));if(dev>.35)continue;
var ar=Math.abs(c1+c3)/2,sq=(top+bot+le+ri)/4/mn;if(sq<12||sq>140)continue;   /* köşe karesi kağıda göre çok büyük/küçük olmasın */
cand.push({Q:Q,sc:-(ar/(w*h))*(1-dev)})}
cand.sort(function(a,c){return a.sc-c.sc});var best=null;
cand.slice(0,10).forEach(function(c){var P=c.Q.map(function(p){return[p.x,p.y]}),o=hfOrient(g,w,h,P,hf,1);if(o&&(!best||o.sc>best.o.sc))best={P:P,o:o}});
if(!best)return null;if(best.o.sc<.3||best.o.mg<.06)return{P:best.P,o:null};return best}
