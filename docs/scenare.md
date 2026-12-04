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
2. **Uzavřít spis**. Zobrazí se kontrola 3.2.9 a po uzavření nelze dokumenty vkládat ani vyjímat (3.4.6).
3. U uzavřeného spisu lze použít **Znovuotevřít spis**.

## 3. Znepřístupnění (role Zpracovatel, Posuzovatel)
1. V detailu dokumentu nebo spisu zvolte **Znepřístupnit** a zadejte důvod.
2. Přepněte na roli Správce. Entita se jeví jako zničená, vidět je jen hlavička.
3. Zpřístupnit ji smí jen Posuzovatel.

## 4. Skartační řízení (role Posuzovatel; stavy podle skartacni-rizeni-SKILL.md)
1. Otevřete **Spisovna** (kandidáti s uplynulou skartační lhůtou). Seznam probíhajících řízení a jejich průběh je na samostatné stránce **Skartační řízení** (viz krok 5).
2. Vyřešte konflikty tlačítky **Vyřešit** (SP-2018/01104 S×A, SP-2014/00290 V×A).
3. SP-2019/00054 je pozastaveno. Dokud se pozastavení nezruší, nelze ho zařadit do návrhu.
4. Vyberte kandidáty a **Zařadit do návrhu**. V dialogu zvolíte řízení ve stavu 0 (Příprava návrhu) nebo založíte nové; výběr lze měnit jen ve stavu 0.
5. Stránka **Skartační řízení** ukazuje seznam probíhajících řízení (filtr Probíhající / Ukončená / Vše). Kliknutím na řádek se otevře dialog s detailem řízení: stavový průběh (stepper), návrh, balíčky, seznamy od archivu a historie. Akce se v dialogu hned promítnou. Tlačítkem **Založit skartační řízení** vznikne nové řízení (prázdné lze zrušit). V dialogu: **Předat k návrhu** (stav 1), **Generovat balíčky pro skartační řízení** (stavy 2 a 3). Volbou „Simulovat chybu generování“ vyvoláte stav Chyba, ze kterého se vrátíte do stavu 1.
6. Ve stavu 3 **Vložit seznam** (rozhodnutí archivu, řádky `identifikátor;operace`; tlačítko **Vložit ukázkový seznam**). Špatně zapsaný seznam se odmítne, entity mimo řízení se ignorují a nahlásí. Po úplném rozhodnutí řízení přejde do stavu 4. Mají-li všechny dokumenty operaci „zničit“, lze je vyřadit rovnou ze stavu 3.
7. Stav 4: **Generovat předávací balíčky** (stavy 5 a 6, jen pro entity vybrané za archiválii). Ve stavu 6 **Vložit seznam** s potvrzením přejímky (`identifikátor;IdentifikatorDA`) a potom **Vyřadit dokumenty** (stav 7).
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

## 9. Administrace (role Spr�vce; ostatn� role vid� jen �ten�)
1. **U�ivatel� a role**: filtrujte, vyberte u�ivatele a p�ep�na�i m��te role, **Ulo�it opr�vn�n�**. Nelze odebrat posledn� roli spr�vce ani posuzovatele.
2. **Nov� u�ivatel**: login se navrhne z jm�na, zkuste pr�zdn� formul�� i duplicitn� e-mail.
3. **Upravit** u�ivatele s nevy��zenou agendou a nastavit Neaktivn�: syst�m to odm�tne.
4. **Spisov� uzly**: zalo�te uzel, uzel s aktivn�mi u�ivateli nelze uzav��t.
5. **��seln�ky**: v ��seln�c�ch spravovan�ch ��adem (nap�. Druhy dokument�) p�idejte nebo deaktivujte polo�ku. ��seln�ky NSESSS jsou jen ke �ten�.
6. **Syst�m a ISDS**: **Otestovat spojen�** (simulace), zm��te maxim�ln� velikost souboru, plat� hned v p��jmu dokumentu. **Export konfigurace** st�hne JSON.
V�echny zm�ny se zapisuj� do transak�n�ho protokolu jako �Konfigurace�.

## 10. Podac� den�k (v�echny role)
1. **Podac� den�k** v menu: chronologick� seznam ��sel jednac�ch, v�choz� je leto�n� rok. Filtrujte rok, typ (p��choz�, vlastn�, odchoz�) a stav, hledejte podle �J, v�ci, odes�latele nebo spisu.
2. Po p��jmu nov�ho dokumentu (sc�n�� 1) se jeho �J objev� na vrcholu den�ku.
3. **Exportovat CSV** st�hne aktu�ln� v�b�r, **Exportovat PDF** otev�e n�hled k tisku (v dialogu tisku zvolte Ulo�it jako PDF).
4. U dokument� ve spisech s ��slem jednac�m ze spisov� zna�ky je p�vodn� �J vid�t v tooltipu.

## Výpravna (role Podatelna nebo Zpracovatel)
1. Otevřete **Výpravna**: ukazatele (K odeslání, Odesláno dnes, Čeká na dodejku, Nedoručeno / Vráceno), filtr podle způsobu doručení a stavu a tabulka odchozích zásilek s panelem **Detail vypravení**.
2. **Nové vypravení** založí odchozí dokument s číslem jednacím. Způsob doručení se kontroluje proti údajům adresáta ve jmenném rejstříku (ID datové schránky, e-mail, adresa).
3. U zásilky ve stavu „Připraveno k odeslání“ zvolte **Odeslat zásilku**, nebo **Zařadit do hromadné dávky**. Označením více zásilek v tabulce je lze **Odeslat hromadně** a vytisknout **podací arch**.
4. Odeslanou zásilku potvrdíte tlačítkem **Zaznamenat doručení** (dodejka), nebo **Zaznamenat vrácení zásilky** s důvodem.
5. Vrácenou zásilku (ČJ-2025/01539) vyřešíte tlačítkem **Řešit**: zvolíte nový způsob doručení a zásilka se vrátí do stavu „Připraveno k odeslání“.
6. **Náhled obálky / průvodky** zobrazí tiskovou podobu. Ostatní role vidí Výpravnu pouze ke čtení.

