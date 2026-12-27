# Suunnistuskartta – karttamerkkien tietopankki ja harjoituspeli

Tämä kansio sisältää karttamerkkien aineiston ja ensimmäisen pelattavan harjoitusversion.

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
- `old-map-background.webp` on käyttäjän toimittamasta vanhan kartan kuvasta tehty kevyt, pehmennetty taustaversio.

Tämä on kokeiluversio. Ulkoasua, kuvien kokoa, neljän vaihtoehdon asettelua ja pisteytyksen tuntumaa arvioidaan käytännön testissä ennen jatkokehitystä.
