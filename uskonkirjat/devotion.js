/* =============================
PÄIVÄN HARTAUS
============================= */

(function(){
    "use strict";

    const BOOKS = {
        "mannaa-jumalan-lapsille": { title:"Mannaa Jumalan lapsille", file:"data/mannaa-jumalan-lapsille.json" },
        "jalokivikokoelma": { title:"Jalokivikokoelma", file:"data/jalokivikokoelma.json" },
        "hengellinen-aarre-aitta": { title:"Hengellinen aarre-aitta", file:"data/hengellinen-aarre-aitta.json" }
    };

    const BOOK_KEY = "uskonkirjat_default_devotion_book";
    const LAST_BOOK_KEY = "uskonkirjat_last_devotion_book";
    const START_KEY = "uskonkirjat_open_devotion_on_start";
    const cache = {};

    function localDateKey(date){
        return String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
    }
    function formatDate(date){
        return new Intl.DateTimeFormat("fi-FI",{day:"numeric",month:"long",year:"numeric"}).format(date);
    }
    function selectedBook(){
        const saved=localStorage.getItem(LAST_BOOK_KEY) || localStorage.getItem(BOOK_KEY);
        return BOOKS[saved] ? saved : "mannaa-jumalan-lapsille";
    }
    async function getBook(id){
        if(cache[id]) return cache[id];
        const response=await fetch(BOOKS[id].file);
        if(!response.ok) throw new Error("Tiedostoa ei löytynyt: "+BOOKS[id].file);
        const data=await response.json();
        if(!data || !data.days) throw new Error("Hartauskirjan JSON-rakenne ei ole kelvollinen.");
        cache[id]=data;
        return data;
    }
    function setActivePanel(){
        ["toggleBible","toggleLuther","toggleLestadius"].forEach(id=>{
            const el=document.getElementById(id); if(el) el.checked=false;
        });
        const toggle=document.getElementById("toggleDevotion");
        if(toggle) toggle.checked=true;
        if(typeof updatePanels==="function") updatePanels();
        document.getElementById("devotionPanel").style.display="block";
        document.getElementById("startScreen")?.classList.add("hide");
        if(typeof closeLibraryMobile==="function") closeLibraryMobile();
    }
    function renderMessage(message,title){
        const root=document.getElementById("devotionContent");
        root.innerHTML="";
        const heading=document.createElement("h2"); heading.textContent=title || "Päivän hartaus";
        const box=document.createElement("p"); box.className="devotionMissing"; box.textContent=message;
        root.append(heading,box);
    }
    function renderDevotion(bookId,date){
        // Päivitä aktiivisen hartausnäkymän tunniste myös päiväsiirtymissä.
        // Tallennukset ja korostukset käyttävät näitä tietoja kohteen yksilöintiin.
        window.__currentDevotionBookId=bookId;
        window.__currentDevotionDate=[date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
        const root=document.getElementById("devotionContent");
        const entry=cache[bookId].days[localDateKey(date)];
        root.innerHTML="";

        const header=document.createElement("div");
        header.className="devotionHeader";
        const tabs=document.createElement("div");
        tabs.className="devotionBookTabs";
        Object.keys(BOOKS).forEach(id=>{
            const tab=document.createElement("button");
            tab.type="button"; tab.textContent=BOOKS[id].title;
            if(id===bookId) tab.classList.add("active");
            tab.addEventListener("click",()=>openDevotion(id,date));
            tabs.appendChild(tab);
        });
        const autoLabel=document.createElement("label");
        autoLabel.className="devotionAutoStart";
        const auto=document.createElement("input");
        auto.type="checkbox"; auto.id="openDevotionOnStart";
        auto.checked=localStorage.getItem(START_KEY)==="true";
        auto.addEventListener("change",()=>localStorage.setItem(START_KEY,String(auto.checked)));
        autoLabel.append(auto,"Avaa hartaus sovellusta avattaessa");
        header.append(tabs,autoLabel);
        root.appendChild(header);

        const toolbar=document.createElement("div");
        toolbar.className="devotionToolbar";
        const prev=document.createElement("button"); prev.type="button"; prev.textContent="‹ Edellinen päivä";
        prev.addEventListener("click",()=>{const d=new Date(date);d.setDate(d.getDate()-1);renderDevotion(bookId,d);});
        const today=document.createElement("button"); today.type="button"; today.textContent="Tänään";
        today.addEventListener("click",()=>renderDevotion(bookId,new Date()));
        const next=document.createElement("button"); next.type="button"; next.textContent="Seuraava päivä ›";
        next.addEventListener("click",()=>{const d=new Date(date);d.setDate(d.getDate()+1);renderDevotion(bookId,d);});
        toolbar.append(prev,today,next);

        const heading=document.createElement("h2"); heading.textContent=BOOKS[bookId].title;
        const dateLine=document.createElement("div"); dateLine.className="devotionDate"; dateLine.textContent=formatDate(date);
        root.append(toolbar,heading,dateLine);

        if(!entry){
            const missing=document.createElement("p"); missing.className="devotionMissing";
            missing.textContent="Tämän päivän hartaus puuttuu tästä kirjasta."; root.appendChild(missing); return;
        }
        const title=document.createElement("div"); title.className="devotionTitle"; title.textContent=entry.title || formatDate(date); root.appendChild(title);
        if(entry.bible){const bible=document.createElement("div");bible.className="devotionBible";bible.textContent=entry.bible;root.appendChild(bible);}
        const body=document.createElement("div"); body.className="devotionText";
        String(entry.text||"").split(/\n\s*\n/).forEach(paragraph=>{
            if(paragraph.trim()){const p=document.createElement("p");p.textContent=paragraph.trim();body.appendChild(p);}
        });
        root.appendChild(body);
        // Hartauskirjan teksti käyttää samoja tallennettuja lukuasetuksia kuin muut tekstit.
        if(typeof applySavedFont==="function"){
            applySavedFont(localStorage.getItem("readerFont") || "georgia");
        }
        if(typeof applyReaderFontSize==="function"){
            applyReaderFontSize();
        }
    }
    async function openDevotion(bookId,date){
        bookId=BOOKS[bookId] ? bookId : selectedBook();
        date=date || new Date();
        window.__currentDevotionBookId=bookId;
        window.__currentDevotionDate=[date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
        localStorage.setItem(LAST_BOOK_KEY,bookId);
        localStorage.setItem(BOOK_KEY,bookId);
        setActivePanel();
        renderMessage("Hartauskirjaa ladataan…",BOOKS[bookId].title);
        try{await getBook(bookId);renderDevotion(bookId,date);}
        catch(error){console.error("Päivän hartautta ei voitu avata:",error);renderMessage("Hartauskirjaa ei voitu ladata. Tarkista, että JSON-tiedosto on uskonkirjat/data-kansiossa ja että tiedostonimi on oikein.",BOOKS[bookId].title);}
    }
    window.openDevotion=openDevotion;

    window.openDefaultHome=function(){
        if(localStorage.getItem(START_KEY)==="true"){openDevotion(selectedBook(),new Date());return;}
        document.getElementById("toggleBible").checked=true;
        updatePanels();
        showBibleChapter("gen",1);
    };

    document.addEventListener("DOMContentLoaded",()=>{
        const toggle=document.getElementById("toggleDevotion");
        if(toggle){
            // Mobiilissa koko rivin napautus avaa hartauden heti.
            const heading=toggle.closest(".devotionSidebarHeading");
            const openFromSidebar=(event)=>{
                event.preventDefault();
                toggle.checked=true;
                openDevotion(selectedBook(),new Date());
            };
            if(heading){
                heading.addEventListener("click",openFromSidebar);
            }else{
                toggle.addEventListener("click",openFromSidebar);
            }
        }
    });
})();