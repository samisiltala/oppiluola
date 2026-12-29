
const NS="http://www.w3.org/2000/svg";
const continentId=new URLSearchParams(location.search).get("continent")||"europe";
const config=window.KARTTAPALLO_CONTINENTS?.[continentId]||window.KARTTAPALLO_CONTINENTS.europe;
const names=config.names,palette=config.palette,countryColors=config.colors;
const {minLon,maxLon,minLat,maxLat,midLat}=config.bounds;
const cos=Math.cos(midLat*Math.PI/180);
const rawW=(maxLon-minLon)*cos,rawH=maxLat-minLat;
const scale=Math.min(730/rawW,590/rawH),mapW=rawW*scale,mapH=rawH*scale;
const offsetX=(760-mapW)/2,offsetY=(620-mapH)/2;
const project=pt=>[offsetX+(pt[0]-minLon)*cos*scale,offsetY+(maxLat-pt[1])*scale];
const map=document.getElementById("map"),targets=document.getElementById("targets"),placed=document.getElementById("placed"),markers=document.getElementById("markers"),pieces=document.getElementById("pieces");
let countries=[],done=new Set(),drag=null;
let mode="training",startedAt=null,timerInterval=null,soundOn=true,audioContext=null,recordHandled=false;
const SCORE_API_URL="https://script.google.com/macros/s/AKfycbx0iS5gOubgLfnn6PW8L876u8H6GuZUabl-Gccgj2TivLPcTvqXSSqNivg_wTxhBx6P/exec";
const scoreGameId=continentId==="africa"?"africa-puzzle":continentId==="americas"?"americas-puzzle":continentId==="asia"?"asia-puzzle":"europe-puzzle";
const leaderboardRows=document.getElementById("leaderboard-rows");
const nicknameForm=document.getElementById("puzzle-nickname-form");
const nicknameInput=document.getElementById("puzzle-nickname");
const nicknameMessage=document.getElementById("puzzle-nickname-message");
const saveNicknameButton=document.getElementById("save-puzzle-nickname");
let pendingPuzzleTime=null;
function displayDuration(seconds){
 const total=Math.floor(Number(seconds)||0),minutes=Math.floor(total/60),remaining=total%60;
 return minutes?minutes+" min "+String(remaining).padStart(2,"0")+" s":remaining+" s";
}
async function loadPuzzleLeaderboard(){
 try{
  const response=await fetch(SCORE_API_URL+"?game="+scoreGameId);
  if(!response.ok)throw new Error("Tuloslistan haku epäonnistui.");
  const rows=await response.json();
  leaderboardRows.replaceChildren();
  if(!Array.isArray(rows)||!rows.length){leaderboardRows.textContent="EI TULOKSIA";return [];}
  rows.slice(0,5).forEach((row,index)=>{
   const line=document.createElement("div");line.className="leaderboard-row";
   const name=document.createElement("span");name.textContent=String(row[0]||"").slice(0,5);
   const time=document.createElement("strong");time.textContent=displayDuration(row[1]);
   line.append(name,time);leaderboardRows.append(line);
  });
  return rows;
 }catch(error){leaderboardRows.textContent="EI YHTEYTTÄ";console.warn(error);return null;}
}
async function checkPuzzleRecord(seconds){
 const rows=await loadPuzzleLeaderboard();
 if(rows===null)return;
 const qualifies=rows.length<5||seconds<Number(rows[rows.length-1][1]);
 if(!qualifies)return;
 pendingPuzzleTime=seconds;
 nicknameForm.hidden=false;
 nicknameMessage.textContent="UUSI ENNÄTYS! KIRJOITA 1–5 MERKIN NIMIMERKKI.";
 nicknameInput.value=localStorage.getItem("karttapallo-nickname")||"";
 requestAnimationFrame(()=>nicknameInput.focus());
}
async function submitPuzzleRecord(event){
 event.preventDefault();
 const name=nicknameInput.value.trim().toUpperCase();
 if(name.length<1||name.length>5){nicknameMessage.textContent="NIMIMERKISSÄ SAA OLLA 1–5 MERKKIÄ.";return;}
 if(pendingPuzzleTime===null)return;
 saveNicknameButton.disabled=true;
 try{
  await fetch(SCORE_API_URL,{method:"POST",mode:"no-cors",body:JSON.stringify({game:scoreGameId,name:name,score:pendingPuzzleTime})});
  localStorage.setItem("karttapallo-nickname",name);
  nicknameMessage.textContent="TULOS LÄHETETTY – PÄIVITETÄÄN LISTAA…";
  await new Promise(resolve=>setTimeout(resolve,900));
  await loadPuzzleLeaderboard();
  pendingPuzzleTime=null;nicknameForm.hidden=true;nicknameMessage.textContent="";
 }catch(error){nicknameMessage.textContent="TALLENNUS EI ONNISTUNUT. YRITÄ UUDELLEEN.";console.error(error);}
 finally{saveNicknameButton.disabled=false;}
}
nicknameForm.addEventListener("submit",submitPuzzleRecord);

