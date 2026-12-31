let lutherSearchIndex = {};
let lutherTextCache = {};
let lutherReady = false;
const bookMap = {
    // Vanha testamentti
    gen: ["gen", "1 moos", "1. moos", "1moos", "1. mooseksen kirja", "1 mooseksen kirja"],
    exo: ["exo", "2 moos", "2. moos", "2moos", "2. mooseksen kirja", "2 mooseksen kirja"],
    lev: ["lev", "3 moos", "3. moos", "3moos", "3. mooseksen kirja", "3 mooseksen kirja"],
    num: ["num", "4 moos", "4. moos", "4moos", "4. mooseksen kirja", "4 mooseksen kirja"],
    deut: ["deut", "5 moos", "5. moos", "5moos", "5. mooseksen kirja", "5 mooseksen kirja"],
    jos: ["jos", "jos.", "joos", "joosua"],
    jud: ["jud", "tuom", "tuom.", "tuomarit", "tuomarien kirja"],
    rut: ["rut", "ruut"],
    "1 sam": ["1 sam", "1. sam", "1sam", "1 samuel", "1. samuel"],
    "2 sam": ["2 sam", "2. sam", "2sam", "2 samuel", "2. samuel"],
    "1 kun": ["1 kun", "1. kun", "1kun", "1 kuningasten", "1 kuninkaiden kirja"],
    "2 kun": ["2 kun", "2. kun", "2kun", "2 kuningasten", "2 kuninkaiden kirja"],
    "1 aik": ["1 aik", "1. aik", "1aik", "1 aikakirja"],
    "2 aik": ["2 aik", "2. aik", "2aik", "2 aikakirja"],
    esra: ["esra"],
    neh: ["neh", "neh."],
    est: ["est", "est."],
    job: ["job", "job."],
    ps: ["ps", "ps.", "psalmi", "psalmit"],
    sananl: ["sananl", "sananl.", "sananlaskut"],
    saarn: ["saarn", "saarn.", "saarnaja", "saarnaaja"],
    laul: ["laul", "laul.", "laulujen laulu"],
    jes: ["jes", "jes.", "jesaja"],
    jer: ["jer", "jer.", "jeremia"],
    valit: ["valit", "valit.", "valitusvirret"],
    hes: ["hes", "hes.", "hesekiel"],
    dan: ["dan", "dan.", "daniel"],
    hoos: ["hoos", "hoos.", "hoosea"],
    joel: ["joel", "joel."],
    aam: ["aam", "aam.", "aamos"],
    obad: ["obad", "obad.", "obadja"],
    joona: ["joona", "joona."],
    miika: ["miika", "miika."],
    nah: ["nah", "nah."],
    hab: ["hab", "hab."],
    sef: ["sef", "sef."],
    hagg: ["hagg", "hagg.", "haggai"],
    sak: ["sak", "sak.", "sakarja"],
    mal: ["mal", "mal.", "malakia"],

    // Uusi testamentti
    matt: ["matt", "matt.", "matteus"],
    mark: ["mark", "mark.", "markus"],
    luuk: ["luuk", "luuk.", "luukas"],
    joh: ["joh", "joh.", "johannes"],
    apt: ["apt", "apt.", "ap t", "ap.t.", "apostolien teot"],
    room: ["room", "room.", "rom", "rom.", "roomalaiskirje", "roomalaiskirjeen"],
    "1 kor": ["1 kor", "1. kor", "1kor", "1 korinttilaiskirje", "1. korinttilaiskirje"],
    "2 kor": ["2 kor", "2. kor", "2kor", "2 korinttilaiskirje", "2. korinttilaiskirje"],
    gal: ["gal", "gal.", "galatalaiskirje"],
    ef: ["ef", "ef.", "efesolaiskirje"],
    fil: ["fil", "fil.", "filippiläiskirje", "filippilaiskirje"],
    kol: ["kol", "kol.", "kolossalaiskirje"],
    "1 tess": ["1 tess", "1. tess", "1tess", "1 tessalonikalaiskirje"],
    "2 tess": ["2 tess", "2. tess", "2tess", "2 tessalonikalaiskirje"],
    "1 tim": ["1 tim", "1. tim", "1tim", "1 timoteuskirje"],
    "2 tim": ["2 tim", "2. tim", "2tim", "2 timoteuskirje"],
    tit: ["tit", "tit.", "titus"],
    filem: ["filem", "filem.", "filemon"],
    hepr: ["hepr", "hepr.", "hepr.", "hebrealaiskirje", "hepralaiskirje"],
    jaak: ["jaak", "jaak.", "jaakob", "jaakobin kirje"],
    "1 piet": ["1 piet", "1. piet", "1piet", "1 pietarin kirje"],
    "2 piet": ["2 piet", "2. piet", "2piet", "2 pietarin kirje"],
    "1 joh": ["1 joh", "1. joh", "1joh", "1 johanneksen kirje"],
    "2 joh": ["2 joh", "2. joh", "2joh", "2 johanneksen kirje"],
    "3 joh": ["3 joh", "3. joh", "3joh", "3 johanneksen kirje"],
    juud: ["juud", "juud."],
    ilm: ["ilm", "ilm.", "ilmestyskirja"]
};

