/* สะพานเชื่อมหน้าเว็บบน GitHub Pages กับ Apps Script
   1) โหลดหน้าเว็บจาก Apps Script มาแสดง (เก็บสำเนาไว้ในเครื่อง ครั้งต่อไปเปิดได้ทันที)
   2) ทำตัวแทน google.script.run ให้โค้ดเดิมใช้ต่อได้โดยไม่ต้องแก้ */
(function () {
  'use strict';
  var EXEC = String(window.CLASSROOM_EXEC || '').trim();
  var READ = /^(publicInfo|bootstrap|avatarImgs|admin_get)$/;
  var okExec = /^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]{30,}\/exec$/.test(EXEC);
  var MSG = {
    config: 'ยังไม่ได้ตั้งค่าลิงก์ระบบหลังบ้าน หรือลิงก์ไม่ถูกต้อง โปรดแจ้งครู',
    offline: 'เครื่องนี้ไม่ได้ต่ออินเทอร์เน็ต ต่อเน็ตแล้วลองใหม่',
    net: 'เชื่อมต่อระบบหลังบ้านไม่ได้\nลองใหม่อีกครั้ง\nหากยังไม่ได้โปรดแจ้งครู',
    slow: 'ระบบตอบช้ากว่าปกติ ลองใหม่อีกครั้ง',
    unsure: 'ยังไม่ได้รับคำตอบจากระบบ ข้อมูลอาจบันทึกแล้ว โปรดเปิดหน้านี้ใหม่เพื่อตรวจก่อนส่งซ้ำ'
  };

  function once(body, ms) {
    var ac = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ac) ac.abort(); }, ms);
    return fetch(EXEC, {
      method: 'POST', credentials: 'omit', redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body), signal: ac ? ac.signal : undefined
    }).then(function (r) { return r.text(); }).then(function (s) {
      clearTimeout(t);
      var j; try { j = JSON.parse(s); } catch (e) { throw { net: 1 }; }
      if (!j || !j.ok) { var er = new Error((j && j.error) || MSG.net); er.server = true; throw er; }
      return j.data;
    }, function (e) { clearTimeout(t); throw { net: 1, slow: e && e.name === 'AbortError' }; });
  }
  function post(body, safe, ms) {
    if (!okExec) return Promise.reject(new Error(MSG.config));
    if (navigator.onLine === false) return Promise.reject(new Error(MSG.offline));
    var fail = function (e) {
      if (e && e.server) throw e;
      throw new Error(!safe ? MSG.unsure : e && e.slow ? MSG.slow : MSG.net);
    };
    var p = once(body, ms || 60000);
    // คำสั่งอ่านอย่างเดียวลองซ้ำให้ 1 ครั้ง ส่วนคำสั่งบันทึกไม่ลองซ้ำเอง กันข้อมูลซ้ำ
    if (safe) p = p.catch(function (e) {
      if (e && e.server) throw e;
      return new Promise(function (r) { setTimeout(r, 1500); }).then(function () { return once(body, ms || 60000); });
    });
    return p.catch(fail);
  }

  /* ---------- ตัวแทน google.script.run ---------- */
  function runner(ok, bad) {
    return {
      withSuccessHandler: function (f) { return runner(f, bad); },
      withFailureHandler: function (f) { return runner(ok, f); },
      withUserObject: function () { return runner(ok, bad); },
      api: function (name, args, token) {
        post({ do: 'api', name: name, args: args || [], token: token || '' }, READ.test(name) || /^(login|adminLogin)$/.test(name), name === 'uploadFile' ? 240000 : 60000)
          .then(function (r) {
            // หน้าเสริม (Page_...) เปิดผ่าน GitHub แทนลิงก์ /exec
            if (name === 'bootstrap' && r) r.appUrl = new URL('page.html', location.href.split(/[?#]/)[0]).href;
            return r;
          }).then(function (r) { if (ok) ok(r); }, function (e) { if (bad) bad(e); });
      }
    };
  }
  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = runner(null, null);

  /* ---------- โหลดหน้าเว็บ ---------- */
  var tag = document.currentScript, name = tag && tag.getAttribute('data-page');
  if (!name) return;
  if (name === '?') name = new URLSearchParams(location.search).get('page') || '';
  var KEY = 'classroom_html_' + name, live = tag.getAttribute('data-live');

  function cached() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function store(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { try { localStorage.removeItem(KEY); } catch (x) { } } }
  function ask(v) { return post({ do: 'page', name: name, v: v || '' }, true, 60000); }

  if (live) { // หน้าเว็บจริงกำลังแสดงจากสำเนาในเครื่อง: ตรวจรุ่นใหม่เบื้องหลัง
    ask(live).then(function (d) {
      if (!d || !d.html) return;
      store(d);
      var bar = document.createElement('button');
      bar.textContent = 'มีรุ่นใหม่ แตะเพื่ออัปเดต';
      bar.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:99999;border:2px solid #1f4a40;border-radius:99px;background:#ffe58a;color:#1f4a40;font:600 15px Kanit,sans-serif;padding:8px 18px;white-space:nowrap';
      bar.onclick = function () { location.reload(); };
      document.body.appendChild(bar);
    }).catch(function () { });
    return;
  }

  function show(d, fresh) {
    var v = String(Date.now());
    var add = '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
      + '<script src="config.js?v=' + v + '"><\/script><script src="boot.js?v=' + v + '"' + (fresh ? '' : ' data-page="' + name + '" data-live="' + d.v + '"') + '><\/script>';
    var h = /<head[^>]*>/i.test(d.html) ? d.html.replace(/<head[^>]*>/i, function (m) { return m + add; }) : add + d.html;
    document.open(); document.write(h); document.close();
  }
  function start() {
    var c = cached();
    if (c && c.html) return show(c, false);
    ask('').then(function (d) { store(d); show(d, true); }).catch(function (e) {
      document.getElementById('wait').hidden = true;
      document.getElementById('why').textContent = e.message || MSG.net;
      document.getElementById('err').hidden = false;
    });
  }
  // รอให้หน้าโหลดเสร็จสมบูรณ์ก่อน จึงเขียนหน้าใหม่ทับได้ครบทุกเบราว์เซอร์
  var go = function () { setTimeout(start, 0); };
  if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
})();