const assistedCountries=new Set(config.assistedCountries||[]);
function svgEl(tag,attrs={}){const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el}
function inBounds(poly){
 const ring=poly[0];if(!ring||!ring.length)return false;
 let west=Infinity,east=-Infinity,south=Infinity,north=-Infinity;
 for(const p of ring){west=Math.min(west,p[0]);east=Math.max(east,p[0]);south=Math.min(south,p[1]);north=Math.max(north,p[1]);}
 // Käytetään alueiden rajoja keskipisteen sijasta: muuten esimerkiksi
 // Venäjän suuri monikulmio ja saarivaltiot voivat pudota kokonaan pois.
 return east>=minLon&&west<=maxLon&&north>=minLat&&south<=maxLat;
}
function polygonPaths(geometry){
 const polygons=geometry.type==="Polygon"?[geometry.coordinates]:geometry.coordinates;
 return polygons.filter(inBounds).map(poly=>{
  let d="";
  for(const ring of poly){if(!ring.length)continue;const a=project(ring[0]);d+="M"+a[0].toFixed(2)+","+a[1].toFixed(2);for(let i=1;i<ring.length;i++){const p=project(ring[i]);d+="L"+p[0].toFixed(2)+","+p[1].toFixed(2)}d+="Z"}
  return d;
 }).filter(Boolean);
}
function color(code){if(countryColors[code])return countryColors[code];let n=0;for(const c of code)n=(n*31+c.charCodeAt(0))>>>0;return palette[n%palette.length]}
function shuffle(){for(let i=pieces.children.length;i>=0;i--)pieces.appendChild(pieces.children[Math.random()*i|0]||pieces.children[0])}
function formatTime(ms){const sec=Math.floor(ms/1000),m=String(Math.floor(sec/60)).padStart(2,"0"),s=String(sec%60).padStart(2,"0");return m+":"+s}
function updateTimer(){if(startedAt!==null)document.getElementById("timer").textContent=formatTime(Date.now()-startedAt)}
function beginTimer(){if(mode!=="game"||startedAt!==null)return;startedAt=Date.now();updateTimer();timerInterval=setInterval(updateTimer,250)}
function stopTimer(){if(timerInterval!==null)clearInterval(timerInterval);timerInterval=null;updateTimer()}
function playEffect(id){
 if(!soundOn)return;
 const audio=document.getElementById(id);
 if(!audio)return;
 try{audio.currentTime=0;const result=audio.play();if(result&&typeof result.catch==="function")result.catch(()=>{});}catch(_){}
}
function playChime(){playEffect("correct-sound")}

