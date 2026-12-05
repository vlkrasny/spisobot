# Scénáře k vyzkoušení

Před každým scénářem lze tlačítkem vpravo nahoře obnovit demo data.

## 1. Příjem dokumentu (role Podatelna)
1. Otevřete **Podatelna** v menu (stránka Příjem příchozího dokumentu).
2. Zkuste odeslat prázdný formulář a všimněte si validací (povinný odesílatel dle 2.8.1, komponenta, věcná skupina).
3. V poli odesílatele napište „Svob“, vyberte Pavla Svobodu.
4. Přidejte ukázkový soubor, zadejte věc, vyberte věcnou skupinu a zpracovatele.
5. **Zaevidovat a předat**. Dostanete číslo jednací a identifikátor, záznam se objeví v transakčním protokolu.

## 2. Vyřízení a uzavření spisu (role Zpracovatel)
1. **Spisy**, vyberte otevřený spis, **Vyřídit spis**.
2. **Uzavřít spis**. Dokument se samostatně neuzavírá, uzavře se jen uzavřením spisu (dokument mimo spis uzavřít nelze). Zobrazí se kontrola 3.2.9 a po uzavření nelze dokumenty vkládat ani vyjímat (3.4.6).
3. U uzavřeného spisu lze použít **Znovuotevřít spis**.

## 3. Znepřístupnění (role Zpracovatel, Posuzovatel)
1. V detailu dokumentu nebo spisu zvolte **Znepřístupnit** a zadejte důvod.
2. Přepněte na roli Správce. Entita se jeví jako zničená, vidět je jen hlavička.
3. Zpřístupnit ji smí jen Posuzovatel.

## 4. Skartační řízení (role Posuzovatel; stavy podle skartacni-rizeni-SKILL.md)
1. Otevřete **Spisovna** (kandidáti s uplynulou skartační lhůtou). Seznam probíhajících řízení a jejich průběh je na samostatné stránce **Skartační řízení** (viz krok 5).
2. Vyřešte konflikty tlačítky **Vyřešit** (SP-2018/01104 S×A, SP-2014/00290 S×A).
3. SP-2019/00054 je pozastaveno. Dokud se pozastavení nezruší, nelze ho zařadit do návrhu.
4. Vyberte kandidáty a **Zařadit do návrhu**. V dialogu zvolíte řízení ve stavu 0 (Příprava návrhu) nebo založíte nové; výběr lze měnit jen ve stavu 0.
5. Stránka **Skartační řízení** ukazuje seznam probíhajících řízení (filtr Probíhající / Ukončená / Vše). Kliknutím na řádek se otevře dialog s detailem řízení: stavový průběh (stepper), návrh, balíčky, seznamy od archivu a historie. Akce se v dialogu hned promítnou. Tlačítkem **Založit skartační řízení** vznikne nové řízení (prázdné lze zrušit). V dialogu: **Předat k návrhu** (stav 1), **Generovat balíčky pro skartační řízení** (stavy 2 a 3; vzniknou `mets.xml` balíčky, u balíčku i u karty jde stáhnout ZIP). Volbou „Simulovat chybu generování“ vyvoláte stav Chyba, ze kterého se vrátíte do stavu 1.
6b. **Nové vypravení** ve Výpravně: volbu **S dokumentem** lze vypnout, vznikne jen zásilka (ID zásilky `ZAS-…`, bez dokumentu).
6c. Doručené a vlastní dokumenty se liší štítkem (Přehled, seznam Dokumentů, detail). **Nový dokument** nabízí podobu Digitální nebo Analogový. Spis s digitálním dokumentem bez hlavní komponenty nejde uzavřít (kontrola uzavření ukáže důvod, nápravou je připojení souboru).
6a. Na detailu vlastního dokumentu (Otevřený nebo Vyřízený) tlačítko **Založit vypravení**: adresát, způsob doručení, počet příloh; dokument se objeví ve Výpravně.
6. Ve stavech 3 a 6 lze tlačítkem **Stáhnout ukázkový seznam** přímo v detailu řízení stáhnout XML seznam, který by vrátil archiv. Ve stavu 3 **Vložit seznam** (rozhodnutí archivu v XML `nsesss:Seznam` nebo řádky `identifikátor;operace`; tlačítka **Načíst ze souboru**, **Vygenerovat ukázkový seznam (XML)** s volbou operací, **Stáhnout seznam**). Špatně zapsaný seznam se odmítne, entity mimo řízení se ignorují a nahlásí. Po úplném rozhodnutí řízení přejde do stavu 4. Mají-li všechny dokumenty operaci „zničit“, lze je vyřadit rovnou ze stavu 3.
7. Stav 4: **Generovat předávací balíčky** (stavy 5 a 6, jen pro entity vybrané za archiválii; v balíčku jsou zástupné soubory s fiktivním obsahem). Ve stavu 6 **Vložit seznam** s potvrzením přejímky (`identifikátor;IdentifikatorDA`) a potom **Vyřadit dokumenty** (stav 7).
8. **Odeslat** uzavře řízení (stav 8). U vyřazených entit zůstane jen hlavička metadat (7.2.9).
9. SP-2025/00192 čeká na externí spouštěcí událost (Spisovna), lze ji zaznamenat.

