# Packs a Bateekh Dash production build (dist/) into ONE html file for the bateekh app:
# the script, styles, fonts (woff2 only) and every 3D model are inlined, and fetch() of
# "glb/..." is answered from the inlined copies. Nothing is loaded from the network.
# usage: python3 -I pack.py <dist dir> <out.html>
import base64, json, os, re, sys
dist, out = sys.argv[1], sys.argv[2]
html = open(os.path.join(dist, 'index.html'), encoding='utf-8').read()
adir = os.path.join(dist, 'assets')

def data_uri(path, mime):
    return f'data:{mime};base64,' + base64.b64encode(open(path, 'rb').read()).decode()

def inline_css(css):
    # keep woff2 only (every iPhone and Android WebView reads it) to halve the font weight
    css = re.sub(r',url\(\./[^)]+\.woff\) format\("woff"\)', '', css)
    def rep(m):
        f = m.group(1)
        p = os.path.join(adir, f)
        if not os.path.exists(p): return m.group(0)
        mime = 'font/woff2' if f.endswith('.woff2') else 'font/woff' if f.endswith('.woff') else 'application/octet-stream'
        return f'url({data_uri(p, mime)})'
    return re.sub(r'url\(\./([^)]+)\)', rep, css)

css_tags = re.findall(r'<link rel="stylesheet"[^>]*href="\./assets/([^"]+)"[^>]*>', html)
for f in css_tags:
    css = inline_css(open(os.path.join(adir, f), encoding='utf-8').read())
    html = re.sub(r'<link rel="stylesheet"[^>]*href="\./assets/' + re.escape(f) + r'"[^>]*>', lambda m: '<style>' + css.replace('</style', '<\\/style') + '</style>', html)

files = {}
for root, _, names in os.walk(os.path.join(dist, 'glb')):
    for n in names:
        full = os.path.join(root, n)
        rel = os.path.relpath(full, dist).replace(os.sep, '/')
        files[rel] = base64.b64encode(open(full, 'rb').read()).decode()

shim = """<script>
(function () {
  var F = window.__DASH_FILES = %s;
  var real = window.fetch.bind(window);
  function key(u) {
    var s = String(u && u.url ? u.url : u);
    var i = s.indexOf('glb/');
    return i < 0 ? null : decodeURIComponent(s.slice(i).split(/[?#]/)[0]);
  }
  window.fetch = function (u, o) {
    var k = key(u);
    if (k && F[k] !== undefined) {
      var b = atob(F[k]), a = new Uint8Array(b.length);
      for (var j = 0; j < b.length; j++) a[j] = b.charCodeAt(j);
      var type = /\\.json$/.test(k) ? 'application/json' : 'model/gltf-binary';
      return Promise.resolve(new Response(a, { status: 200, headers: { 'Content-Type': type } }));
    }
    if (k) return Promise.resolve(new Response('', { status: 404 }));
    return real(u, o);
  };
})();
</script>""" % json.dumps(files)

js_tags = re.findall(r'<script type="module"[^>]*src="\./assets/([^"]+)"[^>]*></script>', html)
assert len(js_tags) == 1, js_tags
js = open(os.path.join(adir, js_tags[0]), encoding='utf-8').read().replace('</script', '<\\/script')
html = re.sub(r'<script type="module"[^>]*src="\./assets/[^"]+"[^>]*></script>', lambda m: shim + '<script type="module">' + js + '</script>', html)
# the desktop backdrop (keyboard hints) is not shown inside the app
html = html.replace('<head>', '<head>\n    <style>#backdrop{display:none!important}</style>', 1)
open(out, 'w', encoding='utf-8').write(html)
print(len(files), 'models;', round(os.path.getsize(out) / 1e6, 1), 'MB')
