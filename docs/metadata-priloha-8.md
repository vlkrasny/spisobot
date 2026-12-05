# Metadata entit podle VMV 85/2024 a jejich pokrytí v Spisobotu

Zdroj: příloha č. 8 „Metadata entit“ (dokument, spis, komponenta) a příloha č. 1 (rozhraní mezi ISSD a eSSL, objekty vypravení a zásilky) k vyhlášce VMV č. 85/2024, doplněné o požadavky hlavního textu (události Vypravení, 5.1.8, 5.2.x). Ukázková data i identifikátory (JID, ID zásilky, podací číslo, ID datové zprávy, identifikace certifikátu, identifikátory archivu a přejímky) jsou **fiktivní**.

Značení: ✅ pole Spisobot měl už dřív, ➕ pole nebo jeho zobrazení bylo doplněno (datový model verze 12), ⏳ nerealizováno (důvod u položky), 🔶 zjednodušeno (předpoklad ke schválení).

Sloupec „Pole v modelu“ odpovídá polím v `js/data/seed.js` a v `js/core/domain*.js`. Zobrazení je na detailu dokumentu (záložky Metadata, Komponenty), detailu spisu (dlaždice a hlavička) a ve Výpravně (panel Detail vypravení, dialog Údaje zásilky).

## 1. Komponenta

| Údaj (příloha 8) | Odkaz | Stav | Pole v modelu |
|---|---|---|---|
| Jednoznačný identifikátor | NSESSS 2.7.1 h) | ➕ zobrazen | `id` |
| Název komponenty (file name) | 1.19, 9.2.10 | ✅ | `nazev` |
| Datový formát včetně verze formátu | 2.1.3 | ✅ | `format` (např. `PDF/A-2b`) |
| Velikost | 7.3.3 | ✅ | `velikost` |
| Hash a použitý hashovací algoritmus | 2.5.2 | ➕ algoritmus | `hash`, `hashAlgo` (SHA-256) |
| Číslo verze | 2.1.1 | ✅ | `verze` |
| Datum změny (uložení poslední verze) | 2.1.1, 7.2.2 | ➕ | `datumZmeny` |
| Zajišťovací prvky (0 až n) | 2.6.1 | ✅ | `zajistovaciPrvky[]` |
| Typ/druh komponenty | – | 🔶 hlavní, vedlejší, původní. ⏳ externí el. podpis, ztvárnění metadat, protokol o ověření | `typ` |
| Výsledek ověření platnosti zajišťovacích prvků | SpisV § 4 odst. 5 | ✅ | `zajistovaciPrvky[].vysledek` |
| Stav schválení (0/1) | 7.2.2 a) | ➕ zobrazen | `schvaleno` |
| Název kvalifikovaného poskytovatele | SpisV § 4 odst. 7 a) | ✅ | `….poskytovatel` |
| Doba platnosti certifikátu, případně datum a čas zneplatnění | b) | ➕ zneplatnění | `….platnostOd`, `platnostDo`, `zneplatneni` |
| Identifikační číslo certifikátu | c) | ➕ | `….certifikatId` |
| Jméno nebo název podepisující, označující či pečetící osoby | d), NSESSS 5.2.13 h) | ✅ | `….podepisujici` |
| Údaj o zajišťovacím prvku (zaručený/kvalifikovaný) | e) | ➕ | `….uroven` |
| Datum a čas rozhodné pro ověření platnosti | f) | ➕ | `….rozhodnyOkamzik` |
| Výsledek, datum a čas ověření platnosti | g) | ✅ | `….vysledek`, `overeno` |
| Číslo seznamu zneplatněných certifikátů nebo způsob ověření | h) | 🔶 uložen textem způsobu ověření | `….overeniZpusob` |
| Jednoznačný identifikátor související komponenty (0 až n) | 2.4.1, 2.5.2, 2.6.2 | ➕ vazba původní komponenta ↔ komponenta vzniklá převodem na PDF/A | `zPuvodni` |
| Datum zničení komponenty | 7.2.1, 7.2.3, 7.2.9 | ➕ po zničení zůstane hlavička komponenty (bez obsahu a zajišťovacích prvků) | `datumZniceni` |

## 2. Dokument