## 5. Jmenný rejstřík (role Správce)
1. Dva záznamy „Ing. Karel Novotný“ jsou označeny jako vícečetný záznam. Na záložce **Vícečetné záznamy** je lze sloučit.
2. **Ověřit údaje v registru** simuluje ztotožnění v ROB/ROS.
3. Subjekt bez vazeb lze zničit.

## 6. Spisový plán (role Správce)
1. Změna popisu věcné skupiny nevytvoří novou verzi, změna skartačního režimu ano (nová věcná skupina, stará se uzavře).
2. **Export JSON** stáhne plán.

## 7. Transakční protokol (role Správce nebo Posuzovatel)
1. Filtrujte podle uživatele, typu, entity a data. Exportujte CSV nebo XML.
2. **Ověřit integritu** projde řetězec SHA-256.
3. **Simulovat zásah** změní jeden záznam mimo aplikaci. Další ověření integrity zásah odhalí.

## 8. Vyhledávání
1. Přidejte podmínky (pole, operátor, hodnota, zástupný znak `*`), skupiny a spojky.
2. Dotaz lze uložit a výsledky exportovat do CSV.

## 9. Administrace (role Správce; ostatní role vidí jen čtení)
1. **Uživatelé a role**: filtrujte, vyberte uživatele a přepínači měňte role, **Uložit oprávnění**. Nelze odebrat poslední roli správce ani posuzovatele.
2. **Nový uživatel**: login se navrhne z jména, zkuste prázdný formulář i duplicitní e-mail.
3. **Upravit** uživatele s nevyřízenou agendou a nastavit Neaktivní: systém to odmítne.
4. **Spisové uzly**: založte uzel, uzel s aktivními uživateli nelze uzavřít.
5. **Číselníky**: v číselnících spravovaných úřadem (např. Druhy dokumentů) přidejte nebo deaktivujte položku. Číselníky NSESSS jsou jen ke čtení.
6. **Systém a ISDS**: **Otestovat spojení** (simulace), změňte maximální velikost souboru, platí hned v příjmu dokumentu. **Export konfigurace** stáhne JSON.
Všechny změny se zapisují do transakčního protokolu jako „Konfigurace“.

## 10. Podací deník (všechny role)
1. **Podací deník** v menu: chronologický seznam čísel jednacích, výchozí je letošní rok. Filtrujte rok, typ (příchozí, vlastní, odchozí) a stav, hledejte podle ČJ, věci, odesílatele nebo spisu.
2. Po příjmu nového dokumentu (scénář 1) se jeho ČJ objeví na vrcholu deníku.
3. **Exportovat CSV** stáhne aktuální výběr, **Exportovat PDF** otevře náhled k tisku (v dialogu tisku zvolte Uložit jako PDF).
4. U dokumentů ve spisech s číslem jednacím ze spisové značky je původní ČJ vidět v tooltipu.

