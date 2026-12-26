/* ===== bulut.js — ŞEMA Optik Okuma: Firebase ortak sunucu =====
   Kullanıcı adı + şifre ile giriş (Firebase Auth), veriler Firestore'da, yönetici paneli.
   firebase-config.js içinde window.FIREBASE_CONFIG yoksa uygulama eskisi gibi yalnız cihazda çalışır.

   Firestore yapısı:
     ayar/kurulum            {admin: uid}                       ilk yönetici kurulumu yapıldı mı
     adlar/{kullaniciAdi}    {uid, email, n}                    kullanıcı adı -> giriş e-postası
     kullanicilar/{uid}      {ad, adSoyad, rol:"admin"|"ogretmen", aktif, olusturma}
     veri/{kullaniciAdi}     {t: öğrenciler(JSON), guncel}
     veri/{kullaniciAdi}/sinavlar/{sinavId}  {v: sınav(JSON), ad, tarih, guncel}
*/
var BU={on:false,hazir:false,user:null,prof:null,ad:null,bak:null,db:null,auth:null,t:null,hash:{},thash:"",unsub:[],err:"",kurulum:null,yaziyor:false,bekleyen:false};
var BU_DOM="optik.semayazilim.com.tr";

function buAdNorm(s){return String(s||"").trim().toLocaleLowerCase("tr").replace(/ç/g,"c").replace(/ğ/g,"g").replace(/ı/g,"i").replace(/ö/g,"o").replace(/ş/g,"s").replace(/ü/g,"u").replace(/\s+/g,".").replace(/[^a-z0-9._-]/g,"")}
function buEmail(ad,n){return ad+(n?"."+n:"")+"@"+BU_DOM}
function buHataMetni(e){var c=(e&&e.code)||"",m={"auth/wrong-password":"Kullanıcı adı veya şifre hatalı.","auth/invalid-credential":"Kullanıcı adı veya şifre hatalı.","auth/invalid-login-credentials":"Kullanıcı adı veya şifre hatalı.","auth/user-not-found":"Kullanıcı adı veya şifre hatalı.","auth/too-many-requests":"Çok fazla deneme yapıldı. Biraz bekleyip tekrar deneyin.","auth/network-request-failed":"İnternet bağlantısı yok.","auth/weak-password":"Şifre en az 6 karakter olmalı.","auth/email-already-in-use":"Bu kullanıcı adı zaten kullanılıyor.","auth/requires-recent-login":"Güvenlik için çıkış yapıp yeniden giriş yapın, sonra tekrar deneyin.","permission-denied":"Bu işlem için yetkiniz yok.","unavailable":"Sunucuya ulaşılamıyor. İnternet bağlantınızı kontrol edin."};return m[c]||(e&&e.message)||String(e)}

/* --- Başlat --- */
function bulutBaslat(){var c=window.FIREBASE_CONFIG;if(!c||!c.apiKey||!window.firebase)return false;
try{firebase.initializeApp(c);BU.auth=firebase.auth();BU.db=window.BULUT_TEST_DB||firebase.firestore();
if(c.emulatorAuth)BU.auth.useEmulator(c.emulatorAuth);
if(!window.BULUT_TEST_DB){try{BU.db.enablePersistence({synchronizeTabs:true}).catch(function(){})}catch(e){}}
BU.on=true;BU.auth.onAuthStateChanged(function(u){buDurum(u)});
BU.db.collection("ayar").doc("kurulum").get().then(function(s){BU.kurulum=s.exists;if(page==="land")draw()}).catch(function(e){BU.kurulum=true;if(e&&e.code==="permission-denied")BU.err="Sunucunun güvenlik kuralları henüz yüklenmemiş (Firestore → Kurallar). Yöneticiye bildirin.";if(page==="land")draw()})}
catch(e){console.error(e);BU.on=false}return BU.on}

