/* ap.js — Lịch hẹn xem (hộp thoại riêng, mở bằng nút #apb; cùng kiểu cầu nối với dup.js / ck.js)
   Dữ liệu: mỗi căn có mảng it.ap = [{i:id, d:"YYYY-MM-DD", h:"HH:MM", s:"w|d|p|c", n:ghi chú}]
   s: w = chờ, d = đã xem, p = hoãn, c = hủy. it.vd luôn = ngày của lịch chờ gần nhất để bộ lọc/Tổng hợp cũ vẫn chạy.
   Căn chỉ có vd (chưa có ap) được hiện như một lịch không giờ; sửa lần đầu sẽ chuyển thành ap.
   Cầu nối NP (index.html, v phải bằng KV) · Ap.audit()/Ap.repair() dùng bởi dbg.js · Ap.fromVd() gọi từ form sửa căn. */
(function(){
"use strict";
var N,mode="up",ed=null,built=false,inited=false,KV=1;
var WD=["CN","T2","T3","T4","T5","T6","T7"];
var SN={w:"Chờ",d:"Đã xem",p:"Hoãn",c:"Hủy"};
function $(i){return document.getElementById(i)}
function pad(n){return(n<10?"0":"")+n}
function ymd(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
function dmy(s){return s.slice(8,10)+"/"+s.slice(5,7)}
function esc(s){return N.esc(s)}
function today(){return ymd(new Date())}
function key(x){return x.a.d+" "+(x.a.h||"99:99")}
function okD(s){return typeof s==="string"&&/^\d{4}-\d\d-\d\d$/.test(s)&&!isNaN(new Date(s+"T00:00:00"))}
function okH(s){return s===""||/^([01]\d|2[0-3]):[0-5]\d$/.test(s)}
function newId(){return "a"+Date.now().toString(36)+Math.random().toString(36).slice(2,5)}
/* it.ap có thể là mảng hoặc chuỗi JSON (tùy Code.gs); null = hỏng không đọc được */
function arrOf(it){var a=it&&it.ap;if(typeof a==="string"){try{a=JSON.parse(a)}catch(e){return null}}return Array.isArray(a)?a:(a==null||a===""?[]:null)}
function getAp(it){
  var raw=arrOf(it)||[];
  if(raw.length)return raw.filter(function(a){return a&&typeof a==="object"}).map(function(a){return Object.assign({},a)});
  if(it.vd)return[{i:"v_"+it.id,d:it.vd,h:"",s:(it.st==="seen"||it.st==="won")?"d":"w",n:""}];
  return[]}
function all(){
  var r=[];N.items().forEach(function(it){if(it.st==="out")return;getAp(it).forEach(function(a){if(okD(a.d))r.push({it:it,a:a})})});
  return r.sort(function(x,y){return key(x)<key(y)?-1:key(x)>key(y)?1:0})}
function inMode(x,m,t){var a=x.a;
  if(m==="up")return a.s==="w"&&a.d>=t;
  if(m==="today")return a.s==="w"&&a.d===t;
  if(m==="late")return a.s==="w"&&a.d<t;
  if(m==="done")return a.s==="d";
  return true}
function dayLabel(d,t){
  var dt=new Date(d+"T00:00:00"),tm=new Date(t+"T00:00:00"),n=Math.round((dt-tm)/864e5);
  var base=WD[dt.getDay()]+" "+dmy(d);
  return n===0?"Hôm nay · "+base:n===1?"Ngày mai · "+base:n===-1?"Hôm qua · "+base:base}
function phoneOf(it){return String(it.ph||it.sp||"").replace(/[^\d+]/g,"")}
function mapOf(it){return it.mp?N.su(it.mp):"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(N.addrOf(it)||it.n||"")}

function css(){
  if($("apcss"))return;var s=document.createElement("style");s.id="apcss";
  s.textContent="#apd .form{gap:6px;padding-top:var(--sp-3)}#apd #apfm:empty{display:none}#apd .chips{margin:0;padding-bottom:0}"
  +"#apd .apb{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:0}#apd .apb .btn{min-height:34px;padding:4px 12px;font-size:var(--fs-s)}"
  +"#apd .apg{margin:6px 2px 0;font-size:var(--fs-b);font-weight:700;color:var(--mute)}"
  +"#apd .apr{display:grid;grid-template-columns:48px 1fr;gap:4px 8px;border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin:0 0 6px;background:var(--surface)}"
  +"#apd .apr.s-d{opacity:.78}#apd .apr.s-c{opacity:.55}"
  +"#apd .apt{font-weight:800;font-size:var(--fs-t);color:var(--accent)}#apd .apr.late .apt{color:var(--danger)}"
  +"#apd .apn{all:unset;cursor:pointer;font-weight:700;font-size:var(--fs-b);color:var(--ink);display:block;overflow-wrap:anywhere}"
  +"#apd .apk{grid-column:1/-1;display:flex;gap:6px;flex-wrap:wrap}#apd .apk .ab.dn{color:var(--danger)}"
  +"#apd .apf{border:1px solid var(--line);border-radius:10px;padding:var(--sp-3);margin:2px 0;background:var(--surface);display:grid;gap:var(--sp-3)}#apd .apf .foot{position:static;background:none;padding:0}"
  
  +"#apd .apw{color:var(--danger);font-size:var(--fs-s)}";
  document.head.appendChild(s)}

function build(){
  if(built)return;built=true;css();
  var d=document.createElement("dialog");d.id="apd";
  d.innerHTML='<div class="form"><div class="dh"><h2>Lịch hẹn xem</h2><button type="button" class="xc" id="apx" aria-label="Đóng"></button></div>'
  +'<div class="chips" id="apch" role="group" aria-label="Lọc lịch hẹn"></div>'
  +'<div class="apb"><button type="button" class="btn p" id="apadd">+ Thêm lịch</button><button type="button" class="btn" id="apics">Xuất .ics</button></div>'
  +'<div id="apfm"></div><p class="pm" id="apmsg" role="status" hidden></p><div id="aplist"></div></div>';
  document.body.appendChild(d);
  $("apx").onclick=close;
  d.addEventListener("cancel",function(e){if(ed){e.preventDefault();closeFm()}});   /* Esc / nút Back: đang mở form thì đóng form trước, chưa đóng hộp thoại */
  $("apadd").onclick=function(){openFm(null)};
  $("apics").onclick=exportIcs;
  $("apch").onclick=function(e){var b=e.target.closest("[data-m]");if(b){mode=b.dataset.m;draw()}};
  $("apfm").onclick=fmClick;
  $("aplist").onclick=listClick}

function msg(t){var m=$("apmsg");if(!m)return;m.textContent=t;m.hidden=!t;clearTimeout(msg._t);if(t)msg._t=setTimeout(function(){m.hidden=true},3500)}

var ICN={tel:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  pin:'<path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  cal:'<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
  check:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12l3 3 5-6"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  x:'<path d="M6 6l12 12M18 6L6 18"/>',
  undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'};
function ab(cls,ic,label,attrs,tag){tag=tag||"a";return '<'+tag+(tag==="button"?' type="button"':'')+' class="ab '+cls+'" '+attrs+' aria-label="'+label+'" title="'+label+'"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">'+ICN[ic]+'</svg><span>'+label+'</span></'+tag+'>'}
function draw(){
  if(!built)return;
  var t=today(),A=all(),w=N.canW();
  var M=[["up","Sắp tới"],["today","Hôm nay"],["late","Quá hạn"],["done","Đã xem"]];
  if(!M.some(function(m){return m[0]===mode}))mode="up";
  $("apch").innerHTML=M.map(function(m){var c=A.filter(function(x){return inMode(x,m[0],t)}).length;
    return '<button type="button" class="chip" data-m="'+m[0]+'" aria-pressed="'+(mode===m[0])+'">'+m[1]+' '+c+'</button>'}).join("");
  $("apadd").hidden=!w;
  var L=A.filter(function(x){return inMode(x,mode,t)});
  if(mode==="done")L=L.slice().reverse();
  $("apics").hidden=!L.some(function(x){return x.a.s==="w"});
  if(!L.length){$("aplist").innerHTML='<div class="empty"><p>'+(mode==="late"?"Không có lịch nào quá hạn.":"Chưa có lịch hẹn nào ở mục này.")+'</p></div>';return}
  var h="",last="";
  L.forEach(function(x){var a=x.a,it=x.it;
    if(a.d!==last){last=a.d;h+='<div class="apg">'+esc(dayLabel(a.d,t))+'</div>'}
    var late=a.s==="w"&&a.d<t,ph=phoneOf(it),who=[it.sn||it.on,it.sn?it.sp:it.ph].filter(Boolean).join(" · ");
    h+='<div class="apr s-'+a.s+(late?" late":"")+'" data-id="'+esc(it.id)+'" data-a="'+esc(a.i)+'">'
    +'<div class="apt">'+(a.h?esc(a.h):"--:--")+'</div><div><button type="button" class="apn" data-o="1">'+esc(it.n)+'</button>'
    +'<span class="pm">'+esc(N.addrOf(it)||"Chưa có địa chỉ")+'</span>'
    +(who||a.n?'<span class="pm">'+esc([who,a.n].filter(Boolean).join(" · "))+'</span>':'')
    +(a.s!=="w"?'<span class="pill">'+SN[a.s]+'</span>':'')+'</div><div class="apk">'
    +(ph?ab("tel","tel","Gọi",'href="tel:'+esc(ph)+'"'):'')
    +ab("","pin","Bản đồ",'href="'+esc(mapOf(it))+'" target="_blank" rel="noopener"')
    +(a.s==="w"?ab("","cal","Thêm lịch",'href="'+esc(gcalOf(x))+'" target="_blank" rel="noopener"'):'')
    +(w&&a.s==="w"?ab("ck","check","Đã xem",'data-k="done"',"button")+ab("ed","edit","Dời",'data-k="edit"',"button")+ab("dn","x","Hủy",'data-k="cancel"',"button"):'')
    +(w&&a.s!=="w"?ab("","undo","Đặt lại chờ",'data-k="redo"',"button")+ab("dn","trash","Xóa",'data-k="del"',"button"):'')
    +'</div></div>'});
  $("aplist").innerHTML=h}

function save(it,arr,st,back){
  var o=Object.assign({},it,{ap:arr}),nx=arr.filter(function(a){return a.s==="w"}).sort(function(a,b){return(a.d+(a.h||"99"))<(b.d+(b.h||"99"))?-1:1})[0];
  o.vd=nx?nx.d:"";
  if(back)o.st=back;
  if(st&&(o.st==="new"||(st==="seen"&&o.st==="contact")))o.st=st;
  if(st==="contact"&&!o.lh)o.lh=today();
  var p=N.persist(o);draw();
  if(p&&p.catch)p.catch(function(e){if(N.fail)N.fail(e);draw()})}

function listClick(e){
  var r=e.target.closest(".apr");if(!r)return;
  var it=N.findItem(r.dataset.id);if(!it)return;
  var aid=r.dataset.a,arr=getAp(it),a=arr.filter(function(z){return z.i===aid})[0];if(!a)return;
  if(e.target.closest("[data-o]")){close();N.openDv(it.id);return}
  var b=e.target.closest("[data-k]");if(!b||!N.canW())return;
  var k=b.dataset.k;
  if(k==="edit"){openFm({it:it,a:a});return}
  if(k==="done"){var prev=it.st;a.s="d";if(prev==="new"||prev==="contact")a.ps=prev;else delete a.ps;save(it,arr,"seen");return}
  if(k==="cancel"){a.s="c";save(it,arr);return}
  if(k==="redo"){var back=null;   /* khôi phục trạng thái cũ của căn nếu trạng thái vẫn là "đã xem" do chính lần này đặt và không còn lịch đã xem nào khác */
    if(a.s==="d"&&a.ps&&it.st==="seen"&&!arr.some(function(z){return z!==a&&z.s==="d"}))back=a.ps;
    delete a.ps;a.s="w";save(it,arr,null,back);return}
  if(k==="del"){if(!confirm("Xóa lịch hẹn này?"))return;save(it,arr.filter(function(z){return z.i!==aid}));return}}

function closeFm(){var f=$("apfm");if(f)f.innerHTML="";ed=null}
function openFm(x){
  ed=x||{it:null,a:null};
  var its=N.items().filter(function(i){return i.st!=="out"||(ed.it&&ed.it.id===i.id)}).sort(function(a,b){return String(a.n).localeCompare(String(b.n),"vi")});
  var a=ed.a||{d:today(),h:"",n:""};
  $("apfm").innerHTML='<div class="apf"><div><label for="apit">Căn</label><select id="apit">'+(ed.it?"":'<option value="">Chọn căn…</option>')
  +its.map(function(i){return '<option value="'+esc(i.id)+'"'+(ed.it&&ed.it.id===i.id?" selected":"")+'>'+esc(i.n)+'</option>'}).join("")+'</select></div>'
  +'<div class="g2"><div><label for="apdt">Ngày</label><input id="apdt" type="date" value="'+esc(a.d)+'"></div><div><label for="aphr">Giờ</label><input id="aphr" type="time" value="'+esc(a.h||"")+'"></div></div>'
  +'<div><label for="apnt">Ghi chú</label><input id="apnt" placeholder="Người dẫn, tầng, cổng…" value="'+esc(a.n||"")+'" autocomplete="off" data-lpignore="true" data-1p-ignore></div>'
  +'<div class="apw" id="apwn" role="alert" hidden></div><div class="foot">'+(ed.a?'<button type="button" class="btn d" data-f="del">Xóa</button><span class="grow"></span>':'')+'<button type="button" class="btn" data-f="no">Hủy</button><button type="button" class="btn p" data-f="ok">Lưu lịch</button></div></div>'}

function fmClick(e){
  var b=e.target.closest("[data-f]");if(!b)return;
  if(b.dataset.f==="no"){closeFm();return}
  if(b.dataset.f==="del"){if(!ed||!ed.a||!ed.it||!confirm("Xóa lịch hẹn này?"))return;var o=getAp(ed.it).filter(function(z){return z.i!==ed.a.i}),dit=ed.it;closeFm();save(dit,o);return}
  var id=$("apit").value,d=$("apdt").value,h=$("aphr").value,n=$("apnt").value.trim();
  if(!id||!d){var w=$("apwn");w.textContent="Chọn căn và ngày.";w.hidden=false;return}
  var it=N.findItem(id);if(!it)return;
  var clash=h&&all().filter(function(x){return x.a.s==="w"&&x.a.d===d&&x.a.h===h&&!(ed.a&&x.a.i===ed.a.i)});
  if(clash&&clash.length&&!confirm("Đã có lịch lúc "+h+" ngày "+dmy(d)+" ("+clash[0].it.n+"). Vẫn lưu?"))return;
  var arr=getAp(it);
  if(ed.a&&ed.it&&ed.it.id===id){arr.forEach(function(z){if(z.i===ed.a.i){z.d=d;z.h=h;z.n=n;z.s="w"}})}
  else{if(ed.a&&ed.it){var o=getAp(ed.it).filter(function(z){return z.i!==ed.a.i});save(ed.it,o)}
    arr.push({i:newId(),d:d,h:h,s:"w",n:n})}
  closeFm();save(it,arr,"contact")}

function icsEsc(s){return String(s||"").replace(/[\\;,]/g,"\\$&").replace(/\n/g,"\\n")}
function gcalOf(x){var a=x.a,it=x.it,t=function(d,h){return d.replace(/-/g,"")+(h?"T"+h.replace(":","")+"00":"")},e=new Date(a.d+"T"+(a.h||"00:00")+":00"),e1=new Date(e.getTime()+(a.h?36e5:864e5));
  var en=a.h?t(ymd(e1),pad(e1.getHours())+":"+pad(e1.getMinutes())):t(ymd(e1));
  return "https://calendar.google.com/calendar/render?action=TEMPLATE&text="+encodeURIComponent("Xem nhà: "+it.n)+"&dates="+t(a.d,a.h)+"/"+en
    +"&location="+encodeURIComponent(N.addrOf(it)||"")+"&details="+encodeURIComponent([a.n,phoneOf(it)].filter(Boolean).join(" · "))}
function icsFold(l){var o=[];while(l.length>73){o.push(l.slice(0,73));l=" "+l.slice(73)}o.push(l);return o.join("\r\n")}
function b64(txt){var b=new TextEncoder().encode(txt),r="";for(var k=0;k<b.length;k+=8192)r+=String.fromCharCode.apply(null,b.subarray(k,k+8192));return btoa(r)}
function dl(f,txt){
  var a=document.createElement("a");a.href=URL.createObjectURL(f);a.download=f.name;a.style.display="none";document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},4000);
  msg("Đã thử tải file .ics. Nếu máy không mở ra, bấm nút Thêm lịch ở từng lịch hẹn")}
function exportIcs(){
  var t=today(),L=all().filter(function(x){return inMode(x,mode,t)&&x.a.s==="w"});
  if(!L.length){msg("Không có lịch chờ nào để xuất");return}
  var z=function(d,h){return d.replace(/-/g,"")+(h?"T"+h.replace(":","")+"00":"")},u=[],st=new Date().toISOString().replace(/[-:]/g,"").slice(0,15)+"Z";
  L.forEach(function(x){var a=x.a,it=x.it,e=new Date(a.d+"T"+(a.h||"00:00")+":00"),e1=new Date(e.getTime()+36e5);
    var en=a.h?z(ymd(e1),pad(e1.getHours())+":"+pad(e1.getMinutes())):z(ymd(new Date(e.getTime()+864e5)));
    u.push("BEGIN:VEVENT","UID:"+a.i+"@tim-nha-thue","DTSTAMP:"+st,
      a.h?"DTSTART:"+z(a.d,a.h):"DTSTART;VALUE=DATE:"+z(a.d),a.h?"DTEND:"+en:"DTEND;VALUE=DATE:"+en,
      icsFold("SUMMARY:"+icsEsc("Xem nhà: "+it.n)),icsFold("LOCATION:"+icsEsc(N.addrOf(it))),icsFold("DESCRIPTION:"+icsEsc([a.n,phoneOf(it)].filter(Boolean).join(" · "))),
      "BEGIN:VALARM","TRIGGER:-PT60M","ACTION:DISPLAY","DESCRIPTION:Sắp đi xem nhà","END:VALARM","END:VEVENT")});
  var txt="BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Tim nha thue//AP//VI\r\nCALSCALE:GREGORIAN\r\n"+u.join("\r\n")+"\r\nEND:VCALENDAR\r\n";
  msg("Đang tạo file lịch…");
  var f;try{f=new File([txt],"lich-xem-nha.ics",{type:"text/calendar"})}catch(er){msg("Máy không tạo được file .ics");return}
  /* 1) App Android (Capacitor): ghi file vào bộ nhớ đệm rồi mở bảng chia sẻ gốc (WebView không tải được blob) */
  var P=window.Capacitor&&window.Capacitor.Plugins,FS=P&&P.Filesystem,SH=P&&P.Share;
  if(FS&&SH){
    FS.writeFile({path:"lich-xem-nha.ics",data:b64(txt),directory:"CACHE"}).then(function(r){return FS.getUri({path:"lich-xem-nha.ics",directory:"CACHE"}).then(function(g){return SH.share({title:"Lịch xem nhà",url:(g&&g.uri)||r.uri,dialogTitle:"Thêm vào lịch"})})})
      .then(function(){msg("")},function(er){if(er&&/cancel/i.test(er.message||""))return;web()});return}
  web();
  /* 2) Trình duyệt / PWA: bảng chia sẻ có file, lỗi (không phải tự hủy) thì tải file */
  function web(){
    if(navigator.canShare&&navigator.share){var ok=false;try{ok=navigator.canShare({files:[f]})}catch(er){}
      if(ok){navigator.share({files:[f],title:"Lịch xem nhà"}).then(function(){msg("")},function(er){if(er&&er.name==="AbortError"){msg("");return}dl(f,txt)});return}}
    dl(f,txt)}}

function open(){build();closeFm();draw();if(!$("apd").open)$("apd").showModal()}
function close(){var d=$("apd");if(d&&d.open)d.close()}
function sync(){if(built&&$("apd").open&&!ed)draw()}

/* ---------- Kiểm / sửa dữ liệu lịch hẹn — dùng bởi dbg.js: Ap.audit() / Ap.repair() ---------- */
function scan(it){
  var raw=arrOf(it),r={n:0,fix:false,lost:0,out:null,vd:null};
  if(raw===null){r.lost=1;return r}                      /* hỏng không đọc được: chỉ báo, không tự xóa */
  if(!raw.length)return r;
  var seen={},out=[];
  raw.forEach(function(a){
    if(!a||typeof a!=="object"){r.lost++;r.fix=true;return}  /* phần tử rác: bỏ */
    var b={i:String(a.i||""),d:a.d,h:typeof a.h==="string"?a.h.trim():"",s:a.s,n:typeof a.n==="string"?a.n:(a.n==null?"":String(a.n))};
    if(a.ps)b.ps=a.ps;
    if(!okD(b.d)){r.lost++;out.push(b);return}            /* ngày hỏng: giữ nguyên để người dùng sửa tay */
    var m=/^(\d{1,2}):(\d{2})$/.exec(b.h);if(m)b.h=pad(+m[1])+":"+m[2];
    if(!okH(b.h))b.h="";
    if(!/^[wdpc]$/.test(b.s))b.s="w";
    while(!b.i||seen[b.i])b.i=newId();
    seen[b.i]=1;out.push(b);r.n++;
    if(["i","d","h","s","n"].some(function(k){return a[k]!==b[k]}))r.fix=true});
  if(it.st==="out")out.forEach(function(a){if(a.s==="w"){a.s="c";r.fix=true}});   /* căn Loại: lịch còn chờ chuyển sang Hủy */
  var nx=out.filter(function(a){return a.s==="w"&&okD(a.d)}).sort(function(a,b){return(a.d+(a.h||"99"))<(b.d+(b.h||"99"))?-1:1})[0];
  if(nx&&nx.d!==it.vd)r.vd=nx.d;
  if(r.fix||r.vd)r.out=out;
  return r}
function audit(){
  var o={items:0,n:0,up:0,late:0,fix:0,lost:0,vd:0,outW:0,names:[]},t=today();
  N.items().forEach(function(it){
    var r=scan(it);if(!(arrOf(it)||[]).length&&r.lost===0)return;
    o.items++;o.n+=r.n;if(r.fix)o.fix++;if(r.vd)o.vd++;if(r.lost){o.lost++;o.names.push(it.n||it.id)}
    (arrOf(it)||[]).forEach(function(a){if(a&&a.s==="w"&&okD(a.d)){if(a.d>=t)o.up++;else o.late++;if(it.st==="out")o.outW++}})});
  return o}
function repair(){
  if(!N.canW())return Promise.resolve({ok:false,msg:"Máy chỉ xem, không sửa được lịch hẹn"});
  var jobs=[],lost=[];
  N.items().forEach(function(it){var r=scan(it);if(r.lost)lost.push(it.n||it.id);
    if(r.out)jobs.push(Object.assign({},it,{ap:r.out},r.vd?{vd:r.vd}:{}))});
  var tail=lost.length?"; còn "+lost.length+" căn có lịch lỗi ngày/định dạng cần sửa tay ("+lost.slice(0,3).join(", ")+")":"";
  if(!jobs.length)return Promise.resolve({ok:!lost.length,msg:lost.length?"Không tự sửa được"+tail:"Lịch hẹn không có gì cần sửa"});
  return jobs.reduce(function(p,o){return p.then(function(){return N.persist(o)})},Promise.resolve())
    .then(function(){draw();return{ok:true,msg:"Đã chuẩn hóa lịch hẹn của "+jobs.length+" căn"+tail}},function(e){return{ok:false,msg:"Không lưu được lịch hẹn: "+(e&&e.message||e)}})}
/* Gọi từ persist() của index.html trước mỗi lần lưu căn: căn chuyển sang "Loại" thì mọi lịch còn chờ tự chuyển sang Hủy */
/* ---------- Thêm nhanh một lịch hẹn từ nút trên thẻ căn / chi tiết / Tổng hợp (nút data-apq do index.html dựng) ---------- */
var qid=null;
function qcss(){
  if($("apcssq"))return;var s=document.createElement("style");s.id="apcssq";
  s.textContent="#apq .foot{position:static;padding-top:0}#apq .apw{color:var(--danger);font-size:var(--fs-s)}#apq .apqn{margin:0;font-weight:700;overflow-wrap:anywhere}";
  document.head.appendChild(s)}
function qbuild(){
  if($("apq"))return;qcss();
  var d=document.createElement("dialog");d.id="apq";
  d.innerHTML='<div class="form"><div class="dh"><h2 id="apqtt">Thêm vào lịch xem</h2><button type="button" class="xc" id="apqx" aria-label="Đóng"></button></div>'
  +'<p class="apqn" id="apqn"></p>'
  +'<div id="apqsw" hidden><label for="apqs">Lịch</label><select id="apqs"></select></div>'
  +'<div class="g2"><div><label for="apqd">Ngày</label><input id="apqd" type="date"></div><div><label for="apqh">Giờ</label><input id="apqh" type="time"></div></div>'
  +'<div><label for="apqt">Ghi chú</label><input id="apqt" placeholder="Người dẫn, tầng, cổng…" autocomplete="off" data-lpignore="true" data-1p-ignore></div>'
  +'<div class="apw" id="apqw" role="alert" hidden></div>'
  +'<div class="foot"><button type="button" class="btn d" id="apqdl" hidden>Xóa</button><span class="grow"></span><button type="button" class="btn" id="apqno">Hủy</button><button type="button" class="btn p" id="apqok">Lưu lịch</button></div></div>';
  document.body.appendChild(d);
  $("apqx").onclick=$("apqno").onclick=function(){d.close()};
  $("apqok").onclick=qsave;$("apqdl").onclick=qdel;$("apqs").onchange=function(){qfill($("apqs").value)}}
var qex=[];
function qlbl(a){return dmy(a.d)+(a.h?" "+a.h:"")+(a.n?" · "+a.n:"")}
function qfill(aid){   /* aid = mã lịch cũ cần sửa; rỗng = lịch mới */
  var a=qex.filter(function(z){return z.i===aid})[0];
  $("apqd").value=a?a.d:today();$("apqh").value=a?(a.h||""):"";$("apqt").value=a?(a.n||""):"";$("apqw").hidden=true;
  $("apqtt").textContent=a?"Sửa lịch xem":"Thêm vào lịch xem";$("apqdl").hidden=!a}
function qdel(){
  var it=N.findItem(qid),aid=$("apqs").value;if(!it||!aid||!confirm("Xóa lịch hẹn này?"))return;
  var arr=getAp(it).filter(function(z){return z.i!==aid});$("apq").close();save(it,arr)}
function quick(id){
  if(!N||!N.canW())return;
  var it=N.findItem(id);if(!it)return;
  build();qbuild();qid=id;
  qex=getAp(it).filter(function(a){return a.s==="w"&&okD(a.d)}).sort(function(x,y){return key({a:x})<key({a:y})?-1:1});
  var t=today(),first=qex.filter(function(a){return a.d>=t})[0]||qex[0];
  $("apqn").textContent=it.n||"";
  $("apqs").innerHTML=qex.map(function(a){return '<option value="'+esc(a.i)+'">'+esc(qlbl(a))+'</option>'}).join("")+'<option value="">+ Thêm lịch mới</option>';
  $("apqsw").hidden=!qex.length;
  $("apqs").value=first?first.i:"";
  qfill(first?first.i:"");
  var d=$("apq");if(!d.open)d.showModal()}
function qsave(){
  var it=N.findItem(qid),d=$("apqd").value,h=$("apqh").value,n=$("apqt").value.trim(),w=$("apqw");
  if(!it){$("apq").close();return}
  if(!okD(d)){w.textContent="Chọn ngày hẹn xem.";w.hidden=false;return}
  var aid=$("apqs").value;
  var clash=h&&all().filter(function(x){return x.a.s==="w"&&x.a.d===d&&x.a.h===h&&x.a.i!==aid});
  if(clash&&clash.length&&!confirm("Đã có lịch lúc "+h+" ngày "+dmy(d)+" ("+clash[0].it.n+"). Vẫn lưu?"))return;
  var arr=getAp(it);
  if(aid&&arr.some(function(z){return z.i===aid}))arr.forEach(function(z){if(z.i===aid){z.d=d;z.h=h;z.n=n;z.s="w"}});
  else arr.push({i:newId(),d:d,h:h,s:"w",n:n});
  $("apq").close();save(it,arr,"contact")}
function onQuick(e){
  var b=e.target&&e.target.closest&&e.target.closest("[data-apq]");if(!b)return;
  e.preventDefault();e.stopPropagation();quick(b.dataset.apq)}

function guard(o){
  if(!o||o.st!=="out")return o;
  var raw=arrOf(o);
  if(!raw||!raw.some(function(a){return a&&a.s==="w"}))return o;
  return Object.assign({},o,{ap:raw.map(function(a){return a&&a.s==="w"?Object.assign({},a,{s:"c"}):a})})}
/* Form sửa căn: đổi "Ngày hẹn xem" của căn đã có lịch thì dời lịch chờ gần nhất (hoặc thêm lịch mới) để hai nơi không lệch nhau */
function fromVd(old,o){
  if(!old||!o||!o.vd||old.vd===o.vd||!(arrOf(old)||[]).length)return o;
  var arr=getAp(old),w=arr.filter(function(a){return a.s==="w"&&okD(a.d)}).sort(function(a,b){return(a.d+(a.h||"99"))<(b.d+(b.h||"99"))?-1:1})[0];
  if(w)w.d=o.vd;else arr.push({i:newId(),d:o.vd,h:"",s:"w",n:""});
  o.ap=arr;return o}

/* ---------- Khởi tạo: dựng nút nhỏ ngay dưới hàng chip lọc tình trạng ở tab Danh sách, kiểm tra lệch phiên bản cầu nối ---------- */
function skew(v){
  var m="ap.js (cầu nối v"+KV+") không khớp index.html (v"+v+"). Hãy đóng hẳn rồi mở lại app để cập nhật.";
  try{console.error(m);var d=document.createElement("div");d.textContent=m;d.style.cssText="position:fixed;left:0;right:0;top:0;z-index:99999;padding:10px 14px;background:#b3261e;color:#fff;font:14px/1.4 sans-serif";(document.body||document.documentElement).appendChild(d);setTimeout(function(){d.remove()},8000)}catch(e){}}
function mkBtn(){
  if(!$("apcss0")){var s=document.createElement("style");s.id="apcss0";
    s.textContent="#apb{position:relative;isolation:isolate;display:inline-flex;align-items:center;gap:6px;flex:none;border:0;box-shadow:none;background-color:transparent;color:var(--g2);border-radius:999px;padding:3px 14px;min-height:30px;font:inherit;font-size:var(--fs-sm,13px);line-height:1.4;font-weight:700;white-space:nowrap;cursor:pointer;transition:transform .1s ease}#apb .ic{width:15px;height:15px;stroke:url(#apg)}@supports ((-webkit-background-clip:text) or (background-clip:text)){#apb span{background-image:linear-gradient(90deg,var(--g1),var(--g2),var(--g3));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent}}#apb::before{content:'';position:absolute;inset:0;border-radius:inherit;padding:1.5px;background:linear-gradient(90deg,var(--g1),var(--g2),var(--g3));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none}#apb::after{content:'';position:absolute;inset:0;border-radius:inherit;background:linear-gradient(90deg,var(--g1),var(--g2),var(--g3));filter:blur(9px);opacity:.2;z-index:-1;pointer-events:none}#apb:active{transform:scale(.96)}#apb:active::after{opacity:.34}#aprow{display:flex;align-items:center;gap:8px;margin:0 0 var(--sp-2)}#aprow #lcnt{margin:0;flex:1;min-width:0}#aprow #apb{margin-left:auto}";
    document.head.appendChild(s)}
  var b=$("apb");
  if(!b){b=document.createElement("button");b.type="button";b.id="apb"}
  if(!b.querySelector("svg"))b.innerHTML='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="apg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" style="stop-color:var(--g1)"/><stop offset=".5" style="stop-color:var(--g2)"/><stop offset="1" style="stop-color:var(--g3)"/></linearGradient></defs><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg><span>Lịch xem</span>'
  b.className="";
  if(!b.parentNode){
    var chips=$("chips"),tools=document.querySelector(".tools");
    if(chips&&chips.parentNode){var row=$("aprow");
      if(!row){row=document.createElement("div");row.id="aprow";chips.parentNode.insertBefore(row,chips.nextSibling)}
      var lc=$("lcnt");if(lc&&lc.parentNode!==row)row.appendChild(lc);
      row.appendChild(b)}
    else if(tools)tools.insertBefore(b,tools.children[1]||null);
    else document.body.appendChild(b)}
  b.onclick=open;
  b.dataset.ready="1"}
function init(nt){
  if(nt)N=nt;
  if(inited)return;
  var nv=N||window.NP;
  if(!nv)return;
  if(nv.v!==KV){skew(nv.v);return}
  N=nv;inited=true;mkBtn();document.addEventListener("click",onQuick,true)}

/* Dọn "ngày hẹn xem" dư: căn đã có lịch hẹn nhưng không còn lịch chờ nào mà vẫn giữ ngày cũ thì xóa ngày đó (mỗi căn chỉ thử một lần mỗi phiên) */
var cleaned={};
function clean(){
  if(!inited||!N||!N.canW())return;
  N.items().forEach(function(it){
    if(!it||!it.vd||cleaned[it.id]||!(arrOf(it)||[]).length)return;
    if(has(it))return;
    cleaned[it.id]=1;var p=N.persist(Object.assign({},it,{vd:""}));if(p&&p.catch)p.catch(function(){})})}
function has(it){try{return getAp(it).some(function(a){return a.s==="w"&&okD(a.d)})}catch(e){return false}}
window.Ap={v:KV,clean:clean,has:has,quick:quick,init:init,open:open,close:close,sync:sync,audit:audit,repair:repair,fromVd:fromVd,guard:guard};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){init()});
else init();
})();
