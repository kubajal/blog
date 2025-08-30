// Elements
const $ = id => document.getElementById(id);
const list = $('list'), q = $('q'), btn = $('sort');
const home = $('home'), post = $('post'), article = $('article');

// State
let posts = [], newest = true;

// Utils
const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = s => (s ?? '').replace(/[&<>"']/g, c => ENT[c]);
const show = v => { home.hidden = v !== 'home'; post.hidden = v !== 'post'; };
const load = (url, kind = 'json') =>
    fetch(url).then(r => { if (!r.ok) throw url; return r[kind === 'text' ? 'text' : 'json'](); });

const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(fn, ms, ...a); }; };

const getMD = () => window.markdownit || new Promise((ok, err) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/markdown-it/dist/markdown-it.min.js';
    s.onload = () => ok(window.markdownit);
    s.onerror = err;
    document.head.appendChild(s);
});

// Renderers
const draw = items => {
    list.innerHTML = items.map(p => `
    <li data-slug="${esc(p.slug)}">
      <a href="#/post/${esc(p.slug)}">
        <strong>${esc(p.title)}</strong><br>
        <small>${esc(p.date)} — ${esc(p.summary || '')}</small>
      </a>
    </li>`).join('');
};

function apply() {
    const raw = q.value.trim();
    let out = posts;

    if (raw) {
        try {
            const re = new RegExp(raw, 'i');
            out = posts.filter(p => re.test(p.title) || re.test(p.summary || ''));
        } catch {
            const t = raw.toLowerCase();
            out = posts.filter(p => p._t.includes(t) || p._s.includes(t));
        }
    }

    out.sort((a, b) => newest ? b._ts - a._ts : a._ts - b._ts);
    draw(out);
}

// Events
btn.onclick = () => { newest = !newest; btn.textContent = `Sort by date ${newest ? '↓' : '↑'}`; apply(); };
q.oninput = debounce(apply, 120);
$('back').onclick = () => { location.hash = '#/'; };

// Flows
async function showHome() {
    try {
        if (!posts.length) {
            posts = await load('posts.json');
            posts.forEach(p => {
                p._t = p.title.toLowerCase();
                p._s = (p.summary || '').toLowerCase();
                p._ts = Date.parse(p.date) || 0;
            });
        }
        show('home'); apply();
    } catch {
        list.innerHTML = '<li>Could not load posts.</li>';
    }
}

async function showPost(slug) {
    show('post'); article.textContent = 'Loading…';
    try {
        const text = await load(`posts/${slug}.md`, 'text');
        const md = await getMD();
        article.innerHTML = md({ linkify: true, typographer: true, html: false }).render(text);
        article.querySelectorAll('a[href^="http"]').forEach(a => { a.rel = 'noopener noreferrer'; a.target = '_blank'; });
        article.querySelectorAll('img').forEach(i => i.loading = 'lazy');
    } catch {
        article.textContent = 'Not found.';
    }
}

// Router
async function route() {
    const [route = 'home', slug = ''] = location.hash.replace(/^#\/?/, '').split('/');
    (route === 'post' && slug) ? showPost(slug) : showHome();
}

['hashchange', 'DOMContentLoaded'].forEach(e => addEventListener(e, route));

$('footer').innerHTML =
  `<a href="https://www.github.com/kubajal">&copy; ${new Date().getFullYear()} Kuba Jalowiec</a>`;
