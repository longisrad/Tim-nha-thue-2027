/* bk.js: sao lưu / khôi phục dữ liệu (tách khỏi index.html).
   Sao lưu: lên Drive (server, giữ 30 bản) hoặc tải file về máy (APK: chia sẻ qua Share).
   Khôi phục: chọn bản → xem trước số căn thêm/khác → tự sao lưu bản hiện tại → ghi từng đợt nhỏ, không xóa gì.
   index.html chỉ giữ hộp thoại #bd (HTML), nút #bk và cầu nối window.NB.
   Nạp theo thứ tự nào cũng được: index.html gọi Bk.init(NB) nếu bk.js nạp trước, bk.js tự gọi nếu NB có trước. */
(function(){
var inst=null,KV=1;   // KV: phiên bản cầu nối NB mà bk.js này cần
function skew(n,v){var m=n+" (cầu nối v"+KV+") không khớp index.html (v"+v+"). Hãy đóng hẳn rồi mở lại app để cập nhật.";try{console.error(m);var d=document.createElement("div");d.textContent=m;d.style.cssText="position:fixed;left:0;right:0;top:0;z-index:99999;padding:calc(10px + env(safe-area-inset-top,0px)) 14px 10px;background:rgba(179,38,30,.92);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#fff;font:14px/1.4 sans-serif;border-radius:0 0 16px 16px;box-shadow:0 8px 24px rgba(0,0,0,.3)";(document.body||document.documentElement).appendChild(d)}catch(e){}}
function init(nb){
  if(inst||!nb)return;
  if(nb.v!==KV){skew("bk.js",nb.v);return}
  var N=nb,$=nb.$,IDBM=nb.IDBM,apiGet=nb.apiGet,apiPost=nb.apiPost,apiUrl=nb.apiUrl,capP=nb.capP,hs=nb.hs,netMsg=nb.netMsg,nrm=nb.nrm,refresh=nb.refresh;
  var api={};
  /* ===== Sao lưu / khôi phục =====
     Sao lưu: lên Drive (server, giữ 30 bản) hoặc tải file. Khôi phục: chọn bản → xem trước số căn thêm/khác → tự sao lưu bản hiện tại → ghi từng đợt nhỏ, không xóa gì. */
  var bkItems=null,bkMeta="",bkBusy=false;
  function stab(v){if(Array.isArray(v))return"["+v.map(stab).join(",")+"]";if(v&&typeof v==="object")return"{"+Object.keys(v).sort().map(function(k){return JSON.stringify(k)+":"+stab(v[k])}).join(",")+"}";return JSON.stringify(v===undefined?null:v)}
  /* So sánh căn trong app (bản nhẹ) với căn trong bản sao lưu (đầy đủ): bỏ trường rỗng, checklist so bằng mã h */
  function cmpKey(x){var o={};Object.keys(x).forEach(function(k){var v=x[k];
    if(k==="ck"){if(v&&typeof v==="object")o.ck=v.h||hs(JSON.stringify(v))}
    else if(!(v==null||v===""||(k==="t"&&!v)||(typeof v==="number"&&isNaN(v))||(Array.isArray(v)&&!v.length)))o[k]=v});return stab(o)}
  function bmsg(t,bad){var e=$("bm");e.textContent=t||"";e.className="pm"+(bad?" bad":"")}
  function bfmt(iso){var d=new Date(iso);return isNaN(d)?"":d.toLocaleString("vi-VN",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})}
  function bmode(){var r=document.querySelector('input[name="bmode"]:checked');return r?r.value:"missing"}
  function parseBk(text){
    var d=JSON.parse(text),a=Array.isArray(d)?d:(d&&Array.isArray(d.items)?d.items:null);
    if(!a)throw new Error("không phải file sao lưu");
    a=nrm(a.filter(function(x){return x&&x.n}));
    if(!a.length)throw new Error("không có căn nào trong bản sao lưu");
    a.forEach(function(x,k){if(!x.id)x.id="h"+Date.now().toString(36)+k});
    return a}
  /* Điền giá trị mặc định khi ghi (mã dán kiểu cũ có thể thiếu); không dùng khi so sánh để căn giống hệt không bị tính là khác */
  function bFill(x){var y=Object.assign({},x);if(!y.t)y.t=Date.now();if(!Array.isArray(y.im))y.im=[];return y}
  function bTodo(){
    var cur={},mode=bmode(),add=[],ov=[],same=0;
    N.items.forEach(function(x){cur[x.id]=x});
    (bkItems||[]).forEach(function(x){var c=cur[x.id];if(!c)add.push(x);else if(cmpKey(c)===cmpKey(x))same++;else ov.push(x)});
    return{add:add,ov:ov,same:same,run:mode==="all"?add.concat(ov):add}}
  function bPlan(){
    var el=$("bplan"),btn=$("bim");
    if(!bkItems){el.textContent="";btn.disabled=true;return}
    var t=bTodo();
    el.textContent=bkMeta+bkItems.length+" căn: "+t.add.length+" căn chưa có, "+t.ov.length+" căn đã có nhưng khác, "+t.same+" căn giống hệt."+(bmode()==="missing"&&t.ov.length?" Các căn khác nhau sẽ được giữ nguyên.":"");
    btn.disabled=!N.canW||bkBusy||!t.run.length}
  var BKL={"thu-cong":"thủ công","tu-dong":"tự động","truoc-khoi-phuc":"trước khi khôi phục"};
  function bLoad(){
    var sel=$("bsel"),keep=sel.value;sel.innerHTML='<option value="">Chọn bản sao lưu trên Drive…</option>';
    if(!N.canW||!apiUrl())return;
    apiPost("backups",{},20000).then(function(d){
      (d.list||[]).forEach(function(b){var o=document.createElement("option");o.value=b.id;o.textContent=bfmt(b.at)+" · "+b.count+" căn"+(b.label?" · "+(BKL[b.label]||b.label):"");sel.appendChild(o)});
      if(keep)sel.value=keep;
      if(!(d.list||[]).length)bmsg("Chưa có bản sao lưu nào trên Drive. Bấm “Sao lưu lên Drive” để tạo.")
    },function(e){bmsg("Không đọc được danh sách sao lưu: "+e.message,1)})}
  $("bk").onclick=function(){
    bkItems=null;bkMeta="";$("bsel").value="";$("bt").value="";$("bplan").textContent="";$("bim").disabled=true;bmsg("");
    if(!$("bd").open)$("bd").showModal();
    refresh(true);bLoad()};
  $("bcl").onclick=function(){$("bd").close()};
  $("bnow").onclick=function(){
    if(bkBusy)return;bkBusy=true;bmsg("Đang sao lưu lên Drive…");
    apiPost("backup",{label:"thu-cong"},60000).then(function(d){bmsg("Đã sao lưu "+d.backup.count+" căn: "+d.backup.name);bLoad()},function(e){bmsg("Chưa sao lưu được: "+e.message,1)}).then(function(){bkBusy=false;bPlan()})};
  /* App Android: WebView không tải được link blob, nên ghi file vào bộ nhớ tạm rồi mở hộp chia sẻ để người dùng chọn nơi lưu (Drive, Tệp...) */
  function capSave(name,txt,n){
    return capP("Filesystem").writeFile({path:name,data:txt,directory:"CACHE",encoding:"utf8"}).then(function(r){
      return capP("Share").share({title:"Sao lưu nhà thuê",text:name,url:r.uri,dialogTitle:"Lưu bản sao lưu"})
    }).then(function(){bmsg("Đã tạo "+name+" ("+n+" căn). Chọn nơi lưu trong hộp chia sẻ.")},function(e){
      if(e&&/cancel/i.test(e.message||""))bmsg("");else bmsg("Chưa lưu được: "+(e&&e.message?e.message:e),1)})}
  $("bdl").onclick=function(){
    bmsg("Đang chuẩn bị file…");
    apiGet("&action=export",45000).then(function(d){
      if(!d.ok)throw new Error(d.error||"Lỗi máy chủ");
      var arr=d.items||[];
      if(!arr.length){bmsg("Chưa có dữ liệu để sao lưu.",1);return}
      var at=new Date(),pd=function(n){return(n<10?"0":"")+n},
          name="nha-thue_"+at.getFullYear()+"-"+pd(at.getMonth()+1)+"-"+pd(at.getDate())+"_"+pd(at.getHours())+"-"+pd(at.getMinutes())+".json",
          txt=JSON.stringify({app:"nha-thue",v:2,at:at.toISOString(),count:arr.length,items:arr}),
          blob=new Blob([txt],{type:"application/json"}),
          a=document.createElement("a");
      if(capP("Filesystem")&&capP("Share"))return capSave(name,txt,arr.length);
      a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
      setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},60000);
      bmsg("Đã tải "+name+" ("+arr.length+" căn).")
    }).catch(function(e){bmsg("Chưa tải được: "+netMsg(e),1)})};
  $("bsel").onchange=function(){
    var id=this.value;bkItems=null;bPlan();if(!id)return;
    bmsg("Đang đọc bản sao lưu…");
    apiPost("backupGet",{id:id},60000).then(function(d){
      bkItems=parseBk(JSON.stringify(d.items));bkMeta="Bản "+bfmt(d.at)+": ";bmsg("");bPlan()
    },function(e){bkItems=null;bPlan();bmsg("Không đọc được bản sao lưu: "+e.message,1)})};
  $("bpick").onclick=function(){$("bfile").click()};
  $("bfile").onchange=function(){
    var f=this.files&&this.files[0];this.value="";if(!f)return;
    $("bsel").value="";bkItems=null;bPlan();bmsg("Đang đọc file…");
    var r=new FileReader();
    r.onload=function(){try{bkItems=parseBk(String(r.result));bkMeta="File "+f.name+": ";bmsg("");bPlan()}catch(e){bkItems=null;bPlan();bmsg("File không hợp lệ: "+e.message,1)}};
    r.onerror=function(){bmsg("Không đọc được file.",1)};
    r.readAsText(f)};
  $("bpar").onclick=function(){
    $("bsel").value="";
    try{bkItems=parseBk($("bt").value);bkMeta="Mã dán vào: ";bmsg("");bPlan()}catch(e){bkItems=null;bPlan();bmsg("Mã không hợp lệ.",1)}};
  Array.prototype.forEach.call(document.querySelectorAll('input[name="bmode"]'),function(r){r.onchange=bPlan});
  function bSend(part,mode,left){
    return apiPost("restoreItems",{items:part,mode:mode},60000).catch(function(e){
      if(left<=0)throw e;
      return new Promise(function(z){setTimeout(z,1500)}).then(function(){return bSend(part,mode,left-1)})})}
  $("bim").onclick=function(){
    if(!bkItems||bkBusy||!N.canW)return;
    var mode=bmode(),t=bTodo(),run=t.run;
    if(!run.length)return;
    var nOv=mode==="all"?t.ov.length:0;
    if(!confirm("Khôi phục "+run.length+" căn ("+t.add.length+" thêm mới"+(nOv?", "+nOv+" ghi đè":"")+")?\nHệ thống sẽ tự sao lưu dữ liệu hiện tại lên Drive trước khi ghi. Không có căn nào bị xóa."))return;
    bkBusy=true;N.pendAdd(1);$("bim").disabled=true;bmsg("Đang sao lưu dữ liệu hiện tại…");
    var n=0,CH=15,tot=run.length;
    function step(){
      if(n>=tot)return Promise.resolve();
      var part=run.slice(n,n+CH).map(bFill);
      return bSend(part,mode,2).then(function(){n+=part.length;bmsg("Đang khôi phục "+n+"/"+tot+"…");return step()})}
    apiPost("backup",{label:"truoc-khoi-phuc"},60000).then(function(){return step()},function(e){
      throw new Error("chưa tạo được bản sao lưu an toàn ("+e.message+"), chưa ghi gì")
    }).then(function(){
      bmsg("Đã khôi phục "+tot+" căn.")
    },function(e){
      bmsg(n?"Dừng ở "+n+"/"+tot+" căn: "+e.message+". Phần đã ghi vẫn giữ nguyên, bấm Khôi phục lại để làm tiếp.":"Chưa khôi phục: "+e.message,1)
    }).then(function(){
      bkBusy=false;N.pendAdd(-1);N.bumpVer();
      return refresh(true)
    }).then(function(){bPlan();bLoad()})};
  inst=api;
  try{$("bk").dataset.ready="1"}catch(e){}
  try{IDBM.set("dir","").catch(function(){})}catch(e){}   // xóa tham chiếu thư mục cũ của tính năng ghi ra thư mục đã bỏ
}
window.Bk={v:KV,init:init};
if(window.NB)init(window.NB);
})();
