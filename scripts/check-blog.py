#!/usr/bin/env python3
"""Check migrated blog HTML and optionally every local HTTP route and redirect.
Requires beautifulsoup4 and lxml. Use --url http://localhost:3021 for HTTP checks.
"""
from pathlib import Path
from bs4 import BeautifulSoup
from blog_html import parse_blog_fragment
from urllib.request import Request, urlopen, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError
from urllib.parse import urlsplit
from concurrent.futures import ThreadPoolExecutor
import argparse, collections, hashlib, json, re, subprocess

ROOT=Path(__file__).resolve().parents[1]
CATALOG=json.loads((ROOT/'content/blog/articles.json').read_text())
AUTHORED=json.loads((ROOT/'content/blog/authored/articles.json').read_text())
REPORT=json.loads((ROOT/'content/blog/migration-report.json').read_text())
PILOT='boston-foreign-credential-evaluation-services'
POSTS={p.stem:json.loads(p.read_text()) for p in (ROOT/'content/blog/posts').glob('*.json')}
assert set(POSTS)=={row['slug'] for row in CATALOG if row['slug']!=PILOT}
allowed={'div','p','h2','h3','h4','ul','ol','li','b','strong','em','i','u','a','img','br','table','thead','tbody','tr','th','td','blockquote','hr','span','sup','sub','details','summary','figure','figcaption'}

def normalized(value):return re.sub(r'\s+','',value)

def check_html(slug,body):
 soup=parse_blog_fragment(body)
 for tag in soup.body.find_all():
  assert tag.name in allowed,(slug,tag.name)
  assert not any(key.startswith('on') or key in ('style','srcdoc') for key in tag.attrs),(slug,tag)
  if tag.name=='a':assert tag.get('href','').startswith(('/', '#', 'https://', 'http://', 'mailto:', 'tel:')),(slug,tag)
 ids=[t['id'] for t in soup.find_all(id=True)]
 assert len(ids)==len(set(ids)),slug
 for a in soup.select('a[href^="#"]'):assert a['href'][1:] in ids,(slug,a['href'])
 assert not soup.select('a details, p figure, p details'), (slug, 'Invalid nested content')
 record=next(r for r in REPORT['articles'] if r['slug']==slug)
 assert len(soup.find_all('img'))==record['images'] and len(soup.find_all('table'))==record['tables'], slug
 for image in soup.find_all('img'):
  assert image.get('alt') and (ROOT/'public'/image['src'].lstrip('/')).exists(),(slug,image)
 for h in POSTS[slug]['toc']:assert h['id'] in ids,(slug,h)
 for generated in soup.select('figcaption, .source-archive > summary'):generated.decompose()
 expected=next(r for r in REPORT['articles'] if r['slug']==slug)['proseSha256']
 assert hashlib.sha256(normalized(soup.body.get_text()).encode()).hexdigest()==expected,slug

for slug,post in POSTS.items():check_html(slug,post['html'])
print('Static:', len(POSTS), 'complete English bodies, safe HTML, unique IDs, valid contents links and image files.')

evaluation_guides = [
 '/blog/education-credential-evaluation-purposes', '/blog/credential-evaluation-for-education',
 '/blog/foreign-credential-evaluation-for-immigration', '/blog/credential-evaluation-for-employment',
 '/blog/best-credential-evaluation-services', '/blog/education-evaluation-h1b',
]
article_paths = {'/blog/' + row['slug'] for row in CATALOG + AUTHORED}
assert set(evaluation_guides) <= article_paths

def check_guide_links(section, source):
 items = section.select('ul > li')
 assert len(items) == len(evaluation_guides), source
 for item, path in zip(items, evaluation_guides):
  links = item.select('a[href]')
  assert len(links) == 1 and links[0]['href'] == path and links[0].get_text(strip=True), (source, path)

def check_evaluation_intro(section, source):
 links = [a['href'] for a in section.select('a[href^="/blog/"]')]
 assert links == [evaluation_guides[i] for i in (5, 2, 3, 0)], (source, links)

