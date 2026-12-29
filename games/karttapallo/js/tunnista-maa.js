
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
const map=document.getElementById("map"),layer=document.getElementById("countries"),targets=document.getElementById("small-targets");
const question=document.getElementById("question");
const timerEl=document.getElementById("timer"),scoreEl=document.getElementById("score"),livesEl=document.getElementById("lives");
const startButton=document.getElementById("start"),practiceStartButton=document.getElementById("practice-start"),againButton=document.getElementById("again"),result=document.getElementById("result"),startScreen=document.getElementById("start-screen");
const musicToggle=document.getElementById("music-toggle"),restartButton=document.getElementById("restart"),practiceToggle=document.getElementById("practice-toggle"),playModeButton=document.getElementById("play-mode"),rewardEl=document.getElementById("reward");
let countryList=[],round=[],roundIndex=0,current=null,score=0,lives=3,timeLeft=60,running=false,practiceMode=false,wrongAttempts=0,timerInterval=null,answerLocked=false,questionStartedAt=0,feedbackTimeout=null,answeredCountries=new Set();

const SCORE_API_URL = "https://script.google.com/macros/s/AKfycbx0iS5gOubgLfnn6PW8L876u8H6GuZUabl-Gccgj2TivLPcTvqXSSqNivg_wTxhBx6P/exec";
const scoreGameId = continentId === "africa" ? "africa" : continentId === "americas" ? "americas" : continentId === "asia" ? "asia" : "europe";
const leaderboardEl = document.getElementById("leaderboard");
const leaderboardRowsEl = document.getElementById("leaderboard-rows");
const nicknameForm = document.getElementById("nickname-form");
const nicknameInput = document.getElementById("nickname");
const nicknameMessage = document.getElementById("nickname-message");
const saveNicknameButton = document.getElementById("save-nickname");
let pendingRecordScore = null;

async function loadLeaderboard(){
 try{
  const response = await fetch(SCORE_API_URL + "?game=" + scoreGameId);
  if(!response.ok)throw new Error("Ennätyslistan haku epäonnistui.");
  const rows = await response.json();
  renderLeaderboard(Array.isArray(rows) ? rows : []);
  return Array.isArray(rows) ? rows : [];
 }catch(error){
  console.warn("Ennätyslistaa ei voitu ladata:",error);
  leaderboardRowsEl.textContent = "EI YHTEYTTÄ";
  return [];
 }
}
function renderLeaderboard(rows){
 leaderboardRowsEl.innerHTML = "";
 if(!rows.length){
  leaderboardRowsEl.textContent = "EI VIELÄ TULOKSIA";
  return;
 }
 rows.slice(0,5).forEach((row,index)=>{
  const line=document.createElement("div");
  line.className="leaderboard-row";
  const player=document.createElement("span");
  player.textContent=String(row[0]||"-----").slice(0,5).toUpperCase();
  const points=document.createElement("span");
  points.textContent=String(Number(row[1])||0);
  line.append(player,points);
  leaderboardRowsEl.appendChild(line);
 });
}
async function checkRecordQualification(finalScore){
 const rows=await loadLeaderboard();
 const qualifies=rows.length<5 || finalScore>Number(rows[4][1]||0);
 if(!qualifies)return;
 pendingRecordScore=finalScore;
 nicknameForm.hidden=false;
 nicknameForm.style.display="block";
 nicknameMessage.textContent="UUSI ENNÄTYS! KIRJOITA 5 MERKIN NIMIMERKKI.";
 nicknameInput.value=localStorage.getItem("karttapallo-nickname")||"";
 window.requestAnimationFrame(()=>nicknameInput.focus());
}
async function submitRecord(event){
 event.preventDefault();
 const nickname=nicknameInput.value.trim().toUpperCase();
 if(nickname.length<1 || nickname.length>5){
  nicknameMessage.textContent="NIMIMERKISSÄ SAA OLLA 1–5 MERKKIÄ.";
  return;
 }
 if(pendingRecordScore===null)return;
 saveNicknameButton.disabled=true;
 try{
  await fetch(SCORE_API_URL,{
   method:"POST",
   mode:"no-cors",
   body:JSON.stringify({game:scoreGameId,name:nickname,score:pendingRecordScore})
  });
  localStorage.setItem("karttapallo-nickname",nickname);
  pendingRecordScore=null;
  nicknameMessage.textContent="TULOS LÄHETETTY – PÄIVITETÄÄN LISTAA…";
  await new Promise(resolve=>setTimeout(resolve,900));
  await loadLeaderboard();
  nicknameForm.hidden=true;
  nicknameMessage.textContent="";
 }catch(error){
  nicknameMessage.textContent="TALLENNUS EI ONNISTUNUT. YRITÄ UUDELLEEN.";
  console.error(error);
 }finally{
  saveNicknameButton.disabled=false;
 }
}
nicknameForm.addEventListener("submit",submitRecord);


