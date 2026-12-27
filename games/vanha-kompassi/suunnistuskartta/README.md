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

SVG-symbolin voi näyttää esimerkiksi osoitteella:

`karttamerkit.svg#vesialue`

Kun pelin kulku suunnitellaan, samaa JSON-aineistoa voidaan käyttää sekä merkistä nimeen että nimestä merkkiin -tehtävissä.
