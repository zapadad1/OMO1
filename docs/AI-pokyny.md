# Použití AI

**Autor:** Zapadlo Adam
**Nástroj:** ChatGPT / Codex

AI pomohla s návrhem aplikace, implementací, testy a dokumentací. Následující prompty jsou redakčně upraveným shrnutím zadání, nikoli doslovným přepisem konverzace.

## Hlavní prompty

1. **Návrh prototypu**
   Vytvoř webový prototyp podle analytického zadání Ú5 a modelu TO-BE. Zahrň přehled pronájmů, protokoly, dostupnost vozidel, kontrolu plateb a řešení výjimek. Zachovej vymezený rozsah aplikace.

2. **Implementace v Node.js**
   Převeď prototyp do Node.js podle doporučení cvičícího. Zachovej funkce a vzhled, použij SQLite a připrav spuštění pomocí npm install a npm start.

3. **Ověření a opravy**
   Ověř běžný průchod i hlavní výjimky: neúplné fotografie, čekající platby, duplicity, nesprávné částky, oprávnění, lhůty a technické chyby. Zkontroluj, že pronájem končí až po vypořádání a předání dokumentů. Odděl provedené kontroly od neověřených předpokladů.

## Kontrola výstupů

- Opravilo se načítání zaškrtávacích polí, validace kalendářních dat a zachování rozepsaných hodnot.
- Doplnilo se řízení souběžných zápisů při tvorbě PDF a kontrola skutečného obsahu obrázků.
- Ověřila se oprávnění na serveru, obnova dat po restartu a opakovaný import bez duplicit.
- Nepřevzalo se potvrzování plateb pouhou poznámkou ani automatické určování ceny poškození. PDF samo pronájem neukončuje.

Automatizovaná sada obsahuje 24 testů. Při přípravě obhajoby 9. 12. 2026 byl navíc ověřen průchod v místním headless Chromiu včetně výjimky a PDF. Výkon s 1 000 záznamy zůstává neověřený. Testy vznikly také s podporou AI; nenahrazují nezávislý audit ani provozní pilot.
