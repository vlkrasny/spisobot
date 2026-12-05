# Spisobot – funkční demo spisové služby

Klikací demonstrace elektronického systému spisové služby podle Národního standardu pro elektronické systémy spisové služby (NSESSS, VMV č. 85/2024). Vznikla podle devíti návrhů obrazovek (HTML + PNG) ve složce nad tímto adresářem a podle `DESIGN.md`.

Všechna data jsou **fiktivní**. Demo běží celé v prohlížeči, bez serveru, bez sestavování a bez internetu (písmo Inter i ikony jsou součástí).

## Spuštění

1. Otevřete `index.html` dvojklikem (stačí Chrome, Edge, Firefox nebo Safari).
2. Nebo spusťte lokální server: `python -m http.server 8080` a otevřete `http://localhost:8080/`.

Změny se ukládají do LocalStorage prohlížeče. Tlačítko **Obnovit výchozí demo data** (ikona šipky vpravo nahoře) vrátí výchozí stav. Demonstrační čas je pevně nastaven na **15. 5. 2025 10:00**, aby seděly lhůty a skartační roky.

## Role

Aktivní role se v aplikaci nepřepíná; výchozí je Zpracovatel a jinou lze pro ukázku nastavit v LocalStorage (`essl.demo.ui`, klíč `role`: `zpracovatel`, `podatelna`, `spravce`, `posuzovatel`, `pracovnik_spisovny`). Spisovna, Skartační řízení i Administrace jsou v menu u všech rolí, měnit v nich smí jen oprávněná role (posuzovatel, resp. správce), ostatní vidí zobrazení pouze pro čtení. Menu i akce se mění podle oprávnění. Neoprávněná akce je zakázaná s vysvětlením a pokus o vstup na zakázanou obrazovku se zapíše do transakčního protokolu jako „Blokováno“.

| Role | Uživatel | Co smí |
|---|---|---|
| Zpracovatel | Ing. Petra Novotná (všechny role, oprávnění se sčítají), Mgr. Jana Horáková | dokumenty a spisy v agendě, vyřizování, uzavírání, znepřístupnění |
| Podatelna | Bc. Tomáš Dvořák | příjem dokumentů, předání zpracovateli, jmenný rejstřík |
| Správce spisové služby | Ing. Petr Novotný | spisový plán, jmenný rejstřík (ztotožnění, sloučení, zničení), transakční protokol, Administrace, skartační řízení jen ke čtení |
| Posuzovatel skartační operace | JUDr. Eva Králová | skartační řízení (jako jediný), zpřístupnění znepřístupněných entit |
| Pracovník spisovny | Ladislav Kratochvíl, DiS. | přebírání spisů předaných do spisovny (zápis fyzického umístění), vrácení spisu ze spisovny |

## Obrazovky

| Adresa | Obrazovka | Návrh |
|---|---|---|
| `#/prehled` | Pracovní plocha | `dashboard` |
| `#/dokumenty` (`#/dokumenty/:id`) | Dokumenty, detail se záložkami v dialogu nad seznamem | `dokumenty` |
| `#/denik` | Podací deník (přehled čísel jednacích, filtry, export CSV a tisk do PDF) | `podaci_denik` |
| `#/spisy` (`#/spisy/:id`) | Spisy, detail spisu v dialogu, vkládání a vyjímání dokumentů, křížové odkazy | `spisy` |
| `#/prijem` | Příjem příchozího dokumentu | `podatelna` |
| `#/vypravna` | Výpravna: odchozí zásilky, odesílání, hromadné dávky, doručení a vrácení, tisk podacího archu a obálky | `vypravna.manage` (zpracovatel, podatelna) |
| `#/plan` | Spisový a skartační plán | `spisovy_plan` |
| `#/vyhledavani` | Pokročilé vyhledávání (sestavovač podmínek) | `vyhledavani` |
| `#/spisovna` | Spisovna: spisy předané k převzetí, spisy ve spisovně, kandidáti s uplynulou skartační lhůtou (jen spisy ve stavu Ve spisovně), konflikty režimů, pozastavení, externí události | `spisovna` |
| `#/skartace` | Seznam skartačních řízení (probíhající, ukončená) a detail řízení v dialogu s průběhem podle skartacni-rizeni-SKILL.md: stavy 0 až 8 a Chyba, návrh, balíčky SIP (XML, stažení ZIP), seznamy od archivu (XML, generování ukázky), vyřazení | `skartace` |
| `#/rejstrik` | Jmenný rejstřík | `jmenny_rejstrik` |
| `#/protokol` | Transakční protokol | `transakcni_protokol` |
| `#/administrace` | Administrace: uživatelé a role, spisové uzly, číselníky, systém a ISDS | `Administrace` |