function normalizeReferenceBookName(value){
    return String(value || "")
        .toLowerCase()
        .replace(/[.]/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

function resolveReferenceBook(value){
    const wanted = normalizeReferenceBookName(value).replace(/\s/g, "");
    for(const [code, aliases] of Object.entries(bookMap)){
        const candidates = [code, ...aliases];
        if(candidates.some(alias => normalizeReferenceBookName(alias).replace(/\s/g, "") === wanted)){
            return code;
        }
    }
    return null;
}

function parseBibleReferenceQuery(query){
    // Hyväksyy esim. Room. 1:14, Room 1:14 ja 1. Moos. 3:15.
    // Myös jaevälin voi antaa; haku kohdistuu sen ensimmäiseen jakeeseen.
    const clean = String(query || "").trim().replace(/^\"|\"$/g, "");
    const match = clean.match(/^(.+?)\s*(\d+)\s*:\s*(\d+)(?:\s*[-–]\s*(?:\d+\s*:\s*)?\d+)?$/i);
    if(!match) return null;

    const book = resolveReferenceBook(match[1]);
    if(!book) return null;

    return {
        book,
        chapter: Number(match[2]),
        verse: Number(match[3]),
        originalBook: match[1].trim()
    };
}

function escapeRegex(value){
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function referenceAliasPattern(alias){
    const tokens = normalizeReferenceBookName(alias).split(/\s+/).filter(Boolean);
    if(!tokens.length) return "";
    return tokens.map(escapeRegex).join("\\s*\\.?\\s*") + "\\.?";
}

function buildBibleRefRegex(book, chapter, verse){
    const key = resolveReferenceBook(book) || String(book || "").toLowerCase().replace(/\./g, "").trim();
    const variants = bookMap[key] || [book];
    const bookPattern = variants
        .map(referenceAliasPattern)
        .filter(Boolean)
        .sort((a,b) => b.length - a.length)
        .join("|");

    return new RegExp(
        "(?<![A-Za-zÅÄÖåäö0-9])(?:" + bookPattern + ")\\s*" +
        Number(chapter) + "\\s*:\\s*" + Number(verse) + "(?!\\d)",
        "gi"
    );
}

fetch("data/luther_search_index.json")
.then(r => r.json())
.then(data => {


    lutherSearchIndex = data;

    console.log("Luther search index ladattu:",Object.keys(data).length,"sanaa");
    // 🔥 LISÄÄ TÄSTÄ ALKAEN

    console.log("Aloitetaan Luther-tekstien esilataus...");

        console.log("Luther cache lataus käynnistetty");


});

async function preloadLuther(){

    for(const book of lutherIndex){

        let file = String(book.id).padStart(3,"0");

        let r = await fetch("data/json/"+file+".json");
        let json = await r.json();

        lutherTextCache[Number(book.id)] = json.text;
    }

    lutherReady = true;

    console.log("Luther cache valmis");
}

async function loadJSON(path){
    const res = await fetch(path);
    return await res.json();
}



function parseQuery(q){

q = q.trim().toLowerCase();

if(q.startsWith('"') && q.endsWith('"')){
return { type:"phrase", value:q.slice(1,-1) };
}

let words = q.split(/\s+/);

return { type:"words", value:words };

}

function matchText(text,query){

text = text.toLowerCase();

if(query.type==="phrase"){
return text.includes(query.value);
}


return query.value.every(w => {

    if(w.includes("*")){

        let pattern = new RegExp(w.replace(/\*/g,".*"), "i");
        return pattern.test(text);

    } else {

        return text.includes(w);

    }

});

}

function makeSnippet(text, query){

const original = String(text || "");
const lower = original.toLowerCase();
let idx = -1;

if(query.type === "phrase"){
    idx = lower.indexOf(query.value.toLowerCase());
}

if(idx === -1 && query.type === "words"){
    for(let w of query.value){
        if(w.includes("*")){
            const prefix = w.split("*")[0].toLowerCase();
            idx = lower.indexOf(prefix);
        }else{
            idx = lower.indexOf(w.toLowerCase());
        }
        if(idx !== -1) break;
    }
}

if(idx === -1) return "";

const start = Math.max(0, idx - 60);
const end = Math.min(original.length, idx + 90);
let snippet = original.slice(start, end);
if(start > 0) snippet = "..." + snippet;
if(end < original.length) snippet += "...";
return snippet;
}

function highlightSnippet(snippet, query){

    if(!snippet) return snippet;

    // FRAASI
    if(query.type === "phrase"){

        let safe = query.value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        let re = new RegExp("(" + safe + ")", "gi");

        return snippet.replace(re, "<mark>$1</mark>");
    }

    // SANAT + wildcard
    query.value.forEach(w => {

        if(w.includes("*")){

            let prefix = w.replace("*","");

            let safe = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

            let re = new RegExp("\\b(" + safe + "\\w*)", "gi");

            snippet = snippet.replace(re, "<mark>$1</mark>");

        } else {

            let safe = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

            let re = new RegExp("\\b(" + safe + ")", "gi");

            snippet = snippet.replace(re, "<mark>$1</mark>");
        }

    });

    return snippet;
}


function searchAll(query){
    const reference = parseBibleReferenceQuery(query);

    if(reference){
        const regex = buildBibleRefRegex(reference.book, reference.chapter, reference.verse);
        return searchBibleReferenceAll(regex, reference);
    }

    return {
        bible: searchBible(query),
        luther: searchLuther(query),
        lestadius: searchLestadius(query)
    };
}

function findReferenceInText(text, regex){
    const matcher = new RegExp(regex.source, "i");
    return matcher.exec(String(text || ""));
}

function makeReferenceSnippet(text, regex, before=75, after=110){
    const original = String(text || "");
    const match = findReferenceInText(original, regex);
    if(!match) return "";

    const start = Math.max(0, match.index - before);
    const end = Math.min(original.length, match.index + match[0].length + after);
    let snippet = original.slice(start, end);
    if(start > 0) snippet = "..." + snippet;
    if(end < original.length) snippet += "...";
    return snippet;
}

function searchBibleReferenceAll(regex, reference){
    const lutherResults = [];
    const lestadiusResults = [];

    // Luther: yksi tulos per teos, jossa viite mainitaan.
    for(const id of Object.keys(lutherTextCache)){
        const text = lutherTextCache[id] || "";
        const match = findReferenceInText(text, regex);
        if(!match) continue;

        const bookObj = lutherIndex.find(b => Number(b.id) === Number(id));
        if(!bookObj) continue;

        lutherResults.push({
            collection: "luther",
            id: id,
            title: bookObj.title,
            snippet: makeReferenceSnippet(text, regex),
            reference: reference
        });
    }

    // Lestadius: yksi tulos per saarna, jossa viite esiintyy.
    sermons.forEach(s => {
        const text = (s.title || "") + "\n" + (s.text || "");
        const match = findReferenceInText(text, regex);
        if(!match) return;

        lestadiusResults.push({
            collection: "lestadius",
            id: s.id,
            title: s.title,
            snippet: makeReferenceSnippet(text, regex),
            reference: reference
        });
    });

    // Raamattu-osioon näytetään haettu jae itsessään, jos se löytyy valitusta aineistosta.
    const bibleResult = bible.find(v =>
        resolveReferenceBook(v.book) === reference.book &&
        Number(v.chapter) === reference.chapter &&
        Number(v.verse) === reference.verse
    );

    const bibleResults = bibleResult ? [{
        collection: "bible",
        book: bibleResult.book,
        chapter: reference.chapter,
        verse: reference.verse,
        text: bibleResult.text,
        reference: reference
    }] : [];

    return {
        bible: bibleResults,
        luther: lutherResults.slice(0, resultLimit),
        lestadius: lestadiusResults.slice(0, resultLimit)
    };
}
function splitLutherToPages(text){

    if(!text || typeof text !== "string"){
        return [];
    }

    let parts = text.split(/\[page:(\d+)\]/g);

    let pages = [];

    for(let i = 1; i < parts.length; i += 2){

        let pageNum = parseInt(parts[i]);
        let content = parts[i+1] || "";

        if(!isNaN(pageNum) && content){

            pages.push({
                page: pageNum,
                text: content
            });

        }

    }

    return pages;
}

function searchLuther(q){

    if(!lutherReady){
    console.log("Luther cache ei valmis vielä");
    return [];
}

    let query = parseQuery(q);

    // 🔴 estä tyhjät haut
    if(
        (query.type === "phrase" && !query.value.trim()) ||
        (query.type === "words" && query.value.length === 0)
    ){
        return [];
    }

    let results = [];

    // =========================
    // 🔥 FRAASIHAKU (cache + sivujako)
    // =========================
    if(query.type === "phrase"){

        Object.keys(lutherTextCache).forEach(id => {

            let text = lutherTextCache[id];
            if(!text) return;

            let pages = splitLutherToPages(text);

            // 🔁 fallback jos ei sivuja
            if(!pages.length){

                if(text.toLowerCase().includes(query.value)){

                let book = lutherIndex.find(b => Number(b.id) === Number(id));
if(!book) return;

                    results.push({
                        collection:"luther",
                        id:id,
                        title:book.title,
                        snippet: makeSnippet(text, query)
                    });

                }

                return;
            }

            // 🔥 sivukohtainen haku
            pages.forEach(p => {

                if(p.text && p.text.toLowerCase().includes(query.value)){

                    let book = lutherIndex.find(b => Number(b.id) === Number(id));
if(!book) return;

                    results.push({
                        collection:"luther",
                        id:id,
                        title:book.title + " (s. " + p.page + ")",
                        snippet: makeSnippet(p.text, query)
                    });

                }

            });

        });

        return results.slice(0, resultLimit);
    }

    // =========================
    // 🔥 SANAHAAKU (indeksi + AND)
    // =========================
    let sets = [];

    query.value.forEach(w => {

        if(w.includes("*")){

    let prefix = w.replace("*","");

    let matches = Object.keys(lutherSearchIndex)
        .filter(k => k.startsWith(prefix));

    let ids = [];

    matches.forEach(m => {
        ids = ids.concat(lutherSearchIndex[m]);
    });

    if(ids.length){
        sets.push(ids);
    }

        } else {

            if(lutherSearchIndex[w]){
                sets.push(lutherSearchIndex[w]);
            }

        }

    });

    if(!sets.length) return [];

    let ids = sets.reduce((a,b) => {
    let setB = new Set(b);
    return a.filter(x => setB.has(x));
});

    // 🔥 rakennetaan tulokset + snippet
    ids.slice(0, resultLimit).forEach(id => {

        let text = lutherTextCache[id];
        if(!text) return;

        let snippet = makeSnippet(text, query);

        let book = lutherIndex.find(b => Number(b.id) === Number(id));
if(!book) return;

        results.push({
            collection:"luther",
            id:id,
            title:book.title,
            snippet:snippet
        });

    });

    return results;
}
/******************************************
 * RAAMATTUHAKU
 * ****************************************/
function searchBible(q){

let query = parseQuery(q);

let results = [];

bible.forEach(v => {

let text = v.text.toLowerCase();

if(matchText(text, query)){

    results.push({
        collection:"bible",
        book:v.book,
        chapter:v.chapter,
        verse:v.verse,
        text:v.text
    });

}

});

return results.slice(0,20);

}


/*******************************************
 * LESTADIUSHAKU
 * *****************************************/
function searchLestadius(q){

const query = parseQuery(q);
const results = [];

sermons.forEach(s => {
    const fullText = (s.title + "\n" + (s.text || "")).toLowerCase();

    if(matchText(fullText,query)){
        const snippet = makeSnippet(s.text || "",query) || makeSnippet(s.title || "",query);
        results.push({
            collection:"lestadius",
            id:s.id,
            title:s.title,
            snippet:snippet
        });
    }
});

return results.slice(0,resultLimit);

}

function showSearchResults(res){

let container = document.getElementById("sermonList");

container.innerHTML="";

function section(title,list){

let div=document.createElement("div");

div.innerHTML = `
<h3>
<label>
<input type="checkbox" checked disabled>
${title} (${list.length})
</label>
</h3>
`;

let box=document.createElement("div");

box.style.maxHeight="105px";
box.style.overflowY="auto";
box.style.paddingRight="6px";
box.style.fontSize="14px";

list.forEach(item=>{

let row=document.createElement("div");

row.style.cursor="pointer";
row.style.padding="3px 0";
row.style.marginBottom="6px";
row.onmouseover=()=>row.style.background="#f0f0f0";
row.onmouseout=()=>row.style.background="";

let snippet = item.snippet || item.text || "";

if(item.collection==="lestadius"){
    snippet = item.snippet || item.title;
}

let q = document.getElementById("search").value.trim();

if(q){

    const reference = parseBibleReferenceQuery(q);

    if(reference){
        const regex = buildBibleRefRegex(reference.book, reference.chapter, reference.verse);
        snippet = snippet.replace(regex, function(match){
            return "<mark>" + match + "</mark>";
        });
    } else {
        let parsedQuery = parseQuery(q);
        snippet = highlightSnippet(snippet, parsedQuery);
    }
}

let source = "";

if(item.collection==="bible"){
source = item.book+" "+item.chapter+":"+item.verse;
}

if(item.collection==="luther"){
source = item.title;
}

if(item.collection==="lestadius"){
source = item.id+" "+item.title;
}

row.innerHTML = "<b>"+source+"</b><br>"+snippet;


row.onclick = function(){

if(item.collection === "bible"){

document.getElementById("toggleBible").checked = true;
document.getElementById("toggleLuther").checked = false;
document.getElementById("toggleLestadius").checked = false;

updatePanels();

showBibleChapter(item.book, item.chapter, item.verse);

return;
}

if(item.collection === "luther"){

    
document.getElementById("toggleBible").checked = false;
document.getElementById("toggleLuther").checked = true;
document.getElementById("toggleLestadius").checked = false;

updatePanels();

openLutherResult(item.id, document.getElementById("search").value);

return;
}

if(item.collection === "lestadius"){

document.getElementById("toggleBible").checked = false;
document.getElementById("toggleLuther").checked = false;
document.getElementById("toggleLestadius").checked = true;

updatePanels();

showSermon(item.id, true, document.getElementById("search").value);

return;
}

};

box.appendChild(row);

});

div.appendChild(box);

container.appendChild(div);

}

section("Raamattu",res.bible);
section("Luther",res.luther);
section("Lestadius",res.lestadius);

}


let searchTimeout;

document.getElementById("search").addEventListener("input", function(){

    clearTimeout(searchTimeout);

    let q = this.value.trim();

    searchTimeout = setTimeout(() => {
        document.getElementById("sermonList").innerHTML = "";
        document.getElementById("sermonList").innerHTML = "Haetaan...";

        let clean = q.replace(/\*/g, "");

        if(clean.length < 2){
            runSearch("");
            return;
        }

        let results = searchAll(q);
        showSearchResults(results);

    }, 120); // säädä 80–200ms

});

function runSearch(q){

q = q.trim();

if(q.length < 2){

/* palautetaan normaali kirjasto */

if(q.length < 2){

    // palautetaan normaali näkymä ilman DOM-rikkomista
    buildBibleBooks();
    buildLutherMenu();
    buildLestadiusMenu();
    
    updatePanels();
    return;
}

/* rakennetaan sisältö */

buildBibleBooks();
buildLestadiusMenu();

return;

}

let results = searchAll(q);

showSearchResults(results);

}


