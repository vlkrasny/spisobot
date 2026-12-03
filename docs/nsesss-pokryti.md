# Pokrytí NSESSS v demu

Přehled pravidel standardu, která doména demonstrace skutečně vynucuje (soubory `js/core/domain*.js`).

| Ustanovení | Pravidlo | Kde |
|---|---|---|
| 2.7.4 | Způsob tvorby čísla jednacího: spisová značka a pořadí dokumentu ve spisu | `domain.js` |
| 2.8.1 | Příjem dokumentu vyžaduje odesílatele ve jmenném rejstříku | `prijmiDokument` |
| 3.2.9 | Kontrola před uzavřením spisu (vyřízení, formáty komponent, metadata, fyzické umístění) | `kontrolaUzavreni` |
| 3.4.6 | Do uzavřené entity nelze vkládat ani z ní vyjímat | `vlozDoSpisu`, `vyjmiZeSpisu` |
| 5.1.2 | Omezený přístup: bez práva vidí jen identifikaci | `rbac.access` |
| 6.1.8 | Konflikt skartačních režimů: A má přednost před V a S, rok vyřazení je nejvzdálenější | `computeConflict` |
| 6.1.13 až 6.1.15 | Pozastavení skartační operace se šíří na dokumenty a pevné odkazy a blokuje znepřístupnění i návrh | `pozastavit` |
| 7.2.9 | Po zničení nebo předání zůstává jen hlavička metadat | `rizeniPosun` (stav 7, Vyřazeno) |
| 7.2.12 až 7.2.15 | Znepřístupnění je individuální, vyžaduje důvod, jeví se jako zničené, zpřístupnit smí jen posuzovatel | `znepristupni`, `zpristupni` |
| 4.3 | Transakční protokol jen s přidáváním, řetězený hash SHA-256, ověření integrity | `store.log`, `store.verifyLog` |
| – | Typové spisy: režim na úrovni součásti, díl dědí | `zalozTypovySpis` |
| – | Externí spouštěcí událost pro režimy s externí událostí | `zadejExterniUdalost` |

Demo není certifikovaná implementace a nepokrývá celý standard.

