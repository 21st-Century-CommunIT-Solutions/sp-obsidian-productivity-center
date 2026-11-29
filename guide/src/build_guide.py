#!/usr/bin/env python3
"""Build the SP+Obsidian Productivity Center Field Guide (single self-contained HTML) from the chapter Markdown files."""
import base64, glob, html, os, re, sys
import markdown

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "SP+Obsidian Productivity Center - Field Guide.html")
LOGO = sys.argv[2] if len(sys.argv) > 2 else os.path.expanduser("~/kit/SP-Obsidian-Productivity-Center/21CCS-logo.png")
VERSION = "1.0.1"
DATE = "29 November 2026"

src = "\n\n".join(open(f, encoding="utf-8").read() for f in sorted(glob.glob(os.path.join(HERE, "[0-9][0-9]-*.md"))))

# ---- outline: parts (#) and chapters (## {#id}) ----
outline, chapters, n = [], {}, 0
for line in src.splitlines():
    mp = re.match(r"^# (.+)$", line)
    mc = re.match(r"^## (.+?) \{#([a-z0-9-]+)\}\s*$", line)
    if mp:
        outline.append({"part": mp.group(1), "chapters": []})
    elif mc:
        n += 1
        chapters[mc.group(2)] = (n, mc.group(1))
        outline[-1]["chapters"].append((n, mc.group(1), mc.group(2)))

def ref(m):
    cid = m.group(1)
    num, title = chapters[cid]
    return f"[Chapter {num} · {title}](#{cid})"
src = re.sub(r"\{\{ref:([a-z0-9-]+)\}\}", ref, src)

# number chapter headings; parts get an anchor
def chap(m):
    num, title = chapters[m.group(2)]
    return f'## <span class="num">{num}</span> {m.group(1)} {{#{m.group(2)}}}'
src = re.sub(r"^## (.+?) \{#([a-z0-9-]+)\}\s*$", chap, src, flags=re.M)
pi = iter(range(1, 100))
src = re.sub(r"^# (.+)$", lambda m: f'<h1 class="part" id="part-{next(pi)}">{html.escape(m.group(1))}</h1>', src, flags=re.M)

# ---- callouts: > [!type] Title ----
ICON = {"check": "✅", "tip": "💡", "warning": "⚠️", "danger": "⛔", "info": "ℹ️", "example": "🧁"}
def callouts(text):
    out, lines, i = [], text.splitlines(), 0
    while i < len(lines):
        m = re.match(r"^> \[!(\w+)\]\s*(.*)$", lines[i])
        if not m:
            out.append(lines[i]); i += 1; continue
        kind, title = m.group(1).lower(), m.group(2).strip()
        body = []
        i += 1
        while i < len(lines) and lines[i].startswith(">"):
            body.append(lines[i][2:] if lines[i].startswith("> ") else lines[i][1:]); i += 1
        out += ["", f'<div class="callout {kind}" markdown="1">',
                f'<div class="ct">{ICON.get(kind, "•")} {html.escape(title or kind.title())}</div>', ""] + body + ["", "</div>", ""]
    return "\n".join(out)
src = callouts(src)

body = markdown.markdown(src, extensions=["tables", "fenced_code", "attr_list", "md_in_html", "sane_lists"], output_format="html5")
# external links open in a new tab
body = re.sub(r'<a href="(https?://[^"]+)"', r'<a href="\1" target="_blank" rel="noopener"', body)
# code blocks: language label + copy button
def codewrap(m):
    lang = m.group(1) or "text"
    label = {"powershell": "PowerShell", "text": "Text to paste", "markdown": "Markdown"}.get(lang, lang)
    return f'<div class="code"><div class="codebar"><span>{label}</span><button class="copy" type="button">Copy</button></div><pre><code class="language-{lang}">'
body = re.sub(r'<pre><code(?: class="language-([\w-]+)")?>', codewrap, body)
body = body.replace("</code></pre>", "</code></pre></div>")

logo = "data:image/png;base64," + base64.b64encode(open(LOGO, "rb").read()).decode() if os.path.exists(LOGO) else ""

