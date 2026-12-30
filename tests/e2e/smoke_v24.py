#!/usr/bin/env python3
"""Smoke test: serve the app, seed realistic data, walk every route, capture console errors,
screenshot key pages, and exercise the exceptions-report exports (Word/Excel/CSV/PDF) and the
settlement PDF (validates that print CSS now renders off-screen)."""
import asyncio, json, pathlib, sys, threading, http.server, socketserver, os

ROOT = pathlib.Path('/home/z/my-project')
OUT = pathlib.Path('/tmp/smoke'); OUT.mkdir(exist_ok=True)
PORT = 8765

class Quiet(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(ROOT), **k)
    def log_message(self, *a): pass

def serve():
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PORT), Quiet) as httpd:
        httpd.serve_forever()

SEED = r"""
async () => {
  const today = fmtJ(todayJ());
  const d = n => fmtJ(addDaysJ(todayJ(), n));
  // funds
  const central = S.funds.find(f => f.id === 'fund_central') || S.funds[0];
  const temp = upgradeFund({id: 'fund_pwash', code: 'TX-02', title: 'تنخواه پروژهٔ پایش', type: 'temp', holder: 'سامان کیا',
    hakmNo: '۱۴۰۵/۰۹/۰۱–۲', cap: CAPS.TEMP_FUND, period: 'مهر تا اسفند ۱۴۰۵', validTo: fmtJ(addDaysJ(todayJ(), 90)), place: 'دفتر پروژه'});
  S.funds = [upgradeFund(central), temp];
  await persist('funds', S.funds[0]); await persist('funds', temp);
  const att = (id) => ({id, kind: 'invoice', name: id + '.jpg', status: 'done', thumb: '', mime: 'image/jpeg'});
  const mk = (o) => {
    const r = upgradeRec(Object.assign({id: o.id, status: 'final', accepted: true, fundId: o.fund || 'fund_central',
      createdAt: Date.now() - 86400000 * 5, updatedAt: Date.now() - 3600000,
      doc: Object.assign({date: o.date || d(-1), desc: o.desc, category: o.cat, project: o.project || '', vendor: o.vendor, vendorNatId: '10101234567', invoiceNo: o.inv, amountBase: o.base, vat: o.vat, amountTotal: o.base + o.vat, currency: 'rial', autoCalc: true}),
      pay: Object.assign({method: o.method || 'bank', requester: 'رضا محمدی', approver: 'نازنین راد', personalAuth: '', cashReason: o.cashReason || '', emergency: !!o.emergency, emergencyNote: o.emergencyNote || ''}),
      docs: {altNote: '', altConfirm: false, condNote: ''}, open: {name: '', amount: 0, reason: '', due: ''},
      sign: {holder: 'نازنین راد', activity: 'نازنین راد', finance: 'مینا صادقی', exceptional: ''},
      atts: o.atts ? [att('inv-' + o.id)] : []}));
    const C = recChecks(r), keyOf = x => x.level + '|' + x.ref + '|' + x.step;
    r.checks = C.filter(x => x.level === 'fail' || x.level === 'warn').map(x => ({key: keyOf(x), level: x.level, ref: x.ref, msg: x.msg, step: x.step, accepted: false, by: '', at: ''}));
    (o.acceptRefs || []).forEach(ref => { const c = r.checks.find(z => z.ref === ref); if (c) { c.accepted = true; c.by = o.by || 'نازنین راد'; c.at = o.at || '1405/10/05'; } });
    return r;
  };
  const recs = [
    mk({id: 'sm1', desc: 'خرید بست کابل و پیچ برای نصب دوربین', cat: '3', vendor: 'فروشگاه ابزار آریا', inv: 'INV-14051001', base: 8900000, vat: 890000, acceptRefs: ['ماده ۶'], by: 'نازنین راد', at: '1405/10/05'}),
    mk({id: 'sm2', desc: 'رفت‌وآمد تیم فنی به محل پروژه', cat: '1', vendor: 'تاکسی آنلاین اسنپ', inv: '', base: 1180000, vat: 70000, method: 'cash', cashReason: '', project: 'پروژهٔ پایش', fund: 'fund_pwash', date: d(-2), acceptRefs: ['ماده ۵'], by: 'سامان کیا', at: '1405/10/06'}),
    mk({id: 'sm3', desc: 'خرید لپ‌تاپ برای دفتر', cat: '8', vendor: 'شرکت پخش الکترونیک تهران', inv: '14051234', base: 45000000, vat: 4500000, date: d(-12), project: 'اداری'}),
    mk({id: 'sm4', desc: 'پذیرایی جلسه کاری', cat: '6', vendor: 'فروشگاه مواد غذایی رفاه', inv: '5521', base: 800000, vat: 80000, atts: true, date: d(-3)}),
    mk({id: 'sm6', desc: 'خرید باتری و وایرشیک', cat: '3', vendor: 'فروشگاه ابزار آریا', inv: 'INV-14051009', base: 1200000, vat: 108000, date: d(-6), atts: true, acceptRefs: ['پیوست ۵'], by: 'نازنین راد', at: '1405/10/06'}),
    upgradeRec({id: 'sm5', status: 'draft', accepted: true, fundId: 'fund_central', createdAt: Date.now() - 3600 * 1000 * 2, updatedAt: Date.now() - 3600 * 1000,
      doc: {date: today, desc: 'پیش‌نویس: خرید باتری', category: '3', vendor: 'فروشگاه قطعات', amountTotal: 350000, amountBase: 350000, vat: 0, currency: 'rial'}, atts: []})
  ];
  S.records = recs;
  for (const r of recs) await persist('records', r);
  S.meta['report_month'] = {jy: reportInfo().pending.jy, jm: reportInfo().pending.jm};
  await persist('meta', {id: 'report_month', value: S.meta['report_month']});
  return recs.length;
}
"""

