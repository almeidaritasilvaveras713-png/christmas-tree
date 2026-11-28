/*
 * customer-photos.js  （多客户版，替代之前的 preload-photos.js）
 *
 * 作用：链接形如  https://你的域名/?id=k8f3q9x2m7a1
 *       页面打开后，自动读取  c/k8f3q9x2m7a1/manifest.json，
 *       把该客户的照片加入相册。每个客户只会看到自己的照片。
 *
 * 用法：放在网站根目录（和 index.html 同级），并在 index.html 的 </head> 前加一行：
 *       <script src="./customer-photos.js" defer></script>
 */
(function () {
  var id = new URLSearchParams(location.search).get('id');
  if (!id || !/^[A-Za-z0-9_-]{6,64}$/.test(id)) return; // 没有 id 就什么都不做

  var BASE = 'c/' + id + '/';
  var STORE_KEY = 'xmas_customer_' + id;
  var injected = false;
  var observer = null;

  function loadFiles(manifest) {
    return Promise.all(
      manifest.photos.map(function (name) {
        return fetch(BASE + name)
          .then(function (res) {
            if (!res.ok) throw new Error('无法读取 ' + name);
            return res.blob();
          })
          .then(function (blob) {
            return new File([blob], name, { type: blob.type || 'image/jpeg' });
          });
      })
    );
  }

  function inject(input, manifest) {
    if (injected) return;
    injected = true;
    if (observer) observer.disconnect();

    loadFiles(manifest)
      .then(function (files) {
        var dt = new DataTransfer();
        files.forEach(function (f) { dt.items.add(f); });
        input.files = dt.files;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        try { localStorage.setItem(STORE_KEY, manifest.version); } catch (e) {}
      })
      .catch(function (err) {
        console.warn('[customer-photos] 载入失败：', err);
      });
  }

  function waitForInput(cb) {
    var el = document.querySelector('input[type="file"]');
    if (el) { cb(el); return; }
    // 相册面板里的文件选择控件可能要等页面渲染后才出现
    observer = new MutationObserver(function () {
      var found = document.querySelector('input[type="file"]');
      if (found) cb(found);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  function start() {
    fetch(BASE + 'manifest.json', { cache: 'no-cache' })
      .then(function (res) {
        if (!res.ok) throw new Error('找不到这个链接对应的相册');
        return res.json();
      })
      .then(function (manifest) {
        var seen = null;
        try { seen = localStorage.getItem(STORE_KEY); } catch (e) {}
        if (seen === manifest.version) return; // 这个浏览器已载入过，避免重复添加
        waitForInput(function (input) { inject(input, manifest); });
      })
      .catch(function (err) {
        console.warn('[customer-photos]', err);
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