nav = []
for k, p in enumerate(outline, 1):
    nav.append(f'<div class="navpart"><a href="#part-{k}">{html.escape(p["part"])}</a></div><ul>')
    for num, title, cid in p["chapters"]:
        nav.append(f'<li><a href="#{cid}"><span class="num">{num}</span>{html.escape(title)}</a></li>')
    nav.append("</ul>")

CSS = r"""
:root{--teal:#1f6f86;--teal-d:#164f60;--cyan:#3fd8e6;--green:#2fc85a;--gold:#c98d12;--ink:#1d2730;--mut:#5b6b78;--bg:#f7fafb;--card:#fff;--line:#dfe7ec;--code:#0f2530}
*{box-sizing:border-box}html,body{overflow-x:hidden}html{scroll-behavior:smooth;scroll-padding-top:16px}
body{margin:0;font:16px/1.65 "Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;color:var(--ink);background:var(--bg)}
a{color:var(--teal)}a:hover{color:var(--gold)}
#side{position:fixed;inset:0 auto 0 0;width:310px;background:#fff;border-right:1px solid var(--line);overflow-y:auto;padding:18px 14px 40px;z-index:5}
#side .brand{display:flex;gap:10px;align-items:center;margin-bottom:10px}#side .brand img{width:52px;height:52px;border-radius:8px}
#side .brand b{display:block;font-size:15px;line-height:1.25;color:var(--teal-d)}#side .brand small{color:var(--mut);font-size:12px}
#qn{font-size:12.5px;color:var(--mut);margin:-4px 2px 8px;min-height:1em}mark.hit{background:#ffe27a;color:inherit;border-radius:2px}
#q{width:100%;padding:8px 10px;border:1px solid var(--line);border-radius:8px;font:inherit;font-size:14px;margin:6px 0 10px}
.navpart{margin:14px 0 4px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;font-weight:700}
.navpart a{color:var(--gold);text-decoration:none}
#side ul{list-style:none;margin:0;padding:0}#side li a{display:flex;gap:8px;padding:4px 8px;border-radius:6px;text-decoration:none;color:var(--ink);font-size:14px;line-height:1.35}
#side li a:hover,#side li a.on{background:#e8f6f8;color:var(--teal-d)}
#side .num{min-width:22px;color:var(--mut);font-variant-numeric:tabular-nums}
main{margin-left:310px;max-width:1020px;padding:0 44px 80px}
header.hero{margin:0 -44px 10px;padding:44px 44px 34px;background:linear-gradient(120deg,#e6fbfd 0%,#e9fbee 60%,#fff6e3 100%);border-bottom:1px solid var(--line);display:flex;gap:26px;align-items:center}
header.hero img{width:120px;height:120px;border-radius:14px;box-shadow:0 4px 18px rgba(0,0,0,.08)}
header.hero h1{margin:0;font-size:34px;line-height:1.15;color:var(--teal-d)}header.hero p{margin:6px 0 0;color:var(--mut)}
header.hero .meta{font-size:14px}
h1.part{margin:64px 0 6px;padding-top:8px;font-size:15px;letter-spacing:.08em;text-transform:uppercase;color:var(--gold);border-top:3px solid var(--gold)}
h2{margin:34px 0 10px;font-size:26px;line-height:1.25;color:var(--teal-d)}h2 .num{display:inline-block;min-width:38px;height:38px;line-height:38px;text-align:center;border-radius:50%;background:var(--teal);color:#fff;font-size:17px;margin-right:8px;vertical-align:3px}
h3{margin:26px 0 8px;font-size:19px;color:var(--teal)}
p,li{max-width:860px}ol,ul{padding-left:24px}li{margin:4px 0}
table{border-collapse:collapse;width:100%;margin:14px 0 18px;background:#fff;font-size:14.5px;border:1px solid var(--line);border-radius:8px;overflow:hidden;display:block;overflow-x:auto}
th{background:#eef6f8;color:var(--teal-d);text-align:left;font-weight:600}th,td{padding:8px 11px;border-bottom:1px solid var(--line);vertical-align:top}tr:last-child td{border-bottom:0}
code{font-family:"Cascadia Code",Consolas,"Courier New",monospace;font-size:.92em;background:#eef3f6;padding:1px 5px;border-radius:4px}
.code{margin:12px 0 18px;border-radius:9px;overflow:hidden;border:1px solid #0c1d26;max-width:900px}
.codebar{display:flex;justify-content:space-between;align-items:center;background:#16323f;color:#bfe9ef;font-size:12.5px;padding:5px 10px}
.copy{background:var(--gold);color:#fff;border:0;border-radius:5px;padding:3px 12px;font:600 12.5px "Segoe UI",sans-serif;cursor:pointer}.copy.done{background:var(--green)}
pre{margin:0;background:var(--code);color:#e8f4f7;padding:12px 14px;overflow-x:auto;font-size:13.5px;line-height:1.55}pre code{background:none;padding:0;color:inherit}
.callout{border-left:5px solid var(--teal);background:#fff;border-radius:8px;padding:10px 16px 6px;margin:16px 0;max-width:900px;box-shadow:0 1px 3px rgba(0,0,0,.04)}
.callout .ct{font-weight:700;margin-bottom:4px}.callout p{margin:6px 0}
.callout.check{border-color:var(--green);background:#f0fbf3}.callout.tip{border-color:var(--cyan);background:#eefbfd}
.callout.warning{border-color:var(--gold);background:#fff8e8}.callout.danger{border-color:#d0453b;background:#fff0ef}
.callout.info{border-color:var(--teal);background:#f2f8fa}.callout.example{border-color:#8a63d2;background:#f6f2fd}
footer{margin-top:60px;padding-top:18px;border-top:1px solid var(--line);color:var(--mut);font-size:14px}
#menu{display:none}
@media (max-width:900px){#side{transform:translateX(-100%);transition:.2s}#side.open{transform:none;box-shadow:0 0 30px rgba(0,0,0,.2)}
main{margin-left:0;padding:0 18px 60px}header.hero{margin:0 -18px;padding:24px 18px;flex-direction:column;align-items:flex-start}
#menu{display:block;position:fixed;right:14px;bottom:14px;z-index:6;background:var(--teal);color:#fff;border:0;border-radius:24px;padding:10px 16px;font:600 14px "Segoe UI",sans-serif}}
@media print{#side,#menu,.copy{display:none}main{margin:0;max-width:none;padding:0}h1.part{page-break-before:always}.code,.callout,table{page-break-inside:avoid}pre{white-space:pre-wrap}}
"""

