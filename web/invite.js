// Página do convite: <domínio>/c/<código>. Com o app instalado, o próprio sistema abre o app
// (universal link no iPhone, app link no Android) e esta página nem aparece.
(function () {
  // Preencher quando o app estiver publicado nas lojas.
  var APP_STORE_URL = 'https://apps.apple.com/br/app/[ID-DO-APP]';
  var PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.appcasal.app';

  // Mesma limpeza do app: maiúsculas, sem espaços nem símbolos, 6 caracteres.
  function codeFromPath(path) {
    var match = /\/c\/([^/?#]+)/.exec(path);
    if (!match) return '';
    return decodeURIComponent(match[1]).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  }

  function format(code) {
    return code.length === 6 ? code.slice(0, 3) + ' ' + code.slice(3) : code;
  }

  function platform(userAgent) {
    if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios';
    if (/Android/i.test(userAgent)) return 'android';
    return 'desktop';
  }

  var code = codeFromPath(window.location.pathname);
  var codeEl = document.getElementById('code');
  var copyButton = document.getElementById('copy');
  var copiedEl = document.getElementById('copied');

  if (code.length === 6) {
    codeEl.textContent = format(code);
    codeEl.setAttribute('aria-label', code.split('').join(' '));
  } else {
    document.getElementById('with-code').hidden = true;
    document.getElementById('without-code').hidden = false;
  }

  copyButton.addEventListener('click', function () {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(code).then(function () {
      copiedEl.hidden = false;
    });
  });

  var os = platform(navigator.userAgent);
  var appStore = document.getElementById('app-store');
  var playStore = document.getElementById('play-store');
  appStore.href = APP_STORE_URL;
  playStore.href = PLAY_STORE_URL;
  if (os === 'ios') playStore.hidden = true;
  if (os === 'android') appStore.hidden = true;
})();