for lang in ['en', 'zh', 'es']:
 for service in ['evaluation', 'expert-opinion-letters']:
  source = ROOT / 'content' / service / f'{lang}.json'
  content = json.loads(source.read_text())
  section = content['blog'] if service == 'evaluation' else next(s for s in content['sections'] if s['id'] == 'blog-list')
  check_guide_links(parse_blog_fragment(section['html']), source)
  if service == 'evaluation': check_evaluation_intro(parse_blog_fragment(content['define']['html']), source)
for slug, post in POSTS.items():
 for a in parse_blog_fragment(post['html']).select('a[href^="/blog/"]'):
  assert urlsplit(a['href']).path in article_paths, (slug, a['href'])
print('Static: all six service lists and internal article destinations passed.')
parser=argparse.ArgumentParser();parser.add_argument('--url');parser.add_argument('--expect-noindex', action='store_true', help='English pages must be noindexed on public staging hosts');parser.add_argument('--skip-redirects', action='store_true', help='Check routes/images separately when the preview has stale startup configuration');args=parser.parse_args()
if not args.url:raise SystemExit(0)
base=args.url.rstrip('/')
# Static checks above protect immutable imported prose. HTTP checks account for
# the reviewed contact substitutions also used by the article page renderer.
rendered=json.loads(subprocess.check_output(['node', str(ROOT/'scripts/render-blog-check.cjs')], cwd=ROOT))

def fetch(path, headers=None):
 with urlopen(Request(base+path,headers=headers or {'Accept-Language':'en'}),timeout=45) as response:
  return response.status,response.read(),response.headers

for prefix in ['', '/zh', '/es']:
 for service in ['/evaluation', '/expert-opinion-letters']:
  path = prefix + service
  status, raw, _ = fetch(path)
  soup = BeautifulSoup(raw, 'lxml')
  section = soup.select_one('main #blog-list')
  assert status == 200 and section, path
  check_guide_links(section, path)
  if service == '/evaluation': check_evaluation_intro(soup.select_one('main #define'), path)
print('HTTP: 36 list links and 12 introductory links passed across all three languages.')

for language in ['zh', 'es']:
 for path in ['/blog', '/blog/'+PILOT]:
  status,raw,headers=fetch(path, {'Accept-Language':language, 'Cookie':'AET_LOCALE='+language})
  page=BeautifulSoup(raw,'lxml')
  assert status==200 and page.html['lang']=='en' and not headers.get('Set-Cookie'),(language,path)
  assert urlsplit(page.select_one('link[rel=canonical]')['href']).path==path,(language,path)
print('HTTP: English index and article preserve Chinese and Spanish language preferences.')

def check_article_layout(slug, page):
 main=page.select_one('main#main-content')
 assert main.select_one('header a[href="/blog"]') and main.select_one('aside a[href="/evaluation"]'),slug
 desktop=main.select_one('aside nav[aria-label="In this article"]')
 mobile=main.select_one('details > nav[aria-label="In this article"]')
 if slug in POSTS and not POSTS[slug]['toc']:
  assert not desktop and not mobile and not main.find('summary',string='In this article'),slug
  return
 assert desktop and mobile and mobile.parent.summary.get_text(strip=True)=='In this article',slug
 def links(nav):
  result=[]
  for number,a in enumerate(nav.select('ol li a'),1):
   marker=a.find('span',attrs={'aria-hidden':'true'},recursive=False)
   assert marker and marker.get_text(strip=True)==f'{number:02d}',(slug,number)
   marker.decompose()
   result.append((a['href'],a.get_text(strip=True)))
  return result
 contents=links(desktop)
 assert contents and contents==links(mobile),slug
 if slug in POSTS:
  assert contents==[('#'+s['id'],s['title']) for s in POSTS[slug]['toc']],slug
 elif slug==PILOT:
  assert contents[-2:]==[('#report-types','Types of evaluation reports'),('#report-sample','A Sample Evaluation Report')]
  assert main.select_one('#report-sample figure a img') and main.select_one('#report-sample details img')
  assert main.select_one('article a[href="/offices/boston"]')
 elif slug=='cslb-foreign-credential-evaluation':
  assert main.select_one('header time[datetime]') and main.select_one('header a[href="#documents"]'),slug
  assert main.select_one('article aside[aria-labelledby="article-ai-title"] + details') is mobile.parent,slug
  assert contents[-1][0]=='#contact' and main.select_one('article #contact a[href^="tel:"]'),slug

