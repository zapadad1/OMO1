// Volitelný prohlížečový test; npm install --no-save playwright && npx playwright install chromium
const { chromium }=require('playwright');
const path=require('path');
const fs=require('fs');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox"]});const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.APP_URL||'http://127.0.0.1:8000');await page.getByRole('button',{name:'Otevřít evidenci'}).click();await page.getByRole('heading',{name:'Pronájmy vozidel',exact:true}).waitFor();
 await page.evaluate(async()=>{await fetch('/api/demo/reset',{method:'POST',headers:{'Content-Type':'application/json','X-App-Request':'1'},body:'{}'});});await page.reload();
 await page.screenshot({path:path.join(__dirname,'../docs/prehled.png'),fullPage:true});
 await page.locator('[data-open="R-001"]').click();await page.getByRole('button',{name:'Zahájit kontrolu úhrady',exact:true}).click();
 await page.getByRole('button',{name:'Uložit rozpracovaný protokol'}).click();await page.getByRole('button',{name:'Potvrdit fyzické předání vozu'}).click();await page.locator('#page-error').filter({hasText:'pět kategorií'}).waitFor();
 await page.screenshot({path:path.join(__dirname,'../docs/vyjimka-fotografie.png'),fullPage:true});
 await page.getByRole('button',{name:'Vložit označené testovací fotky'}).click();await page.locator('.photo img').first().waitFor();
 const upload=async(file)=>{await page.locator('#csv-file').setInputFiles(path.join(__dirname,'../samples',file));await page.getByRole('button',{name:'Importovat a zkontrolovat'}).click();await page.waitForFunction(()=>document.querySelector('#toast').textContent.startsWith('Import:'));};
 await upload('01_cena_a_kauce.csv');await page.getByRole('button',{name:'Potvrdit fyzické předání vozu'}).click();await page.locator('#return-form').waitFor();
 await page.locator('#extra').fill('-1');await page.locator('#extra-reason').fill('Kontrola zachování rozepsané hodnoty');await page.getByRole('button',{name:'Uložit vrácení a vypočítat vypořádání'}).click();await page.locator('#return-form .errorbox').filter({hasText:'nezápornou'}).waitFor();
 if(await page.locator('#extra-reason').inputValue()!=='Kontrola zachování rozepsané hodnoty')throw Error('Validace smazala rozepsané pole.');
 await page.locator('#extra').fill('700');await page.locator('#extra-reason').fill('Chybějící palivo podle smlouvy');await page.getByRole('button',{name:'Uložit vrácení a vypočítat vypořádání'}).click();await page.locator('#settle-form').waitFor();
 await page.locator('#settle-form input[type=checkbox]').check();await page.getByRole('button',{name:'Zaznamenat provedení vypořádání'}).click();await page.waitForTimeout(150);
 await upload('02_vratka_4300.csv');await page.locator('[data-view="vehicles"]').click();await page.locator('.vehicle-form').first().locator('[name="confirm_return"]').check();await page.locator('.vehicle-form').first().getByRole('button',{name:'Uložit dostupnost'}).click();await page.waitForTimeout(200);
 await page.locator('[data-view="detail"]').click();await page.getByRole('button',{name:'Vytvořit konečné vyúčtování PDF'}).click();await page.locator('#close-form').waitFor();
 await page.screenshot({path:path.join(__dirname,'../docs/vyuctovani.png'),fullPage:true});
 const pdf=await page.request.get('/api/invoices/INV-R-001-v2.pdf');if(!pdf.ok()||!(await pdf.body()).subarray(0,4).equals(Buffer.from('%PDF')))throw Error('PDF není dostupné.');
 await page.locator('#close-form input').check();await page.getByRole('button',{name:'Potvrdit předání dokumentů a ukončit'}).click();await page.getByRole('heading',{name:'Pronájem úspěšně ukončen'}).waitFor();
 await page.setViewportSize({width:390,height:844});await page.locator('[data-view="rentals"]').click();await page.screenshot({path:path.join(__dirname,'../docs/mobil.png'),fullPage:true});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);if(overflow)throw Error('Stránka přetéká na mobilu.');if(errors.length)throw Error(errors.join('\n'));
 fs.writeFileSync(path.join(__dirname,'../docs/ui-results.txt'),'PASS: Přihlášení → protokol → blokace neúplných fotek → platby → předání → validace bez ztráty polí → vrácení s D=700 Kč → vratka 4 300 Kč → kontrola správce → PDF → fyzické předání → UKONCEN.\nPASS: Mobil 390 px bez přetékání; žádná chyba JavaScriptu.\n');
 console.log('UI happy path, exception, PDF, form preservation and mobile: PASS');await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