function update(){
 document.getElementById("progress").textContent=done.size+" / "+countries.length+" maata";
 if(done.size===countries.length){
  document.getElementById("message").textContent=mode==="game"?config.name+" koottu ajassa "+formatTime(Date.now()-startedAt)+"! 🎉":"Hienoa! Koko "+config.name+" on koottu. 🎉";
  if(mode==="game"){
   stopTimer();
   if(!recordHandled&&startedAt!==null){recordHandled=true;const seconds=Math.round((Date.now()-startedAt)/1000);checkPuzzleRecord(seconds);}
  }
 }
}
function setMode(next){
 mode=next;recordHandled=false;pendingPuzzleTime=null;nicknameForm.hidden=true;done.clear();placed.replaceChildren();for(const card of pieces.children)card.hidden=false;
 startedAt=null;stopTimer();document.getElementById("timer").hidden=mode!=="game";document.getElementById("timer").textContent="00:00";
 document.getElementById("mode-label").textContent=mode==="training"?"Harjoittelumoodi":"Aikakisa";
 document.getElementById("training").classList.toggle("active",mode==="training");document.getElementById("game").classList.toggle("active",mode==="game");
 shuffle();update();document.getElementById("message").textContent=mode==="training"?"Rauhallisesti omaan tahtiin – harjoittele maiden sijainteja.":"Aika alkaa, kun siirrät ensimmäistä maata. Onnea kisaan!";
}
function boardPoint(e){const p=map.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(map.getScreenCTM().inverse())}
function startDrag(e,country,card){
 if(done.has(country.code))return;
 e.preventDefault();
 beginTimer();
 const ghost=svgEl("g",{opacity:"0.9","pointer-events":"none"});
 for(const d of country.paths)ghost.appendChild(svgEl("path",{d,fill:country.fill,stroke:"#fff","stroke-width":"1.3","vector-effect":"non-scaling-stroke"}));
 placed.appendChild(ghost);
 const isTiny=assistedCountries.has(country.code)||(country.bw<9&&country.bh<9);
 const scale=isTiny?4.8:1;
 const marker=map.querySelector(`.target-marker[data-code="${country.code}"]`);
 if(marker)marker.classList.add("active");
 drag={country,card,ghost,pointerId:e.pointerId,scale,marker};
 moveGhost(boardPoint(e));
 document.addEventListener("pointermove",moveDrag);
 document.addEventListener("pointerup",endDrag,{once:true});
}
function moveGhost(p){
 const c=drag.country,k=drag.scale;
 drag.ghost.setAttribute("transform","translate("+p.x+","+p.y+") scale("+k+") translate("+(-c.cx)+","+(-c.cy)+")");
}
function moveDrag(e){if(!drag)return;moveGhost(boardPoint(e))}
function endDrag(e){
 document.removeEventListener("pointermove",moveDrag);
 if(!drag)return;
 const p=boardPoint(e),c=drag.country,ghost=drag.ghost,marker=drag.marker;
 if(marker)marker.classList.remove("active");
 let correct=false;
 const q=map.createSVGPoint();
 const tolerance=assistedCountries.has(c.code)?42:32;
 const samples=[[0,0],[0,-8],[8,0],[0,8],[-8,0],[0,-16],[16,0],[0,16],[-16,0],[0,-tolerance],[tolerance,0],[0,tolerance],[-tolerance,0]];
 for(const [dx,dy] of samples){
  q.x=p.x+dx;q.y=p.y+dy;
  for(const path of c.targetPaths){
   try{if(path.isPointInFill(q)){correct=true;break}}catch(_){}
  }
  if(correct)break;
 }
 if(!correct&&assistedCountries.has(c.code)&&Math.hypot(p.x-c.cx,p.y-c.cy)<48)correct=true;
 if(correct){
  ghost.remove();
  const finalGroup=svgEl("g");
  for(const d of c.paths)finalGroup.appendChild(svgEl("path",{d,fill:c.fill,class:"placed"}));
  placed.appendChild(finalGroup);
  done.add(c.code);drag.card.hidden=true;playChime();
  document.getElementById("message").textContent="Oikein: "+c.name+"!";update();
 }else{
  ghost.remove();
  playEffect("wrong-sound");
  document.getElementById("message").textContent="Vielä vähän! Siirrä pala maan alueen päälle.";
 }
 drag=null;
}
function makeCard(c){
 const card=document.createElement("div");card.className="piece";card.draggable=false;
 const isTiny=assistedCountries.has(c.code)||(c.bw<9&&c.bh<9);
 if(isTiny)card.classList.add("tiny-piece");
 const pad=isTiny?Math.max(3,Math.max(c.bw,c.bh)*0.18):5;
 const tinySpan=Math.max(c.bw,c.bh,0.025)*1.8;
 const mini=svgEl("svg",{viewBox:isTiny?[c.cx-tinySpan/2,c.cy-tinySpan/2,tinySpan,tinySpan].join(" "):[c.x-pad,c.y-pad,Math.max(c.bw,pad*2)+pad*2,Math.max(c.bh,pad*2)+pad*2].join(" ")});
 for(const d of c.paths)mini.appendChild(svgEl("path",{d,fill:c.fill,stroke:"#fff","stroke-width":"2","vector-effect":"non-scaling-stroke"}));
 const label=document.createElement("span");label.textContent=c.name;card.append(mini,label);
 card.addEventListener("pointerdown",e=>startDrag(e,c,card));
 pieces.appendChild(card);
}
async function start(){
 try{
  const response=await fetch("data/"+config.geojson);if(!response.ok)throw new Error("Kartta-aineiston lataus epäonnistui ("+response.status+").");
  const data=await response.json();
  if(continentId==="americas"){
   const usaResponse=await fetch("data/usa.geojson");
   if(!usaResponse.ok)throw new Error("Yhdysvaltojen kartta-aineiston lataus epäonnistui ("+usaResponse.status+").");
   const usaData=await usaResponse.json();
   data.features=data.features.filter(feature=>feature.properties.iso_a2!=="US").concat(usaData.features);
  }
  for(const f of data.features){
   const code=f.properties.iso_a2;if(!names[code])continue;
   const paths=polygonPaths(f.geometry);if(!paths.length)continue;
   const group=svgEl("g"),targetPaths=[];
   for(const d of paths){const path=svgEl("path",{d,class:"target"});group.appendChild(path);targetPaths.push(path)}
   targets.appendChild(group);
   const b=group.getBBox();
   // Etsi ankkuripiste varmasti suurimman maa-alueen sisältä.
   const polygonBoxes=targetPaths.map(path=>({path,box:path.getBBox()})).sort((a,b)=>b.box.width*b.box.height-a.box.width*a.box.height);
   const anchorItem=polygonBoxes[0],anchorBox=anchorItem.box;
   let anchor=null;
   const step=Math.max(0.7,Math.min(anchorBox.width,anchorBox.height)/18);
   for(let yy=anchorBox.y+step/2;yy<anchorBox.y+anchorBox.height&&!anchor;yy+=step){
    for(let xx=anchorBox.x+step/2;xx<anchorBox.x+anchorBox.width;xx+=step){
     const test=map.createSVGPoint();test.x=xx;test.y=yy;
     try{if(anchorItem.path.isPointInFill(test)){anchor={x:xx,y:yy};break}}catch(_){}
    }
   }
   const c={code,name:names[code],paths,fill:color(code),targetPaths,x:b.x,y:b.y,bw:b.width,bh:b.height,cx:anchor?.x??(anchorBox.x+anchorBox.width/2),cy:anchor?.y??(anchorBox.y+anchorBox.height/2)};
   countries.push(c);
   if(assistedCountries.has(code))markers.appendChild(svgEl("circle",{cx:c.cx,cy:c.cy,r:"7",class:"target-marker","data-code":code}));
  }
  for(const c of countries)makeCard(c);
  update();document.getElementById("message").textContent="Valmiina! Raahaa jokin maapala kartalle.";
 }catch(err){document.getElementById("message").textContent=err.message;console.error(err)}
}
const themeButton=document.getElementById("theme-toggle");
themeButton.addEventListener("click",()=>{
 const light=document.body.classList.toggle("theme-light");
 themeButton.textContent=light?"☾ TUMMA TILA":"☀ VAALEA TILA";
 themeButton.setAttribute("aria-pressed",String(light));
});
document.getElementById("training").addEventListener("click",()=>setMode("training"));
document.getElementById("game").addEventListener("click",()=>setMode("game"));
const music=document.getElementById("background-music"),musicButton=document.getElementById("music");
music.volume=0.24;
musicButton.addEventListener("click",async()=>{
 if(music.paused){try{await music.play();musicButton.textContent="♫ Musiikki päällä";musicButton.setAttribute("aria-pressed","true")}catch(_){document.getElementById("message").textContent="Musiikkitiedostoa ei löytynyt. Tarkista audio-kansio."}}
 else{music.pause();musicButton.textContent="♫ Musiikki pois";musicButton.setAttribute("aria-pressed","false")}
});
document.getElementById("start-game").addEventListener("click",async()=>{
 const screen=document.getElementById("start-screen");
 screen.style.display="none";
 try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen()}catch(_){}
 try{await music.play();musicButton.textContent="♫ Musiikki päällä";musicButton.setAttribute("aria-pressed","true")}
 catch(_){document.getElementById("message").textContent="Paina Musiikki-painiketta käynnistääksesi taustamusiikin."}
});
document.getElementById("sound").addEventListener("click",()=>{
 soundOn=!soundOn;const b=document.getElementById("sound");b.textContent=soundOn?"🔊 Ääni":"🔇 Mykistetty";b.setAttribute("aria-pressed",String(soundOn));
});
document.getElementById("shuffle").addEventListener("click",()=>{if(done.size) setMode(mode);else{shuffle();document.getElementById("message").textContent="Palat sekoitettu. Jatka kokoamista!"}});
document.getElementById("reset").addEventListener("click",()=>setMode(mode));
document.title=config.title;
document.getElementById("game-title").textContent=config.title;
document.getElementById("start-title").textContent=config.title.toLocaleUpperCase("fi-FI");
loadPuzzleLeaderboard();
start();