def check_route(row):
 path='/blog/'+row['slug'];status,raw,headers=fetch(path)
 assert status==200,path
 soup=BeautifulSoup(raw,'lxml');assert len(soup.find_all('h1'))==1,path
 main=soup.select_one('main article');assert main is not None,path
 check_article_layout(row['slug'],soup)
 ids=[t['id'] for t in soup.find_all(id=True)];assert len(ids)==len(set(ids)),path
 for a in soup.select('main a[href^="#"]'):assert a['href'][1:] in ids,(path,a['href'])
 robots=soup.find('meta',attrs={'name':'robots'})
 # Preview protection may be supplied by the host-specific response header.
 directives=(robots.get('content','') if robots else '')+' '+headers.get('X-Robots-Tag','')
 assert ('noindex' in directives.lower())==args.expect_noindex,path
 assert soup.html['lang']=='en' and not soup.select('link[hreflang]'),path
 assert urlsplit(soup.select_one('link[rel=canonical]')['href']).path==path,path
 if row['slug'] in POSTS:
  expected=parse_blog_fragment(rendered[row['slug']])
  assert normalized(main.get_text())==normalized(expected.body.get_text()),path
  assert soup.h1.get_text()==POSTS[row['slug']]['title'],path
 return path

with ThreadPoolExecutor(max_workers=4) as pool:
 routes=list(pool.map(check_route,CATALOG + AUTHORED))
print('HTTP:',len(routes),'article routes passed; shared layout, contents, English body parity, H1, noindex and anchors checked.')
assets=[asset['path'] for asset in REPORT['assets'].values()]+['/images/blog/boston-evaluation-sample.jpg','/images/blog/boston-reviews-archive.jpg']
with ThreadPoolExecutor(max_workers=4) as pool:
 for status,raw,_ in pool.map(fetch,assets):assert status==200 and len(raw)>0
print('HTTP:',len(assets),'article images passed.')
class NoRedirect(HTTPRedirectHandler):
 def redirect_request(self,*args,**kwargs):return None
opener=build_opener(NoRedirect)
redirects=json.loads((ROOT/'content/blog/redirects.json').read_text())
redirects += [{'source': '/'+locale+path, 'destination': path}
              for locale in ['en', 'zh', 'es'] for path in ['/blog', *routes]]
def check_redirect(row):
 try:opener.open(base+row['source']+'?ref=migration-check',timeout=20)
 except HTTPError as e:
  assert e.code==308,(row,e.code)
  dest=urlsplit(e.headers['Location'])
  assert dest.path==row['destination'] and dest.query=='ref=migration-check',(row,dest)
 else:raise AssertionError(row)
if not args.skip_redirects:
 with ThreadPoolExecutor(max_workers=4) as pool:list(pool.map(check_redirect,redirects))
 print('HTTP:',len(redirects),'permanent legacy redirects passed with query preservation.')
else:
 print('HTTP: redirect verification skipped explicitly; verify separately on a freshly started server.')
for slug in ['not-a-real-blog-article','where-to-get-evaluation-for-uscis','boston-visa-application-process-services']:
 try:fetch('/blog/'+slug)
 except HTTPError as e:assert e.code==404,(slug,e.code)
 else:raise AssertionError(slug)
print('HTTP: unknown, excluded and held article slugs return 404.')
result={'articleRoutes':len(routes),'images':len(assets),'redirects':0 if args.skip_redirects else len(redirects),'redirectsSkipped':args.skip_redirects,'baseUrl':base,'invalidSlugs':3,'result':'passed'}
(ROOT/'output/playwright').mkdir(parents=True, exist_ok=True)
(ROOT/'output/playwright/blog-http-verification.json').write_text(json.dumps(result,indent=2)+'\n')
