# Evidence pronájmu vozidel — Ú6 (Node.js)

**Autor: Zapadlo Adam, OMO1.** Jednoduchá spustitelná aplikace podle zkráceného Ú5. Čtyři obrazovky, tři role, CSV, fotoprotokoly a PDF. Tato verze je celá v JavaScriptu a **ke spuštění nepotřebuje Python**.

## Spuštění ve VS Code

1. Rozbalte ZIP. Ve VS Code otevřete složku `uhk-pronajem-u6-node`, kde je `package.json`.
2. Potřebujete **Node.js 24 nebo novější** včetně npm. Ověření v terminálu: `node --version` a `npm --version`.
3. V terminálu spusťte:

```sh
npm install
npm start
```

4. Otevřete **http://127.0.0.1:8000**. Přihlaste se jako `vedouci`, heslo `demo123`.
5. Terminál nechte běžet. Server ukončíte pomocí **Ctrl+C**. Příště stačí `npm start`.

Jestli PowerShell blokuje `npm.ps1`, použijte `npm.cmd install` a `npm.cmd start`. Změna systémové ExecutionPolicy není pro aplikaci nutná. SQLite je součástí Node.js; není potřeba samostatně instalovat databázi ani sestavovat nativní doplňky. Některé verze Node mohou vypsat upozornění ExperimentalWarning k SQLite; nejde o chybu aplikace.

Jiný port: `node server.js --port 8080`. Výchozí server poslouchá pouze lokálně. `npm install` instaluje knihovny podle přiloženého `package-lock.json`; `npm ci` provede čistou instalaci stejných verzí.

## Testovací účty

| Účet | Heslo | Oprávnění |
| --- | --- | --- |
| `obsluha` | `demo123` | Protokoly, import, výjimky a dokumenty |
| `spravce` | `demo123` | Dostupnost aut a potvrzení jejich kontroly |
| `vedouci` | `demo123` | Obě role, eskalace a testovací režim |

Pro předvedení celého případu stačí Vedoucí. Další účty slouží k ověření rozdělení rolí. Server ověřuje přihlášení i oprávnění; nejde pouze o skrytá tlačítka. Hesla jsou hashovaná. Všechna jména, fotografie a platby jsou testovací, aplikace neposílá peníze ani e-mail.

## Běžný průchod R-001

1. Otevřete R-001 / Jan Novák a stiskněte **Zahájit kontrolu úhrady**.
2. Uložte rozpracovaný předávací protokol. Nahrajte pět PNG/JPEG, nebo použijte **Vložit označené testovací fotky**. Každý vzorový obrázek je označený jako testovací.
3. V panelu plateb stáhněte a importujte `samples/01_cena_a_kauce.csv`. Cena 2 000 Kč a kauce 5 000 Kč budou potvrzené. Potvrďte fyzické předání.
4. Zapište vrácení. Pro připravený příklad nastavte doplatek **700 Kč** a důvod „chybějící palivo podle smlouvy“. Vratka se vypočítá na **4 300 Kč**.
5. Potvrďte, že vypořádání bylo provedeno mimo aplikaci (v prototypu pouze zkušebně). Importujte `samples/02_vratka_4300.csv`.
6. Na obrazovce **Dostupnost vozidel** u prvního auta zaškrtněte kontrolu pro uzavření R-001, zvolte dostupné nebo odstavené a uložte. V rozděleném procesu tuto kontrolu provádí správce.
7. V detailu R-001 vytvořte a otevřete PDF. Pronájem je stále VRACEN.
8. Zaškrtněte fyzické předání dokumentů a potvrďte ukončení. Teprve teď vznikne UKONCEN.

Bez doplatku použijte D = 0 a `samples/05_vratka_5000.csv`; nevkládejte zároveň soubor s vratkou 4 300 Kč.

## Výjimky pro předvedení

- **Chybějící fotografie:** vynechte jednu kategorii a zkuste předání. Server ho odmítne a zachová protokol.
- **PENDING:** po obnově dat nejprve importujte `03_cena_pending.csv`, poté `01_cena_a_kauce.csv`. Stejné ID doplní potvrzení bez druhé platby.
- **Duplicitní import:** stejný soubor importujte znovu. Shodné transakce se přeskočí.
- **Nesprávná vratka:** po vrácení importujte `04_chybna_vratka.csv`. NESHODA blokuje ukončení. Oprava skutečně chybně provedeného převodu je mimo modul; pro další čistý scénář obnovte testovací data, nepřepisujte potvrzenou částku.
- **Čas a výpadky:** vedoucí má dole rozbalovací testovací režim. Umí posunout hodiny, simulovat výpadek importu nebo tvorby PDF a obnovit původní data. Obnova záměrně odstraní jen lokální testovací záznamy tohoto prototypu.

## Vazba na Ú5 a TO-BE