## Výpravna (role Podatelna nebo Zpracovatel)
1. Otevřete **Výpravna**: ukazatele (K odeslání, Odesláno dnes, Čeká na dodejku, Nedoručeno / Vráceno), filtr podle způsobu doručení a stavu a tabulka odchozích zásilek s panelem **Detail vypravení**.
2. **Nové vypravení** založí odchozí dokument s číslem jednacím. Způsob doručení se kontroluje proti údajům adresáta ve jmenném rejstříku (ID datové schránky, e-mail, adresa).
3. U zásilky ve stavu „Připraveno k odeslání“ zvolte **Odeslat zásilku**, nebo **Zařadit do hromadné dávky**. Označením více zásilek v tabulce je lze **Odeslat hromadně** a vytisknout **podací arch**.
4. Odeslanou zásilku potvrdíte tlačítkem **Zaznamenat doručení** (dodejka), nebo **Zaznamenat vrácení zásilky** s důvodem.
5. Vrácenou zásilku (ČJ-2025/01539) vyřešíte tlačítkem **Řešit**: zvolíte nový způsob doručení a zásilka se vrátí do stavu „Připraveno k odeslání“.
6. **Náhled obálky / průvodky** zobrazí tiskovou podobu. Ostatní role vidí Výpravnu pouze ke čtení.

## Předání spisu do spisovny
1. Jako **Zpracovatel** nebo **Správce** otevřete uzavřený spis (např. SP-2025/00319) a zvolte **Předat do spisovny**. Spis přejde do stavu „Předán do spisovny“ a čeká na převzetí. Do převzetí lze předání zrušit tlačítkem **Zrušit předání**.
2. Nastavte roli `pracovnik_spisovny` (viz README) a otevřete **Spisovnu**. Karta „Předané spisy čekající na převzetí“ obsahuje spis SP-2025/00192 i právě předaný spis.
3. Tlačítkem **Převzít** zadejte fyzické umístění (povinné). Spis přejde do stavu „Ve spisovně“ a objeví se v kartě „Spisy ve spisovně“. Kdo a kdy spis předal a převzal, je vidět na detailu spisu a v transakčním protokolu.
4. **Vrátit** vrátí spis ze spisovny do stavu „Uzavřený“ (vyžaduje důvod). Spis zařazený do skartačního řízení se vrátit nedá.
5. Spis ve spisovně nelze upravovat, vkládat do něj ani z něj vyjímat dokumenty a nelze ho znovu otevřít, dokud se nevrátí. Kandidátem skartačního řízení je spis až ve stavu „Ve spisovně“.

## Metadata podle přílohy č. 8 VMV 85/2024
1. **Podatelna**: při příjmu digitálního dokumentu vyplňte čas doručení, datum a čas odeslání odesílatelem a identifikaci dokumentu odesílatele. Odeslání po doručení se odmítne.
2. **Dokumenty**, detail dokumentu, záložka **Metadata**: řádky mají všechny údaje přílohy č. 8. U volných křížových odkazů zvolte **Přidat** (dokument nebo spis, popis) a **Odebrat**. Odkaz na sebe sama a duplicitní odkaz se odmítnou.
3. Záložka **Komponenty**: rozbalení komponenty ukazuje hash a algoritmus, verzi, datum změny, stav schválení a u každého zajišťovacího prvku poskytovatele, certifikát, úroveň, rozhodný okamžik a způsob ověření (údaje jsou fiktivní).
4. **Spisy**, detail spisu: identifikátor (JID), instrukce k oběhu a vyřizování (**Upravit**) a u vyřazených spisů identifikace rozhodnutí archivu a přejímky.
5. **Výpravna**, detail vypravení: **Údaje zásilky** (druh, poštovní služby, podací číslo, ID zásilky, text adresy, váha, poplatek, fikce, odkazy na komponenty). Neplatná váha nebo podací číslo se odmítne, po odeslání lze měnit jen podací číslo a poznámku. **Zaznamenat doručení** nabízí čas doručení a doručení fikcí (jen u zásilek s povolenou fikcí), **Zaznamenat vrácení** kód důvodu.
6. Souhrnné srovnání je v `docs/metadata-priloha-8.md`.
