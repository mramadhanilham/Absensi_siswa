"use strict";
// The V1 JSON format remains importable. A verified account owns one versioned record.
const cfg = window.RUANG_FIREBASE;
let authAPI, dbAPI, auth, db, account=null, demo=false, unsub=[], epoch=0;
let connected=false, baseRev=0, baseline='', pending='', busy=false, operation='', conflict=null, deferred=null, failure='', queueTimer, watchTimer;
let ready=false, authBusy=false;
const storageID=()=> 'ra2.'+cfg.projectId+'.'+account.uid;
const labelTime=()=>new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});
const brand=()=>`<div class="brand">${logo}<span>Ruang<span>Absen</span></span><small>2.0</small></div>`;
function shell(title,summary,body){
 closePop();document.body.dataset.theme='Langit';
 app.innerHTML=`<div class="gateway"><section class="welcome">${brand()}<div class="welcomeCopy"><h1>Semua kelas dalam satu buku guru.</h1><p>Catat kehadiran di HP, lalu lanjutkan rekap nilai dan rapor di laptop.</p></div><img src="school.svg" alt=""></section><section class="signin"><div class="stack">${brand()}<div><h2>${e(title)}</h2><p class="sub">${e(summary)}</p></div>${body}<div hidden id="authMsg" role="status" class="bar note"></div></div></section></div>`
}
function feedback(s){let t=$('#authMsg');if(t){t.hidden=false;t.textContent=s}else toast(s)}
function showError(error){
 const messages={
 'auth/email-already-in-use':'Email sudah terdaftar. Silakan masuk atau pilih Lupa kata sandi.',
 'auth/invalid-email':'Periksa alamat email.',
 'auth/weak-password':'Gunakan kata sandi lebih kuat sesuai kebijakan sekolah.',
 'auth/invalid-credential':'Email atau kata sandi tidak cocok.',
 'auth/user-not-found':'Email atau kata sandi tidak cocok.',
 'auth/wrong-password':'Email atau kata sandi tidak cocok.',
 'auth/network-request-failed':'Koneksi terputus. Periksa internet dan coba lagi.',
 'auth/too-many-requests':'Terlalu banyak permintaan. Coba lagi nanti.',
 'auth/operation-not-allowed':'Aktifkan Email/Password di Firebase Authentication.',
 'auth/invalid-api-key':'API key Firebase tidak valid. Periksa konfigurasi aplikasi.',
 'auth/unauthorized-domain':'Daftarkan domain Netlify di Authorized domains pada Firebase.',
 'auth/user-disabled':'Akun dinonaktifkan. Hubungi pengelola.'
 };
 return messages[error?.code]||'Permintaan gagal. Periksa koneksi dan pengaturan Firebase.'+(error?.code?' ('+error.code+')':'')
}
function login(view='in',message=''){
 const reg=view==='new',reset=view==='reset',title=reg?'Buat akun guru':reset?'Atur ulang kata sandi':'Masuk ke RuangAbsen';
 shell(title,reg?'Gunakan email aktif untuk memverifikasi akun.':reset?'Kami akan mengirim tautan pemulihan ke email terdaftar.':'Masuk dengan akun guru yang sama di setiap perangkat.',
 `<form class="stack" id="authForm">${field('Email guru','email','','email','required placeholder="nama@sekolah.sch.id" autocomplete="email"')}${reset?'':`<label>Kata sandi<div class="pwbox"><input required id="pass" type="password" ${reg?'minlength="8" autocomplete="new-password" placeholder="Minimal 8 karakter"':'autocomplete="current-password" placeholder="Masukkan kata sandi"'}>${icon('Eye','togglePassword()','Tampilkan atau sembunyikan kata sandi','link')}</div></label>`}${reg?field('Ulangi kata sandi','confirmPass','','password','required autocomplete="new-password"'):reset?'':'<div class="between wrap"><label class="row"><input type="checkbox" id="remember">Ingat saya</label>'+btn('Lupa kata sandi?', "login('reset')",'','link')+'</div>'}<button class="primary">${reg?'Daftar':reset?'Kirim tautan':'Masuk'}</button></form>
 ${reg||reset?btn('Kembali ke halaman masuk',"login()",'','link'):'<div class="center">Belum punya akun? '+btn('Daftar sebagai guru',"login('new')",'','link')+'</div>'}
 ${!reg&&!reset?btn('Coba kelas contoh','startDemo()','School','outlined'):''}`);
 if(message)feedback(message);
 $('#authForm').onsubmit=async ev=>{
  ev.preventDefault();if(authBusy)return;
  const email=val('email'),pass=reset?'':$('#pass').value;
  if(reg&&pass!==$('#confirmPass').value)return feedback('Kedua kata sandi belum sama.');
  authBusy=true;let form=ev.currentTarget;form.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{
   if(reset){await authAPI.sendPasswordResetEmail(auth,email);login('in','Jika email terdaftar, periksa kotak masuk dan folder spam.');return}
   await authAPI.setPersistence(auth,$('#remember')?.checked?authAPI.browserLocalPersistence:authAPI.browserSessionPersistence);
   if(reg){
    const result=await authAPI.createUserWithEmailAndPassword(auth,email,pass);
    await authAPI.sendEmailVerification(result.user);
    feedback('Email verifikasi dikirim. Periksa juga folder spam.');
   }else await authAPI.signInWithEmailAndPassword(auth,email,pass)
  }catch(x){feedback(showError(x))}
  finally{form.querySelectorAll('button').forEach(b=>b.disabled=false);authBusy=false}
 }
}
function togglePassword(){let p=$('#pass');p.type=p.type==='text'?'password':'text'}
function checkEmail(){
 shell('Verifikasi email guru','Buka tautan verifikasi yang dikirim ke '+account.email+', lalu kembali ke sini.',
 btn('Saya sudah verifikasi','verifyUser()','CircleCheck','primary')+btn('Kirim ulang email','resendVerification()','Send')+btn('Keluar','logoutTeacher()','','link'))
}
async function resendVerification(){try{await authAPI.sendEmailVerification(account);feedback('Email verifikasi dikirim.')}catch(x){feedback(showError(x))}}
async function verifyUser(){try{await authAPI.reload(account);if(!account.emailVerified)return feedback('Email belum terverifikasi. Periksa kotak masuk dan folder spam.');await authAPI.getIdToken(account,true);connectUser(account)}catch(x){feedback(showError(x))}}
function clearState(){
 epoch++;for(const stop of unsub)stop();unsub=[];clearTimeout(queueTimer);clearTimeout(watchTimer);
 connected=ready=busy=demo=locked=false;account=D=C=deferred=conflict=null;pending=operation=baseline=failure=lastSaved='';baseRev=page=tab=0;exam=-1;date=today();subject=month=jday=jfilter='';mode='Sebut nama';
 window.rebuild=undefined;closePop();pop.innerHTML='';$('#toast').className='';$('#toast').textContent='';app.innerHTML=''
}
function startDemo(){
 if(account)return;clearState();demo=ready=true;D=seed();C=D.classes[0];render();scrollTo(0,0)
}
function pinLocal(){
 if(demo||!account)return null;
 try{return JSON.parse(localStorage.getItem(storageID()+'.pin'))}catch{return null}
}
function resetView(data,first){
 const current=C,previous=date;D=data;
 const ix=!first&&current?D.classes.findIndex(c=>c.name===current.name&&c.year===current.year):-1;
 if(ix>=0)D.index=ix;C=D.classes[D.index];
 if(first||ix===-1){date=yr(today())===C.year?today():C.year+'-07-01';page=tab=0}
 else date=previous;
 if(first)locked=!!D.pin;
 exam=-1;subject=defaultSub();month=jfilter=jday='';render()
}
function getPayload(data){return JSON.stringify({...data,pin:undefined,index:0})}
function parsePayload(text){const data=JSON.parse(text);validate(data);delete data.pin;return data}
function installRecord(record,first=false){
 let data=parsePayload(record.payload);data.pin=pinLocal();
 baseRev=record.revision;baseline=record.payload;deferred=null;ready=true;
 resetView(data,first)
}
function onFirstLogin(){
 shell('Siapkan kelas pertama','Mulai dengan daftar siswa sendiri atau pulihkan cadangan dari RuangAbsen versi 1.',
 `<form id="first" class="stack">${field('Nama guru dan sapaan','teacher','','text','required maxlength="80" placeholder="Bu Rani"')}${field('Nama sekolah','school','','text','required maxlength="120" placeholder="SD Nusantara"')}<div class="cols"><label>Jenjang${sel('level',['SD','SMP','SMA','SMK','MI','MTs','MA','Lainnya'],'SD')}</label>${field('Kelas','className','','text','required maxlength="32" placeholder="6A"')}</div>${area('Nama siswa, satu per baris (opsional)','roster','',3,'placeholder="Tempel satu kolom dari Excel"')}<button class="primary">Buat kelas</button></form>${btn('Pulihkan cadangan JSON','firstImport()','Upload')+btn('Keluar','logoutTeacher()','','link')}`);
 $('#first').onsubmit=ev=>{
  ev.preventDefault();const name=val('className').replace(/^kelas\s+/i,'');
  if(!name||!val('teacher')||!val('school'))return feedback('Lengkapi nama kelas, sekolah, dan guru.');
  const level=val('level'),course=['Matematika','Bahasa Indonesia',['SD','MI'].includes(level)?'IPAS':'Bahasa Inggris'];
  createBook({version:1,teacher:val('teacher'),school:val('school'),role:'Wali kelas',theme:'Langit',index:0,classes:[newClass(name,level,yr(today()),course,parseLines(val('roster')))]})
 }
}
function firstImport(){modal('Pulihkan data kelas',field('Cadangan RuangAbsen','firstFile','','file','required accept=".json"')+'<small>Isi cadangan ini akan diunggah ke akun guru yang sedang masuk.</small>',async()=>{
 const f=$('#firstFile').files[0];try{const data=parsePayload(await f.text());if(getPayload(data).length>3000000)return fail('Cadangan terlalu besar.');if(!account||ready)return;closePop();createBook(data)}catch{fail('Periksa berkas cadangan JSON RuangAbsen.')}
},'Impor ke akun saya')}
function createBook(data){if(!account||!account.emailVerified||ready)return;ready=true;resetView(data,true);save();scrollTo(0,0)}
function connectUser(user){
 clearState();account=user;
 if(!user)return login();
 if(!user.emailVerified)return checkEmail();
 const ticket=epoch;
 shell('Memuat buku kelas','Menghubungkan akun '+user.email+' ke database.',btn('Keluar','logoutTeacher()','','link'));
 watchTimer=setTimeout(()=>{if(ticket===epoch&&!ready)feedback('Belum ada respons. Periksa koneksi internet dan URL Realtime Database, lalu muat ulang halaman.')},15000);
 const ref=dbAPI.ref(db,'ruangabsen_v2/'+user.uid);
 unsub.push(dbAPI.onValue(dbAPI.ref(db,'.info/connected'),snap=>{
  if(ticket!==epoch)return;connected=!!snap.val();paintBadge();if(connected&&pending&&!failure)flush()
 }));
 unsub.push(dbAPI.onValue(ref,snap=>{
  if(ticket!==epoch)return;clearTimeout(watchTimer);
  try{receive(snap.val())}catch{failure='Format data di server tidak dapat dibaca. Hubungi pengelola sebelum mengubah data.';if(!ready)shell('Data tidak dapat dibuka',failure,btn('Keluar','logoutTeacher()'));else paintBadge()}
 },()=>{if(ticket!==epoch)return;clearTimeout(watchTimer);failure='Akses ditolak. Periksa verifikasi email, URL, dan Rules Realtime Database.';if(!ready)shell('Akun belum terhubung',failure,btn('Coba lagi','location.reload()','RefreshCw','primary')+btn('Keluar','logoutTeacher()'));else paintBadge()}))
}
function receive(record){
 if(!ready){
  const stored=loadDraft();
  if(stored&&stored.payload!==record?.payload){
   const data=parsePayload(stored.payload);data.pin=pinLocal();baseRev=stored.revision;baseline=record?.payload||'';pending=stored.payload;ready=true;
   if((record?.revision||0)!==baseRev){conflict=record||{revision:0};failure='Ada perubahan dari perangkat lain.'}
   resetView(data,true);if(connected&&!conflict)flush();return
  }
  clearDraft();if(!record)return onFirstLogin();
  return installRecord(record,true)
 }
 if(!record||record.revision<=baseRev||record.operation===operation)return;
 parsePayload(record.payload);
 if(busy||pending){
  if(record.payload===pending&&!busy){baseRev=record.revision;baseline=record.payload;pending='';clearDraft();paintBadge();return}
  conflict=record;failure='Ada perubahan dari perangkat lain.';paintBadge();return
 }
 if(pop.open||exam!==-1||locked||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)){
  deferred=record;paintBadge();return
 }
 installRecord(record);toast('Perubahan dari perangkat lain diterima.')
}
function loadDraft(){try{return JSON.parse(sessionStorage.getItem(storageID()+'.pending'))}catch{return null}}
function clearDraft(){try{sessionStorage.removeItem(storageID()+'.pending')}catch{}}
function storeDraft(){try{sessionStorage.setItem(storageID()+'.pending',JSON.stringify({revision:baseRev,payload:pending}))}catch{toast('Jangan tutup tab sampai data tersinkron. Ruang penyimpanan sementara tidak tersedia.')}}
function queueSave(){
 if(demo)return true;
 if(!ready||!account||!D)return false;
 try{if(D.pin)localStorage.setItem(storageID()+'.pin',JSON.stringify(D.pin));else localStorage.removeItem(storageID()+'.pin')}catch{if(D.pin)toast('PIN tidak dapat disimpan di browser ini.')}
 let payload=getPayload(D);
 if(payload===baseline&&!busy&&!conflict){pending='';clearDraft();failure='';paintBadge();return true}
 pending=payload;storeDraft();
 if(deferred){conflict=deferred;deferred=null}
 if(conflict)failure='Ada perubahan dari perangkat lain.';
 else if(payload.length>3000000)failure='Ukuran data melebihi batas. Cadangkan lalu kurangi data lama.';
 else {failure='';clearTimeout(queueTimer);queueTimer=setTimeout(flush,420)}
 paintBadge();return !failure
}
async function flush(){
 if(!connected||!ready||demo||!pending||busy||conflict||failure||!account)return;
 const ticket=epoch,payload=pending,revision=baseRev,op=crypto.randomUUID();
 operation=op;busy=true;paintBadge();
 try{
  const result=await dbAPI.runTransaction(dbAPI.ref(db,'ruangabsen_v2/'+account.uid),old=>{
   if(ticket!==epoch||(old?.revision||0)!==revision)return;
   return {revision:revision+1,payload,updated:dbAPI.serverTimestamp(),operation:op}
  },{applyLocally:false});
  if(epoch!==ticket)return;
  let record=result.snapshot.val();
  if(!result.committed&&record?.payload!==payload){
   conflict=record||{revision:0};failure='Dua perangkat mengubah data bersamaan.';return
  }
  baseRev=record.revision;baseline=record.payload;
  if(pending===payload){pending='';clearDraft()}else storeDraft();
  if(conflict&&conflict.revision<=baseRev){conflict=null;failure=''}
  if(!pending&&conflict?.payload){const latest=conflict;conflict=null;failure='';receive(latest)}
 }catch{
  if(ticket===epoch)failure='Belum tersimpan di server. Periksa koneksi dan aturan akses.'
 }finally{
  if(ticket===epoch){busy=false;operation='';paintBadge();if(pending&&connected&&!failure&&!conflict)setTimeout(flush,50)}
 }
}
function syncText(){return demo?'Demo sementara':conflict?'Periksa konflik':failure?'Sinkronisasi gagal':deferred?'Pembaruan tersedia':!connected?'Koneksi terputus':pending||busy?'Menyinkronkan…':'Tersinkron'}
function cloudBadge(){
 const warning=failure||conflict||!connected||deferred;
 return `<div class="cloudRow"><button class="cloudPill ${demo?'trial':warning?'warn':''}" onclick="accountPanel()">${ico(demo?'School':warning?'TriangleAlert':pending||busy?'RefreshCw':'CloudCheck',17)}<span>${syncText()}</span></button><button class="userPill" onclick="accountPanel()">${ico('CircleUserRound',18)}<span class="ellipsis">${demo?'Keluar demo':e(account?.email)}</span></button></div>${demo?'<div class="cloudNote">Data contoh hanya untuk percobaan dan hilang saat halaman ditutup.</div>':warning?`<button class="cloudNote" onclick="accountPanel()">${e(failure|| (deferred?'Ada versi baru. Ketuk untuk memuat perubahan.':'Jangan tutup tab. Perubahan akan dikirim saat koneksi pulih.'))}</button>`:''}`
}
function paintBadge(){let slot=$('#syncSlot');if(slot)slot.innerHTML=cloudBadge()}
function accountPanel(){
 if(demo)return modal('Kelas contoh','<p>Perubahan demo tidak masuk ke akun guru dan hilang saat keluar.</p>'+btn('Keluar demo','location.reload()','School','primary'));
 modal('Akun guru',`<div><b>${e(account.email)}</b><small>Email terverifikasi · ${syncText()}</small></div>`+
 (conflict?'<p>Versi di server berbeda. Unduh salinan dari perangkat ini sebelum memuat data terbaru. Masukkan kembali perubahan yang masih diperlukan.</p>'+btn('Unduh salinan perangkat ini','downloadLocal()','Download','primary')+btn('Gunakan versi server','acceptServer()','RefreshCw'):
 deferred?btn('Muat pembaruan','applyRemote()','RefreshCw','primary'):
 failure||pending?'<p>'+e(failure||'Tunggu hingga data tersinkron sebelum keluar.')+'</p>'+btn('Coba sinkronkan','retrySync()','RefreshCw')+btn('Unduh cadangan','downloadLocal()','Download'):
 '<p class="sub">Masuk dengan email ini di HP atau laptop. Tunggu status Tersinkron sebelum berpindah perangkat.</p>')+
 btn('Edit profil guru','identity()','Pencil')+btn('Kirim tautan ganti kata sandi','sendReset()','KeyRound')+btn('Keluar dari akun','logoutTeacher()','Lock','danger'))
}
function downloadLocal(){download(new Blob([JSON.stringify({...D,pin:undefined})],{type:'application/json'}),'RuangAbsen-lokal-'+today()+'.json')}
function applyRemote(){if(!deferred)return;let r=deferred;closePop();installRecord(r);toast('Data diperbarui.')}
function acceptServer(){if(busy)return fail('Tunggu transaksi selesai.');ask('Gunakan versi server?','Perubahan yang belum terkirim di tab ini akan diganti. Unduh salinan terlebih dulu bila diperlukan.',()=>{clearDraft();pending='';location.reload()},'Muat versi server')}
function retrySync(){if(!pending)return location.reload();if(!connected)return fail('Belum terhubung. Periksa internet.');if(pending.length>3000000)return fail('Data terlalu besar. Unduh cadangan dulu.');failure='';closePop();flush()}
async function sendReset(){try{await authAPI.sendPasswordResetEmail(auth,account.email);closePop();toast('Periksa email untuk mengatur kata sandi.')}catch(x){fail(showError(x))}}
async function logoutTeacher(){
 if(demo)return location.reload();
 if(pending||busy){if(locked)return toast('Buka PIN dan selesaikan sinkronisasi dahulu.');if(pop.open)return fail('Masih ada perubahan yang belum terkirim. Selesaikan sinkronisasi dahulu.');return accountPanel()}
 try{await authAPI.signOut(auth)}catch(x){feedback(showError(x))}
}
window.addEventListener('beforeunload',ev=>{if(!demo&&(pending||busy)){ev.preventDefault();ev.returnValue=''}});
window.addEventListener('online',()=>{if(connected&&pending&&!conflict)flush()});
async function runCloud(){
 if(!cfg){
  shell('Siapkan RuangAbsen','Untuk mengaktifkan akun guru, hubungkan Firebase satu kali. Anda juga bisa mencoba aplikasi dengan kelas contoh.',`<a class="btn primary" href="MULAI.html">${ico('Settings')} Siapkan database</a>${btn('Coba kelas contoh','startDemo()','School')}`);
  return
 }
 if(location.protocol==='file:')return shell('Unggah ke Netlify','Paket ini sudah dikonfigurasi. Buka melalui alamat HTTPS dari Netlify untuk masuk.',btn('Coba kelas contoh','startDemo()','School'));
 shell('Membuka RuangAbsen','Memeriksa sesi akun guru…','');
 try{
  const root='https://www.gstatic.com/firebasejs/11.10.0/';
  const [core,a,r]=await Promise.all(['app','auth','database'].map(n=>import(root+'firebase-'+n+'.js')));
  authAPI=a;dbAPI=r;const f=core.initializeApp(cfg);
  auth=a.getAuth(f);auth.languageCode='id';db=r.getDatabase(f);
  a.onAuthStateChanged(auth,user=>{if(user?.uid===account?.uid&&account)return;connectUser(user)})
 }catch(x){
  shell('Koneksi belum berhasil','Periksa internet dan konfigurasi web Firebase. Jika jaringan sekolah memblokir layanan Google, gunakan jaringan yang mengizinkannya.',btn('Coba lagi','location.reload()','RefreshCw','primary')+btn('Coba kelas contoh','startDemo()','School'))
 }
}
runCloud();
