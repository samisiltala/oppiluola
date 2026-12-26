# Sanaraja – Kipinä etsii Säihkettä

Sanaraja on sanarajojen tunnistamista harjoittava seikkailupeli. Oppilas auttaa Kipinää löytämään ystävänsä Säihkeen kuuden maailman halki.

## Käynnistys

Avaa `index.html` selaimessa tai tarjoa kansio staattisena verkkosivuna. Peli tarvitsee saman kansion `images/`, `audio/` ja `data/`-hakemistot.

## Sisältö

- `index.html` – pelin aloitus- ja pelinäkymä
- `game.js`, `intro.js`, `style.css` – pelin toiminta ja ulkoasu
- `data/lausepankki.json` – kuuden tason lauseet ja välitehtävät
- `images/` – hahmot, kartta ja maailmojen kuvat (WebP)
- `audio/taustamusiikki.mp3` – taustamusiikki

## Kehittäjän ohitus

Pelinäkymässä `Ctrl + Alt + Shift + oikea nuoli` siirtää suoraan seuraavaan maailmaan. Kuudennella tasolla sama yhdistelmä avaa loppukohtauksen testattavaksi.

## Versio

2.7 – Kipinä etsii ystäväänsä Säihkettä; mukana kuuden maailman karttasiirtymät, piste- ja äänipalkinnot sekä loppukohtaus.

## Huomio resursseista

Tähän muutosehdotukseen on siirretty pelin HTML-, CSS- ja JavaScript-koodi sekä lausepankki. Kuvien ja taustamusiikin binääritiedostot ovat erillisessä `sanaraja-github-package.zip`-paketissa. Lisää ZIPistä `images/`- ja `audio/`-kansioiden tiedostot täsmälleen näillä nimillä ennen kuin muutosehdotus yhdistetään. Tarkka luettelo on tiedostoissa `images/ASSETS_REQUIRED.md` ja `audio/ASSETS_REQUIRED.md`.
