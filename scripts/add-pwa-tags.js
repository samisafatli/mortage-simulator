// Depois do `expo export -p web`, adiciona ao <head> de cada página as tags do
// app instalável (PWA): manifest, ícones e cor do tema. Também prepara o dist/
// para o GitHub Pages (404.html e .nojekyll).
// Feito aqui (e não num app/+html.tsx) porque um +html.tsx próprio fazia o
// export do Expo SDK 58 sair sem os <script> do app.
const fs = require('fs');
const path = require('path');

const appJson = require('../app.json');

const dist = path.resolve(__dirname, '..', 'dist');
const base = appJson.expo.experiments?.baseUrl ?? '';
const { themeColor, description, name } = appJson.expo.web;
// Endereço público, usado nas prévias de link (WhatsApp, redes sociais), que exigem URL absoluta.
const siteUrl = process.env.SITE_URL ?? 'https://amortizamais.samisafatli.com';

const tags = [
  `<meta name="description" content="${description}"/>`,
  `<meta name="theme-color" content="${themeColor}"/>`,
  '<meta name="mobile-web-app-capable" content="yes"/>',
  '<meta name="apple-mobile-web-app-capable" content="yes"/>',
  '<meta name="apple-mobile-web-app-title" content="Amortiza+"/>',
  '<meta property="og:type" content="website"/>',
  `<meta property="og:title" content="${name}"/>`,
  `<meta property="og:description" content="${description}"/>`,
  `<meta property="og:url" content="${siteUrl}/"/>`,
  `<meta property="og:image" content="${siteUrl}/og-image.png"/>`,
  '<meta property="og:image:width" content="1200"/>',
  '<meta property="og:image:height" content="630"/>',
  '<meta name="twitter:card" content="summary_large_image"/>',
  `<link rel="manifest" href="${base}/manifest.json"/>`,
  `<link rel="icon" type="image/png" sizes="192x192" href="${base}/icons/icon-192.png"/>`,
  `<link rel="apple-touch-icon" href="${base}/icons/apple-touch-icon.png"/>`,
].join('');

function htmlFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '_expo' ? [] : htmlFiles(full);
    return entry.name.endsWith('.html') ? [full] : [];
  });
}

let count = 0;
for (const file of htmlFiles(dist)) {
  const html = fs.readFileSync(file, 'utf8');
  if (html.includes('rel="manifest"')) continue;
  if (!html.includes('</head>')) throw new Error(`Sem </head>: ${file}`);
  fs.writeFileSync(file, html.replace('</head>', `${tags}</head>`).replace('<html lang="en">', '<html lang="pt-BR">'));
  count++;
}
console.log(`PWA: tags adicionadas em ${count} páginas.`);

// GitHub Pages: página 404 própria e sem processamento do Jekyll
// (o Jekyll ignoraria a pasta _expo, onde fica o JavaScript do app).
fs.copyFileSync(path.join(dist, '+not-found.html'), path.join(dist, '404.html'));
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