| Ú5 / TO-BE | Pokrytí |
| --- | --- |
| UC01 — CheckCar, UpdateCar | Jediná evidence dostupnosti, role správce, odmítnutí zastaralé verze zápisu |
| UC02 — Hand | Předávací protokol, pět fotek, převzaté ověření dokladů, potvrzené platby |
| UC03 — Inspect, RecordExtra, Settle, Final | Vrácení, lidský důvod doplatku, vypořádání, kontrola správce a předání dokumentů |
| UC04 — TraceInitial, TracePayment, RepairInitialImport, RepairFinalImport, RepairInvoice, Escalate | Důvod, poznámka, odpovědnost, opakování importu/PDF a eskalace |
| S01 — CheckPaymentInitial, CheckPayment | Spárování pronájmu, účelu, částky, CZK a potvrzení; OK / CEKA / NESHODA / IMPORT_ERROR |
| S02 — ComputeSettlement | `vratka = max(K − D, 0)`, `další úhrada = max(D − K, 0)`, celé haléře |
| S03 — CreateInvoice | Skutečné PDF uložené v DB; stejná verze má stejné ID i bajty dokumentu |
| PaymentGate, WaitFinal | Lhůta 15 min pro počáteční úhradu, 24 h do eskalace; termíny přežijí restart |

## Ověření

```sh
npm test
```

Testy běží nad izolovanými dočasnými databázemi. Obsahují serverové HTTP scénáře i lokální virtuální DOM. `npm run test:server` spustí serverové testy, `npm run test:dom` testy ovládací logiky. Skutečné výsledky jsou v `docs/test-results.txt` a dvoustránkovém `docs/Protokol_overeni_U6_Node.pdf`.

Virtuální DOM ověřuje formuláře, filtrování, role, blokaci neúplných fotek, zachování rozepsaného důvodu a celý průchod včetně uzavření. **Nejde o vizuální test skutečného prohlížeče.** Rozložení na mobilu a výkon N03 s 1 000 záznamy zatím nebyly ověřeny.

Volitelný připravený prohlížečový scénář vyžaduje samostatně nainstalovaný Playwright a Chromium. Při běžícím serveru:

```sh
npm install --no-save playwright
npx playwright install chromium
npm run test:browser
```

Tento volitelný scénář nebyl proveden; před spuštěním obnoví testovací data. V prostředí tvorby chyběl místní Chromium a cloudový přístup nebyl schválen. Původní výsledky Pythonové varianty se nepřebírají jako ověření této Node.js verze.

## Uspořádání

- `server.js`: HTTP, přihlášení, ochrana požadavků a serializace souběžných změn.
- `storage.js`: SQLite a relace; data v `.data/app.sqlite3`.
- `domain.js`: platby, CSV, časování, validace fotek a finanční pravidla.
- `actions.js`: jednotlivé kroky procesu a kontrola rolí.
- `pdf.js`: tvorba českého vyúčtování přes PDFKit a přiložený font.
- `static/`, `samples/`: čtyři obrazovky a testovací soubory.
- `tests/`, `docs/`: ověření, výsledky a protokol.

## Odchylky a omezení

Modul přebírá tři již potvrzené testovací pronájmy; nevytváří rezervace, smlouvy ani skutečné ověření dokladů. Při vypršení lhůty eviduje STORNO_K_VYROVNANI; finanční storno se dokončí mimo aplikaci. Platby nahrazuje CSV, procesní engine vlastní stavová logika. Upozornění jsou uvnitř evidence, nikoli e-mailem. Po konečné platbě nebo PDF jsou podklady uzamčené; další účetní opravy, splátky, nehody a servis jsou mimo rozsah.

Technickou dostupnost stále potvrzuje správce. Přehled odděleně uvádí, zda má auto aktivní pronájem; fyzické předání samo nenahradí technickou kontrolu. Aplikace je určená pro jednu lokální instanci a školní zkušební data.

## GitHub

Do repozitáře nahrajte zdrojové soubory včetně `package.json`, `package-lock.json`, `samples`, `docs` a workflow. **Nenahrávejte** `.data/`, `node_modules/`, skutečné fotografie ani osobní údaje. `.gitignore` je přiložený. GitHub Actions je připraven spouštět `npm ci` a `npm test` na Node.js 24.

GitHub Pages není použitý, protože aplikace potřebuje běžící Node.js server. Pro zadání se odevzdává odkaz na zdrojový repozitář a PDF protokolu. Repozitář projektu: https://github.com/zapadad1/OMO1

## AI

Použit byl ChatGPT / Codex. Hlavní pokyny a kritické kontroly jsou v `docs/AI-pokyny.md`. Kód i testy vznikly s podporou AI; autor odpovídá za vlastní předvedení a odevzdání.

Technické podklady: [Node.js SQLite](https://nodejs.org/api/sqlite.html), [PDFKit](https://pdfkit.org/docs/getting_started.html), [PDFKit a fonty](https://pdfkit.org/docs/text.html).
