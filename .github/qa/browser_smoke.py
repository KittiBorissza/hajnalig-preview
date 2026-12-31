"""Playwright regression checks, deterministic first-party runtime, no external traffic."""
import argparse, contextlib, functools, http.server, threading, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
def run(root,prefix):
 root=Path(root).resolve()
 with tempfile.TemporaryDirectory() as tmp:
    if prefix:
        (Path(tmp)/prefix.strip('/')).symlink_to(root,target_is_directory=True);served=tmp
    else:served=root
    class Handler(http.server.SimpleHTTPRequestHandler):
     def log_message(self,*a):pass
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=served))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'+prefix+'/'
    with sync_playwright() as pw:
     browser=pw.chromium.launch()
     ctx=browser.new_context()
     ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(f'http://127.0.0.1:{server.server_port}/') else r.abort())
     page=ctx.new_page(); errors=[]; failures=[]
     page.set_default_timeout(6000)
     page.on('pageerror',lambda e:errors.append(str(e)))
     page.on('console',lambda m:errors.append(m.text) if m.type=='error' and 'Content Security Policy' in m.text else None)
     for lang in ('hu','en','de','pl','cs','es'):
      home='' if lang=='hu' else lang+'/home.html'
      places='helyszinek/' if lang=='hu' else lang+'/places.html'
      event='hajnalig/' if lang=='hu' else lang+'/hajnalig.html'
      venue='partner/2ha/' if lang=='hu' else lang+'/places/2ha.html'
      press='megjelenesek/' if lang=='hu' else lang+'/press.html'
      for width in (320,390,768,1024,1440):
       page.set_viewport_size({'width':width,'height':844 if width==390 else 900})
       for path in (home,places,event,venue,press):
        response=page.goto(base+path,wait_until='domcontentloaded')
        assert response and response.ok,(lang,path)
        assert page.locator('html').get_attribute('lang')==lang,(lang,path)
        page.evaluate('document.fonts.ready')
        metrics=page.evaluate("""() => {
          const w=document.documentElement.clientWidth;
          const bad=[...document.querySelectorAll('body *')].map(e=>{
            const r=e.getBoundingClientRect();return {e,r};
          }).filter(({e,r})=>r.width>0 && r.right>w+1 && !e.closest('.spotlight-strip,.media-marquee,.illustrated-scroll,.leaflet-container,.hero,.skip')).sort((a,b)=>b.r.right-a.r.right).slice(0,8).map(({e,r})=>[e.tagName,e.className?.baseVal??e.className,e.id,Math.round(r.right),Math.round(r.width),e.textContent?.trim().slice(0,55)]);
          return {width:w,scroll:document.documentElement.scrollWidth,bad};
        }""")
        if metrics['scroll']>metrics['width']+1:
         failures.append((lang,width,path,'horizontal overflow',metrics))
         print(f'OVERFLOW {lang} {width} {path}: {metrics}',flush=True)
        assert page.locator('meta[name=robots]').get_attribute('content').startswith('noindex')
       print(f'{lang} {width}px: 5 routes')
      try:
       page.set_viewport_size({'width':390,'height':844})
       page.goto(base+places);page.locator('#search').fill('2HA')
       assert page.locator('.partner-card:not([hidden])').count()>=1
       page.locator('#search').fill('zzzznotavenuename')
       assert page.locator('.partner-card:not([hidden])').count()==0
       page.locator('#search').fill('')
       assert page.locator('.partner-card:not([hidden])').count()==39
       page.locator('.menu').click();assert page.locator('.menu').get_attribute('aria-expanded')=='true'
       page.locator('.menu').click()
       page.locator('.theme-toggle').click();assert page.locator('html').get_attribute('data-theme')=='dark'
       page.locator('.theme-toggle').click()
       page.locator('.language-picker summary').click()
       target='en' if lang=='hu' else 'hu'
       page.locator(f'.language-picker a[hreflang="{target}"]').click()
       assert page.locator('html').get_attribute('lang')==target
       page.goto(base+event)
       page.wait_for_function("document.querySelector('#map-place') && document.querySelectorAll('.illustrated-pin').length === 27")
       with page.expect_response(lambda r:'/assets/map-places.json' in r.url,timeout=10000):page.reload()
       page.locator('.illustrated-pin').first.click()
       page.locator('#map-profile').wait_for(state='visible')
       page.locator('#map-geo-tab').click()
       assert page.locator('#geographic-map').is_visible()
       page.locator('#map-art-tab').click()
       assert page.locator('#illustrated-map').is_visible()
       assert page.locator('a[download$=".ics"]').count()>=1
       page.goto(base+press)
       page.locator('[data-press-filter="Matiné"]').click()
       assert page.locator('[data-press-filter="Matiné"]').get_attribute('aria-pressed')=='true'
       assert page.locator('[data-media-category]:not([hidden])').count()>0
       page.goto(base+venue)
       next_link=page.locator('.profile-page-link.next').last
       expected=next_link.get_attribute('href');next_link.click()
       assert page.url.endswith(expected)
      except Exception as exc:
       failures.append((lang,'functional',str(exc)))
       print(f'FUNCTIONAL {lang}: {exc}',flush=True)
     # Targeted polish checks at the two requested viewports.
     for width,height in ((390,844),(1440,900)):
      page.set_viewport_size({'width':width,'height':height})
      for path,targets in (
       ('', ['.event-feature h3>a']),
       ('archivum/', ['.press-list .press-row>a']),
       ('adatok.html', ['.data-sheet a[href^="mailto:"]']),
       ('hajnalig/', ['.illustrated-pin']),
       ('matine/', []),('megjelenesek/', []),
       ('archivum/programok/', []),('archivum/programok-matine/', []),('partner/bencze/', [])):
       page.goto(base+path,wait_until='domcontentloaded')
       page.evaluate('document.fonts.ready')
       metrics=page.evaluate("""() => ({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,header:getComputedStyle(document.querySelector('header')).position,hero:!!document.querySelector('.inner-photo-hero')})""")
       if metrics['scroll']>metrics['width']+1 or metrics['header']!='sticky':failures.append((width,height,path,metrics))
       if path in ('matine/','megjelenesek/') and not metrics['hero']:failures.append((width,height,path,'hero missing'))
       for selector in targets:
        boxes=page.locator(selector).evaluate_all("""els=>els.map(e=>{const r=e.getBoundingClientRect();return [r.width,r.height]})""")
        if not boxes or any(w<43.9 or h<43.9 for w,h in boxes):failures.append((width,height,path,selector,boxes))
       if path=='megjelenesek/' and width==390:
        lines=page.locator('h1').evaluate("""e=>{const r=document.createRange();r.selectNodeContents(e);return r.getClientRects().length}""")
        if lines!=1:failures.append((width,height,path,'H1 wraps',lines))
       if path=='hajnalig/':
        colors=page.evaluate("""() => {let p=document.querySelector('.contact-band .updates-callout p'),h=document.querySelector('.contact-band .updates-callout h2'),s=document.querySelector('.event-status-band h2');return {p:getComputedStyle(p).color,h:getComputedStyle(h).color,size:parseFloat(getComputedStyle(s).fontSize),weight:parseInt(getComputedStyle(s).fontWeight)}}""")
        if colors['p']!='rgb(29, 29, 29)' or colors['h']!='rgb(255, 255, 255)' or colors['size']<32 or colors['weight']<800:failures.append((width,height,path,colors))
       print(f'POLISH {width}x{height} {path}: {metrics}',flush=True)
     if errors: failures.append(('javascript',errors[:10]))
     assert not failures, failures
     browser.close()
    server.shutdown()
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('root');p.add_argument('--prefix',default='');a=p.parse_args();run(a.root,a.prefix)