async function buDurum(u,zorla){if(BU.kuruluyor&&!zorla)return;
if(!u){buSyncDur();BU.user=null;BU.prof=null;BU.ad=null;BU.bak=null;BU.hazir=true;S=[];T=[];if(page!=="land"){page="land";cur=null}draw();return}
BU.user=u;try{var p=await BU.db.collection("kullanicilar").doc(u.uid).get();
if(!p.exists){BU.err="Bu hesap artık geçerli değil. Yöneticinize başvurun.";await BU.auth.signOut();return}
BU.prof=p.data();if(!BU.prof.aktif){BU.err="Hesabınız yönetici tarafından kapatıldı.";await BU.auth.signOut();return}
BU.ad=BU.prof.ad;await buVeriAc(BU.ad);BU.hazir=true;if(page==="land")page="home";draw()}
catch(e){BU.err=buHataMetni(e);BU.hazir=true;draw()}}

/* --- Veri: yükle, dinle, yaz --- */
function buKey(ad){return LSK+"optik_"+ad}
function buNorm(){S.forEach(function(d){d.fm=Object.assign({},FD,d.fm||{});d.isim=!!d.isim;d.soyad=!!d.soyad;d.sinifOn=!!d.sinifOn;d.dersOn=!!d.dersOn;if(!Array.isArray(d.dersler))d.dersler=[];if(!Array.isArray(d.res))d.res=[];if(!Array.isArray(d.anahtar))d.anahtar=[]})}
async function buVeriAc(ad){buSyncDur();BU.bak=ad;BU.hash={};BU.thash="";
var ref=BU.db.collection("veri").doc(ad),ds=await ref.get(),qs=await ref.collection("sinavlar").get(),s2=[],t2=[];
if(ds.exists&&ds.data().t){try{t2=JSON.parse(ds.data().t)}catch(e){}BU.thash=ds.data().t}
qs.forEach(function(x){try{var d=JSON.parse(x.data().v);s2.push(d);BU.hash[String(d.id)]=x.data().v}catch(e){}});
s2.sort(function(a,b){return a.id-b.id});
/* bu cihazda bulut öncesinden kalan veriler varsa, sunucudaki hesap boşsa aktarmayı öner */
if(!s2.length&&!t2.length&&ad===BU.ad){try{var eski=JSON.parse(localStorage.getItem(LSK+"optik")||"null");if(eski&&((eski.S&&eski.S.length)||(eski.T&&eski.T.length))&&!localStorage.getItem(LSK+"optik_aktarildi")){
if(confirm("Bu cihazda daha önce kaydedilmiş "+((eski.S||[]).length)+" sınav ve "+((eski.T||[]).length)+" öğrenci var. Hesabınıza (sunucuya) aktarılsın mı?")){s2=eski.S||[];t2=eski.T||[];localStorage.setItem(LSK+"optik_aktarildi","1")}}}catch(e){}}
S=s2;T=t2;buNorm();try{localStorage.setItem(buKey(ad),JSON.stringify({S:S,T:T}))}catch(e){}
buYaz();buDinle(ad)}

function buDinle(ad){var ref=BU.db.collection("veri").doc(ad);
BU.unsub.push(ref.onSnapshot(function(s){if(s.metadata&&s.metadata.hasPendingWrites)return;if(!s.exists)return;var t=s.data().t;if(!t||t===BU.thash)return;try{T=JSON.parse(t);BU.thash=t;buYenile()}catch(e){}},function(){}));
BU.unsub.push(ref.collection("sinavlar").onSnapshot(function(qs){if(qs.metadata&&qs.metadata.hasPendingWrites)return;var deg=false;
qs.docChanges().forEach(function(ch){var id=ch.doc.id;if(ch.type==="removed"){if(BU.hash[id]!==undefined){delete BU.hash[id];S=S.filter(function(d){return String(d.id)!==id});deg=true}return}
var v=ch.doc.data().v;if(!v||BU.hash[id]===v)return;try{var d=JSON.parse(v),i=S.findIndex(function(x){return String(x.id)===id});if(i>=0)S[i]=d;else S.push(d);BU.hash[id]=v;deg=true}catch(e){}});
if(deg){buNorm();buYenile()}},function(){}))}
function buYenile(){try{localStorage.setItem(buKey(BU.bak),JSON.stringify({S:S,T:T}))}catch(e){}
/* düzenleme/okuma sırasında ekranı bozmamak için yalnız liste ekranlarında yeniden çiz */
if(cur===null&&["home","list","stu","rep","repS","repC","oku"].indexOf(page)>=0&&!document.querySelector("input:focus,textarea:focus"))draw()}
function buSyncDur(){BU.unsub.forEach(function(f){try{f()}catch(e){}});BU.unsub=[];clearTimeout(BU.t)}

