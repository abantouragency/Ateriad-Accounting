#!/usr/bin/env python3
"""Pagination check: many vendors/documents -> multi-page PDF; render pages to JPEG for visual review."""
import asyncio, threading, http.server, socketserver, pathlib, subprocess, sys
ROOT = pathlib.Path('/home/z/my-project'); OUT = pathlib.Path('/tmp/smoke'); OUT.mkdir(exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(ROOT), **k)
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 8768), Q); threading.Thread(target=httpd.serve_forever, daemon=True).start()

SEED = r"""
async () => {
  const today = fmtJ(todayJ()), d = n => fmtJ(addDaysJ(todayJ(), n));
  const cats=['خرید بست کابل و پیچ برای نصب دوربین‌های پروژهٔ پایش','تعمیر جزئی تجهیزات نصب‌شده در محل پروژه','قطعه فوری برای رفع خرابی سرور و تجهیزات شبکه','پذیرایی جلسه کاری با مشتری و تیم فنی'];
  const central = S.funds[0];
  const vendors = ['فروشگاه ابزار آریا','شرکت پخش الکترونیک تهران','تاکسی آنلاین اسنپ','فروشگاه مواد غذایی رفاه','ابزار فنی پارس','خدمات اداری نگار','کاغذ و مهر پارس','ابزار دقیق کاوه','فروشگاه قطعات رها','شرکت لوزام پزشکی مهر'];
  const recs=[]; let n=0;
  for(let v=0; v<vendors.length; v++){
    const cnt=[7,1,5,2,6,1,3,2,4,2][v];
    for(let k=0;k<cnt;k++){
      n++;
      const r=upgradeRec({id:'pg'+n, status:'final', accepted:true, fundId:'fund_central', createdAt:Date.now()-86400000*(50-n), updatedAt:Date.now()-3600000,
        doc:{date:d(-n), desc: cats[n%4], category:['3','4','5','6'][n%4], project:'پروژهٔ پایش', vendor:vendors[v], vendorNatId:'1010'+(1000000+n), invoiceNo:'INV-'+(14052000+n), amountBase:900000*n%15000000+900000, vat:90000, amountTotal:0, currency:'rial', autoCalc:true},
        pay:{method:n%3===0?'cash':'bank', requester:'رضا محمدی', approver:'نازنین راد', cashReason:''},
        docs:{altNote:'', altConfirm:false, condNote:n%4===2?'تأیید فنی: مهندس کریمی':'',}, open:{name:'',amount:0,reason:'',due:''},
        sign:{holder:'نازنین راد', activity:'نازنین راد', finance:'مینا صادقی', exceptional:''}, atts: n%2===1?[{id:'a'+n, kind:'invoice', name:'f.jpg', status:'done'}]:[]});
      r.doc.amountTotal=r.doc.amountBase+r.doc.vat;
      const C=recChecks(r), keyOf=x=>x.level+'|'+x.ref+'|'+x.step;
      r.checks=C.filter(x=>x.level==='fail'||x.level==='warn').map(x=>({key:keyOf(x), level:x.level, ref:x.ref, msg:x.msg, step:x.step, accepted:false, by:'', at:''}));
      r.checks.forEach((c,i)=>{ c.accepted=true; c.by=['نازنین راد','سامان کیا','مینا صادقی'][i%3]; c.at=d(-n+1); });
      recs.push(r);
    }
  }
  S.records=recs; for(const r of recs) await persist('records', r);
  return recs.length;
}
"""
async def main():
    from playwright.async_api import async_playwright
    errors = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900}, accept_downloads=True, locale='fa-IR')
        page = await ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        await page.add_init_script("localStorage.setItem('atteriad.org.v1', JSON.stringify({noPin:'1'}));")
        await page.goto('http://127.0.0.1:8768/frontend/index.html#/exceptions', wait_until='load')
        await page.wait_for_function("document.querySelector('#view h1') !== null", timeout=15000)
        n = await page.evaluate(SEED)
        print('seeded', n)
        await page.reload(wait_until='load'); await page.wait_for_timeout(800)
        async with page.expect_download(timeout=120000) as dl:
            await page.click('[data-excexp="pdf"]')
        d = await dl.value; path = OUT / 'exceptions-big.pdf'; await d.save_as(str(path))
        info = subprocess.run(['pdfinfo', str(path)], capture_output=True, text=True).stdout
        pages = next(l for l in info.splitlines() if l.startswith('Pages'))
        print('exceptions PDF:', path.stat().st_size, 'bytes;', pages)
        subprocess.run(['pdftoppm', '-r', '55', '-jpeg', '-jpegopt', 'quality=70', str(path), str(OUT / 'pg')], check=True)
        # settlement sheet with many rows too
        await page.goto('http://127.0.0.1:8768/frontend/index.html#/settlement', wait_until='load'); await page.wait_for_timeout(500)
        await page.evaluate("window.print=()=>{}")
        async with page.expect_download(timeout=120000) as dl:
            await page.click('[data-print-book="1"]'); await page.wait_for_timeout(200); await page.evaluate("exportSheet('pdf')")
        d = await dl.value; path2 = OUT / 'settle-big.pdf'; await d.save_as(str(path2))
        info = subprocess.run(['pdfinfo', str(path2)], capture_output=True, text=True).stdout
        print('settlement PDF:', path2.stat().st_size, 'bytes;', next(l for l in info.splitlines() if l.startswith('Pages')))
        subprocess.run(['pdftoppm', '-r', '55', '-jpeg', '-jpegopt', 'quality=70', str(path2), str(OUT / 'st')], check=True)
        await b.close()
    print('ERRORS:', errors or 'none')

if __name__ == '__main__':
    asyncio.run(main())
