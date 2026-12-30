#!/usr/bin/env python3
"""رندر گزارش یک‌صفحه‌ای به PDF (A4) و بررسی تعداد صفحه + تصویر کنترلی."""
import asyncio, pathlib, subprocess, sys
from playwright.async_api import async_playwright

SRC = pathlib.Path('/home/z/my-project/docs/reports/گزارش-مسیر-پروژه.html')
OUT = pathlib.Path('/home/z/my-project/download')
OUT.mkdir(exist_ok=True)
PDF = OUT / 'گزارش-مسیر-پروژه-آتریاد.pdf'

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        page = await b.new_page()
        await page.goto(SRC.as_uri(), wait_until='load')
        await page.wait_for_timeout(1200)  # فونت
        await page.pdf(path=str(PDF), format='A4', print_background=True, prefer_css_page_size=True)
        await b.close()
    info = subprocess.run(['pdfinfo', str(PDF)], capture_output=True, text=True).stdout
    pages = next(l for l in info.splitlines() if l.startswith('Pages'))
    print('PDF:', PDF.stat().st_size, 'bytes;', pages)
    subprocess.run(['pdftoppm', '-r', '80', '-jpeg', '-jpegopt', 'quality=72', str(PDF), '/tmp/render/rp'], check=True)
    print('rendered -> /tmp/render')

asyncio.run(main())