function bulutKaydet(){if(!BU.on||!BU.bak)return;clearTimeout(BU.t);BU.t=setTimeout(buYaz,1200)}
async function buYaz(){if(!BU.on||!BU.bak)return;if(BU.yaziyor){BU.bekleyen=true;return}BU.yaziyor=true;
try{var ref=BU.db.collection("veri").doc(BU.bak),ts=(!window.BULUT_TEST_DB&&firebase.firestore.FieldValue)?firebase.firestore.FieldValue.serverTimestamp():Date.now(),is=[];
var t=JSON.stringify(T);if(t!==BU.thash){BU.thash=t;is.push(ref.set({t:t,guncel:ts,sinav:S.length,ogrenci:T.length},{merge:true}))}
else if(Object.keys(BU.hash).length!==S.length)is.push(ref.set({sinav:S.length,ogrenci:T.length,guncel:ts},{merge:true}));
var var_={};S.forEach(function(d){var id=String(d.id),v=JSON.stringify(d);var_[id]=1;if(BU.hash[id]!==v){BU.hash[id]=v;is.push(ref.collection("sinavlar").doc(id).set({v:v,ad:d.ad||"",tarih:d.tarih||"",guncel:ts}))}});
Object.keys(BU.hash).forEach(function(id){if(!var_[id]){delete BU.hash[id];is.push(ref.collection("sinavlar").doc(id).delete())}});
/* çevrimdışıyken yazmalar cihazda sıraya girer, bağlantı gelince gönderilir; beklemeden devam et */
if(is.length)Promise.all(is).then(function(){buDurumYaz("✓ Sunucuya kaydedildi")}).catch(function(e){buDurumYaz("⚠ "+buHataMetni(e))})}
catch(e){console.error(e)}BU.yaziyor=false;if(BU.bekleyen){BU.bekleyen=false;bulutKaydet()}}
function buDurumYaz(t){var e=document.getElementById("buDurum");if(e)e.textContent=t}