async def main():
    t = threading.Thread(target=serve, daemon=True); t.start()
    from playwright.async_api import async_playwright
    errors = []
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        ctx = await browser.new_context(viewport={'width': 1280, 'height': 900}, accept_downloads=True, locale='fa-IR')
        page = await ctx.new_page()
        page.on('console', lambda m: errors.append(('console.' + m.type, m.text)) if m.type in ('error', 'warning') else None)
        page.on('pageerror', lambda e: errors.append(('pageerror', str(e))))
        page.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await page.add_init_script("localStorage.setItem('atteriad.org.v1', JSON.stringify({noPin:'1', nameFull:'شرکت کسب و کارهای تصویری آتریاد (سهامی خاص)', nameShort:'آتریاد', theme:'emerald'}));")
        await page.goto(f'http://127.0.0.1:{PORT}/frontend/index.html', wait_until='load')
        await page.wait_for_function("document.querySelector('#view .page-h h1') !== null", timeout=15000)
        n = await page.evaluate(SEED)
        print('seeded records:', n)
        await page.reload(wait_until='load')
        await page.wait_for_function("document.querySelector('#view .page-h h1') !== null", timeout=15000)
        await page.evaluate("window.print = () => { window.__printed = (window.__printed||0)+1; }")
        await page.wait_for_timeout(800)

        routes = ['dashboard', 'ledger', 'settlement', 'exceptions', 'settings', 'admin', 'reference', 'new']
        for r in routes:
            await page.goto(f'http://127.0.0.1:{PORT}/frontend/index.html#/{r}', wait_until='load')
            await page.wait_for_timeout(600)
            h1 = await page.evaluate("(() => { const h = document.querySelector('#view h1'); return h ? h.textContent : null; })()")
            err = await page.evaluate("!!document.querySelector('#view .empty b') && document.querySelector('#view .empty b').textContent.indexOf('خطا') >= 0")
            print(f'route {r:11s} h1={h1!r} errorCard={err}')
            await page.screenshot(path=str(OUT / f'route-{r}.png'), full_page=False)
        # leaving wizard may prompt; go dashboard
        await page.goto(f'http://127.0.0.1:{PORT}/frontend/index.html#/dashboard', wait_until='load'); await page.wait_for_timeout(400)

        # --- exceptions page: tiles, rows, pills, pending scope
        await page.goto(f'http://127.0.0.1:{PORT}/frontend/index.html#/exceptions', wait_until='load'); await page.wait_for_timeout(500)
        info = await page.evaluate("""(() => ({
          tiles: [...document.querySelectorAll('.exc-tile .v')].map(e => e.textContent),
          rows: document.querySelectorAll('#excBody tr').length,
          groups: [...document.querySelectorAll('#excBody tr.grp-h')].map(e => e.querySelector('.cell-main').textContent + ' | ' + e.querySelector('.cell-sub').textContent + ' | msgs=' + e.querySelectorAll('.gm').length),
          docRows: document.querySelectorAll('#excBody tr.grp-d').length,
          allRows: document.querySelectorAll('#excBody tr').length,
          navBadge: (document.getElementById('navExcN')||{}).textContent, navHidden: (document.getElementById('navExcN')||{}).hidden,
          rank: document.querySelectorAll('.exc-rank .it').length
        }))()""")
        print('exceptions accepted scope:', json.dumps(info, ensure_ascii=False))
        await page.screenshot(path=str(OUT / 'exc-accepted.png'), full_page=True)
        await page.click('[data-excscope="pending"]'); await page.wait_for_timeout(400)
        info2 = await page.evaluate("({rows: document.querySelectorAll('#excBody tr').length, empty: !!document.querySelector('#excBody .empty')})")
        print('exceptions pending scope:', info2)
        await page.screenshot(path=str(OUT / 'exc-pending.png'), full_page=True)
        # level filter + search
        await page.click('[data-excscope="accepted"]'); await page.wait_for_timeout(300)
        await page.click('[data-exclevel="fail"]'); await page.wait_for_timeout(300)
        print('fail-level rows:', await page.evaluate("document.querySelectorAll('#excBody tr').length"), 'empty?', await page.evaluate("!!document.querySelector('#excBody .empty')"))
        await page.click('[data-exclevel="all"]'); await page.wait_for_timeout(300)
        await page.fill('#excQ', 'اسنپ'); await page.wait_for_timeout(300)
        print('search rows:', await page.evaluate("document.querySelectorAll('#excBody tr').length"), await page.evaluate("document.querySelector('#excBody tr .cell-main') && document.querySelector('#excBody tr .cell-main').textContent"))
        await page.click('[data-excqclear]'); await page.wait_for_timeout(300)
        print('after clear rows:', await page.evaluate("document.querySelectorAll('#excBody tr').length"), 'q=', await page.evaluate("document.getElementById('excQ').value"))
        # ledger pill
        await page.goto(f'http://127.0.0.1:{PORT}/frontend/index.html#/ledger', wait_until='load'); await page.wait_for_timeout(400)
        print('ledger accepted pills:', await page.evaluate("[...document.querySelectorAll('#ledgerBody .pill.p-accent')].map(e => e.textContent)"))
        print('nav badges:', await page.evaluate("[(document.getElementById('navLedgerN')||{}).textContent, (document.getElementById('navExcN')||{}).textContent]"))
        await page.screenshot(path=str(OUT / 'ledger.png'), full_page=True)
        # drawer
        await page.click('tr[data-open-rec="sm1"]'); await page.wait_for_timeout(400)
        print('drawer pill:', await page.evaluate("[...document.querySelectorAll('#drawerBox .pill.p-accent')].map(e => e.textContent)"))
        await page.screenshot(path=str(OUT / 'drawer.png'), full_page=False)
        await page.keyboard.press('Escape')
        # admin panel stats
        await page.goto(f'http://127.0.0.1:{PORT}/frontend/index.html#/admin', wait_until='load'); await page.wait_for_timeout(900)
        print('admin stats:', await page.evaluate("[...document.querySelectorAll('.adm-stat b')].map(e => e.textContent)"))
        await page.screenshot(path=str(OUT / 'admin.png'), full_page=True)
        # dashboard
        await page.goto(f'http://127.0.0.1:{PORT}/frontend/index.html#/dashboard', wait_until='load'); await page.wait_for_timeout(1200)
        print('kpi data-go:', await page.evaluate("[...document.querySelectorAll('.kpi')].map(e => e.dataset.go || null)"))
        await page.screenshot(path=str(OUT / 'dashboard.png'), full_page=True)

        # --- exports from exceptions page
        await page.goto(f'http://127.0.0.1:{PORT}/frontend/index.html#/exceptions', wait_until='load'); await page.wait_for_timeout(400)
        for kind in ['word', 'excel', 'csv', 'pdf']:
            async with page.expect_download(timeout=90000) as dl:
                await page.click(f'[data-excexp="{kind}"]')
            d = await dl.value
            path = OUT / d.suggested_filename
            await d.save_as(str(path))
            print(f'export {kind:6s} -> {d.suggested_filename} {path.stat().st_size} bytes')
        if kind == 'pdf':
            import subprocess
            info = subprocess.run(['pdfinfo', str(path)], capture_output=True, text=True).stdout
            print('   pdf pages:', [l for l in info.splitlines() if l.startswith('Pages')])
        # print sheet structure (without window.print)
        csvf = sorted(OUT.glob('ateriad-exceptions-*.csv'))[-1]
        print('CSV content:\n' + csvf.read_text(encoding='utf-8'))
        sheet = await page.evaluate("""(() => { const rows = excRowsFiltered(); buildExceptionSheet(rows, 'accepted');
            const pa = document.getElementById('printArea'); return {frame: !!pa.querySelector('.xr-frame'), head: pa.querySelector('.xr-head h2') && pa.querySelector('.xr-head h2').textContent,
              tag: pa.querySelector('.xr-tag') && pa.querySelector('.xr-tag').textContent, rows: pa.querySelectorAll('.xr-table')[0].querySelectorAll('tbody tr').length,
              grp: pa.querySelectorAll('.xr-table')[0].querySelectorAll('tbody tr.xr-grp').length, docs: pa.querySelectorAll('.xr-table')[0].querySelectorAll('tbody tr.xr-doc').length,
              rowspans: pa.querySelectorAll('.xr-table')[0].querySelectorAll('tbody td[rowspan]').length, dist: !!pa.querySelector('.xr-dist'), info: pa.querySelectorAll('.xr-info div').length,
              tables: pa.querySelectorAll('.xr-table').length, sign: pa.querySelectorAll('.xr-sign div').length, hasPs: !!pa.querySelector('.ps-frame, .ps-table')}; })()""")
        print('exception sheet:', json.dumps(sheet, ensure_ascii=False))
        # render the sheet for a visual check: show printArea off-screen at 794px and screenshot the element
        await page.evaluate("""(() => { const pa = document.getElementById('printArea'); pa.style.cssText = 'position:absolute;top:0;left:0;display:block;width:794px;background:#fff;z-index:9999;padding:10px'; })()""")
        await page.wait_for_timeout(300)
        await page.locator('#printArea .xr-frame').screenshot(path=str(OUT / 'sheet-exceptions.png'))
        await page.evaluate("document.getElementById('printArea').style.cssText = ''")

        # --- settlement sheet + PDF (ps-frame now styled off-screen)
        await page.goto(f'http://127.0.0.1:{PORT}/frontend/index.html#/settlement', wait_until='load'); await page.wait_for_timeout(400)
        async with page.expect_download(timeout=90000) as dl:
            await page.click('[data-print-book="1"]')  # builds sheet (window.print overridden)
            await page.wait_for_timeout(300)
            await page.evaluate("exportSheet('pdf')")
        d = await dl.value
        path = OUT / d.suggested_filename
        await d.save_as(str(path))
        print(f'settlement PDF -> {d.suggested_filename} {path.stat().st_size} bytes')
        import subprocess
        print('   pdf pages:', [l for l in subprocess.run(['pdfinfo', str(path)], capture_output=True, text=True).stdout.splitlines() if l.startswith('Pages')])
        await page.evaluate("""(() => { const pa = document.getElementById('printArea'); pa.style.cssText = 'position:absolute;top:0;left:0;display:block;width:794px;background:#fff;z-index:9999;padding:10px'; })()""")
        await page.wait_for_timeout(300)
        await page.locator('#printArea .ps-frame').screenshot(path=str(OUT / 'sheet-settlement.png'))
        await page.evaluate("document.getElementById('printArea').style.cssText = ''")

        # mobile view of exceptions page
        mctx = await browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='fa-IR')
        mpage = await mctx.new_page()
        mpage.on('pageerror', lambda e: errors.append(('mobile pageerror', str(e))))
        await mpage.add_init_script("localStorage.setItem('atteriad.org.v1', JSON.stringify({noPin:'1'}));")
        await mpage.goto(f'http://127.0.0.1:{PORT}/frontend/index.html#/exceptions', wait_until='load')
        await mpage.wait_for_timeout(800)
        # seed again for the mobile context (separate storage)
        await mpage.evaluate(SEED)
        await mpage.reload(wait_until='load'); await mpage.wait_for_timeout(900)
        await mpage.screenshot(path=str(OUT / 'mobile-exceptions.png'), full_page=True)
        print('mobile rows:', await mpage.evaluate("document.querySelectorAll('#excBody tr').length"))
        await mctx.close()
        await browser.close()
    real = [e for e in errors if 'favicon' not in e[1] and 'html2canvas' not in e[1]]
    print('ERRORS:', json.dumps(real, ensure_ascii=False)[:3000] if real else 'none')
    print('smoke OK')

asyncio.run(main())
