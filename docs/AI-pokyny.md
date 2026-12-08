# Použití AI při Ú6 — verze Node.js

Autor: Zapadlo Adam. Použitý AI nástroj: ChatGPT / Codex. Níže je stručná rekonstrukce hlavních pokynů, nikoli doslovný záznam všech vstupů.

1. „Podle zkráceného Ú5 vytvoř jednoduchou spustitelnou aplikaci se čtyřmi obrazovkami, rolemi na serveru, CSV a trvalým uložením dat.“
2. „Převeď aplikaci z Pythonu na Node.js podle doporučení cvičícího. Zachovej funkce i vzhled, spouštění npm install / npm start a znovu proveď testy.“
3. „Ověř běžný průchod a výjimky: fotografie, PENDING, duplicity, částky, oprávnění, lhůty, výpadek a ukončení až po předání dokumentů. Rozliš skutečně provedené a neprovedené kontroly.“

## Kritická práce a opravy

- Pythonová varianta byla odmítnuta ve prospěch Node.js, aby projekt odpovídal postupu cvičícího. Její výsledky testů se automaticky nepřevzaly.
- Nový server používá vestavěné SQLite. Není potřeba Python, překladač ani samostatná instalace databáze.
- Zachováno bylo odmítnutí PENDING potvrzeného pouze poznámkou, změny potvrzené částky i automatického přidělení ceny škody.
- Oprávnění se kontrolují přes skutečné HTTP požadavky, nejen podle tlačítek. PDF samo neukončí pronájem.
- Asynchronní generování PDF vyžadovalo serializaci zápisů. Test dvou souběžných požadavků ověřuje jedno PDF a zachování záznamů.
- Doplněna přísná kontrola kalendářního data: JavaScript jinak dokáže některá neplatná data normalizovat.
- Test virtuálního DOM odhalil problém s přístupem k zaškrtávacím políčkům formuláře. Opraveno na explicitní elements.namedItem a celý scénář proveden znovu.
- Fotografie se skutečně dekóduje přes pngjs nebo jpeg-js; přípona nestačí. PDF má český font a ukládá se do databáze, takže opakování vrací stejný dokument.
- Testy obsahují znovuotevření databáze i skutečné ukončení a opětovné spuštění procesu Node.js.
- Virtuální DOM neověřuje vzhled v prohlížeči. Vizuální a mobilní kontrola se neoznačuje jako provedená a původní zamítnutý cloudový test se neobchází.

Test runner Node.js, jsdom a PDF knihovny nejsou další AI nástroje. Testy vytvořila také AI; nejsou nezávislým auditem a autor odpovídá za vyzkoušení a odevzdání.
