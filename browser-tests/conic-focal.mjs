import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,dirname,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const server=createServer(async(req,res)=>{
  let path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(path===root)path=resolve(root,'index.html');
  if(!path.startsWith(root+sep)){res.writeHead(403).end();return;}
  try{res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');res.end(await readFile(path));}
  catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1440,height:950},serviceWorkers:'block'});
const page=await context.newPage();
page.setDefaultTimeout(8000);page.setDefaultNavigationTimeout(12000);
const screenshots=resolve(process.env.CURVA_SCREENSHOTS||resolve(tmpdir(),'curva-focal-screenshots'));
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route(/googletagmanager|google-analytics|cdn\.plot\.ly/,r=>r.abort());
const base='http://127.0.0.1:'+server.address().port+'/';
const open=async commands=>{
  const url=new URL(base);commands.forEach(c=>url.searchParams.append('cmd',c));
  await page.goto(url.href);
  await page.waitForFunction(()=>typeof document.querySelector('#add')?.onclick==='function');
};
const near=(a,b,tol=.002)=>assert.ok(Math.abs(a-b)<tol,`${a} ≠ ${b}`);
const metric=async name=>Number(await page.locator(`[data-focal-metric="${name}"]`).first().getAttribute('data-value'));
try{
  await open(['y = x^2/4','conica: x^2/25+y^2/9=1','x^2/9-y^2/16=1','conica: (x-2)^2+(y+1)^2=9','sin(x)']);
  const buttons=page.getByRole('button',{name:'propriedade focal',exact:true});
  await buttons.first().waitFor({timeout:4000});
  assert.equal(await buttons.count(),4);
  const first=buttons.first();await first.click();assert.equal(await first.getAttribute('aria-pressed'),'true');
  const box=await page.locator('#cv').boundingBox();
  await page.mouse.move(box.x+box.width*.75,box.y+box.height*.7);
  near(await metric('PF'),await metric('PD'));
  const before=await page.locator('.conic-focal-readout').first().innerText();
  await page.mouse.move(box.x+box.width*.6,box.y+box.height*.35);
  await page.waitForFunction(old=>document.querySelector('.conic-focal-readout')?.textContent!==old,before);
  near(await metric('PF'),await metric('PD'));
  await mkdir(screenshots,{recursive:true});
  await page.screenshot({path:resolve(screenshots,'propriedade-focal-parabola.png')});
  await first.click();await page.mouse.move(box.x+box.width*.6,box.y+box.height*.35);
  assert.equal(await page.locator('.conic-focal-readout').count(),0);
  await buttons.nth(1).click();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.3);
  near(await metric('sum'),10);near(await metric('ratio1'),.8);near(await metric('ratio2'),.8);
  await buttons.nth(1).click();await buttons.nth(2).click();assert.equal(await buttons.nth(2).getAttribute('aria-pressed'),'true');await page.mouse.move(box.x+box.width*.65,box.y+box.height*.65);
  near(await metric('difference'),6);near(await metric('ratio1'),5/3);
  await buttons.nth(2).click();await buttons.nth(3).click();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.2);
  near(await metric('radius'),3);
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('curva-state-v1'))?.equations[3]?.showConicFocal===true);
  await page.goto(base);await buttons.first().waitFor();
  assert.equal(await buttons.nth(3).getAttribute('aria-pressed'),'true');
  await open(['y=a*x^2']);await buttons.first().click();
  const input=page.locator('.param-control[data-param="a"] input[type="number"]');
  await input.fill('0');await input.dispatchEvent('input');assert.equal(await buttons.count(),0);
  await input.fill('-1');await input.dispatchEvent('input');await buttons.first().waitFor();
  assert.equal(await buttons.first().getAttribute('aria-pressed'),'true');
  await page.mouse.move(box.x+box.width*.7,box.y+box.height*.6);near(await metric('PF'),await metric('PD'));
  // Mobile controls remain usable, and unrelated functions have no focal toggle.
  await page.setViewportSize({width:390,height:844});
  await open(['x^2','sin(x)']);assert.equal(await buttons.count(),1);
  await buttons.first().click();assert.equal(await buttons.first().getAttribute('aria-pressed'),'true');
  // Inspect a clean single-curve scene in dark mode as well.
  await page.setViewportSize({width:1440,height:950});
  await open(['y=x^2/4']);await buttons.first().click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('curva-state-v1'))?.equations[0]?.showConicFocal===true);
  await page.evaluate(()=>{
    const state=JSON.parse(localStorage.getItem('curva-state-v1'));
    state.theme='dark';state.view={cx:0,cy:2,scale:95};localStorage.setItem('curva-state-v1',JSON.stringify(state));
  });
  await page.goto(base);await buttons.first().waitFor();
  const cleanBox=await page.locator('#cv').boundingBox();
  await page.mouse.move(cleanBox.x+cleanBox.width*.75,cleanBox.y+cleanBox.height*.4);
  near(await metric('PF'),await metric('PD'));
  await page.screenshot({path:resolve(screenshots,'propriedade-focal-parabola-dark.png')});
  assert.deepEqual(errors,[]);
  console.log('PASS: focal controls, off-curve tracking, all invariants, toggle, persistence, parameters and mobile.');
}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