Klávesa **Ctrl+K** otevře rychlé vyhledávání dokumentů, spisů, osob a obrazovek.

## Struktura

```
essl-demo/
├─ index.html              vstupní stránka, pořadí načítání skriptů
├─ PRD.md                  požadavky na produkt, stav ověření, otevřené body
├─ assets/
│  ├─ css/                 tokens.css (design tokeny), base.css, components.css, pages.css
│  ├─ fonts/               Inter (latin, latin-ext)
│  └─ img/                 favicon_tmavy.png, favicon_svetly.png
├─ js/
│  ├─ app.js               start aplikace
│  ├─ data/seed.js         testovací data (deterministická, generovaná při prvním spuštění)
│  ├─ core/
│  │  ├─ util.js           DOM pomocníci, data, SHA-256, CSV/XML
│  │  ├─ icons.js          vložené SVG ikony
│  │  ├─ store.js          stav v LocalStorage, hodiny, transakční protokol s řetězením hashů
│  │  ├─ rbac.js           role, menu, oprávnění, omezený přístup
│  │  ├─ domain.js         dokumenty, spisy, režimy, znepřístupnění, příjem
│  │  ├─ domain-plan.js    spisový plán, skartační režimy, jmenný rejstřík
│  │  ├─ domain-skartace.js skartační řízení (stavový automat 0 až 8)
│  │  ├─ domain-vypravna.js  výpravna (stavy zásilky, dávky, doručení)
│  │  ├─ domain-spisovna.js  předání spisu do spisovny, převzetí, vrácení
│  │  ├─ domain-admin.js   uživatelé, role, uzly, číselníky, nastavení, integrace
│  │  ├─ ui.js             komponenty (tabulka, dialogy, formuláře, našeptávač)
│  │  └─ router.js         rozvržení aplikace, hash router, rychlé hledání
│  └─ pages/               jeden soubor na obrazovku + common.js (sdílené dialogy)
└─ docs/
   ├─ scenare.md           doporučené scénáře k vyzkoušení
   ├─ nsesss-pokryti.md    které požadavky NSESSS demo realizuje
   ├─ metadata-priloha-8.md  srovnání metadat dokumentu, spisu, komponenty a vypravení s přílohami č. 8 a č. 1 VMV 85/2024
   └─ archimate/           diagramy stavů v ArchiMate 3.1 (index.html, XML pro Archi, SVG, PNG, generuj.js)
```

Zdrojový kód nemá žádnou závislost. Stránky se registrují do `window.ESSL.pages.<id>` a vrací DOM uzel.

## Testovací data

Úřad „Městský úřad Horní Lhota“: 8 uživatelů (včetně neaktivního a uživatelů s více rolemi), 12 spisových uzlů, 18 číselníků, 70 dokumentů (včetně vlastních), 27 spisů, spisový plán s typovými spisy a externí spouštěcí událostí, 12 subjektů ve jmenném rejstříku (včetně vícečetného záznamu), tři skartační řízení (SKART-2025/001 ukončené, SKART-2025/003 ve stavu 3, SKART-2025/004 v přípravě návrhu) a transakční protokol s více než stovkou záznamů. Data jsou záměrně připravena tak, aby se dala předvést konfliktní skartační režimy, pozastavení, omezený přístup i znepřístupnění.

## Odchylky od návrhů

- Čísla, značky a názvy jsou v celém demu konzistentní. V návrzích se mezi obrazovkami lišily.
- Skartační režim se u typových spisů určuje na úrovni součásti, díl ho dědí.
- Konflikty skartačních režimů se nevyhodnocují automaticky při uzavření spisu, řeší je posuzovatel ve skartačním řízení.
- Tlačítko „Vložit seznam“ je dostupné jen ve stavech 3 a 6, jak ukazuje návrh.
- Administrace: návrh podrobně řeší jen záložku „Uživatelé a role“. Záložky Spisové uzly, Číselníky a Systém a ISDS byly v návrhu jen záhlaví, obsah je doplněn.
- Sloupec „Datum uplynutí lhůty“ se zobrazuje jako 31. 12. posledního roku lhůty.

## Omezení

- Základní registry (ROB, ROS), datová schránka, ověření podpisu a časové razítko jsou **simulované**.
- Soubory se nenahrávají na server. Ukládá se jen název, velikost a otisk SHA-256. Pro vyzkoušení je v příjmu tlačítko „Přidat ukázkový soubor (demo)“.
- LocalStorage má kapacitu kolem 5 MB, demo s tím počítá.
- Demo nenahrazuje atestaci ani certifikaci podle NSESSS.