JS = r"""
document.querySelectorAll('.copy').forEach(b=>b.addEventListener('click',async()=>{const t=b.closest('.code').querySelector('code').innerText;
 try{await navigator.clipboard.writeText(t)}catch(e){const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();document.execCommand('copy');a.remove()}
 b.textContent='Copied';b.classList.add('done');setTimeout(()=>{b.textContent='Copy';b.classList.remove('done')},1600)}));
const q=document.getElementById('q'),qn=document.getElementById('qn'),main=document.querySelector('main');
const secs=[...document.querySelectorAll('#side li a')].map(a=>{const h=document.getElementById(a.getAttribute('href').slice(1));let t='',n=h&&h.nextElementSibling;while(n&&!/^H[12]$/.test(n.tagName)){t+=' '+n.textContent;n=n.nextElementSibling}return{li:a.parentElement,a,h,text:((h?h.textContent:'')+' '+t).toLowerCase()}});
function unmark(){main.querySelectorAll('mark.hit').forEach(m=>{m.replaceWith(document.createTextNode(m.textContent))});main.normalize()}
function markAll(v){if(v.length<3)return;const w=document.createTreeWalker(main,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement.closest('script,style,mark')?NodeFilter.FILTER_REJECT:(n.nodeValue.toLowerCase().includes(v)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_SKIP)});const ns=[];while(w.nextNode())ns.push(w.currentNode);
 ns.forEach(n=>{const s=n.nodeValue,l=s.toLowerCase(),f=document.createDocumentFragment();let i=0,j;while((j=l.indexOf(v,i))>=0){f.append(s.slice(i,j));const m=document.createElement('mark');m.className='hit';m.textContent=s.slice(j,j+v.length);f.append(m);i=j+v.length}f.append(s.slice(i));n.replaceWith(f)})}
let tmr;q.addEventListener('input',()=>{clearTimeout(tmr);tmr=setTimeout(()=>{const v=q.value.trim().toLowerCase();unmark();let k=0;secs.forEach(s=>{const hit=!v||s.text.includes(v);s.li.style.display=hit?'':'none';if(hit&&v)k++});document.querySelectorAll('#side .navpart').forEach(np=>{const ul=np.nextElementSibling;np.style.display=[...ul.children].some(li=>li.style.display!=='none')?'':'none'});qn.textContent=v?(k?k+' chapter'+(k>1?'s':'')+' mention “'+q.value.trim()+'” — press Enter to jump':'No matches'):'';markAll(v)},200)});
q.addEventListener('keydown',e=>{if(e.key==='Enter'){const m=main.querySelector('mark.hit');if(m){m.scrollIntoView({block:'center'});}}if(e.key==='Escape'){q.value='';q.dispatchEvent(new Event('input'))}});
const links=[...document.querySelectorAll('#side li a')];const heads=links.map(a=>document.getElementById(a.getAttribute('href').slice(1)));
const io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.isIntersecting){links.forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+e.target.id))}})},{rootMargin:'0px 0px -75% 0px'});heads.forEach(h=>h&&io.observe(h));
const side=document.getElementById('side');document.getElementById('menu').onclick=()=>side.classList.toggle('open');links.forEach(a=>a.addEventListener('click',()=>side.classList.remove('open')));
"""

page = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SP+Obsidian Productivity Center - Field Guide</title>
<link rel="icon" href="{logo}"><style>{CSS}</style></head>
<body>
<nav id="side"><div class="brand">{'<img src="'+logo+'" alt="21st Century CommunIT Solutions logo">' if logo else ''}<div><b>SP+Obsidian Productivity Center</b><small>Field Guide · v{VERSION}</small></div></div>
<input id="q" type="search" placeholder="Search the guide…" aria-label="Search the guide"><div id="qn" aria-live="polite"></div>
{''.join(nav)}</nav>
<button id="menu" type="button">☰ Contents</button>
<main>
<header class="hero">{'<img src="'+logo+'" alt="">' if logo else ''}<div>
<h1>SP+Obsidian Productivity Center</h1>
<p><b>Field Guide</b> — Super Productivity + Obsidian + Claude Desktop (+ WordPress/Novamira), set up from scratch on Windows 10/11.</p>
<p class="meta">Version {VERSION} · {DATE} · by <b>21st Century CommunIT Solutions</b> · Inquiries: Cornell D. Green — <a href="mailto:cornellgreen@communitsolutions.com">cornellgreen@communitsolutions.com</a></p>
</div></header>
{body}
<footer>SP+Obsidian Productivity Center Field Guide v{VERSION} · © 2026 21st Century CommunIT Solutions · MIT licence ·
<a href="https://github.com/21st-Century-CommunIT-Solutions/sp-obsidian-productivity-center" target="_blank" rel="noopener">github.com/21st-Century-CommunIT-Solutions/sp-obsidian-productivity-center</a></footer>
</main><script>{JS}</script></body></html>"""
_ok=["html","head","meta","title","link","style","body","nav","div","b","small","input","ul","li","a","span","button","main","header","img","h1","h2","h3","h4","p","strong","em","code","pre","table","thead","tbody","tr","th","td","ol","blockquote","hr","footer","script","br","mark"]
_bad=sorted(set(t for t in re.findall(r"<([a-zA-Z][a-zA-Z0-9-]*)",re.sub(r"<script>[\s\S]*?</script>","",page)) if t.lower() not in _ok))
if _bad: sys.exit("Unescaped tags in the guide body: "+", ".join(_bad))
open(OUT, "w", encoding="utf-8").write(page)
print(OUT, len(page), "bytes,", n, "chapters")
