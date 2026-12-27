# Suunnistuskartta – karttamerkkien tietopankki

Tämä kansio sisältää suunnistuskarttapelin karttamerkkien aineiston. Tässä vaiheessa mukana on vain tietopankki; pelinäkymää, kysymystyyppejä tai etenemislogiikkaa ei ole vielä rakennettu.

## Tiedostot

- `karttamerkit.json`: merkkien tunnisteet, nimet, ryhmät ja lähdetaulukon järjestys.
- `karttamerkit.svg`: yksittäiset SVG-symbolit, joihin JSON viittaa `symbolId)-kentällä.

## Aineiston periaatteet

- Nimet on siirretty käyttäjän toimittamasta *Yleisimmät karttamerkit* -taulukosta.
- Lähteen kolme saraketta on säilytetty ryhmittelyssä ja järjestyksessä.
- Pilkulla yhdistetyt nimet on toistaiseksi säilytetty yhtenä lähdemerkintänä.
- SVG-kuvat ovat taulukon perusteella puhtaaksi piirrettyjä havainneversioita. Ne eivät ole virallinen tai mittatarkka suunnistuskarttamerkkien standardikirjasto.
- `description` on toistaiseksi `null`: kuvauksia ei ole lisätty ilman erillistä sopimista.

## Käyttö myöhemmin

JSON-tietueen `symbolId` kertoo, mikä symboli näytetään. Esimerkiksi vesialueen voi näyttää näin:

```html
<svg viewBox="0 0 160 90" role="img" aria-label="Vesialue">
  <use href="karttamerkit.svg#vesialue"></use>
</svg>
```

Kun pelin kulku suunnitellaan, samaa JSON-aineistoa voidaan käyttää sekä merkistä nimeen että nimestä merkkiin -tehtävissä.


## Ensimmäinen pelattava kokeiluversio

- `index.html`, `style.css` ja `game.js` muodostavat karttamerkkien minuuttihaasteen.
- Pelimuodot: kuvasta nimeen ja nimestä kuvaan.
- Kaikki 35 vastausvaihtoehtoa näytetään samalla sivulla.
- Peliaika on 60 sekuntia.
- Pisteet: ensimmäisellä yrityksellä +2, toisella +1 ja kolmannella −1. Kolme peräkkäistä oikein tuo +1 bonuspisteen.
- Ennätykset tallennetaan selaimen paikalliseen tallennustilaan erikseen kummallekin pelimuodolle.
- Tämä on kokeiluversio. Ulkoasua, vastausruudukon kokoa ja pisteytyksen tuntumaa arvioidaan käytännön testissä ennen jatkokehitystä.
