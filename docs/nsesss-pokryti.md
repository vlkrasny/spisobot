# Pokrytí NSESSS v demu

Přehled pravidel standardu, která doména demonstrace skutečně vynucuje (soubory `js/core/domain*.js`).

| Ustanovení | Pravidlo | Kde |
|---|---|---|
| 2.7.4 | Způsob tvorby čísla jednacího: spisová značka a pořadí dokumentu ve spisu | `domain.js` |
| 2.8.1 | Příjem dokumentu vyžaduje odesílatele ve jmenném rejstříku | `prijmiDokument` |
| 3.2.9 | Kontrola před uzavřením spisu (vyřízení, formáty komponent, metadata, fyzické umístění) | `kontrolaUzavreni` |
| 3.4.6 | Do uzavřené entity nelze vkládat ani z ní vyjímat | `vlozDoSpisu`, `vyjmiZeSpisu` |
| 5.1.2 | Omezený přístup: bez práva vidí jen identifikaci | `rbac.access` |
| 6.1.8 | Konflikt skartačních režimů: A má přednost před S, rok vyřazení je nejvzdálenější | `computeConflict` |
| 6.1.13 až 6.1.15 | Pozastavení skartační operace se šíří na dokumenty a pevné odkazy a blokuje znepřístupnění i návrh | `pozastavit` |
| 7.2.9 | Po zničení nebo předání zůstává jen hlavička metadat | `rizeniPosun` (stav 7, Vyřazeno) |
| 7.2.12 až 7.2.15 | Znepřístupnění je individuální, vyžaduje důvod, jeví se jako zničené, zpřístupnit smí jen posuzovatel | `znepristupni`, `zpristupni` |
| 4.3 | Transakční protokol jen s přidáváním, řetězený hash SHA-256, ověření integrity | `store.log`, `store.verifyLog` |
| – | Typové spisy: režim na úrovni součásti, díl dědí | `zalozTypovySpis` |
| – | Externí spouštěcí událost pro režimy s externí událostí | `zadejExterniUdalost` |
| 7.2.1, 7.2.3, 7.2.9 | Po zničení zůstane hlavička metadat dokumentu a komponenty s datem zničení komponenty (bez obsahu a zajišťovacích prvků) | `vykonej` (domain-skartace.js) |
| 4.1.1 | Volné křížové odkazy dokumentu (jiný dokument nebo spis), bez duplicit a odkazu na sebe | `pridejKrizDoc`, `odeberKrizDoc` |
| 2.3.4, 5.1.8 | Čas doručení digitálního dokumentu, dodání do datové schránky, odeslání odesílatelem a identifikace dokumentu odesílatele | `prijmiDokument`, `upravDoc` |
| 2.7.1 c) | Jednoznačný identifikátor spisu (JID) | `zalozSpis` |
| – | Údaje zásilky podle přílohy č. 1 VMV (manipulace, druh, služby, podací číslo, fikce, váha, poplatek, ID datové zprávy) a jejich validace | `domain-vypravna.js` (`upravVypraveni`) |

| 4.2, příl. 4 | Balíček SIP (METS: dmdSec NSESSS, amdSec transakční protokol, fileSec jen u předávacího) a seznam od archivu `nsesss:Seznam` | `js/core/sip.js` (`build`, `seznamXml`, `parseSeznam`), ověření `tools/overit_balicek.py` |

Úplné srovnání metadat s přílohou č. 8 a č. 1 je v `metadata-priloha-8.md`.

Demo není certifikovaná implementace a nepokrývá celý standard.

