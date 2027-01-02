(function(){
"use strict";
const KEY="uskonkirjat_saved_places_v1";
let currentLutherId=null,currentSermonId=null,pendingExcerpt=null;
function readSaved(){try{const x=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(x)?x:[]}catch(e){return []}}
function writeSaved(x){localStorage.setItem(KEY,JSON.stringify(x))}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function visible(el){return !!el&&getComputedStyle(el).display!=="none"}
function activeCollection(){if(visible(document.getElementById("biblePanel")))return"raamattu";if(visible(document.getElementById("lutherPanel")))return"luther";if(visible(document.getElementById("lestadiusPanel")))return"lestadius";if(visible(document.getElementById("devotionPanel")))return"hartaus";return""}
function ratio(el){return el?Math.max(0,Math.min(1,el.scrollTop/Math.max(1,el.scrollHeight-el.clientHeight))):0}
function currentTarget(c){
 if(c==="raamattu"){const p=document.querySelector("#biblePanel .text"),rows=[...(p?.querySelectorAll(".bibleVerseRow")||[])],row=rows.find(x=>x.getBoundingClientRect().bottom>90)||rows[0],v=Number(row?.id?.replace("bible-verse-",""))||1;return{type:"bible",book:window.__savedBibleBook,chapter:window.__savedBibleChapter,verse:v,label:(document.querySelector("#biblePanel h2")?.textContent||"Raamattu")+" : "+v,ratio:ratio(p)}}
 if(c==="luther"){const page=Number(document.getElementById("currentPage")?.textContent.match(/\d+/)?.[0]||1),title=document.querySelector("#lutherPanel .lutherTitle")?.textContent||"Lutherin teksti";return{type:"luther",id:currentLutherId,page,label:title+" · s. "+page,ratio:ratio(document.querySelector("#lutherPanel .text"))}}
 if(c==="hartaus"){const title=document.querySelector("#devotionContent h2")?.textContent||"Päivän hartaus";return{type:"devotion",book:window.__currentDevotionBookId||"",id:window.__currentDevotionDate||"",label:title+" · "+(window.__currentDevotionDate||""),ratio:ratio(document.getElementById("devotionPanel"))}}
 const title=document.querySelector("#lestadiusPanel .sermonTitle")?.textContent||"Lestadiuksen teksti";return{type:"lestadius",id:currentSermonId,label:title,ratio:ratio(document.querySelector("#lestadiusPanel .text"))}
}
function excerpt(c){const id=c==="raamattu"?"biblePanel":c==="luther"?"lutherPanel":c==="lestadius"?"lestadiusPanel":"devotionPanel",el=c==="hartaus"?document.getElementById("devotionContent"):document.querySelector("#"+id+" .text"),sel=String(window.getSelection?.()||"").trim();return(sel||el?.innerText||"").replace(/\s+/g," ").trim().slice(0,180)}
function init(){
 const style=document.createElement("style");
 style.textContent="#savedPlacesModal{position:fixed;inset:0;z-index:5000;background:#0008;display:none;align-items:center;justify-content:center;padding:16px}#savedPlacesModal.open{display:flex}#savedPlacesModal .sp-card{background:var(--panel-bg,#fff);color:var(--text-color,#222);width:min(520px,100%);max-height:85vh;overflow:auto;border-radius:14px;padding:18px;box-shadow:0 12px 40px #0004}#savedPlacesModal h3{margin:0 0 14px}#savedPlacesModal label{display:block;font-size:14px;margin:12px 0 5px}#savedPlacesModal input,#savedPlacesModal select,#savedPlacesModal textarea{box-sizing:border-box;width:100%;padding:10px;border:1px solid #aaa;border-radius:7px;background:transparent;color:inherit;font:inherit}#savedPlacesModal textarea{min-height:76px}#savedPlacesModal .sp-actions{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}#savedPlacesModal button{padding:9px 13px;border:1px solid #aaa;border-radius:7px;background:transparent;color:inherit;cursor:pointer}#savedPlacesModal .sp-primary{background:#315c45;color:white;border-color:#315c45}#savedPlacesModal .sp-list{margin-top:16px;border-top:1px solid #aaa5;padding-top:12px}#savedPlacesModal .sp-group{font-weight:700;margin:12px 0 5px}#savedPlacesModal .sp-item{display:flex;gap:8px;padding:8px 0;border-bottom:1px solid #8883}#savedPlacesModal .sp-item-main{flex:1;cursor:pointer;min-width:0}#savedPlacesModal .sp-item-title{font-weight:600}#savedPlacesModal .sp-item-note,#savedPlacesModal .sp-excerpt{font-size:13px;opacity:.75;margin-top:3px}#savedPlacesModal .sp-remove{color:#c62828;border:0;font-size:22px;font-weight:bold;padding:0 8px}body.dark #savedPlacesModal .sp-card,body.bg-dark #savedPlacesModal .sp-card{background:#222;color:#eee}@media(max-width:900px){#savePlaceBtn{font-size:12px;padding:7px 8px}}";
 document.head.appendChild(style);
 const modal=document.createElement("div");modal.id="savedPlacesModal";
 modal.innerHTML='<div class="sp-card" role="dialog" aria-modal="true"><h3>Lempipaikat</h3><label for="spCollection">Tallenna kokoelmaan</label><select id="spCollection"><option value="raamattu">Raamattu</option><option value="luther">Luther</option><option value="lestadius">Lestadius</option><option value="hartaus">Päivän hartaus</option></select><label for="spNote">Oma muistiteksti (vapaaehtoinen)</label><textarea id="spNote" placeholder="Miksi haluat muistaa tämän kohdan?"></textarea><div class="sp-actions"><button type="button" id="spCancel">Sulje</button><button type="button" class="sp-primary" id="spSave">Tallenna paikka</button></div><div class="sp-list" id="spList"></div></div>';
 document.body.appendChild(modal);
 modal.addEventListener("click",e=>{if(e.target===modal)modal.classList.remove("open")});
 document.getElementById("spCancel").onclick=()=>modal.classList.remove("open");
 document.getElementById("spSave").onclick=save;
 const saveButton=document.getElementById("savePlaceBtn");
 if(saveButton) saveButton.onclick=()=>{document.getElementById("spCollection").value=activeCollection()||"raamattu";document.getElementById("spNote").value="";render();modal.classList.add("open")};
 // Kolmoisnapautus tekstialueelle avaa saman tallennusikkunan kuin Tallenna-painike.
 const tapState=new WeakMap();
 ["#biblePanel .text","#lutherPanel .text","#lestadiusPanel .text","#devotionContent"].forEach(selector=>{
  const area=document.querySelector(selector);if(!area)return;
  area.addEventListener("touchend",function(e){
   if(e.changedTouches.length!==1||modal.classList.contains("open"))return;
   if(e.target.closest("button,a,input,select,textarea,.bibleref,.footnoteMarker"))return;
   const touch=e.changedTouches[0],now=Date.now(),prev=tapState.get(area)||{time:0,count:0,x:0,y:0};
   const close=now-prev.time<420&&Math.hypot(touch.clientX-prev.x,touch.clientY-prev.y)<42;
   const count=close?prev.count+1:1;
   tapState.set(area,{time:now,count,x:touch.clientX,y:touch.clientY});
   if(count===3){
    tapState.set(area,{time:0,count:0,x:0,y:0});
    e.preventDefault();
    // Kolmoisnapautus avaa tallennukset ja tallennuslomakkeen.
    pendingExcerpt=null;
    document.getElementById("spCollection").value=activeCollection()||"raamattu";
    document.getElementById("spNote").value="";
    render();modal.classList.add("open");
   }
  },{passive:false});
 });
 function save(){
  const c=document.getElementById("spCollection").value,t=currentTarget(c);
  if((c==="raamattu"&&(!t.book||!t.chapter))||(c==="luther"&&!t.id)||(c==="lestadius"&&!t.id)||(c==="hartaus"&&(!t.book||!t.id))){alert("Avaa ensin tallennettava teksti.");return}
  const items=readSaved(),identity=JSON.stringify([c,t.type,t.book,t.chapter,t.verse,t.id,t.page]);
  if(items.some(x=>x.identity===identity)){alert("Tämä paikka on jo tallennettu.");return}
  items.push({key:Date.now().toString(36)+Math.random().toString(36).slice(2,6),collection:c,target:t,note:document.getElementById("spNote").value.trim(),excerpt:pendingExcerpt||excerpt(c),identity});
  writeSaved(items);pendingExcerpt=null;render();
  modal.classList.remove("open");
  let toast=document.getElementById("spSavedToast");
  if(!toast){
   toast=document.createElement("div");
   toast.id="spSavedToast";
   toast.style.cssText="position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:6000;background:#315c45;color:#fff;padding:11px 18px;border-radius:24px;box-shadow:0 3px 14px #0004;font-size:15px;opacity:0;transition:opacity .2s;pointer-events:none;white-space:nowrap";
   document.body.appendChild(toast);
  }
  toast.textContent="Paikka tallennettu";
  toast.style.opacity="1";
  clearTimeout(toast._hideTimer);
  toast._hideTimer=setTimeout(()=>{toast.style.opacity="0"},2000);
 }
 function render(){
  const host=document.getElementById("spList"),items=readSaved(),names={raamattu:"Raamattu",luther:"Luther",lestadius:"Lestadius",hartaus:"Päivän hartaus"};
  host.innerHTML="<strong>Omat tallennukset</strong>";
  if(!items.length){host.innerHTML+="<p class='sp-excerpt'>Et ole vielä tallentanut lempipaikkoja.</p>";return}
  ["raamattu","luther","lestadius","hartaus"].forEach(c=>{const group=items.filter(x=>x.collection===c);if(!group.length)return;const h=document.createElement("div");h.className="sp-group";h.textContent=names[c];host.appendChild(h);
   group.forEach(item=>{const row=document.createElement("div");row.className="sp-item";const main=document.createElement("div");main.className="sp-item-main";main.innerHTML="<div class='sp-item-title'>"+esc(item.target.label||names[c])+"</div>"+(item.note?"<div class='sp-item-note'>"+esc(item.note)+"</div>":"")+(item.excerpt?"<div class='sp-excerpt'>"+esc(item.excerpt)+"</div>":"");main.onclick=()=>openSaved(item);const del=document.createElement("button");del.className="sp-remove";del.type="button";del.textContent="−";del.title="Poista tallennus";del.setAttribute("aria-label","Poista tallennus");del.onclick=()=>{if(confirm("Poistetaanko tämä lempipaikka?")){writeSaved(readSaved().filter(x=>x.key!==item.key));render()}};row.append(main,del);host.appendChild(row)})
  });
 }
 function openSaved(item){
  modal.classList.remove("open");const t=item.target;
  if(t.type==="bible"){document.getElementById("toggleBible").checked=true;if(innerWidth<900){document.getElementById("toggleLuther").checked=false;document.getElementById("toggleLestadius").checked=false}updatePanels();showBibleChapter(t.book,t.chapter,t.verse)}
  else if(t.type==="luther"){showLutherText(t.id);setTimeout(()=>{if(t.page)goToPage(t.page)},550)}
  else if(t.type==="lestadius"){showSermon(t.id);setTimeout(()=>{const el=document.querySelector("#lestadiusPanel .text");if(el)el.scrollTop=(el.scrollHeight-el.clientHeight)*(t.ratio||0)},400)}
  else if(t.type==="devotion"){window.openDevotion(t.book,new Date(t.id+"T12:00:00"));}
 }
 function wrap(){
  if(window.showBibleChapter&&!window.showBibleChapter._sp){const f=window.showBibleChapter;const w=function(b,ch,...a){window.__savedBibleBook=b;window.__savedBibleChapter=ch;return f.call(this,b,ch,...a)};w._sp=true;window.showBibleChapter=w}
  if(window.showLutherText&&!window.showLutherText._sp){const f=window.showLutherText;const w=function(id,...a){currentLutherId=id;return f.call(this,id,...a)};w._sp=true;window.showLutherText=w}
  if(window.showSermon&&!window.showSermon._sp){const f=window.showSermon;const w=function(id,...a){currentSermonId=id;return f.call(this,id,...a)};w._sp=true;window.showSermon=w}
 }

 // Henkilökohtaiset korostukset: perinteinen keltainen yliviivauskorostus.
 const HIGHLIGHT_KEY="uskonkirjat_highlights_v1";
 let highlightMode=false;
 function readHighlights(){try{const x=JSON.parse(localStorage.getItem(HIGHLIGHT_KEY)||"[]");return Array.isArray(x)?x:[]}catch(e){return []}}
 function writeHighlights(x){localStorage.setItem(HIGHLIGHT_KEY,JSON.stringify(x))}
 function targetKey(t){return JSON.stringify([t.type,t.book||"",t.chapter||"",t.id||"",t.page||""])}
 function textPanelFor(c){return c==="hartaus"?document.getElementById("devotionContent"):document.querySelector("#"+(c==="raamattu"?"biblePanel":c==="luther"?"lutherPanel":"lestadiusPanel")+" .text")}
 function textRange(panel,needle){
  const walker=document.createTreeWalker(panel,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.nodeValue?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT});
  const nodes=[];let all="";
  while(walker.nextNode()){nodes.push({node:walker.currentNode,start:all.length,end:all.length+walker.currentNode.nodeValue.length});all+=walker.currentNode.nodeValue}
  const at=all.indexOf(needle);if(at<0)return null;
  const finish=at+needle.length;
  const first=nodes.find(x=>at>=x.start&&at<x.end),last=nodes.find(x=>finish>x.start&&finish<=x.end);
  if(!first||!last)return null;
  const range=document.createRange();
  range.setStart(first.node,at-first.start);range.setEnd(last.node,finish-last.start);
  return range;
 }
 function paintRange(range,id){
  const mark=document.createElement("mark");mark.className="savedHighlight";mark.dataset.highlightId=id;
  const fragment=range.extractContents();mark.appendChild(fragment);range.insertNode(mark);
 }
 function applyHighlights(){
  ["raamattu","luther","lestadius","hartaus"].forEach(c=>{
   const panel=textPanelFor(c);if(!panel)return;
   const key=targetKey(currentTarget(c));
   readHighlights().filter(x=>x.targetKey===key).forEach(item=>{
    if(panel.querySelector('[data-highlight-id="'+item.key+'"]'))return;
    const range=textRange(panel,item.text);if(!range)return;
    const ancestor=range.commonAncestorContainer.nodeType===1?range.commonAncestorContainer:range.commonAncestorContainer.parentElement;
    if(ancestor?.closest("mark.savedHighlight"))return;
    try{paintRange(range,item.key)}catch(e){}
   });
  });
 }
 function armHighlight(){
  highlightMode=!highlightMode;
  penButton.classList.toggle("armed",highlightMode);
  penButton.title=highlightMode?"Valitse tekstikohta, jonka haluat alleviivata":"Korostustila";
  penButton.setAttribute("aria-pressed",String(highlightMode));
  if(highlightMode)showHighlightToast("Valitse tekstistä korostettava kohta");
 }
 function showHighlightToast(message){
  let toast=document.getElementById("spHighlightToast");
  if(!toast){toast=document.createElement("div");toast.id="spHighlightToast";toast.style.cssText="position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:6000;background:#6b542d;color:#fff;padding:10px 16px;border-radius:22px;box-shadow:0 3px 14px #0004;font-size:14px;pointer-events:none;white-space:nowrap";document.body.appendChild(toast)}
  toast.textContent=message;toast.style.display="block";clearTimeout(toast._timer);toast._timer=setTimeout(()=>toast.style.display="none",1900);
 }
 const highlightStyle=document.createElement("style");
 highlightStyle.textContent=".savedHighlight{background:#ffeb3b;color:#222;border-radius:2px;padding:0 .04em;box-decoration-break:clone;-webkit-box-decoration-break:clone}#highlightTextBtn{border:1px solid #b9a477;background:transparent;color:inherit;border-radius:7px;padding:7px 10px;cursor:pointer}#highlightTextBtn.armed{background:#a98545;color:#fff;box-shadow:0 0 0 2px #a9854544}@media(max-width:900px){#highlightTextBtn{font-size:20px;padding:0;width:38px;min-width:38px;height:48px;align-self:center;border-radius:9px}#mobileTabs #highlightTextBtn{flex:0 0 38px;margin:0 2px}}";
 document.head.appendChild(highlightStyle);
 const penButton=document.createElement("button");penButton.id="highlightTextBtn";penButton.type="button";penButton.textContent="✎";penButton.title="Korostustila";penButton.setAttribute("aria-label","Korostustila");penButton.setAttribute("aria-pressed","false");
 const saveButtonForHighlight=document.getElementById("savePlaceBtn");
 if(saveButtonForHighlight)saveButtonForHighlight.insertAdjacentElement("afterend",penButton);
 // Mobiilissa kynä kuuluu alapalkkiin, ei yläreunan ahtaisiin toimintoihin.
 const mobileTabs=document.getElementById("mobileTabs");
 if(mobileTabs){
  penButton.classList.add("mobilePenButton");
  penButton.textContent="✎";
  penButton.title="Korosta tai poista korostus";
  // Sijoita kynä ennen leveämpää hakupainiketta, jotta hakutoiminnolle jää helpompi osuma-alue.
  const searchButton=mobileTabs.querySelector("#mobileSearchBtn, [data-action=\"search\"], .searchTab, button[aria-label*=\"Haku\"]");
  if(searchButton) mobileTabs.insertBefore(penButton,searchButton);
  else mobileTabs.appendChild(penButton);
 }
 let longPressTimer=null,longPressHandled=false;
 penButton.addEventListener("pointerdown",()=>{
  longPressHandled=false;
  clearTimeout(longPressTimer);
  longPressTimer=setTimeout(()=>{
   longPressHandled=true;
   highlightMode=false;penButton.classList.remove("armed");penButton.setAttribute("aria-pressed","false");
   if(confirm("Haluatko poistaa kaikki alleviivaukset?")){
    writeHighlights([]);
    document.querySelectorAll("mark.savedHighlight").forEach(mark=>{const parent=mark.parentNode;mark.replaceWith(...mark.childNodes);parent?.normalize()});
    showHighlightToast("Kaikki alleviivaukset poistettu");
   }
  },700);
 });
 ["pointerup","pointercancel","pointerleave"].forEach(ev=>penButton.addEventListener(ev,()=>clearTimeout(longPressTimer)));
 penButton.addEventListener("click",()=>{
  if(longPressHandled){longPressHandled=false;return}
  const sel=window.getSelection();
  if(sel&&!sel.isCollapsed&&String(sel).trim()){
   highlightMode=true;
   captureHighlight();
   return;
  }
  armHighlight();
 });
 function captureHighlight(){
  if(!highlightMode)return;
  const sel=window.getSelection();if(!sel||sel.isCollapsed||sel.rangeCount===0)return;
  const range=sel.getRangeAt(0);
  const container=range.commonAncestorContainer;
  const origin=container.nodeType===1?container:container.parentElement;
  // Hartauskirjan teksti on #devotionContent-elementissä, ei .text-luokassa.
  const panel=origin?.closest("#devotionContent") || origin?.closest(".text");
  if(!panel)return;
  const panelId=panel.id==="devotionContent"?"devotionPanel":panel.closest(".panel")?.id;
  if(!["biblePanel","lutherPanel","lestadiusPanel","devotionPanel"].includes(panelId))return;
  const selected=sel.toString();
  if(!selected.trim())return;
  const c=panel.closest("#biblePanel")?"raamattu":panel.closest("#lutherPanel")?"luther":panel.closest("#devotionPanel")?"hartaus":"lestadius";
  const t=currentTarget(c),key=targetKey(t),items=readHighlights();

  // Poista valintaan osuvat olemassa olevat alleviivaukset kokonaisina.
  // Pelkkä tekstin täsmällinen vertailu ei riitä: mobiiliselaimen valinta
  // voi sisältää hieman eri välilyönnit tai katketa eri tekstisolmusta.
  const intersecting=[];
  panel.querySelectorAll("mark.savedHighlight").forEach(mark=>{
   try{
    if(range.intersectsNode(mark)) intersecting.push(mark);
   }catch(e){}
  });
  if(intersecting.length){
   const removedIds=new Set(intersecting.map(mark=>mark.dataset.highlightId).filter(Boolean));
   // Kerää myös vanhat merkinnät, joilta data-id mahdollisesti puuttuu.
   const selectedText=selected.replace(/\\s+/g," ").trim();
   const removedItems=items.filter(item=>{
    if(item.targetKey!==key)return false;
    if(removedIds.has(item.key))return true;
    const savedText=String(item.text||"").replace(/\\s+/g," ").trim();
    return savedText && (savedText.includes(selectedText)||selectedText.includes(savedText));
   });
   const allRemovedIds=new Set([...removedIds,...removedItems.map(item=>item.key)]);
   // Poista sisäkkäiset mark-elementit syvimmästä alkaen.
   intersecting.sort((a,b)=>{
    const depth=el=>{let n=0;for(let p=el;p;p=p.parentElement)n++;return n};
    return depth(b)-depth(a);
   }).forEach(mark=>{
    const parent=mark.parentNode;
    if(parent){mark.replaceWith(...mark.childNodes);parent.normalize();}
   });
   writeHighlights(items.filter(item=>!allRemovedIds.has(item.key)));
   highlightMode=false;penButton.classList.remove("armed");penButton.setAttribute("aria-pressed","false");
   sel.removeAllRanges();showHighlightToast("Korostus poistettu");return;
  }

  // Varatarkistus vanhoille tallennuksille, joiden merkintä ei ole juuri nyt DOMissa.
  const existing=items.find(x=>x.targetKey===key&&x.text===selected);
  if(existing){
   writeHighlights(items.filter(x=>x.key!==existing.key));
   highlightMode=false;penButton.classList.remove("armed");penButton.setAttribute("aria-pressed","false");
   sel.removeAllRanges();showHighlightToast("Korostus poistettu");return;
  }
  const id=Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  try{paintRange(range.cloneRange(),id)}catch(e){showHighlightToast("Tätä tekstikohtaa ei voitu korostaa");return}
  items.push({key:id,targetKey:key,text:selected,collection:c,target:t});writeHighlights(items);
  highlightMode=false;penButton.classList.remove("armed");penButton.setAttribute("aria-pressed","false");
  sel.removeAllRanges();
  showHighlightToast("Teksti korostettu");
 }
 // Tallenna vasta varsinaisen valinnan päätyttyä. selectionchange laukeaa
 // myös pitkän painalluksen alussa, jolloin selain valitsee ensin yhden sanan.
 ["mouseup","touchend"].forEach(ev=>document.addEventListener(ev,()=>setTimeout(captureHighlight,180),{passive:true}));
 const highlightObserver=new MutationObserver(()=>{if(!highlightMode)applyHighlights()});
 ["#biblePanel .text","#lutherPanel .text","#lestadiusPanel .text","#devotionContent"].forEach(s=>{const el=document.querySelector(s);if(el)highlightObserver.observe(el,{childList:true,subtree:true})});
 applyHighlights();

 wrap();new MutationObserver(wrap).observe(document.body,{childList:true,subtree:true});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();