// Äänitiedostot sijaitsevat karttapallo/audio-kansiossa.
const backgroundMusic = new Audio("audio/karttamusa.mp3");
backgroundMusic.loop = true;
backgroundMusic.volume = 0.24;
backgroundMusic.preload = "auto";
let musicEnabled = true;

const correctAudio = new Audio("audio/correct.mp3");
correctAudio.volume = 0.85;
correctAudio.preload = "auto";

const victoryAudio = new Audio("audio/victory.mp3");
victoryAudio.volume = 0.9;
victoryAudio.preload = "auto";

const wrongAudio = new Audio("audio/wrong.mp3");
wrongAudio.volume = 0.85;
wrongAudio.preload = "auto";

function playAudio(audio){
 try{
  audio.pause();
  audio.currentTime = 0;
  const playback = audio.play();
  if(playback && typeof playback.catch === "function"){
   playback.catch(error=>console.warn("Äänen toisto epäonnistui:",error));
  }
 }catch(error){
  console.warn("Äänen toisto epäonnistui:",error);
 }
}
function playCorrectSound(){playAudio(correctAudio)}
function playWrongSound(){playAudio(wrongAudio)}
function startBackgroundMusic(){
 if(!musicEnabled)return;
 try{
  const playback=backgroundMusic.play();
  if(playback && typeof playback.catch==="function"){
   playback.catch(error=>console.warn("Taustamusiikin toisto ei onnistunut:",error));
  }
 }catch(error){console.warn("Taustamusiikin toisto ei onnistunut:",error)}
}
function updateMusicButton(){
 musicToggle.textContent=musicEnabled?"MUSIIKKI: PÄÄLLÄ":"MUSIIKKI: POIS";
}
function toggleMusic(){
 musicEnabled=!musicEnabled;
 if(musicEnabled){
  if(running)startBackgroundMusic();
 }else{
  backgroundMusic.pause();
 }
 updateMusicButton();
}
function stopBackgroundMusic(){
 backgroundMusic.pause();
 backgroundMusic.currentTime=0;
}
function svgEl(tag,attrs={}){const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el}
function inBounds(poly){
 const ring=poly[0];if(!ring||!ring.length)return false;
 let west=Infinity,east=-Infinity,south=Infinity,north=-Infinity;
 for(const p of ring){west=Math.min(west,p[0]);east=Math.max(east,p[0]);south=Math.min(south,p[1]);north=Math.max(north,p[1]);}
 return east>=minLon&&west<=maxLon&&north>=minLat&&south<=maxLat;
}
function polygonPaths(geometry){
 const polygons=geometry.type==="Polygon"?[geometry.coordinates]:geometry.coordinates;
 return polygons.filter(inBounds).map(poly=>{
  let d="";
  for(const ring of poly){
   if(!ring.length)continue;
   const a=project(ring[0]);d+="M"+a[0].toFixed(2)+","+a[1].toFixed(2);
   for(let i=1;i<ring.length;i++){const p=project(ring[i]);d+="L"+p[0].toFixed(2)+","+p[1].toFixed(2)}
   d+="Z";
  }
  return d;
 }).filter(Boolean);
}
function polygonPathsWithProject(geometry,projectFn,bounds){
 const polygons=geometry.type==="Polygon"?[geometry.coordinates]:geometry.coordinates;
 return polygons.filter(poly=>{
  const ring=poly[0];if(!ring?.length)return false;
  const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]);
  return Math.max(...xs)>=bounds.minLon&&Math.min(...xs)<=bounds.maxLon&&Math.max(...ys)>=bounds.minLat&&Math.min(...ys)<=bounds.maxLat;
 }).map(poly=>{
  let d="";
  for(const ring of poly){
   if(!ring.length)continue;
   const a=projectFn(ring[0]);d+="M"+a[0].toFixed(2)+","+a[1].toFixed(2);
   for(let i=1;i<ring.length;i++){const p=projectFn(ring[i]);d+="L"+p[0].toFixed(2)+","+p[1].toFixed(2)}
   d+="Z";
  }
  return d;
 }).filter(Boolean);
}
function addCaribbeanInset(){
 if(continentId!=="americas")return;
 const codes=["BS","CU","JM","HT","DO","AG","KN","DM","LC","VC","BB","GD","TT"];
 const bounds={minLon:-90,maxLon:-58,minLat:8,maxLat:28};
 const x=24,y=190,w=270,h=190,cosInset=Math.cos(18*Math.PI/180);
 const rawW=(bounds.maxLon-bounds.minLon)*cosInset,rawH=bounds.maxLat-bounds.minLat;
 const k=Math.min((w-24)/rawW,(h-42)/rawH);
 const ox=x+(w-rawW*k)/2,oy=y+28+(h-42-rawH*k)/2;
 const insetProject=pt=>[ox+(pt[0]-bounds.minLon)*cosInset*k,oy+(bounds.maxLat-pt[1])*k];
 const frame=svgEl("rect",{x,y,width:w,height:h,rx:5,class:"caribbean-inset-frame"});
 const title=svgEl("text",{x:x+12,y:y+19,class:"caribbean-inset-title"});title.textContent="KARIBIAN SUURENNOS";
 const group=svgEl("g");
 for(const code of codes){
  const country=countryList.find(item=>item.code===code);if(!country)continue;
  const feature=window.__karttapalloFeatures?.find(item=>item.properties.iso_a2===code);
  if(!feature)continue;
  const paths=polygonPathsWithProject(feature.geometry,insetProject,bounds);
  for(const d of paths){
   const path=svgEl("path",{d,fill:color(code),class:"caribbean-country","aria-label":country.name});
   path.addEventListener("click",()=>choose(country));group.appendChild(path);
  }
  // Suuret saaret valitaan suoraan niiden karttamuodoista.
  // Vain pienimmille saarivaltioille tehdään erilliset, toisistaan erotetut pallukat.
  const markerOffsets={
   AG:[24,-20], KN:[4,-32], DM:[23,-10], LC:[34,5],
   VC:[24,22], BB:[43,35], GD:[10,43], TT:[35,53]
  };
  const offset=markerOffsets[code];
  if(offset){
   const all=collectCoords(feature.geometry);
   const cx=all.reduce((sum,p)=>sum+insetProject(p)[0],0)/all.length;
   const cy=all.reduce((sum,p)=>sum+insetProject(p)[1],0)/all.length;
   const mx=cx+offset[0],my=cy+offset[1];
   group.appendChild(svgEl("line",{x1:cx,y1:cy,x2:mx,y2:my,class:"caribbean-marker-link"}));
   const dot=svgEl("circle",{cx:mx,cy:my,r:6,class:"small-target caribbean-dot",tabindex:"0",role:"button","aria-label":country.name});
   dot.addEventListener("click",()=>choose(country));
   dot.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose(country)}});
   group.appendChild(dot);
  }
 }
 const regionTopLeft=project([bounds.minLon,bounds.maxLat]),regionBottomRight=project([bounds.maxLon,bounds.minLat]);
 const region=svgEl("rect",{x:regionTopLeft[0],y:regionTopLeft[1],width:regionBottomRight[0]-regionTopLeft[0],height:regionBottomRight[1]-regionTopLeft[1],class:"caribbean-region"});
 const connector1=svgEl("line",{x1:x+w,y1:y+30,x2:regionTopLeft[0],y2:regionTopLeft[1],class:"caribbean-connector"});
 const connector2=svgEl("line",{x1:x+w,y1:y+h-18,x2:regionBottomRight[0],y2:regionBottomRight[1],class:"caribbean-connector"});
 const inset=svgEl("g",{class:"caribbean-inset"});
 inset.append(frame,title,group);
 map.append(region,connector1,connector2,inset);
}
function collectCoords(geometry){
 const out=[];
 const walk=value=>{
  if(!Array.isArray(value))return;
  if(value.length>=2&&typeof value[0]==="number"&&typeof value[1]==="number"){out.push(value);return}
  for(const item of value)walk(item);
 };
 walk(geometry.coordinates);
 return out;
}
const smallCodes=new Set(config.assistedCountries||[]);
function smallCountryPoint(geometry){
 const pts=collectCoords(geometry);
 if(!pts.length)return null;
 const x=pts.reduce((a,p)=>a+p[0],0)/pts.length;
 const y=pts.reduce((a,p)=>a+p[1],0)/pts.length;
 return project([x,y]);
}
function color(code){
 if(countryColors[code])return countryColors[code];
 let n=0;for(const c of code)n=(n*31+c.charCodeAt(0))>>>0;
 return palette[n%palette.length];
}
function shuffle(items){
 const a=[...items];
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a;
}
function updateProgress(){
 const total=countryList.length;
 const done=answeredCountries.size;
 document.getElementById("progress-count").textContent=`${done} / ${total} MAATA`;
 document.getElementById("progress-fill").style.height=`${Math.min(100,done/total*100)}%`;
}
function updateStats(){
 scoreEl.textContent=`${score} p`;
 timerEl.textContent=`${timeLeft} s`;
 livesEl.textContent="❤️".repeat(lives);

}
function showReward(points,bonus,extraLife=false){
 rewardEl.textContent=`+${points} PISTETTÄ${bonus?"  ·  +3 SEKUNTIA":""}${extraLife?"  ·  +1 ELÄMÄ":""}`;
 rewardEl.classList.remove("show");
 void rewardEl.offsetWidth;
 rewardEl.classList.add("show");
 scoreEl.classList.remove("score-pop");
 void scoreEl.offsetWidth;
 scoreEl.classList.add("score-pop");
 window.setTimeout(()=>scoreEl.classList.remove("score-pop"),420);
}
function askNext(){
 if(!running)return;
 if(roundIndex>=round.length){
  if(practiceMode){endPractice();return}
  round=shuffle(countryList);roundIndex=0;
 }
 current=round[roundIndex++];
 wrongAttempts=0;
 answerLocked=false;
 question.classList.remove("wrong-answer");
 questionStartedAt=performance.now();
 question.textContent=current.name.toLocaleUpperCase("fi-FI");
 document.getElementById("prompt-label").textContent=practiceMode?"HARJOITTELE – ETSI MAA":"ETSI KARTALTA";
 updateProgress();
 updateStats();
}
function flash(country,kind){
 country.path.classList.remove("correct-flash","wrong-flash");
 country.path.classList.add(kind);
 window.setTimeout(()=>country.path.classList.remove(kind),360);
}
function choose(country){
 if(!running||answerLocked||!current)return;
 answerLocked=true;
 if(practiceMode){
  if(country.code===current.code){
   flash(country,"correct-flash");
   playCorrectSound();
   answeredCountries.add(country.code);
   updateProgress();
   feedbackTimeout=window.setTimeout(()=>{if(running)askNext()},650);
  }else{
   wrongAttempts++;
   playWrongSound();
   question.textContent=country.name.toLocaleUpperCase("fi-FI");
   question.classList.add("wrong-answer");
   feedbackTimeout=window.setTimeout(()=>{
    if(!running)return;
    question.classList.remove("wrong-answer");
    question.textContent=current.name.toLocaleUpperCase("fi-FI");
    if(wrongAttempts>=3){
     const dot=[...targets.children].find(item=>item.getAttribute("aria-label")===current.name);
     if(dot)dot.classList.add("answer-reveal");
     current.group.querySelectorAll("path").forEach(path=>path.classList.add("answer-reveal"));
     feedbackTimeout=window.setTimeout(()=>{
      current.group.querySelectorAll("path").forEach(path=>path.classList.remove("answer-reveal"));
      if(dot)dot.classList.remove("answer-reveal");
      if(running)askNext();
     },2200);
    }else{
     answerLocked=false;
    }
   },650);
  }
  return;
 }
 if(country.code===current.code){
  const elapsed=(performance.now()-questionStartedAt)/1000;
  const bonus=elapsed<5;
  const points=Math.max(10,110-Math.ceil(elapsed)*10);
  score+=points;
  if(bonus)timeLeft+=3;
  answeredCountries.add(country.code);
  let extraLife=false;
  if(answeredCountries.size>0 && answeredCountries.size%20===0){lives++;extraLife=true;}
  flash(country,"correct-flash");
  playCorrectSound();
  updateStats();
  updateProgress();
  showReward(points,bonus,extraLife);
  if(answeredCountries.size>=countryList.length){feedbackTimeout=window.setTimeout(()=>endGame(`Kaikki ${countryList.length} maata tunnistettu!`),900);}
  else{feedbackTimeout=window.setTimeout(()=>{if(running)askNext()},650);}
 }else{
  lives--;
  playWrongSound();

  // Näytä vain väärän maan nimi kysymyksen paikalla; oikea kysymys säilyy taustalla.
  question.textContent=country.name.toLocaleUpperCase("fi-FI");
  question.classList.add("wrong-answer");
  updateStats();

  if(lives<=0){
   // Näytä oikea vastaus kartalla ennen pelin päättymistä.
   question.classList.remove("wrong-answer");
   question.textContent=current.name.toLocaleUpperCase("fi-FI");
   const countryDot=[...targets.children].find(dot=>dot.getAttribute("aria-label")===current.name);
   if(countryDot)countryDot.classList.add("answer-reveal");
   current.group.querySelectorAll("path").forEach(path=>path.classList.add("answer-reveal"));
   feedbackTimeout=window.setTimeout(()=>{
    current.group.querySelectorAll("path").forEach(path=>path.classList.remove("answer-reveal"));
    if(countryDot)countryDot.classList.remove("answer-reveal");
    endGame("Elämät loppuivat.");
   },2500);
  }else{
   feedbackTimeout=window.setTimeout(()=>{
    question.classList.remove("wrong-answer");
    if(current)question.textContent=current.name.toLocaleUpperCase("fi-FI");
    answerLocked=false;
   },750);
  }
 }
}
function launchFireworks(){
 const layer=document.getElementById("fireworks");
 layer.style.display="block";
 const colors=["#ff4d6d","#ffd43b","#4dabf7","#69db7c","#da77f2","#ffffff"];
 for(let burst=0;burst<7;burst++){
  const cx=12+Math.random()*76,cy=18+Math.random()*55;
  for(let i=0;i<24;i++){
   const angle=Math.PI*2*i/24;
   const distance=55+Math.random()*95;
   const spark=document.createElement("i");
   spark.className="firework";
   spark.style.left=cx+"%";spark.style.top=cy+"%";
   spark.style.color=colors[(Math.random()*colors.length)|0];
   spark.style.background="currentColor";
   spark.style.setProperty("--dx",Math.cos(angle)*distance+"px");
   spark.style.setProperty("--dy",Math.sin(angle)*distance+"px");
   spark.style.animationDelay=(burst*.22)+"s";
   layer.appendChild(spark);
   setTimeout(()=>spark.remove(),1800+burst*220);
  }
 }
 document.getElementById("victory-banner").style.display="block";
 setTimeout(()=>{layer.style.display="none";layer.innerHTML="";document.getElementById("victory-banner").style.display="none"},4300);
}
function endPractice(){
 if(!running||!practiceMode)return;
 running=false;
 clearInterval(timerInterval);timerInterval=null;
 clearTimeout(feedbackTimeout);feedbackTimeout=null;
 stopBackgroundMusic();
 question.classList.remove("wrong-answer");
 question.textContent="HARJOITTELU VALMIS!";
 document.getElementById("result-title").textContent="HIENOSTI HARJOITELTU!";
 document.getElementById("result-score").textContent=answeredCountries.size+" / "+countryList.length;
 document.getElementById("result-detail").textContent="Kävit läpi kaikki "+countryList.length+" maata. Voit harjoitella uudelleen tai siirtyä pelaamaan.";
 document.getElementById("again").textContent="HARJOITTELE UUDELLEEN";
 result.style.display="flex";
 document.getElementById("progress-count").textContent=answeredCountries.size+" / "+countryList.length+" HARJOITELTU";
}
function stopPractice(){
 if(!practiceMode)return;
 running=false;
 clearInterval(timerInterval);timerInterval=null;
 clearTimeout(feedbackTimeout);feedbackTimeout=null;
 stopBackgroundMusic();
 practiceMode=false;
 document.getElementById("game").classList.remove("practice-mode");
 practiceToggle.hidden=true;playModeButton.hidden=true;restartButton.hidden=false;
 result.style.display="none";startScreen.style.display="flex";
 question.classList.remove("wrong-answer");
 question.textContent=config.name.toLocaleUpperCase("fi-FI");
 document.getElementById("prompt-label").textContent="VALITSE PELITAPA";
 document.getElementById("start-description").textContent="Valitse harjoittelu tai pelaa 60 sekunnin haastetila kolmella elämällä.";
 document.getElementById("again").textContent="PELAA UUDELLEEN";
}
function endGame(reason){
 if(!running)return;
 const victory=reason===`Kaikki ${countryList.length} maata tunnistettu!`;
 running=false;clearInterval(timerInterval);timerInterval=null;clearTimeout(feedbackTimeout);feedbackTimeout=null;stopBackgroundMusic();
 if(victory){
  score+=100;
  playAudio(victoryAudio);
  launchFireworks();
 }
 question.classList.remove("wrong-answer");
 question.textContent="KIERROS PÄÄTTYI";
 document.getElementById("result-title").textContent=victory?config.name.toLocaleUpperCase("fi-FI")+" HALLUSSA!":reason;
 document.getElementById("result-score").textContent=score;
 document.getElementById("result-detail").textContent=victory?`Kaikki ${countryList.length} maata tunnistettu! Saat 100 bonuspistettä. Lopputulos: ${score} pistettä.`:`Kokonaispisteet: ${score}. Oikeita vastauksia: ${answeredCountries.size}.`;
 result.style.display="flex";
 nicknameForm.hidden=true;
 document.getElementById("progress-count").textContent=`${answeredCountries.size} / ${countryList.length} VALMISTA`;
 checkRecordQualification(score);
}
function prepareSession(isPractice){
 if(countryList.length===0)return false;
 clearInterval(timerInterval);timerInterval=null;
 clearTimeout(feedbackTimeout);feedbackTimeout=null;
 result.style.display="none";startScreen.style.display="none";
 practiceMode=isPractice;
 document.getElementById("game").classList.toggle("practice-mode",practiceMode);
 practiceToggle.hidden=!practiceMode;playModeButton.hidden=!practiceMode;restartButton.hidden=practiceMode;
 practiceToggle.textContent="LOPETA HARJOITTELU";
 startBackgroundMusic();
 if(!document.fullscreenElement && document.documentElement.requestFullscreen){document.documentElement.requestFullscreen().catch(()=>{});}
 score=0;lives=3;timeLeft=60;running=true;answerLocked=false;wrongAttempts=0;answeredCountries.clear();
 document.getElementById("fireworks").style.display="none";document.getElementById("fireworks").innerHTML="";document.getElementById("victory-banner").style.display="none";updateProgress();
 round=shuffle(countryList);roundIndex=0;
 startButton.disabled=false;
 if(practiceMode){
  document.getElementById("prompt-label").textContent="HARJOITTELE – ETSI MAA";
  timerEl.textContent="HARJOITTELU";scoreEl.textContent="";livesEl.textContent="";
 }else{
  document.getElementById("prompt-label").textContent="ETSI KARTALTA";
 }
 askNext();
 return true;
}
function startGame(){
 if(!prepareSession(false))return;
 if(!document.fullscreenElement && document.documentElement.requestFullscreen){document.documentElement.requestFullscreen().catch(()=>{});}
 timerInterval=window.setInterval(()=>{
  if(!running)return;
  timeLeft=Math.max(0,timeLeft-1);updateStats();
  if(timeLeft<=0)endGame("Aika loppui!");
 },1000);
}
async function loadMap(){
 try{
  const response=await fetch("data/"+config.geojson);
  if(!response.ok)throw new Error(`Kartta-aineiston lataus epäonnistui (${response.status}).`);
  const data=await response.json();
  if(continentId==="americas"){
   const usaResponse=await fetch("data/usa.geojson");
   if(!usaResponse.ok)throw new Error("Yhdysvaltojen kartta-aineiston lataus epäonnistui ("+usaResponse.status+").");
   const usaData=await usaResponse.json();
   data.features=data.features.filter(feature=>feature.properties.iso_a2!=="US").concat(usaData.features);
  }
  window.__karttapalloFeatures=data.features;
  for(const feature of data.features){
   const code=feature.properties.iso_a2;
   if(!names[code])continue;
   const paths=polygonPaths(feature.geometry);
   if(!paths.length)continue;
   const group=svgEl("g");
   for(const d of paths){
    const path=svgEl("path",{d,fill:color(code),class:"country","aria-label":names[code]});
    group.appendChild(path);
   }
   layer.appendChild(group);
   const country={code,name:names[code],paths,group,path:group.querySelector("path")};
   // Kaikki saman maan saaret ja alueet reagoivat yhtenä vastauksena.
   for(const path of group.querySelectorAll("path")){
    path.addEventListener("click",()=>choose(country));
   }
   if(smallCodes.has(code)&&!(continentId==="americas"&&["BS","CU","JM","HT","DO","AG","KN","DM","LC","VC","BB","GD","TT"].includes(code))){
    const pos=smallCountryPoint(feature.geometry);
    if(pos){
     // Hongkong ja Macao ovat kartalla lähes vierekkäin: erotetaan apupallukat.
     const markerOffsets={HK:[15,-11],MO:[-15,11]};
     const offset=markerOffsets[code]||[0,0];
     if(offset[0]||offset[1]){
      targets.appendChild(svgEl("line",{x1:pos[0],y1:pos[1]+6,x2:pos[0]+offset[0],y2:pos[1]+6+offset[1],class:"small-target-link"}));
     }
     const dot=svgEl("circle",{cx:pos[0]+offset[0],cy:pos[1]+6+offset[1],r:9,class:"small-target",tabindex:"0",role:"button","aria-label":names[code]});
     dot.addEventListener("click",()=>choose(country));
     dot.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose(country)}});
     targets.appendChild(dot);
    }
   }
   countryList.push(country);
  }
  addCaribbeanInset();
  updateStats();
  document.getElementById("progress-count").textContent=`${countryList.length} MAATA VALMIINA`;
 }catch(error){
  question.textContent="KARTTAA EI VOITU LADATA";
  document.getElementById("progress-count").textContent="KARTTAVIRHE";
  startButton.disabled=true;
  console.error(error);
 }
}
startButton.addEventListener("click",startGame);
practiceStartButton.addEventListener("click",()=>prepareSession(true));
practiceToggle.addEventListener("click",stopPractice);
playModeButton.addEventListener("click",startGame);
againButton.addEventListener("click",()=>practiceMode?prepareSession(true):startGame());
restartButton.addEventListener("click",startGame);
musicToggle.addEventListener("click",toggleMusic);
updateMusicButton();
document.getElementById("leaderboard-continent").textContent=(config.name.toLocaleUpperCase("fi-FI")+" TOP 5");
document.getElementById("leaderboard-continent").textContent=config.name.toLocaleUpperCase("fi-FI")+" TOP 5";
document.title=config.identifyTitle||("Tunnista "+config.name);
document.getElementById("game-heading").textContent=config.identifyTitle||("Tunnista "+config.name);
document.getElementById("game-heading").textContent=config.identifyTitle||("Tunnista "+config.name);
loadLeaderboard();
loadMap();