| Údaj (příloha 8) | Odkaz | Stav | Pole v modelu |
|---|---|---|---|
| Jednoznačný identifikátor | ArchZ § 64, SpisV § 10, NSESSS 2.7.1 g) | ✅ | `jid` |
| Číslo jednací | 5.2.6 b), 2.7.4 | ✅ | `cj` |
| Pořadové číslo | SpisV § 10 odst. 2, NSESSS 2.7.2 | ➕ zobrazeno | `poradi` |
| Datum doručení | ArchZ § 64, SpisV § 3, § 10 | ✅ | `datumDoruceni` |
| Čas doručení (digitální dokument: hodina, minuta, sekunda) | SpisV § 4 odst. 8 a), NSESSS 2.3.4, 5.1.8 | ➕ | `casDoruceni` |
| Datum a čas dodání do datové schránky | NSESSS 2.3.4 | ➕ jen u ISDS, přebírá se z obálky zprávy | `dodaniDS` |
| Datum a čas odeslání odesílatelem | NSESSS 2.2.4, 2.3.2 | ➕ | `odeslaniOdesilatelem` |
| Údaje o odesílateli (vazba na jmenný rejstřík) | ArchZ § 64 odst. 3, NSESSS 2.8.1 | ✅ | `odesilatelId` |
| Údaje o jiné osobě | NSESSS 2.8.3 | ✅ | `jineOsoby[]` |
| Identifikace dokumentu z evidence odesílatele | SpisV § 10 odst. 1 d) | ➕ | `cjOdesilatele` |
| Stručný obsah dokumentu | SpisV § 10 odst. 1 e) | ✅ | `vec` |
| Způsob doručení | 5.1.8 m) | ✅ | `zpusobDoruceni` |
| Datum vyřízení | SpisV § 10 odst. 1 g), 3.2.6 | ✅ | `datumVyrizeni` |
| Instrukce nebo komentář k oběhu a vyřizování | 2.7.6 | ✅ | `instrukce` |
| Datum vytvoření (vlastní dokument) | SpisV § 10 odst. 2 e), NSESSS 5.1.2 c) | ✅ | `datumVytvoreni` |
| Pořadové číslo dokumentu ve spisu | SpisV § 10 odst. 2 f), 3.2.3 | ➕ zobrazeno | `poradiVeSpisu` |
| Podoba dokumentu | SpisV § 10 odst. 2 b) | ✅ | `podoba` |
| Jednoznačné identifikátory komponent (0 až n) | 5.2.6, 2.1.2 | ➕ identifikátor je na záložce Komponenty, na Metadatech je počet | `komponenty[].id` |
| Zařazen do výběru archiválií | ArchZ § 10 odst. 2 c), 6.2.5 | ✅ | `vyber.navrhId` |
| Vybrán za archiválii a identifikátor Národního archivu nebo digitálního archivu | 6.2.5, 6.2.6 | ✅ | `vyber.skartacniRizeniId`, `vyber.idDA` |
| Výsledek výběru za archiválii | 6.2.5 | ✅ | `vyber.operace` |
| Zpracovatel (organizační součást a jméno) | 5.1.8 e), 5.2.13 g) | ➕ součást zobrazena | `zpracovatelId` (součást z `users[].uzel`) |
| Datum odeslání | SpisV § 10 odst. 2 g), 2.3.2 | ➕ zobrazeno i s časem odeslání | `datumOdeslani`, `vypraveni.odeslanoCas` |
| Způsob odeslání | 5.1.8 l) | ✅ | `zpusobOdeslani` |
| Datum doručení adresátovi | 2.3.2, 5.1.8 | ➕ zobrazeno i s časem a příznakem fikce | `vypraveni.doruceno`, `dorucenoCas`, `dorucenoFikci` |
| Údaje o adresátovi (vazba na jmenný rejstřík) | SpisV § 25 odst. 2, NSESSS 2.8.2 | ✅ | `adresatId` |
| Volné křížové odkazy (0 až n) | 4.1.1 | ➕ odkaz na jiný dokument nebo spis, přidání a odebrání v Metadatech | `kriz[]` (`typ: "volny"`, `cil`, `popis`) |
| Datum a důvod znepřístupnění | 7.2.11, 7.2.12 | ➕ zobrazeno | `znepristupneno.datum`, `duvod` |
| Datum přenosu nebo zničení | 6.3.8, 7.2.1 c), 7.3.6, 7.3.8 | ➕ zobrazeno | `vyrazeni.datum` |
| Datum přenosu do digitálního archivu | 7.2.1 a), 7.2.6, 7.3.6 | ➕ zobrazeno u předaných | `vyrazeni.datum` při `operace = vybrat za archiválii` |
| Důvod zničení nebo přenosu | 7.2.1 | ➕ zobrazeno | `vyrazeni.duvod` |
| Identifikace dokumentu, na základě kterého byla operace provedena | 7.3.8, 7.2.4 | ➕ identifikátor rozhodnutí archivu a přejímky | `vyrazeni.skartacniRizeniId`, `prejimkaId` |
| Identifikace samostatné evidence dokumentů ISSD a identifikátor z ní | 7.2.1 d), 5.2.13 e) | ⏳ Spisobot neumožňuje přenos dokumentů do ISSD | – |
| Druh dokumentu | 4.2.2 | ✅ | `druhId` |
| Skartační režim | 5.2.5 g), 6.1.3 | ✅ | odvozen z věcné skupiny a druhu |

