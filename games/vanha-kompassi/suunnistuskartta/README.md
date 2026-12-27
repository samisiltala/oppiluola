# Suunnistuskartta – karttamerkkien haaste

Tämä kansio sisältää karttamerkkien tietopankin ja lapsille suunnatun minuuttihaasteen.

## Tietopankki

- `karttamerkit.json`: 35 merkin tunnisteet, nimet, ryhmät ja kuvaukset.
- `karttamerkit.svg`: yksittäiset SVG-symbolit.
- `karttamerkit-esikatselu.html`: merkkien esikatselugalleria.

Nimet ja kuvaukset on siirretty käyttäjän toimittamasta *Yleisimmät karttamerkit* -taulukosta. SVG-kuvat ovat taulukon perusteella uudelleen piirrettyjä havainneversioita, eivät virallinen tai mittatarkka suunnistuskarttamerkkien standardikirjasto.

## Harjoituspeli

- `index.html`, `style.css` ja `game.js` muodostavat Karttamerkkien haasteen.
- Pelimuodot: kuvasta nimeen ja nimestä kuvaan.
- Jokaisessa tehtävässä näytetään neljä vaihtoehtoa.
- Peliaika on 60 sekuntia.
- Pisteet: ensimmäisellä yrityksellä +2, toisella +1 ja kolmannella −1.
- Kolme peräkkäin oikein ratkaistua tehtävää antaa +1 bonuspisteen.
- Äänitehosteet voi kytkeä päälle tai pois.
- Ennätykset tallennetaan selaimen paikalliseen tallennustilaan erikseen kummallekin pelimuodolle.
- `forest-background.webp` on käyttäjän lähettämä metsäkuva, pienennettynä pelin taustakäyttöön.

Ulkoasu on tarkoituksella selkeä ja pelimäinen: tumma metsätausta, suuret neonkeltaiset vastauspainikkeet, pelifontit ja mahdollisimman vähän ohjetekstiä.


## Ulkoasun 3.1 tarkennukset

- Vastaus- ja valikkopainikkeiden väri on vaihdettu pehmeään vaaleanvihreään.
- Karttamerkkikuvat näytetään lähes valkoisella alustalla sekä päätehtävässä että kuvavaihtoehdoissa.
- Nimi-kuva-tehtävän sanakortti säilyttää tumman taustan ja vaalean tekstin.
- Pelinäkymät on sovitettu selaimen koko näkyvään alueeseen; sivun vieritys on estetty.


## Musiikki ja putkibonus (seuraava testipäivitys)

- Taustamusiikin tiedostonimi on `background-music.mp3`.
- Musiikki käynnistyy pelimuodon valinnan yhteydessä selaimen käyttäjäeleestä ja jatkuu kierroksen ajan silmukkana.
- Äänikytkin ohjaa sekä taustamusiikkia että äänitehosteita.
- Kolmen oikein vastatun tehtävän putki antaa nyt +2 bonuspistettä. Kolme putkipalloa täyttyy näkyvästi, ja bonusviesti näkyy ennen seuraavaa tehtävää.
- Pitkät vastausnimet rivittyvät painikkeiden sisällä.
- Pelinäkymä pyytää selaimelta koko näytön tilaa pelimuodon valinnassa; jos selain estää pyynnön, peli käyttää silti koko käytettävissä olevan näkymän.


**Äänitiedosto lisätään erikseen:** sijoita ladattu `background-music.mp3` tähän kansioon. Pelikoodi viittaa tähän tiedostonimeen.
