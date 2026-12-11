from pathlib import Path
root=Path.cwd()
for f in ("index.html","news.html","assets/css/style.css"):
    if not (root/f).exists(): raise SystemExit("Run from Engineering_portfolio repository root.")
home=(root/"index.html").read_text()
news=(root/"news.html").read_text()
css=(root/"assets/css/style.css").read_text()
home_section = '''
<section class="section linkedin-journal-section" id="linkedinJournal"><div class="container">
<div class="linkedin-section-heading"><div><p class="eyebrow">From LinkedIn</p><h2 class="section-title">Engineering Journal</h2>
<p class="linkedin-intro">Notes, project progress and engineering ideas shared on LinkedIn.</p></div>
</div>
<p class="linkedin-feed-status" data-linkedin-status role="status" aria-live="polite">Loading latest updates…</p>
<div class="cards linkedin-feed-grid" data-linkedin-feed></div></div></section>
'''
news_section = '''
<section class="section linkedin-journal-section"><div class="container"><p class="eyebrow">Professional updates</p>
<h2 class="section-title">Latest LinkedIn Updates</h2><p class="linkedin-intro">Recent public posts from my engineering work and learning journey.</p>
<p class="linkedin-feed-status" data-linkedin-status role="status" aria-live="polite">Loading latest updates…</p>
<div class="cards linkedin-feed-grid" data-linkedin-feed></div>
</div></section>
'''
if 'id="linkedinJournal"' not in home:
    anchor='<section class="section"><div class="container">\n<p class="eyebrow">Latest</p><h2 class="section-title">News</h2>'
    if anchor not in home: raise SystemExit("Homepage News anchor not found; no changes made.")
    home=home.replace(anchor,home_section+"\n"+anchor,1)
if 'data-linkedin-feed' not in news:
    anchor='<section class="section"><div class="container"><div id="newsGrid" class="cards" aria-live="polite"></div></div></section>'
    if anchor not in news: raise SystemExit("News page grid anchor not found; no changes made.")
    news=news.replace(anchor,anchor+"\n"+news_section,1)
if '/* LinkedIn Engineering Journal */' not in css:
    css += '''
/* LinkedIn Engineering Journal */
.linkedin-section-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;margin-bottom:1rem}
.linkedin-intro{max-width:680px;color:var(--text-soft);margin:.35rem 0 1rem}
.linkedin-feed-status{color:var(--text-soft);font:.78rem var(--font-mono);min-height:1.3em;margin:.75rem 0}
.linkedin-post{display:flex;flex-direction:column;gap:.8rem;min-width:0}
.linkedin-post-meta{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;color:var(--text-soft);font:.72rem var(--font-mono);text-transform:uppercase;letter-spacing:.06em}
.linkedin-post-copy{color:var(--text-soft);line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere}
.linkedin-post-link{align-self:flex-start;margin-top:auto;color:var(--cyan);font:500 .78rem var(--font-mono);text-decoration:none}
.linkedin-post-link:hover{text-decoration:underline}
.linkedin-follow{margin-top:1.25rem}
@media(max-width:640px){.linkedin-section-heading{align-items:flex-start;flex-direction:column;gap:8px}}
'''
for f, content in (("index.html",home),("news.html",news),("assets/css/style.css",css)):
    (root/f).write_text(content)
for f in ("index.html","news.html"):
    p=root/f
    s=p.read_text()
    old='<script src="assets/js/script.js"></script>'
    new=old+'\n<script src="assets/js/linkedin-config.js"></script>\n<script src="assets/js/linkedin-feed.js" defer></script>'
    if "linkedin-feed.js" not in s:
        if old not in s: raise SystemExit(f"Script insertion point missing in {f}")
        p.write_text(s.replace(old,new))
print("LinkedIn Journal frontend installed. Configure Worker URL after backend deployment.")