## 3. Spis

| Údaj (příloha 8) | Odkaz | Stav | Pole v modelu |
|---|---|---|---|
| Jednoznačný identifikátor | SpisV § 12 odst. 6 a), NSESSS 2.7.1 c) | ➕ (dříve jen interní id) | `jid` (`ESSL-S-<rok>-<číslo>`) |
| Stručný obsah spisu (název, popis, věc) | SpisV § 12 odst. 6 b) | ✅ | `nazev` |
| Spisová značka | § 12 odst. 6 c) | ✅ | `znacka` |
| Datum založení | § 12 odst. 6 d) | ✅ | `datumZalozeni` |
| Datum vyřízení | § 12 odst. 6 e) | ✅ | `datumVyrizeni` |
| Datum uzavření | § 12 odst. 6 f) | ✅ | `datumUzavreni` |
| Nadřazená věcná skupina nebo díl typového spisu | 3.1.11, 3.1.12 | ✅ | `vsId`, `dilId` |
| Spisový znak | 3.1.11, 3.1.12 | ✅ | z `vsId` |
| Skartační režim | § 12 odst. 6 h) | ✅ | `rezimId` |
| Údaje o jiné osobě | 2.8.5 | ✅ | `jineOsoby[]` |
| Fyzické umístění analogové části | § 12 odst. 6 i) | ✅ | `umisteni` |
| Zařazen do výběru archiválií (ID návrhu) | § 12 odst. 6 j) | ✅ | `vyber.navrhId` |
| Vybrán za archiválii a identifikátor archivu | § 12 odst. 6 k) | ✅ | `vyber.skartacniRizeniId`, `idDA` |
| Soupis dokumentů ve spisu | 5.2.7 c) | ✅ | dokumenty se `spisId` |
| Pevné a volné křížové odkazy | 4.1.1 | ✅ | `kriz[]` |
| Datum znepřístupnění | 7.2.12 | ➕ datum přidáno k důvodu | `znepristupneno.datum` |
| Datum přenosu nebo zničení, přenos do digitálního archivu, důvod | 6.3.8, 7.2.1, 7.3.6 | ➕ zobrazeno | `vyrazeni.datum`, `operace`, `duvod`, `idDA` |
| Identifikace dokumentu, na základě kterého byla operace provedena | 7.3.8, 7.2.4 | ➕ | `vyrazeni.skartacniRizeniId`, `prejimkaId` |
| Identifikace ISSD a identifikátor z ISSD | 7.2.1 d) | ⏳ viz Dokument | – |
| Zpracovatel (organizační součást a jméno) | 5.1.8, 5.2.13 g) | ✅ | `zpracovatelId`, `uzel` |
| Uživatelské poznámky (jméno a datum) | 5.2.13 k) | ✅ | `poznamky[]` |
| Instrukce nebo komentář k oběhu a vyřizování | 2.7.6 | ➕ pole bylo v modelu, nyní se zobrazuje a upravuje na detailu spisu | `instrukce` |
| Rok vyřazení | 6.1.8 | ✅ na detailu spisu je pod názvem „Skartační rok“ a ve vlastním boxu | `rokVyrazeni` |

## 4. Výpravna (vypravení a zásilka)

Podklad: `tVypraveni`, `tObalka`, `tZasilkaInfoVypraveni` a `gZasilkaInfoZakladni` v příloze 1, výčty `sStavZasilky`, `sDruhZasilkyId`, `sPostovniSluzbaId`, `sZpusobManipulaceId`, `sTypTisku`. Údaje jsou v objektu `vypraveni` odchozího dokumentu.

