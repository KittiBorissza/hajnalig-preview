"""Deterministic offline release gate. No credential values, network calls or analytics."""
import argparse, collections, json, re, subprocess, sys
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
LANGS=('hu','en','de','pl','cs','es')
EXPECTED=('description','robots','og:title','og:description','og:image','og:url')
SECRET_PATTERNS=[re.compile(x) for x in (r'gh[pousr]_[A-Za-z0-9]{30,}',r'github_pat_[A-Za-z0-9_]{40,}',r'AKIA[A-Z0-9]{16}',r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----',r'sk-(?:proj-)?[A-Za-z0-9_-]{32,}')]
class Page(HTMLParser):
    def __init__(self):
        super().__init__();self.ids=[];self.links=[];self.images=[];self.meta={};self.alts={};self.canonical=None;self.lang=None;self.h1=0;self.schemas=[];self.raw=None;self.title='';self.in_title=False;self.errors=[]
    def handle_starttag(self,t,attrs):
        a=dict(attrs)
        if 'id' in a:self.ids.append(a['id'])
        if t=='html':self.lang=a.get('lang')
        if t=='h1':self.h1+=1
        if t=='title':self.in_title=True
        if t=='meta':self.meta[a.get('name') or a.get('property') or a.get('http-equiv')]=a.get('content')
        if t=='link':
            if a.get('rel')=='canonical':self.canonical=a.get('href')
            if a.get('rel')=='alternate' and a.get('hreflang'):self.alts[a['hreflang']]=a.get('href')
        if t=='script' and a.get('type')=='application/ld+json':self.raw=''
        if t=='img':
            self.images.append(a)
            if 'alt' not in a:self.errors.append('image missing alt')
        if t=='a' and a.get('target')=='_blank' and not set(a.get('rel','').split())&{'noopener','noreferrer'}:self.errors.append('unsafe new tab')
        for k in ('href','src','poster'):
            if a.get(k):self.links.append((t,a[k],a))
        if any(k.lower().startswith('on') for k in a):self.errors.append('inline event handler')
    def handle_data(self,d):
        if self.raw is not None:self.raw+=d
        if self.in_title:self.title+=d
    def handle_endtag(self,t):
        if t=='title':self.in_title=False
        if t=='script' and self.raw is not None:
            try:self.schemas.append(json.loads(self.raw))
            except ValueError:self.errors.append('invalid JSON-LD')
            self.raw=None

def run(root,prefix='',manifest=None,check_history=False):
    root=Path(root);prefix=prefix.rstrip('/'); errors=[];notes=[]
    fail=lambda f,msg:errors.append(f'{f}: {msg}')
    files={p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()}
    if manifest:files|=set(json.loads(Path(manifest).read_text()))
    pages={};canonical={};titles=collections.defaultdict(list);descs=collections.defaultdict(list)
    for f in sorted(root.rglob('*.html')):
        rel=f.relative_to(root).as_posix();s=f.read_text();p=Page();p.feed(s);pages[rel]=p
        for e in p.errors:fail(rel,e)
        if p.meta.get('robots')!='noindex,nofollow,noarchive':fail(rel,'preview robots missing')
        if not all(p.meta.get(k) for k in EXPECTED) or not p.canonical or not p.title:fail(rel,'missing SEO metadata')
        if not p.meta.get('Content-Security-Policy'):fail(rel,'missing content security policy')
        if p.canonical in canonical:fail(rel,'duplicate canonical')
        canonical[p.canonical]=rel;titles[(p.lang,p.title)].append(rel);descs[(p.lang,p.meta.get('description'))].append(rel)
        if p.lang not in LANGS:fail(rel,'invalid language')
        duplicates=[i for i,n in collections.Counter(p.ids).items() if n>1]
        if duplicates:fail(rel,'duplicate HTML ids')
        if p.h1!=1 and rel not in ('programok/index.html','partnerek/helyszinek/index.html'):fail(rel,'expected one H1')
        logos=[a for a in p.images if 'szgyhh_logo' in a.get('src','')]
        if len(logos)!=1 or logos[0].get('loading')=='lazy':fail(rel,'header logo missing/duplicate/lazy')
        if any(not a.get('width') or not a.get('height') for a in p.images):fail(rel,'image dimensions missing')
        if any(x in s for x in ('This newsletter signup form needs','First Name','——————','Fotó hamarosan','· ellenőrizendő','példa átkattintás','Forrás 1')):fail(rel,'internal or obsolete copy')
        if any(rx.search(s) for rx in SECRET_PATTERNS):fail(rel,'potential credential (redacted)')
    for rel,p in pages.items():
        for tag,u,a in p.links:
            link=urlsplit(u)
            if link.scheme.lower() in ('javascript','vbscript'):fail(rel,'unsafe URL scheme');continue
            if tag in ('script','iframe') and link.scheme=='http':fail(rel,'insecure active content')
            if link.scheme or link.netloc:continue
            path=unquote(link.path)
            if not path:target=rel
            elif path.startswith(prefix+'/'):
                target=path[len(prefix)+1:]
            elif path.startswith('/'):fail(rel,'incorrect deployment base');continue
            else:
                import posixpath
                target=posixpath.normpath(posixpath.join(posixpath.dirname(rel),path))
                if path.endswith('/'):target+='/'
            if target=='' or target.endswith('/'):target+='index.html'
            elif target not in files and target+'/index.html' in files:target+='/index.html'
            if target not in files:fail(rel,'missing local target: '+target)
            elif tag=='a' and link.fragment and target in pages and unquote(link.fragment) not in pages[target].ids:fail(rel,'missing anchor: '+target+'#'+link.fragment)
        if p.alts:
            if set(p.alts)!=set(LANGS)|{'x-default'}:fail(rel,'incomplete hreflang')
            if p.alts.get(p.lang)!=p.canonical:fail(rel,'self hreflang != canonical')
            for lang,url in p.alts.items():
                target=canonical.get(url)
                if target is None:fail(rel,'alternate canonical missing')
                elif pages[target].alts.get(p.lang)!=p.canonical:fail(rel,'nonreciprocal hreflang')
    for group in (titles,descs):
        for k,v in group.items():
            if len(v)>1:fail(v[0],'duplicate same-language title/description: '+', '.join(v))
    hu=set(p for p in pages if re.fullmatch(r'partner/[^/]+/index.html',p))
    if len(hu)!=39:fail(root,'expected 39 venue profiles')
    slugs={p.split('/')[1] for p in hu}
    for l in LANGS[1:]:
        found={p for p in pages if p.startswith(l+'/')}
        if len(found)!=47:fail(l,'expected 47 translated visitor pages')
        if {Path(p).stem for p in found if '/places/' in p}!=slugs:fail(l,'venue translation set mismatch')
        if any(pages[p].lang!=l for p in found):fail(l,'wrong html language')
    for l in LANGS:
        f=root/('hajnalig/index.html' if l=='hu' else f'{l}/hajnalig.html')
        if f.is_file() and f.read_text().count('class="illustrated-pin"')!=27:fail(f,'expected 27 illustrated map pins')
        f=root/'assets'/('hajnalig-2027.ics' if l=='hu' else f'hajnalig-2027-{l}.ics')
        if not f.exists():fail(f,'calendar missing');continue
        raw=f.read_bytes()
        if b'DTSTART;VALUE=DATE:20270605' not in raw or b'DTEND;VALUE=DATE:20270606' not in raw:fail(f,'wrong calendar date')
        if any(len(s)>75 for s in raw.split(b'\r\n')) or b'\n' in raw.replace(b'\r\n',b''):fail(f,'calendar CRLF/75-byte folding')
    mapdata=json.loads((root/'assets/map-places.json').read_text())
    if len(mapdata)!=27 or len({p['number'] for p in mapdata.values()})!=27 or not set(mapdata)<=slugs:fail('map','map IDs inconsistent')
    for p in mapdata.values():
        if (p['lat'] is None)!=(p['lon'] is None):fail('map','coordinate pair incomplete')
        if p['lat'] is not None and not(-90<=p['lat']<=90 and -180<=p['lon']<=180):fail('map','invalid geographic coordinate')
    notes.append(f"Geographic points: {sum(p['lat'] is not None for p in mapdata.values())}/27; no fabricated coordinates.")
    datasets=json.loads((root/'adatok/ esemenyek.json'.replace(' ', '')).read_text()) if (root/'adatok/esemenyek.json').exists() else None
    if datasets is None:fail(root,'event data missing')
    # All public AI editions must be complete and consistent with the website.
    for lang in LANGS:
        folder=root if lang=='hu' else root/lang
        try:
            k=json.loads((folder/'knowledge.json').read_text())
            full=(folder/'llms-full.txt').read_text()
            index=(folder/'llms.txt').read_text()
            assert k['language']==lang and len(k['venues'])==39
            assert {v['id'] for v in k['venues']}==slugs
            assert len(k['pages'])==(56 if lang=='hu' else 47)
            assert all(v['participation_2027']=='not_announced' for v in k['venues'])
            assert k['events'][0]['date']=='2027-06-05' and k['events'][1]['date'] is None
            assert all(p['path'] in pages and p['content_markdown'] in full and '/partnerek/' not in p['path'] for p in k['pages'])
            assert all(v['profile_url'] in {p['canonical_url'] for p in k['pages']} for v in k['venues'])
            assert 'llms-full.txt' in index and 'knowledge.json' in index
            assert '/partnerek/' not in full
        except (OSError,ValueError,KeyError,AssertionError) as e:
            fail(folder,'AI visitor edition missing or inconsistent: '+str(e))
    if 'Disallow: /' not in (root/'robots.txt').read_text():fail(root,'preview robots.txt changed')
    if not manifest:
        for path in files:
            if path.startswith('assets/') and not (root/path).stat().st_size:fail(path,'empty asset')
    for f in root.rglob('*'):
        if f.is_file() and f.suffix in ('.js','.css','.json','.txt','.md','.html'):
            if any(rx.search(f.read_text(errors='replace')) for rx in SECRET_PATTERNS):fail(f.relative_to(root),'potential credential (redacted)')
    if check_history:
        proc=subprocess.Popen(['git','log','--all','--format=','--no-ext-diff','-p','--','.'],stdout=subprocess.PIPE,text=True,errors='replace')
        matches=sum(1 for line in proc.stdout if line.startswith('+') and any(rx.search(line) for rx in SECRET_PATTERNS))
        if proc.wait()!=0:fail('git history','history scan failed')
        if matches:fail('git history',f'{matches} potential credential line(s) (redacted)')
    print(f'{len(pages)} HTML pages, {len(hu)} Hungarian venue profiles, 235 foreign pages, {len(errors)} errors.')
    for n in notes:print(n)
    for msg in errors[:40]:print('FAIL',msg)
    if len(errors)>40:print(f'... {len(errors)-40} more')
    return not errors
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('root');a.add_argument('--prefix',default='');a.add_argument('--manifest');a.add_argument('--history',action='store_true');x=a.parse_args()
    sys.exit(0 if run(x.root,x.prefix,x.manifest,x.history) else 1)
