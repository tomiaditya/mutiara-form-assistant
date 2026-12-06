import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, collection, getDocs, serverTimestamp, onSnapshot } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAu8fzyTZAETNsuYshxWl_rauUzSs-T0o0",
  authDomain: "mutiara-assistant.firebaseapp.com",
  projectId: "mutiara-assistant",
  storageBucket: "mutiara-assistant.firebasestorage.app",
  messagingSenderId: "404488448255",
  appId: "1:404488448255:web:b15da57860667edecf44ca"
};
const defaultEntries={tanggal:"entry.1264108854",waktu_1:"entry.769942465",uraian_1:"entry.1981290697",waktu_2:"entry.1132500871",uraian_2:"entry.1860304314",waktu_3:"entry.2011487819",uraian_3:"entry.1773201777",waktu_4:"entry.84785071",uraian_4:"entry.433757226",waktu_5:"entry.1848291443",uraian_5:"entry.1433490642",waktu_6:"entry.1585791944",uraian_6:"entry.383704532",waktu_7:"entry.1946789177",uraian_7:"entry.1974879910",waktu_8:"entry.1530104271",uraian_8:"entry.787598611",waktu_9:"entry.1110005670",uraian_9:"entry.651668729"};
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app),provider=new GoogleAuthProvider();
const $=s=>document.querySelector(s);let currentUser=null,profile=null,sheetRows=[],sentLogs=new Map(),pendingSubmits=new Set(),usersUnsubscribe=null,usersInitialized=false,directoryUnsubscribe=null;
provider.setCustomParameters({prompt:"select_account"});
$("#loginBtn").onclick=async()=>{try{await signInWithPopup(auth,provider)}catch(e){$("#loginMsg").textContent="Login gagal: "+e.message}};
$("#logoutBtn").onclick=()=>signOut(auth);

// Navigasi sidebar
function showPanel(target){
  document.querySelectorAll('.content-panel').forEach(el=>el.classList.toggle('hidden',el.id!==target));
  document.querySelectorAll('.side-link[data-target]').forEach(el=>el.classList.toggle('active',el.dataset.target===target));
  if(target==='adminPanel'){
    $('#approvalContent').classList.remove('hidden');
    $('#toggleApprovals').textContent='Sembunyikan daftar';
    $('#toggleApprovals').setAttribute('aria-expanded','true');
  }
}
document.querySelectorAll('.side-link[data-target]').forEach(button=>button.addEventListener('click',()=>showPanel(button.dataset.target)));
$('#toggleApprovals').onclick=()=>{
  const content=$('#approvalContent'),open=content.classList.contains('hidden');
  content.classList.toggle('hidden',!open);
  $('#toggleApprovals').textContent=open?'Sembunyikan daftar':'Tampilkan daftar';
  $('#toggleApprovals').setAttribute('aria-expanded',String(open));
};
let toastTimer;
function notify(message){
  const toast=$('#toast');toast.textContent=message;toast.classList.remove('hidden');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.add('hidden'),6500);
}
function initials(name,email){const source=String(name||email||'Mutiara').trim();const parts=source.includes('@')?[source.split('@')[0]]:source.split(/\s+/);return parts.slice(0,2).map(x=>x[0]||'').join('').toUpperCase()||'M'}
function avatarMarkup(photoURL,name,email,small=false){const cls=small?'avatar avatar-sm':'avatar';const fallback=initials(name,email);return photoURL?`<div class="${cls}"><img src="${safe(photoURL)}" alt="Foto profil" referrerpolicy="no-referrer" onerror="this.parentElement.textContent='${safe(fallback)}'"></div>`:`<div class="${cls}">${safe(fallback)}</div>`}
function syncOwnDirectory(){if(!currentUser||!profile||profile.status!=='active')return;const ref=doc(db,'employeeDirectory',currentUser.uid);setDoc(ref,{uid:currentUser.uid,displayName:currentUser.displayName||profile.displayName||'',photoURL:currentUser.photoURL||'',status:'active',joinedAt:profile.createdAt||serverTimestamp()},{merge:true}).catch(e=>console.warn('Profil direktori belum tersimpan:',e.message))}
function loadDirectory(){if(directoryUnsubscribe)directoryUnsubscribe();directoryUnsubscribe=onSnapshot(collection(db,'employeeDirectory'),snap=>{const members=snap.docs.map(d=>d.data()).filter(u=>u.status==='active').sort((a,b)=>(a.displayName||'').localeCompare(b.displayName||''));$('#directoryCount').textContent=String(members.length);$('#directoryList').innerHTML=members.length?members.map(u=>`<article class="directory-card">${avatarMarkup(u.photoURL,u.displayName,'',false)}<div class="directory-meta"><strong>${safe(u.displayName||'Pegawai Sekolah Mutiara')}</strong><small>Anggota Mutiara Form Assistant</small><span class="member-tag">Aktif</span></div></article>`).join(''):'<p class="muted">Belum ada pegawai aktif yang terdaftar di direktori.</p>';},error=>{$('#directoryList').innerHTML=`<p class="muted">Tidak dapat memuat daftar pegawai: ${safe(error.message)}</p>`})}
$('#refreshDirectory').onclick=()=>{loadDirectory();notify('Memperbarui daftar pegawai…')};