| Údaj (příloha 1) | Stav | Pole v modelu |
|---|---|---|
| Identifikátor vypravení | ➕ | `jid` (`ESSL-VYP-<rok>-<číslo>`) |
| Kód výpravny | ➕ | `vypravna` |
| Adresát (vazba na jmenný rejstřík) a doručovací adresa podle způsobu (pošta, datová schránka, e-mail) | ✅ | `adresatId` + `adresa`, `idDs`, `email` v rejstříku |
| Text adresy, obálková adresa (8 řádků) | ➕ | `textAdresy[]` |
| Způsob manipulace (Posta, Osobne, DatovaSchranka, ElektronickaPosta, …) | ➕ výběr z výčtu | `zpusobManipulace` |
| Poštovní služby (0 až n, výčet 26 hodnot) | ➕ | `postovniSluzby[]` |
| Druh zásilky (výčet 21 hodnot) | ➕ | `druhZasilky` |
| Podací číslo | ➕ lze doplnit i po odeslání | `podaciCislo` |
| ID zásilky (čárový kód) | ➕ | `idZasilky` |
| Poznámka | ➕ | `poznamka` |
| ID datové zprávy (dmID) | ➕ přidělí se při odeslání do datové schránky | `dmId` |
| Odkazy na soubory (komponenty zásilky) | ➕ výběr komponent do zásilky | `komponentyIds` (`null` = všechny) |
| Povolená fikce doručení | ➕ | `povolenaFikce`, při doručení `dorucenoFikci` |
| Stav zásilky | 🔶 stavy Spisobotu: Připraveno k odeslání, Odesláno, Doručeno, Vráceno. V detailu je uveden odpovídající stav rozhraní (`nevypraveno`, `vypraveno`, `doruceno`, `doručeno fikcí`, `vraceno-*`). ⏳ stavy `stornovano` a `nedoruceno-zpracovano` | `stav`, `duvodVraceniKod` (7 důvodů vrácení z výčtu) |
| Datum a čas vytvoření | ➕ | `pripraveno`, `pripravenoCas` |
| Datum a čas stornování | ⏳ stornování zásilky Spisobot nemá (nový stav je potřeba odsouhlasit) | – |
| Datum a čas předání výpravně | ➕ | `predanoVypravne` |
| Datum a čas vypravení | ➕ čas doplněn | `odeslano`, `odeslanoCas` |
| Poplatek, váha | ➕ jen poštovní zásilky | `poplatek` (Kč), `vaha` (g) |
| Datum a čas doručení | ➕ čas doplněn | `doruceno`, `dorucenoCas` |
| Konverzní pošta (konverze, typ tisku) | 🔶 v rozhraní je uvedena u každého souboru zásilky, Spisobot ji eviduje jednou za zásilku | `konverze`, `typTisku` |
| URL aplikace, doplňující data | ⏳ mimo rozsah dema (jediný systém) | – |
| Vlastní údaje Spisobotu nad rámec rozhraní | – | `davka`, `pokusu`, `vraceno`, `vracenoCas`, `duvodVraceni` |

## 5. Předpoklady ke schválení

1. Datum a čas dodání do datové schránky a odeslání odesílatelem se u datové zprávy doplňují automaticky (simulace údajů z obálky zprávy), u ostatních způsobů se zadávají ručně a jsou nepovinné.
2. U dokumentu v digitální podobě se čas doručení zapíše při příjmu z hodin systému, pokud ho podatelna nezadá.
3. Po zničení zůstane u dokumentu hlavička komponenty s datem zničení. Po předání archivu se komponenty odstraní (jako dosud).
4. Identifikace dokumentu, na základě kterého byla skartační operace provedena, je v demu identifikátor rozhodnutí archivu (`skartacniRizeniId`) a u předání identifikátor přejímky (`prejimkaId`). Přesná podoba výměny s archivem zůstává otevřeným bodem skartačního řízení.
5. Konverzní pošta je u zásilky jedna pro všechny komponenty.
6. Přenos do ISSD, stornování zásilky a komponenty typu externí podpis nebo protokol o ověření nejsou realizovány. Vyžadují rozhodnutí zadavatele (nový stav zásilky, nové druhy komponent).
7. Jmenný rejstřík, spisový plán, věcné skupiny, skartační režimy a typové spisy (další entity přílohy 8) nebyly v tomto porovnání posuzovány.
