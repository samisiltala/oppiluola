/* =============================
PÄIVÄN HARTAUS
============================= */

(function(){
    "use strict";

    const BOOKS = {
        "mannaa-jumalan-lapsille": {
            title: "Mannaa Jumalan lapsille",
            file: "data/mannaa-jumalan-lapsille.json"
        },
        "jalokivikokoelma": {
            title: "Jalokivikokoelma",
            file: "data/jalokivikokoelma.json"
        },
        "hengellinen-aarre-aitta": {
            title: "Hengellinen aarre-aitta",
            file: "data/hengellinen-aarre-aitta.json"
        }
    };

    const BOOK_KEY = "uskonkirjat_default_devotion_book";
    const START_KEY = "uskonkirjat_open_devotion_on_start";
    const START_BOOKS_KEY = "uskonkirjat_devotion_start_books";
    const cache = {};

    function localDateKey(date){
        return String(date.getMonth()+1).padStart(2,"0") + "-" +
            String(date.getDate()).padStart(2,"0");
    }

    function formatDate(date){
        return new Intl.DateTimeFormat("fi-FI", {
            day:"numeric", month:"long", year:"numeric"
        }).format(date);
    }

    function selectedBook(){
        const select = document.getElementById("devotionBookSelect");
        return (select && BOOKS[select.value]) ? select.value : "mannaa-jumalan-lapsille";
    }

    async function getBook(id){
        if(cache[id]) return cache[id];
        const book = BOOKS[id];
        if(!book) throw new Error("Tuntematon hartauskirja.");
        const response = await fetch(book.file);
        if(!response.ok) throw new Error("Tiedostoa ei löytynyt: " + book.file);
        const data = await response.json();
        if(!data || !data.days) throw new Error("Hartauskirjan JSON-rakenne ei ole kelvollinen.");
        cache[id] = data;
        return data;
    }

    function setActivePanel(){
        ["toggleBible","toggleLuther","toggleLestadius"].forEach(id=>{
            const el=document.getElementById(id);
            if(el) el.checked=false;
        });
        if(typeof updatePanels==="function") updatePanels();
        document.getElementById("devotionPanel").style.display="block";
        document.getElementById("startScreen")?.classList.add("hide");
        if(typeof closeLibraryMobile==="function") closeLibraryMobile();
    }

    function renderMessage(message, title){
        const root=document.getElementById("devotionContent");
        root.innerHTML="";
        const heading=document.createElement("h2");
        heading.textContent=title || "Päivän hartaus";
        const box=document.createElement("p");
        box.className="devotionMissing";
        box.textContent=message;
        root.append(heading,box);
    }

    function renderDevotion(bookId, date){
        const root=document.getElementById("devotionContent");
        const book=BOOKS[bookId];
        const key=localDateKey(date);
        const entry=cache[bookId].days[key];

        root.innerHTML="";
        const toolbar=document.createElement("div");
        toolbar.className="devotionToolbar";

        const prev=document.createElement("button");
        prev.type="button";
        prev.textContent="‹ Edellinen päivä";
        prev.addEventListener("click",()=>{
            const d=new Date(date); d.setDate(d.getDate()-1);
            renderDevotion(bookId,d);
        });

        const next=document.createElement("button");
        next.type="button";
        next.textContent="Seuraava päivä ›";
        next.addEventListener("click",()=>{
            const d=new Date(date); d.setDate(d.getDate()+1);
            renderDevotion(bookId,d);
        });

        const today=document.createElement("button");
        today.type="button";
        today.textContent="Tänään";
        today.addEventListener("click",()=>renderDevotion(bookId,new Date()));

        toolbar.append(prev,today,next);
        const heading=document.createElement("h2");
        heading.textContent=book.title;

        const dateLine=document.createElement("div");
        dateLine.className="devotionDate";
        dateLine.textContent=formatDate(date);

        const startupBooks=getStartupBooks();
        if(startupBooks.length>1){
            const tabs=document.createElement("div");
            tabs.className="devotionBookTabs";
            startupBooks.forEach(id=>{
                const tab=document.createElement("button");
                tab.type="button";
                tab.textContent=BOOKS[id].title;
                if(id===bookId) tab.classList.add("active");
                tab.addEventListener("click",()=>openDevotion(id,date));
                tabs.appendChild(tab);
            });
            root.appendChild(tabs);
        }
        root.append(toolbar,heading,dateLine);

        if(!entry){
            const missing=document.createElement("p");
            missing.className="devotionMissing";
            missing.textContent="Tämän päivän hartaus puuttuu tästä kirjasta.";
            root.appendChild(missing);
            return;
        }

        const title=document.createElement("div");
        title.className="devotionTitle";
        title.textContent=entry.title || formatDate(date);
        root.appendChild(title);

        if(entry.bible){
            const bible=document.createElement("div");
            bible.className="devotionBible";
            bible.textContent=entry.bible;
            root.appendChild(bible);
        }

        const text=document.createElement("div");
        text.className="devotionText";
        String(entry.text || "").split(/\n\s*\n/).forEach(paragraph=>{
            if(!paragraph.trim()) return;
            const p=document.createElement("p");
            p.textContent=paragraph.trim();
            text.appendChild(p);
        });
        root.appendChild(text);
    }

    async function openDevotion(bookId, date){
        bookId=BOOKS[bookId] ? bookId : selectedBook();
        setActivePanel();
        renderMessage("Hartauskirjaa ladataan…",BOOKS[bookId].title);
        try{
            await getBook(bookId);
            renderDevotion(bookId,date || new Date());
        }catch(error){
            console.error("Päivän hartautta ei voitu avata:",error);
            renderMessage("Hartauskirjaa ei voitu ladata. Tarkista, että JSON-tiedosto on uskonkirjat/data-kansiossa ja että tiedostonimi on oikein.",BOOKS[bookId].title);
        }
    }

    window.openDevotion=openDevotion;

    function getStartupBooks(){
        try{
            const saved=JSON.parse(localStorage.getItem(START_BOOKS_KEY) || "[]");
            return Array.isArray(saved) ? saved.filter(id=>BOOKS[id]) : [];
        }catch(e){ return []; }
    }

    window.openDefaultHome=function(){
        const auto=document.getElementById("openDevotionOnStart");
        if(auto && auto.checked){
            const chosen=getStartupBooks();
            openDevotion(chosen[0] || selectedBook(),new Date());
            return;
        }
        document.getElementById("toggleBible").checked=true;
        updatePanels();
        showBibleChapter("gen",1);
    };

    document.addEventListener("DOMContentLoaded",()=>{
        const bookSelect=document.getElementById("devotionBookSelect");
        const startToggle=document.getElementById("openDevotionOnStart");
        const choices=document.getElementById("devotionStartupChoices");
        if(bookSelect){
            const saved=localStorage.getItem(BOOK_KEY);
            if(saved && BOOKS[saved]) bookSelect.value=saved;
            bookSelect.addEventListener("change",()=>{
                localStorage.setItem(BOOK_KEY,bookSelect.value);
            });
        }
        if(startToggle && choices){
            startToggle.checked=localStorage.getItem(START_KEY)==="true";
            choices.hidden=!startToggle.checked;
            const saved=getStartupBooks();
            choices.querySelectorAll('input[type="checkbox"]').forEach(input=>{
                input.checked=saved.includes(input.value);
            });
            startToggle.addEventListener("change",()=>{
                localStorage.setItem(START_KEY,String(startToggle.checked));
                choices.hidden=!startToggle.checked;
            });
            choices.querySelectorAll('input[type="checkbox"]').forEach(input=>{
                input.addEventListener("change",()=>{
                    const selected=Array.from(choices.querySelectorAll('input[type="checkbox"]:checked')).map(item=>item.value);
                    localStorage.setItem(START_BOOKS_KEY,JSON.stringify(selected));
                });
            });
        }

        document.getElementById("devotionMenu")?.addEventListener("click",event=>{
            const button=event.target.closest("[data-devotion-book]");
            if(!button) return;
            openDevotion(button.dataset.devotionBook,new Date());
        });
    });
})();