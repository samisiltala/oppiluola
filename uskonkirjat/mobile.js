// Mobiilikäyttöliittymä (enintään 900 px). Ladataan index.html:n lopussa.
(function(){
const $ = id => document.getElementById(id);

const css = document.createElement("style");
css.textContent = `
#mobileTabs, #readClose, .mobileOnly { display:none; }
@media (max-width:900px){
  #topbar { flex-wrap:wrap !important; }
  #resetBtn, #controls > button:not(#settingsBtn) { display:none; }
  .searchBox { flex:1 1 0 !important; min-width:0 !important; width:auto !important; }
  #lutherTopBar { order:4; width:100%; }
  .mobileOnly { display:block; width:100%; margin-top:8px; padding:10px; }
  #mobileTabs { display:flex; position:fixed; left:0; right:0; bottom:0; height:56px;
    background:#fff; border-top:1px solid #ccc; z-index:1600; }
  #mobileTabs button { flex:1; border:0; background:none; color:#555; font-size:14px; }
  #mobileTabs button.on { color:#1a4; font-weight:700; box-shadow:inset 0 3px #1a4; }
  #reader { padding-bottom:60px; }
  #library { height:auto !important; bottom:56px; }
  #biblePanel .text { padding-bottom:60px; }
  #bibleNav { position:fixed; left:0; right:0; bottom:56px; margin:0; padding:6px 12px;
    background:#fff; border-top:1px solid #ddd; z-index:1000; }
  #bibleNav button { padding:10px 18px; }
  /* Luther käyttää mobiilissa dokumentin omaa vieritystä, ei sisäistä paneelia. */
  html, body {
    height:auto !important;
    min-height:100% !important;
    overflow-x:hidden !important;
    overflow-y:auto !important;
  }
  body { position:relative !important; }
  #container, #reader, #lutherPanel, #lutherPanel.panel {
    display:block !important;
    height:auto !important;
    min-height:0 !important;
    max-height:none !important;
    overflow:visible !important;
  }
  #lutherPanel {
    width:100% !important;
  }
  #lutherPanel .text {
    position:static !important;
    display:block !important;
    width:100% !important;
    height:auto !important;
    min-height:0 !important;
    max-height:none !important;
    overflow:visible !important;
    flex:none !important;
    -webkit-overflow-scrolling:auto !important;
    touch-action:pan-y;
    padding-bottom:84px !important;
  }
  body.dark #mobileTabs, body.dark #bibleNav,
  body.bg-dark #mobileTabs, body.bg-dark #bibleNav { background:#1a1a1a; border-color:#333; }
  body.dark #mobileTabs button:not(.on), body.bg-dark #mobileTabs button:not(.on) { color:#bbb; }
  body.readMode #mobileTabs { display:none; }
  body.readMode #reader { padding-bottom:0; }
  body.readMode #bibleNav { bottom:0; }
  body.readMode #readClose { display:block; position:fixed; top:10px; right:10px; z-index:2500;
    width:40px; height:40px; border-radius:20px; border:1px solid #999; background:#fffc; }
}`;
document.head.appendChild(css);

function add(parent, tag, text, cls, onclick){
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = cls;
  el.onclick = onclick;
  parent.appendChild(el);
  return el;
}

// Asetusvalikkoon siirretyt toiminnot
const settings = $("settingsPanel");
add(settings, "button", "📖 Lukutila", "mobileOnly", () => { settings.style.display="none"; toggleReadMode(); });
add(settings, "button", "🌙 Yötila", "mobileOnly", () => toggleDark());
add(settings, "button", "↻ Palauta", "mobileOnly", () => { settings.style.display="none"; resetView(); sync(); });

add(document.body, "button", "✕", "", () => {
  document.body.classList.remove("readMode");
  $("topbar").style.display = "";
  if(document.fullscreenElement) document.exitFullscreen();
}).id = "readClose";

// Alapalkki
const names = { Bible:"Raamattu", Lestadius:"Lestadius", Luther:"Luther" };
const lists = { Bible:"bibleBooks", Lestadius:"sermonList", Luther:"lutherBooks", Search:"sermonList" };
const tabs = document.body.appendChild(document.createElement("nav"));
tabs.id = "mobileTabs";

function library(open){
  $("library").style.top = $("topbar").offsetHeight + "px";
  $("library").classList.toggle("open", open);
  $("menuOverlay").classList.toggle("open", open);
}

function show(key){
  const wasActive = $("toggle"+key).checked && !$("library").classList.contains("open");
  Object.keys(names).forEach(k => $("toggle"+k).checked = k === key);
  updatePanels();
  const empty = !document.querySelector("#"+key.toLowerCase()+"Panel .text").innerHTML.trim();
  const openList = empty || wasActive;
  library(openList);
  if(openList) $(lists[key]).scrollIntoView({block:"center"});
  else $("reader").classList.remove("readerHome");
}

Object.keys(names).forEach(k => add(tabs, "button", names[k], "", () => show(k)).dataset.key = k);
add(tabs, "button", "Haku", "", () => {
  library(true);
  $(lists.Search).scrollIntoView({block:"start"});
  $("search").focus();
});

function sync(){
  tabs.querySelectorAll("[data-key]").forEach(b =>
    b.classList.toggle("on", $("toggle"+b.dataset.key).checked));
}
const original = window.updatePanels;
window.updatePanels = function(){ original(); sync(); };
Object.keys(names).forEach(k => $("toggle"+k).addEventListener("change", sync));
sync();
})();