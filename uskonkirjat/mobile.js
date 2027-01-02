// Mobiilikäyttöliittymä (enintään 900 px). Ladataan index.html:n lopussa.
(function(){
const $ = id => document.getElementById(id);

const css = document.createElement("style");
css.textContent = `
#mobileTabs, #readClose, .mobileOnly { display:none; }
@media (max-width:900px){
  #topbar { flex-wrap:wrap !important; }
  #resetBtn, #controls > button:not(#settingsBtn):not(#helpBtn):not(#installAppBtn):not(#highlightTextBtn) { display:none; }
  #helpBtn, #installAppBtn { padding:6px 9px; font-size:13px; }
  .searchBox { flex:1 1 0 !important; min-width:0 !important; width:auto !important; }
  #lutherTopBar { order:4; width:100%; }
  .mobileOnly { display:block; width:100%; margin-top:8px; padding:10px; }
  #mobileTabs { display:flex; position:fixed; left:0; right:0; bottom:0; height:56px;
    background:#fff; border-top:1px solid #ccc; z-index:1600; }
  #mobileTabs button { flex:1; border:0; background:none; color:#555; font-size:14px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; padding:3px 0; }
  #mobileTabs .mobilePortraitIcon { width:27px; height:27px; border-radius:50%; object-fit:cover; display:block; }
  #mobileTabs .mobileBookIcon { width:27px; height:27px; display:flex; align-items:center; justify-content:center; font-size:23px; line-height:1; }
  #mobileTabs .mobileTabCaption { font-size:9px; line-height:1.1; }
  #mobileTabs button.on { color:#1a4; font-weight:700; box-shadow:inset 0 3px #1a4; }
  #mobileTabs button.mobileHome { flex:0 0 44px; font-size:21px; color:#777; }
  #reader { padding-bottom:60px; }
  #library { height:auto !important; bottom:56px; }
  #biblePanel .text { padding-bottom:60px; }
  #bibleNav { display:none !important; } /* Luku vaihtuu mobiilissa pyyhkäisemällä. */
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
  #container, #reader {
    display:block !important;
    height:auto !important;
    min-height:0 !important;
    max-height:none !important;
    overflow:visible !important;
  }
  /* Älä pakota Luther-paneelia näkyviin: updatePanels ohjaa välilehtien näkyvyyttä. */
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
  /* Raamatun viite- ja seliteikkuna pysyy aina puhelimen näytön sisällä. */
  #biblePopup.footnotePopup {
    position:fixed !important;
    z-index:3000;
    max-width:calc(100vw - 24px) !important;
    max-height:calc(100dvh - 24px) !important;
    overflow-y:auto !important;
    overscroll-behavior:contain;
  }
  #mobileLutherPages {
    display:none;
    position:fixed;
    top:10px;
    left:10px;
    z-index:2600;
    max-width:calc(100vw - 64px);
    padding:6px 9px;
    border:1px solid #aaa;
    border-radius:9px;
    background:rgba(255,255,255,.96);
    color:#222;
    box-shadow:0 2px 10px rgba(0,0,0,.18);
  }
  #mobileLutherPages button {
    border:0;
    border-radius:6px;
    padding:7px 10px;
    background:#eee;
    color:#222;
    font-size:14px;
  }
  #mobileLutherPageSlider {
    display:none;
    width:min(240px,calc(100vw - 92px));
    margin:8px 2px 2px;
    vertical-align:middle;
  }
  #mobileLutherPages.open #mobileLutherPageSlider { display:block; }
  body.readMode.lutherPagesAvailable #mobileLutherPages { display:block; }
  body.dark #mobileLutherPages, body.bg-dark #mobileLutherPages {
    background:rgba(28,28,28,.97);
    color:#eee;
    border-color:#555;
  }
  body.dark #mobileLutherPages button, body.bg-dark #mobileLutherPages button {
    background:#333;
    color:#eee;
  }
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

// Lutherin sivuselailu myös koko näytön lukutilassa.
const pageTools = document.createElement("div");
pageTools.id = "mobileLutherPages";
const pageToggle = add(pageTools, "button", "Sivut ▾", "", () => {
  pageTools.classList.toggle("open");
  pageToggle.textContent = pageTools.classList.contains("open") ? "Sivut ▴" : "Sivut ▾";
});
const pageSlider = document.createElement("input");
pageSlider.type = "range";
pageSlider.id = "mobileLutherPageSlider";
pageSlider.min = "1";
pageSlider.max = $("pageSlider") ? $("pageSlider").max : "100";
pageSlider.value = $("pageSlider") ? $("pageSlider").value : "1";
pageSlider.addEventListener("input", () => {
  const originalSlider = $("pageSlider");
  if (!originalSlider) return;
  originalSlider.value = pageSlider.value;
  originalSlider.dispatchEvent(new Event("input", { bubbles:true }));
});
pageTools.appendChild(pageSlider);
document.body.appendChild(pageTools);

function syncPageTools(){
  const lutherVisible = $("toggleLuther") && $("toggleLuther").checked &&
    $("lutherPanel") && $("lutherPanel").style.display !== "none";
  document.body.classList.toggle("lutherPagesAvailable", !!lutherVisible);
  const originalSlider = $("pageSlider");
  if (originalSlider) {
    pageSlider.max = originalSlider.max || "100";
    pageSlider.value = originalSlider.value || "1";
  }
}
const originalReadMode = window.toggleReadMode;
if (typeof originalReadMode === "function") {
  window.toggleReadMode = function(){
    originalReadMode();
    syncPageTools();
  };
}
const originalUpdateCurrentPage = window.updateCurrentPage;
if (typeof originalUpdateCurrentPage === "function") {
  window.updateCurrentPage = function(){
    originalUpdateCurrentPage();
    syncPageTools();
  };
}
window.addEventListener("scroll", () => {
  const originalSlider = $("pageSlider");
  if (originalSlider) pageSlider.value = originalSlider.value || "1";
}, { passive:true });
document.addEventListener("scroll", () => {
  const originalSlider = $("pageSlider");
  if (originalSlider) pageSlider.value = originalSlider.value || "1";
}, { passive:true, capture:true });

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

Object.keys(names).forEach(k => {
  const button = add(tabs, "button", "", "", () => show(k));
  button.dataset.key = k;
  button.title = names[k];
  button.setAttribute("aria-label", names[k]);
  if (k === "Bible") {
    const icon = document.createElement("span");
    icon.className = "mobileBookIcon";
    icon.textContent = "📖";
    button.appendChild(icon);
  } else {
    const img = document.createElement("img");
    img.className = "mobilePortraitIcon";
    img.src = k === "Lestadius" ? "img/lestadius-head.svg" : "img/luther-head.svg";
    img.alt = "";
    button.appendChild(img);
  }
  const caption = document.createElement("span");
  caption.className = "mobileTabCaption";
  caption.textContent = names[k];
  button.appendChild(caption);
});
const homeButton = add(tabs, "button", "↻", "mobileHome", () => {
  resetView();
  library(true);
  sync();
});
homeButton.title = "Takaisin alkuvalikkoon";
homeButton.setAttribute("aria-label", "Takaisin alkuvalikkoon");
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
window.updatePanels = function(){ original(); sync(); syncPageTools(); };
Object.keys(names).forEach(k => $("toggle"+k).addEventListener("change", sync));
sync();
syncPageTools();
})();