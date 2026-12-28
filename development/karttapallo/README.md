# Karttapallo – Euroopan karttapohja

Oppiluolan karttapallohankkeen kehityskansio. Ensimmäinen tavoite on rakentaa uudelleenkäytettävä Euroopan karttapohja, jota voidaan myöhemmin käyttää useissa maantiedon tehtävissä.

## Sovittu ensimmäinen vaihe

- Mukaan otetaan Eurooppa kokonaisuudessaan, myös pienet valtiot.
- Ensimmäiseksi tehdään kartan tekninen prototyyppi, ei vielä valmis peli.
- Jokainen maa on kartalla oma erillinen SVG-alueensa.
- Maiden tiedot pidetään erillään karttageometriasta.
- Pienten maiden erityinen käsittely ratkaistaan myöhemmin pelimekaniikassa; niitä ei jätetä pois aineistosta.

## Aineistolähde

Karttarajojen lähtöaineistoksi valitaan Natural Earthin **Admin 0 – Countries, 1:10m**. Aineisto on Natural Earthin mukaan julkista (public domain), ja se sisältää maiden rajageometriat sekä tunnisteita. Lähde ja aineiston versio kirjataan lopulliseen aineistopakettiin.

- https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/
- https://www.naturalearthdata.com/

Kartta-aineiston rajaus ja maiden luettelo tarkistetaan ennen lopullista vientiä, jotta Euroopan reunavyöhykkeet ja rajat ylittävät valtiot käsitellään johdonmukaisesti.

## Tavoiteltu rakenne

- `index.html` – kartan tekninen esikatselu
- `data/countries.json` – maiden nimet, ISO-tunnukset, pääkaupungit ja muut pelien käyttämät tiedot
- `data/europe.geojson` – lähdegeometriasta rajattu Euroopan aineisto
- `maps/europe.svg` – selaimessa käytettävä kartta, jossa jokainen maa on oma elementtinsä
- `tools/` – tarvittaessa aineiston muunnos- ja yksinkertaistusskriptit

Tiedostorakenne voi täsmentyä prototyypin aikana. Tärkeintä on, että samaa maatietoa ja karttageometriaa voidaan käyttää myöhemmin palapelissä, lippuvisassa, pääkaupunkitehtävissä ja muissa karttapeleissä.

## Ensimmäisen prototyypin hyväksymiskriteerit

1. Euroopan maat näkyvät selkeästi ja erillisinä alueina.
2. Maiden rajat ovat yhtenäiset eikä kartassa ole tahattomia aukkoja tai päällekkäisyyksiä.
3. Jokaisella maalla on vakaa tunniste, esimerkiksi ISO 3166-1 alpha-2.
4. Yksittäinen maa voidaan värittää ja tunnistaa napsauttamalla.
5. Kartta skaalautuu selaimen eri kokoihin.
6. Pienten maiden geometriat säilyvät aineistossa, vaikka niiden visuaalinen ja pelillinen käsittely suunnitellaan erikseen.
