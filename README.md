# Evidence pronájmu vozidel

Semestrální projekt OMO1, Ú6. Autor: **Zapadlo Adam**.

Webový prototyp podle zadání Ú5 a procesu TO-BE. Podporuje předání a vrácení vozidla, fotoprotokoly, kontrolu plateb, dostupnost aut a konečné vyúčtování. Pracuje s již potvrzenými testovacími pronájmy.

**Technologie:** Node.js 24+, SQLite, HTML/CSS/JavaScript a PDFKit.

## Spuštění

Stáhněte nebo naklonujte repozitář a ve VS Code otevřete složku s `package.json`. Příkazy spouštějte postupně:

```sh
npm install
npm start
```

Otevřete http://127.0.0.1:8000. Terminál ponechte spuštěný; server ukončíte pomocí Ctrl+C.

Pro jiný port použijte `node server.js --port 8080` a otevřete http://127.0.0.1:8080. Pokud PowerShell blokuje npm, použijte `npm.cmd install` a `npm.cmd start`.

## Testovací účty

| Účet | Heslo | Oprávnění |
| --- | --- | --- |
| `obsluha` | `demo123` | Protokoly, platby, výjimky a dokumenty |
| `spravce` | `demo123` | Dostupnost vozidel a kontrola po vrácení |
| `vedouci` | `demo123` | Všechny činnosti a testovací režim |

Pro celé demo lze použít účet vedoucího. Oprávnění ověřuje také server.

## Ukázkový průchod R-001

1. Otevřete pronájem Jana Nováka a zahajte kontrolu úhrady.
2. Uložte předávací protokol a doplňte pět kategorií fotografií. Pro demo je připravené tlačítko **Vložit označené testovací fotky**.
3. Importujte `samples/01_cena_a_kauce.csv` a potvrďte fyzické předání vozu.
4. Uložte vrácení s doplatkem **700 Kč** a důvodem „Chybějící palivo podle smlouvy“. Z kauce 5 000 Kč vznikne vratka **4 300 Kč**.
5. Potvrďte provedení vypořádání mimo aplikaci a importujte `samples/02_vratka_4300.csv`.
6. V **Dostupnosti vozidel** potvrďte kontrolu prvního auta a uložte jeho dostupnost.
7. V detailu pronájmu vytvořte PDF a potvrďte fyzické předání dokumentů. Tím se pronájem ukončí.

Pro variantu bez doplatku použijte `samples/05_vratka_5000.csv` místo souboru s vratkou 4 300 Kč.

## Výjimky

- **Chybějící fotografie:** předání se zablokuje, rozpracovaný protokol zůstane uložený.
- **Čekající platba:** import `03_cena_pending.csv` předání nepovolí. Následný import `01_cena_a_kauce.csv` doplní potvrzení stejné transakce.
- **Duplicitní import:** shodné transakce se přeskočí.
- **Nesprávná vratka:** `04_chybna_vratka.csv` vyvolá neshodu a zabrání ukončení. Potvrzenou částku nelze přepsat; pro nový scénář obnovte testovací data.
- **Lhůty a výpadky:** účet vedoucího umožňuje simulovat posun času, chybu importu a chybu PDF. Obnova dat smaže dosavadní lokální testovací záznamy.

## Vazba na proces a zadání

| Oblast Ú5 / TO-BE | Funkce prototypu |
| --- | --- |
| UC01 – CheckCar, UpdateCar | Sdílená dostupnost a kontrola oprávnění správce |
| UC02 – Hand | Protokol, pět kategorií snímků a kontrola počátečních plateb |
| UC03 – Inspect, RecordExtra, Settle, Final | Vrácení, doplatek, vypořádání a předání dokumentů |
| UC04 – řešení výjimek | Důvod, odpovědná osoba, opakování a eskalace |
| S01 – kontrola plateb | Párování podle pronájmu, účelu, částky, měny a potvrzení |
| S02 – výpočet vypořádání | Vratka `max(K − D, 0)`, další úhrada `max(D − K, 0)` |
| S03 – CreateInvoice | Uložení PDF bez opakovaného vytváření stejné verze |
| PaymentGate, WaitFinal | 15 minut na počáteční úhradu, 24 hodin do eskalace konečných plateb |

## Ověření

```sh
npm test
```

Sada obsahuje **24 automatizovaných testů** serveru a ovládací logiky ve virtuálním DOM. Výsledky jsou v [test-results.txt](docs/test-results.txt), podrobnosti v [protokolu ověření](docs/Protokol_overeni_U6_Node.pdf).

Při přípravě obhajoby 9. 12. 2026 proběhlo doplňkové ověření v místním headless Chromiu: běžný průchod, blokace neúplných fotografií, zachování rozepsaného formuláře, dostupnost PDF a zobrazení při šířce 390 px bez vodorovného přetékání. Tento průchod doplňuje původní protokol. Výkon požadavku N03 s 1 000 záznamy nebyl měřen.

## Rozsah a omezení

Prototyp obsahuje tři připravené pronájmy. Rezervace, smlouvy a skutečné ověření dokladů jsou mimo modul. Platby se ověřují přes CSV; aplikace peníze nepřevádí. Výši doplatku určuje člověk podle smlouvy. Po vypršení počáteční lhůty se případ označí jako storno k vyrovnání; jeho finanční dokončení probíhá mimo aplikaci.

Data se ukládají do `.data/app.sqlite3`. Složky `.data/` a `node_modules/` jsou v `.gitignore`. Aplikace je určená pro lokální školní demonstraci; GitHub Pages není použitý, protože vyžaduje Node.js server.

## Použití AI

Při tvorbě byl použit ChatGPT / Codex. [Přehled promptů a následných kontrol](docs/AI-pokyny.md) uvádí hlavní zadání, opravy a omezení ověření. Za odevzdaný výsledek odpovídá autor.