function normalizeFormUrl(value){
  const raw=String(value||"").trim();
  if(!raw)return "";
  // Terima ID Form saja.
  if(/^[A-Za-z0-9_-]{20,}$/.test(raw))return `https://docs.google.com/forms/d/${raw}/viewform`;
  try{
    const u=new URL(raw);
    if(u.protocol!=="https:"||u.hostname!=="docs.google.com")return "";
    // Mendukung link biasa, link edit, link responder /d/e/, dan akun /u/0/.
    const m=u.pathname.match(/^\/forms\/(?:u\/\d+\/)?d\/(e\/)?([A-Za-z0-9_-]{20,})(?:\/(?:edit|viewform))?\/?$/);
    if(!m)return "";
    const published=!!m[1],id=m[2];
    return published
      ? `https://docs.google.com/forms/d/e/${id}/viewform`
      : `https://docs.google.com/forms/d/${id}/viewform`;
  }catch(_){return ""}
}
function getSpreadsheetId(value){const v=value.trim();const m=v.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]+)/);return m?m[1]:(/^[A-Za-z0-9_-]{20,}$/.test(v)?v:"")}
function jsonp(url){return new Promise((resolve,reject)=>{const cb="mutiaraCb_"+Date.now()+"_"+Math.floor(Math.random()*1e6);const script=document.createElement("script");const timer=setTimeout(()=>{cleanup();reject(new Error("Koneksi timeout. Pastikan URL Web App benar dan Anda sudah memberi izin Google."))},25000);function cleanup(){clearTimeout(timer);delete window[cb];script.remove()}window[cb]=data=>{cleanup();resolve(data)};script.onerror=()=>{cleanup();reject(new Error("Tidak dapat mengakses Apps Script. Periksa URL deployment dan izin akses."))};script.src=url+(url.includes("?")?"&":"?")+"callback="+cb+"&_="+Date.now();document.body.appendChild(script)})}
function sheetRequest(){const endpoint=$("#sheetEndpoint").value.trim()||profile.sheetEndpoint||"";const id=getSpreadsheetId($("#spreadsheetId").value||profile.spreadsheetId||"");const name=($("#sheetName").value||"Database Jurnal").trim();if(!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/.test(endpoint))throw new Error("Masukkan URL Apps Script Web App yang berakhiran /exec.");if(!id)throw new Error("Masukkan Spreadsheet ID atau URL Google Sheets yang valid.");return {url:endpoint, id, name}}
async function fetchSheet(){try{$("#dataMsg").textContent="Mengambil data dari Google Sheets…";const c=sheetRequest();const result=await jsonp(c.url+"?spreadsheetId="+encodeURIComponent(c.id)+"&sheetName="+encodeURIComponent(c.name));if(!result.success)throw new Error(result.error||"Apps Script gagal mengambil data.");sheetRows=(result.data||[]).map((r,i)=>({...r,_row:i+2}));refreshDateOptions();await loadSubmissionLogs();renderRows();$("#dataMsg").textContent=`Berhasil mengambil ${sheetRows.length} baris dari ${result.spreadsheet||"Spreadsheet"} · ${result.sheet||c.name}.`; }catch(e){$("#dataMsg").textContent="Gagal mengambil data: "+e.message}}
function pick(r,...keys){for(const k of keys){if(r[k]!==undefined&&r[k]!=="")return r[k]}return ""}
function normalizeDate(v){if(v instanceof Date)return `${String(v.getDate()).padStart(2,"0")}/${String(v.getMonth()+1).padStart(2,"0")}/${v.getFullYear()}`;const s=String(v??"").trim();if(/^\d{4}-\d{2}-\d{2}$/.test(s)){const [y,m,d]=s.split("-");return `${d}/${m}/${y}`}return s}
function rowToJournal(r){const j={tanggal:normalizeDate(pick(r,"Tanggal","tanggal","DATE","Date"))};for(let i=1;i<=9;i++){j[`waktu_${i}`]=pick(r,`Waktu ${i}`,`waktu_${i}`,`Waktu${i}`);j[`uraian_${i}`]=pick(r,`Uraian Pekerjaan ${i}`,`uraian_${i}`,`Uraian${i}`)}return j}
function toInputDate(v){const s=normalizeDate(v);const m=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);return m?`${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`:s}
function dateKeyFromRow(r){return toInputDate(pick(r,"Tanggal","tanggal","DATE","Date"))}
function refreshDateOptions(){
  const select=$("#filterDate");
  const previous=select.value;
  const dates=[...new Set(sheetRows.map(dateKeyFromRow).filter(Boolean))].sort((a,b)=>b.localeCompare(a));
  select.innerHTML='<option value="">Semua tanggal</option>'+dates.map(d=>{const [y,m,day]=d.split('-');return `<option value="${safe(d)}">${day}/${m}/${y}</option>`}).join('');
  if(dates.includes(previous))select.value=previous;
}
function journalForDate(date){return sheetRows.find(r=>dateKeyFromRow(r)===date)}
function formIdFromUrl(value){const m=String(value||'').match(/\/forms\/d\/(?:e\/)?([A-Za-z0-9_-]+)/);return m?m[1]:''}
function submissionDocId(date){const formId=formIdFromUrl(profile?.formUrl);return `${formId}_${date}`.replace(/[^A-Za-z0-9_-]/g,'_')}
async function loadSubmissionLogs(){
  sentLogs.clear();
  if(!currentUser||!profile?.formUrl)return;
  const dates=[...new Set(sheetRows.map(dateKeyFromRow).filter(Boolean))];
  await Promise.all(dates.map(async date=>{
    try{const snap=await getDoc(doc(db,'users',currentUser.uid,'submissionLogs',submissionDocId(date)));if(snap.exists())sentLogs.set(date,snap.data())}catch(e){console.warn('Tidak dapat membaca log pengiriman:',e)}
  }));
}
function buildPrefilledUrl(raw){
  const j=rowToJournal(raw),entries=profile.formEntries||defaultEntries;
  const p=new URLSearchParams({usp:'pp_url'});
  Object.entries(entries).forEach(([k,v])=>{const value=j[k];if(value!==''&&value!==null&&value!==undefined&&/^entry\.\d+$/.test(String(v)))p.set(v,String(value))});
  return profile.formUrl+'?'+p.toString();
}
async function openFormForDate(date){
  const raw=journalForDate(date);if(!raw){alert('Data untuk tanggal ini tidak ditemukan.');return}
  if(!profile?.formUrl){alert('Simpan URL Google Form terlebih dahulu.');return}
  if(sentLogs.has(date)){alert('Tanggal ini sudah tercatat terkirim. Pengiriman ulang diblokir.');return}
  const win=window.open(buildPrefilledUrl(raw),'_blank');
  if(!win){alert('Popup diblokir browser. Izinkan popup untuk aplikasi ini, lalu coba lagi.');return}
  pendingSubmits.add(date);renderRows();
}
async function confirmManualSubmit(date){
  if(!pendingSubmits.has(date))return;
  const formId=formIdFromUrl(profile?.formUrl);
  if(!formId){alert('ID Google Form tidak dapat dibaca. Periksa URL Form.');return}
  const [y,m,d]=date.split('-');
  if(!confirm(`Pastikan Google Form untuk ${d}/${m}/${y} sudah benar-benar berhasil dikirim. Tandai sebagai terkirim?`))return;
  const logRef=doc(db,'users',currentUser.uid,'submissionLogs',submissionDocId(date));
  try{
    const existing=await getDoc(logRef);
    if(existing.exists()){
      sentLogs.set(date,existing.data());pendingSubmits.delete(date);renderRows();alert('Tanggal ini sudah tercatat terkirim sebelumnya.');return;
    }
    const log={uid:currentUser.uid,email:currentUser.email,formId,date,status:'confirmed',confirmedAt:serverTimestamp(),confirmedAtClient:new Date().toISOString()};
    await setDoc(logRef,log);
    sentLogs.set(date,{...log,confirmedAtClient:log.confirmedAtClient});
    pendingSubmits.delete(date);renderRows();
  }catch(e){alert('Gagal menyimpan konfirmasi: '+e.message+'\nJangan kirim ulang sebelum memeriksa statusnya.');}
}
function renderRows(){
  const filter=$("#filterDate").value;
  const filtered=sheetRows.filter(r=>!filter||dateKeyFromRow(r)===filter);
  const unique=new Map();filtered.forEach(r=>{const d=dateKeyFromRow(r);if(d&&!unique.has(d))unique.set(d,r)});
  $("#sheetRows").innerHTML=[...unique.entries()].map(([date,r])=>{
    const j=rowToJournal(r),sent=sentLogs.has(date),pending=pendingSubmits.has(date);
    const [y,m,d]=date.split('-');const displayDate=`${d}/${m}/${y}`;
    const status=sent?'<span class="status-pill sent">Terkirim</span>':pending?'<span class="status-pill pending">Menunggu konfirmasi</span>':'<span class="status-pill unsent">Belum dikirim</span>';
    const action=sent?'<button class="outline smallbtn" disabled>Terkirim</button>':pending?`<button class="primary smallbtn" data-confirm-date="${safe(date)}">Saya sudah Submit</button>`:`<button class="primary smallbtn" data-submit-date="${safe(date)}">Submit</button>`;
    return `<tr><td>${safe(displayDate)}</td><td>${safe(j.uraian_1||'—')}</td><td>${status}</td><td>${action}</td></tr>`;
  }).join('')||'<tr><td colspan="4">Tidak ada jurnal untuk tanggal tersebut.</td></tr>';
  document.querySelectorAll('[data-submit-date]').forEach(b=>b.onclick=()=>openFormForDate(b.dataset.submitDate));
  document.querySelectorAll('[data-confirm-date]').forEach(b=>b.onclick=()=>confirmManualSubmit(b.dataset.confirmDate));
}
$("#saveSheetConfig").onclick=async()=>{try{const id=getSpreadsheetId($("#spreadsheetId").value);const endpoint=$("#sheetEndpoint").value.trim();const sheetName=$("#sheetName").value.trim()||"Database Jurnal";if(!id)throw new Error("Spreadsheet ID tidak valid.");if(!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/.test(endpoint))throw new Error("URL Apps Script harus berupa URL Web App yang berakhiran /exec.");await updateDoc(doc(db,"users",currentUser.uid),{spreadsheetId:id,sheetName,sheetEndpoint:endpoint,sheetUpdatedAt:serverTimestamp()});profile={...profile,spreadsheetId:id,sheetName,sheetEndpoint:endpoint};$("#sheetMsg").textContent="Koneksi spreadsheet tersimpan."}catch(e){$("#sheetMsg").textContent="Gagal menyimpan: "+e.message}};
$("#fetchSheet").onclick=fetchSheet;$("#reloadSheet").onclick=fetchSheet;
$("#filterDate").onchange=renderRows;
$("#saveFormConfig").onclick=async()=>{try{const formUrl=normalizeFormUrl($("#formUrl").value.trim());if(!formUrl)throw new Error("URL tidak dikenali. Gunakan link panjang dari Google Forms (docs.google.com/forms/...) atau tempel ID Form; link pendek forms.gle belum didukung.");const formEntries=JSON.parse($("#entriesJson").value||"{}");if(!formEntries||Array.isArray(formEntries)||typeof formEntries!=="object")throw new Error("Pemetaan entry ID harus berupa objek JSON.");await updateDoc(doc(db,"users",currentUser.uid),{formUrl,formEntries,formUpdatedAt:serverTimestamp()});profile={...profile,formUrl,formEntries};sentLogs.clear();pendingSubmits.clear();if(sheetRows.length){await loadSubmissionLogs();renderRows()}$("#formConfigMsg").textContent="Pengaturan Google Form tersimpan."}catch(e){$("#formConfigMsg").textContent="Gagal menyimpan: "+e.message}};
onAuthStateChanged(auth,async user=>{currentUser=user;if(!user){if(usersUnsubscribe){usersUnsubscribe();usersUnsubscribe=null}if(directoryUnsubscribe){directoryUnsubscribe();directoryUnsubscribe=null}usersInitialized=false;$("#directoryNavWrap").classList.add("hidden");$("#login").classList.remove("hidden");$("#app").classList.add("hidden");$("#account").textContent="Belum login";return}$("#login").classList.add("hidden");$("#app").classList.remove("hidden");$("#account").textContent=user.email;$("#headerAvatar").innerHTML=user.photoURL?`<img src="${safe(user.photoURL)}" alt="Foto profil" referrerpolicy="no-referrer">`:safe(initials(user.displayName,user.email));try{const ref=doc(db,"users",user.uid);let snap=await getDoc(ref);if(!snap.exists()){await setDoc(ref,{email:user.email,displayName:user.displayName||"",role:"pegawai",status:"pending",createdAt:serverTimestamp()});snap=await getDoc(ref)}profile=snap.data();$("#hello").textContent="Halo, "+(user.displayName||user.email);$("#roleMsg").textContent=`Akun: ${user.email} · Peran: ${profile.role||"pegawai"}`;const active=profile.status==="active"||profile.role==="admin";$("#pending").classList.toggle("hidden",active);$("#workspace").classList.toggle("hidden",!active);$("#adminPanel").classList.toggle("hidden",profile.role!=="admin");if(active){syncOwnDirectory();if(profile.role==="admin"){loadDirectory();$("#directoryNavWrap").classList.remove("hidden")}else{$("#directoryNavWrap").classList.add("hidden")}$("#spreadsheetId").value=profile.spreadsheetId||"";$("#sheetName").value=profile.sheetName||"Database Jurnal";$("#sheetEndpoint").value=profile.sheetEndpoint||"";$("#formUrl").value=profile.formUrl||"";$("#entriesJson").value=JSON.stringify(profile.formEntries||defaultEntries,null,2);if(profile.role==="admin"){loadUsers();showPanel("journalPanel")}else{$("#adminNavWrap").classList.add("hidden");showPanel("journalPanel")}}}catch(e){$("#roleMsg").textContent="Gagal memuat profil: "+e.message}});
function loadUsers(){
  if(usersUnsubscribe)usersUnsubscribe();
  usersInitialized=false;
  usersUnsubscribe=onSnapshot(collection(db,'users'),snap=>{
    const users=snap.docs.map(d=>({id:d.id,...d.data()}));
    const pending=users.filter(u=>u.status==='pending'&&u.role!=='admin');
    $('#pendingBadge').textContent=String(pending.length);
    $('#pendingBadge').classList.toggle('hidden',pending.length===0);
    $('#adminNavWrap').classList.remove('hidden');
    $('#usersList').innerHTML=pending.length?pending.map(u=>`<div class="person"><span><b>${safe(u.email||u.id)}</b><br><small>Menunggu persetujuan · ${safe(u.displayName||'Pegawai baru')}</small></span><button class="primary smallbtn" data-approve="${safe(u.id)}">Aktifkan</button></div>`).join(''):'<p class="muted empty-approvals">Tidak ada pegawai yang menunggu persetujuan.</p>';
    document.querySelectorAll('[data-approve]').forEach(button=>button.onclick=async()=>{
      button.disabled=true;
      try{await updateDoc(doc(db,'users',button.dataset.approve),{status:'active'});notify('Akun pegawai berhasil diaktifkan.');}
      catch(e){button.disabled=false;notify('Gagal mengaktifkan akun: '+e.message);}
    });
    if(usersInitialized){
      snap.docChanges().forEach(change=>{
        if(change.type==='added'){
          const u=change.doc.data();
          if(u.status==='pending'&&u.role!=='admin')notify('Ada pegawai baru yang mendaftar: '+(u.email||'akun baru'));
        }
      });
    }
    usersInitialized=true;
  },error=>notify('Tidak dapat memuat daftar pegawai: '+error.message));
}
function safe(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
