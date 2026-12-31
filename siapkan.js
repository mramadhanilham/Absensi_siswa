"use strict";
const qs=s=>document.querySelector(s);
qs('#rulesText').textContent=RULES;
qs('#copyRules').onclick=async()=>{
 try{await navigator.clipboard.writeText(RULES);qs('#copied').textContent='Aturan disalin.'}
 catch{qs('#rulesBox').open=true;let r=document.createRange();r.selectNodeContents(qs('#rulesText'));let s=getSelection();s.removeAllRanges();s.addRange(r);qs('#copied').textContent='Tekan Ctrl+C atau pilih Salin.'}
};
function readConfig(text,url=''){
 if(/private_key|service_account|BEGIN PRIVATE KEY|client_secret/i.test(text))throw Error('Gunakan konfigurasi aplikasi web publik, jangan gunakan kunci admin.');
 const keys=['apiKey','projectId','appId','authDomain','databaseURL','messagingSenderId','storageBucket'];
 let config={};
 for(const k of keys){
  let m=text.match(new RegExp('(?:^|[,{\\s])["\\x27]?'+k+'["\\x27]?\\s*:\\s*["\\x27]([^"\\x27\\s]+)["\\x27]','m'));
  if(m)config[k]=m[1]
 }
 if(url)config.databaseURL=url;
 const missing=keys.slice(0,5).filter(k=>!config[k]);if(missing.length)throw Error('Belum ditemukan '+missing.join(', ')+'. Periksa blok firebaseConfig dan URL database.');
 if(!/^AIza[\w-]{30,55}$/.test(config.apiKey)||!/^[a-z][a-z0-9-]{4,60}$/.test(config.projectId)||!/^1:\d+:web:[A-Za-z0-9]+$/.test(config.appId))throw Error('Periksa apiKey, projectId, dan appId. Gunakan konfigurasi Web dari Firebase.');
 if(config.authDomain!==config.projectId+'.firebaseapp.com')throw Error('Gunakan authDomain bawaan proyek dengan akhiran firebaseapp.com.');
 config.databaseURL=config.databaseURL.replace(/\/+$/,'');
 if(!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.(?:firebaseio\.com|firebasedatabase\.app)$/.test(config.databaseURL))throw Error('Alamat Realtime Database belum benar. Salin URL dari tab Data tanpa jalur tambahan.');
 return config
}
function pack(config){
 const files={};
 for(const [path,encoded] of Object.entries(PACKED))files[path]=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
 files['config.js']='window.RUANG_FIREBASE = '+JSON.stringify(config,null,2)+';\n';
 return new Blob([zip(files)],{type:'application/zip'})
}
function buildZip(single){
 const result=qs('#result');result.hidden=false;
 try{
  if(!qs('#confirmed').checked)throw Error('Terbitkan aturan database di langkah 2 dan centang konfirmasi.');
  const config=readConfig(qs('#configText').value,qs('#dburl').value.trim());
  if(single)download(new Blob(['window.RUANG_FIREBASE = '+JSON.stringify(config,null,2)+';\n'],{type:'text/javascript'}),'config.js');
  else download(pack(config),'RuangAbsen-V2-Aktif.zip');
  result.className='bar success';result.textContent=(single?'Ganti config.js di folder aplikasi dengan berkas yang baru diunduh.':'ZIP dibuat. Lanjutkan ke langkah 4.')+' Format konfigurasi sudah diperiksa. Koneksi Firebase perlu diuji setelah diunggah.'
 }catch(x){result.className='bar error';result.textContent=x.message}
}
qs('#build').onclick=()=>buildZip(false);
qs('#configOnly').onclick=()=>buildZip(true);