/* --- Giriş / çıkış / ilk kurulum --- */
function vBulutGiris(){var kur=BU.kurulum===false,bekle=!BU.hazir&&!BU.err;
return'<div class="land"><div class="lhd"><span class="lbrand">ŞEMA YAZILIM</span><span class="lpill">Optik Okuma</span></div><div class="mid">'+lOrb("sm")+
'<h1 class="ltt">'+(kur?"İlk kurulum":"Hoş geldin")+'</h1><p class="lsub">'+(bekle?"Bağlanıyor…":kur?"Sunucuda henüz hesap yok. Yönetici hesabını oluşturun; öğretmen hesaplarını sonra yönetici panelinden açarsınız.":"Kullanıcı adınız ve şifrenizle giriş yapın.")+'</p>'+
(bekle?"":'<form class="lform" onsubmit="buGiris(event)">'+(kur?'<input id="gA" placeholder="Ad Soyad">':"")+'<input id="gU" autocomplete="username" autocapitalize="none" placeholder="Kullanıcı adı"><input id="gP" type="password" autocomplete="'+(kur?"new-password":"current-password")+'" placeholder="Şifre">'+(kur?'<input id="gP2" type="password" autocomplete="new-password" placeholder="Şifre (tekrar)">':"")+
'<div id="gE" class="lerr">'+esc(BU.err||"")+'</div><button class="lbtn" type="submit">'+(kur?"Yönetici hesabını oluştur":"Giriş")+' <span class="lar">→</span></button></form>'+(kur?"":'<div class="mu" style="margin-top:12px">Hesabınız yoksa ya da şifrenizi unuttuysanız yöneticinize başvurun.</div>'))+
'</div><div class="lcp">© ŞEMA YAZILIM · sürüm '+APP_VER+'</div></div>'}
async function buGiris(e){e.preventDefault();var er=$("gE"),ad=buAdNorm($("gU").value),pw=$("gP").value,btn=e.target.querySelector("button");er.textContent="";BU.err="";
if(!ad||!pw){er.textContent="Kullanıcı adı ve şifre gerekli.";return}btn.disabled=true;
try{if(BU.kurulum===false){var as=$("gA").value.trim();if(pw.length<6)throw{message:"Şifre en az 6 karakter olmalı."};if(pw!==$("gP2").value)throw{message:"Şifreler aynı değil."};
BU.kuruluyor=true;var cr=await BU.auth.createUserWithEmailAndPassword(buEmail(ad,0),pw),uid=cr.user.uid,b=BU.db.batch();
b.set(BU.db.collection("ayar").doc("kurulum"),{admin:uid});b.set(BU.db.collection("adlar").doc(ad),{uid:uid,email:buEmail(ad,0),n:0});
b.set(BU.db.collection("kullanicilar").doc(uid),{ad:ad,adSoyad:as||ad,rol:"admin",aktif:true,olusturma:Date.now()});await b.commit();BU.kurulum=true;BU.kuruluyor=false;await buDurum(cr.user,1);return}
var a=await BU.db.collection("adlar").doc(ad).get();if(!a.exists)throw{code:"auth/invalid-credential"};
await BU.auth.signInWithEmailAndPassword(a.data().email,pw)}
catch(x){BU.kuruluyor=false;er.textContent=buHataMetni(x);btn.disabled=false}}
function buCikis(){if(!confirm("Çıkış yapılsın mı?"))return;buSyncDur();BU.auth.signOut()}

/* --- Hesabım: şifre değiştir --- */
function vHesap(){return head("Hesabım")+'<div class="card"><div class="row sp"><div><b>'+esc(BU.prof.adSoyad||BU.ad)+'</b><div class="mu">Kullanıcı adı: '+esc(BU.ad)+' · '+(BU.prof.rol==="admin"?"Yönetici":"Öğretmen")+'</div></div></div><div class="mu" id="buDurum" style="margin-top:8px">Veriler sunucuda saklanıyor; internet yokken yapılan kayıtlar bağlantı gelince gönderilir.</div></div>'+
'<div class="card"><b>Şifremi değiştir</b><input id="hP0" type="password" placeholder="Şu anki şifre"><input id="hP1" type="password" placeholder="Yeni şifre (en az 6 karakter)"><input id="hP2" type="password" placeholder="Yeni şifre (tekrar)"><div id="hE" class="lerr"></div><button class="p" onclick="buSifre()">Şifreyi değiştir</button></div>'+
'<button class="no" onclick="buCikis()">Çıkış yap</button>'}
async function buSifre(){var p0=$("hP0").value,p1=$("hP1").value,er=$("hE");er.textContent="";if(p1.length<6){er.textContent="Yeni şifre en az 6 karakter olmalı.";return}if(p1!==$("hP2").value){er.textContent="Yeni şifreler aynı değil.";return}
try{var u=BU.auth.currentUser,cred=firebase.auth.EmailAuthProvider.credential(u.email,p0);await u.reauthenticateWithCredential(cred);await u.updatePassword(p1);alert("Şifreniz değiştirildi.");draw()}catch(x){er.textContent=buHataMetni(x)}}

