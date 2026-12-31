// Dhanvarsha — The Satellite
const escapeText = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

function page(settings) {
  const name = escapeText(settings.name);
  const tagline = escapeText(settings.tagline);
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name} — ${tagline}</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f5f8fe;color:#112b52;font:16px/1.5 system-ui,sans-serif}
header{background:white;border-bottom:1px solid #dce6f4;position:sticky;top:0}
nav,form{max-width:1120px;margin:auto;padding:16px 24px}
nav{display:flex;align-items:center;gap:12px}
.brand{font:700 26px Georgia,serif;letter-spacing:-.8px;color:#102f60;text-decoration:none}
.tagline{font:400 13px Georgia,serif;letter-spacing:0;color:#4b6381}
button{margin-left:auto;cursor:pointer;padding:7px;border-radius:50%;width:40px;height:40px;flex:none;display:grid;place-items:center;background:none;border:1px solid #ccd9ed;color:#3a5a8a}
button:hover,button[aria-expanded=true]{background:#e5eeff;border-color:#3763ba;color:#1250a6}
form{padding-top:0}
input{width:100%;background:#f5f8fe;border-radius:10px;border:1px solid #ccd9ed;padding:12px 14px;font:inherit;color:inherit}
:focus-visible{outline:2px solid #1250a6;outline-offset:2px}
output{display:block;color:#4b6381;font-size:14px}
output:not(:empty){margin-top:10px}
@media(max-width:600px){nav,form{padding-inline:16px}nav{gap:9px}.brand{font-size:22px}.tagline{display:block;font-size:12px}}
</style></head>
<body>
<header><nav aria-label="Main">
<svg aria-hidden="true" width="36" height="36" viewBox="0 0 36 36"><rect fill="#0d3677" width="36" height="36" rx="10"/><path d="M18 7Q22.5 11 18 15Q13.5 11 18 7Z" fill="white"/><path d="M18 29Q13.5 25 18 21Q22.5 25 18 29Z" fill="white"/><path d="M7 18Q11 13.5 15 18Q11 22.5 7 18Z" fill="white"/><path d="M29 18Q25 22.5 21 18Q25 13.5 29 18Z" fill="white"/><circle cx="18" cy="18" r="3.2" fill="white"/></svg>
<a class="brand" href="/">${name}<span class="tagline"> — ${tagline}</span></a>
<button type="button" aria-label="Search" aria-expanded="false" aria-controls="search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg></button>
</nav>
<form id="search" role="search" hidden>
<input type="search" autocomplete="off" aria-label="Search Dhanvarsha" placeholder="Search Dhanvarsha…">
<output aria-live="polite"></output>
</form></header>
<main></main>
<script>
const button=document.querySelector('button');
const form=document.querySelector('form');
const input=form.querySelector('input');
const output=form.querySelector('output');
function toggleSearch(open) {
  form.hidden=!open;
  button.setAttribute('aria-expanded',String(open));
  if(open) input.focus();
  else {input.value='';output.textContent='';button.focus();}
}
button.onclick=()=>toggleSearch(form.hidden);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!form.hidden){e.preventDefault();toggleSearch(false);}
});
function search(){output.textContent=input.value.trim()?'No results yet.':'';}
input.oninput=search;
form.onsubmit=e=>{e.preventDefault();search();};
</script></body></html>`;
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/') return new Response(null,{status:404});
    if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
    const settings = await env.DB.prepare('SELECT name, tagline FROM site_settings WHERE id = 1').first();
    if (!settings) return new Response('Setup incomplete',{status:503});
    return new Response(request.method === 'HEAD' ? null : page(settings),{headers:{
      'Content-Type':'text/html; charset=utf-8',
      'Cache-Control':'no-store',
      'X-Robots-Tag':'noindex, nofollow',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    }});
  }
};