/* --- Yönetici paneli --- */
var BU_LISTE=null;
function buAdmin(){return BU.prof&&BU.prof.rol==="admin"}
async function buListeYukle(){try{var us=await BU.db.collection("kullanicilar").get(),vs=await BU.db.collection("veri").get(),v={},l=[];vs.forEach(function(x){v[x.id]=x.data()});
us.forEach(function(x){var d=x.data();d.uid=x.id;d.v=v[d.ad]||{};l.push(d)});l.sort(function(a,b){return(a.rol===b.rol?0:a.rol==="admin"?-1:1)||String(a.adSoyad).localeCompare(String(b.adSoyad),"tr")});BU_LISTE=l}catch(e){BU_LISTE={err:buHataMetni(e)}}if(page==="admin")draw()}
function vAdmin(){if(!buAdmin())return head("Yönetici paneli")+'<div class="card no">Bu sayfa yalnız yöneticiler içindir.</div>';if(!BU_LISTE){buListeYukle();return head("Yönetici paneli")+'<div class="card mu">Yükleniyor…</div>'}
if(BU_LISTE.err)return head("Yönetici paneli")+'<div class="card no">'+esc(BU_LISTE.err)+'</div>';
var h=head("Yönetici paneli")+(BU.bak!==BU.ad?'<div class="card" style="border-left:5px solid var(--wa)">Şu an <b>'+esc(BU.bak)+'</b> kullanıcısının verilerini görüntülüyorsunuz. <button class="p" style="margin-top:8px" onclick="buBak(\''+BU.ad+'\')">Kendi verilerime dön</button></div>':"");
h+='<div class="card"><b>Yeni kullanıcı</b><input id="yA" placeholder="Ad Soyad"><input id="yU" autocapitalize="none" placeholder="Kullanıcı adı (örn. ayse.yilmaz)"><input id="yP" placeholder="Şifre (en az 6 karakter)"><select id="yR"><option value="ogretmen">Öğretmen</option><option value="admin">Yönetici</option></select><div id="yE" class="lerr"></div><button class="p" onclick="buYeniKullanici(this)">Kullanıcıyı oluştur</button></div>';
h+='<h2>Kullanıcılar ('+BU_LISTE.length+')</h2>';BU_LISTE.forEach(function(u){var g=u.v&&u.v.guncel?(u.v.guncel.toDate?u.v.guncel.toDate():new Date(u.v.guncel)):null;
h+='<div class="card"><div class="row sp"><div><b>'+esc(u.adSoyad||u.ad)+'</b> '+(u.rol==="admin"?'<span class="pill">Yönetici</span>':"")+(u.aktif?"":' <span class="pill" style="background:#fde2e4;color:#c8102e">Kapalı</span>')+'<div class="mu">'+esc(u.ad)+' · '+(u.v.sinav||0)+' sınav · '+(u.v.ogrenci||0)+' öğrenci'+(g?" · son: "+g.toLocaleDateString("tr-TR"):"")+'</div></div></div>'+
'<div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap"><button class="sm" onclick="buBak(\''+u.ad+'\')">Verilerini aç</button><button class="sm" onclick="buSifreSifirla(\''+u.uid+'\')">Şifre belirle</button>'+(u.uid!==BU.user.uid?'<button class="sm" onclick="buAktif(\''+u.uid+'\','+(!u.aktif)+')">'+(u.aktif?"Hesabı kapat":"Hesabı aç")+'</button><button class="sm" onclick="buRol(\''+u.uid+'\',\''+(u.rol==="admin"?"ogretmen":"admin")+'\')">'+(u.rol==="admin"?"Öğretmen yap":"Yönetici yap")+'</button>':"")+'</div></div>'});
return h}
function buIkincil(){var a=firebase.apps.find(function(x){return x.name==="ikincil"});if(!a){a=firebase.initializeApp(window.FIREBASE_CONFIG,"ikincil");if(window.FIREBASE_CONFIG.emulatorAuth)a.auth().useEmulator(window.FIREBASE_CONFIG.emulatorAuth)}return a}
async function buHesapAc(ad,n,pw){var a=buIkincil(),cr=await a.auth().createUserWithEmailAndPassword(buEmail(ad,n),pw),uid=cr.user.uid;await a.auth().signOut();return uid}
async function buYeniKullanici(btn){var as=$("yA").value.trim(),ad=buAdNorm($("yU").value),pw=$("yP").value,rol=$("yR").value,er=$("yE");er.textContent="";
if(!ad){er.textContent="Kullanıcı adı gerekli.";return}if(pw.length<6){er.textContent="Şifre en az 6 karakter olmalı.";return}btn.disabled=true;
try{var ex=await BU.db.collection("adlar").doc(ad).get();if(ex.exists)throw{message:"Bu kullanıcı adı zaten var."};
var uid=await buHesapAc(ad,0,pw),b=BU.db.batch();b.set(BU.db.collection("adlar").doc(ad),{uid:uid,email:buEmail(ad,0),n:0});b.set(BU.db.collection("kullanicilar").doc(uid),{ad:ad,adSoyad:as||ad,rol:rol,aktif:true,olusturma:Date.now()});await b.commit();
alert("Kullanıcı oluşturuldu.\n\nKullanıcı adı: "+ad+"\nŞifre: "+pw+"\n\nBu bilgileri öğretmene iletin.");BU_LISTE=null;draw()}catch(x){er.textContent=buHataMetni(x);btn.disabled=false}}
/* Firebase'de bir başkasının şifresi doğrudan değiştirilemediği için: aynı kullanıcı adına yeni bir giriş hesabı açılır, eski hesap devre dışı kalır. Veriler kullanıcı adına bağlı olduğu için kaybolmaz. */
async function buSifreSifirla(uid){var u=BU_LISTE.find(function(x){return x.uid===uid});if(!u)return;var pw=prompt(u.adSoyad+" için yeni şifre (en az 6 karakter):");if(pw===null)return;if(pw.length<6){alert("Şifre en az 6 karakter olmalı.");return}
try{var a=await BU.db.collection("adlar").doc(u.ad).get(),n=((a.exists&&a.data().n)||0)+1,yeni=await buHesapAc(u.ad,n,pw),b=BU.db.batch(),p={ad:u.ad,adSoyad:u.adSoyad,rol:u.rol,aktif:u.aktif,olusturma:u.olusturma||Date.now()};
b.set(BU.db.collection("adlar").doc(u.ad),{uid:yeni,email:buEmail(u.ad,n),n:n});b.set(BU.db.collection("kullanicilar").doc(yeni),p);if(uid!==BU.user.uid)b.delete(BU.db.collection("kullanicilar").doc(uid));await b.commit();
if(uid===BU.user.uid){alert("Şifreniz değiştirildi. Yeni şifrenizle tekrar giriş yapın.");await BU.db.collection("kullanicilar").doc(uid).delete();BU.auth.signOut();return}
alert("Yeni şifre tanımlandı.\n\nKullanıcı adı: "+u.ad+"\nŞifre: "+pw);BU_LISTE=null;draw()}catch(x){alert(buHataMetni(x))}}
async function buAktif(uid,v){try{await BU.db.collection("kullanicilar").doc(uid).update({aktif:v});BU_LISTE=null;draw()}catch(x){alert(buHataMetni(x))}}
async function buRol(uid,r){if(!confirm(r==="admin"?"Bu kullanıcı yönetici yapılsın mı? Tüm kullanıcıları ve verileri görebilir.":"Yöneticilik yetkisi kaldırılsın mı?"))return;try{await BU.db.collection("kullanicilar").doc(uid).update({rol:r});BU_LISTE=null;draw()}catch(x){alert(buHataMetni(x))}}
async function buBak(ad){try{await buVeriAc(ad);page="home";cur=null;draw()}catch(x){alert(buHataMetni(x))}}
