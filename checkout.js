/* Giỏ hàng + đặt hàng chuyển khoản VietQR — Đình Roastery
   Khách thêm nhiều sản phẩm vào giỏ, qua trang thanh toán điền thông tin,
   web sinh mã QR đúng tổng tiền. Nội dung chuyển khoản chứa mã đơn để đối chiếu. */
(function () {
  var BANK = { id: 'BIDV', account: '8981006950', name: 'HO KINH DOANH DINH CA PHE', label: 'BIDV' };
  var ZALO = 'https://zalo.me/0392658611';
  var ORDER_EMAIL = 'phamthequoc0010@gmail.com';
  var WEB3FORMS_KEY = ''; // dán access key Web3Forms vào đây, trống thì tạm dùng FormSubmit
  var CATALOG = {
    CB: { name: 'Classic Bold', price: 95000, grinds: ['Nguyên hạt', 'Xay phin'] },
    HH: { name: 'Hony Honey', price: 129000, grinds: ['Nguyên hạt', 'Xay phin'] },
    SB: { name: 'Special Blend', price: 109000, grinds: ['Nguyên hạt', 'Xay phin'] },
    OB: { name: 'Orange Bloom', price: 149000, grinds: ['Nguyên hạt', 'Xay cold brew'] }
  };
  var CART_KEY = 'dinh-cart-v1';
  var inSubdir = /\/san-pham\//.test(location.pathname);
  var checkoutUrl = (inSubdir ? '../' : '') + 'thanh-toan.html';
  var base = inSubdir ? '../' : '';

  function fmt(n) { return n.toLocaleString('vi-VN') + ' VNĐ'; }
  function orderCode() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    for (var i = 0; i < 5; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return 'DINH' + s;
  }
  function loadCart() {
    try {
      var raw = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      return raw.filter(function (it) { return CATALOG[it.code] && it.qty > 0; });
    } catch (e) { return []; }
  }
  function saveCart(cart) { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {} }
  function cartTotal(cart) {
    return cart.reduce(function (sum, it) { return sum + CATALOG[it.code].price * it.qty; }, 0);
  }
  function cartCount(cart) { return cart.reduce(function (s, it) { return s + it.qty; }, 0); }
  function addToCart(code, grind, qty) {
    var cart = loadCart();
    var found = cart.filter(function (it) { return it.code === code && it.grind === grind; })[0];
    if (found) found.qty += qty; else cart.push({ code: code, grind: grind, qty: qty });
    saveCart(cart);
    renderCartButton();
    return cart;
  }

  /* Nút giỏ hàng nổi */
  var cartBtn = document.createElement('a');
  cartBtn.className = 'cart-float';
  cartBtn.href = checkoutUrl;
  document.body.appendChild(cartBtn);
  function renderCartButton() {
    var cart = loadCart();
    if (!cart.length || document.getElementById('cartPage')) { cartBtn.style.display = 'none'; return; }
    cartBtn.style.display = 'flex';
    cartBtn.innerHTML = 'Giỏ hàng (' + cartCount(cart) + ') · ' + fmt(cartTotal(cart));
  }

  /* Thông báo nhỏ khi thêm vào giỏ */
  var toast = document.createElement('div');
  toast.className = 'co-toast';
  document.body.appendChild(toast);
  var toastTimer = null;
  function showToast(html) {
    toast.innerHTML = html;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 3500);
  }

  function itemsSummary(items) {
    return items.map(function (it) {
      return CATALOG[it.code].name + ' × ' + it.qty + ' túi 250g (' + it.grind + ')';
    }).join('<br>');
  }
  function makeOrder(items, form) {
    var total = cartTotal(items);
    var code = orderCode();
    var content = code + ' ' + items.map(function (it) { return it.code + 'x' + it.qty; }).join(' ');
    var lines = ['ĐƠN HÀNG ' + code];
    items.forEach(function (it) {
      lines.push('- ' + CATALOG[it.code].name + ' × ' + it.qty + ' túi 250g (' + it.grind + '): ' + fmt(CATALOG[it.code].price * it.qty));
    });
    lines.push('Tổng: ' + fmt(total) + ' — đã chuyển khoản, nội dung: ' + content);
    lines.push('Tên: ' + form.name);
    lines.push('SĐT: ' + form.phone);
    lines.push('Địa chỉ: ' + form.address);
    if (form.note) lines.push('Ghi chú: ' + form.note);
    return {
      code: code, content: content, total: total, zaloText: lines.join('\n'),
      qrUrl: 'https://img.vietqr.io/image/' + BANK.id + '-' + BANK.account + '-compact2.png' +
        '?amount=' + total + '&addInfo=' + encodeURIComponent(content) +
        '&accountName=' + encodeURIComponent(BANK.name)
    };
  }

  function sendOrderEmail(order, items, form, status) {
    var payload = {
      _subject: '[Đình] ' + status + ' — ' + order.code + ' — ' + fmt(order.total),
      _template: 'table',
      _captcha: 'false',
      access_key: WEB3FORMS_KEY,
      subject: '[Đình] ' + status + ' — ' + order.code + ' — ' + fmt(order.total),
      from_name: 'Web Đình Roastery',
      'Trạng thái': status,
      'Mã đơn hàng': order.code,
      'Sản phẩm': items.map(function (it) {
        return CATALOG[it.code].name + ' x' + it.qty + ' túi 250g (' + it.grind + ')';
      }).join('; '),
      'Tổng tiền': fmt(order.total),
      'Nội dung chuyển khoản': order.content,
      'Họ tên khách': form.name,
      'Số điện thoại': form.phone,
      'Địa chỉ nhận hàng': form.address,
      'Ghi chú': form.note || '(không có)'
    };
    function attempt() {
      var endpoint = WEB3FORMS_KEY ? 'https://api.web3forms.com/submit' : 'https://formsubmit.co/ajax/' + ORDER_EMAIL;
      return fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (r) { return r.json(); })
        .then(function (d) { return d && (d.success === true || d.success === 'true'); })
        .catch(function () { return false; });
    }
    return attempt().then(function (ok) { return ok || attempt(); });
  }
  function mailWarnHtml() {
    return '<div class="co-mail-warn" hidden>' +
      '<p><b>Đình chưa nhận được thông tin đơn qua hệ thống.</b> Bạn vẫn quét mã QR chuyển khoản bình thường, ' +
      'nhưng gửi thêm thông tin đơn qua Zalo giúp Đình để không thất lạc đơn nhé.</p>' +
      '<button type="button" class="btn co-copy-order">Sao chép thông tin đơn</button> ' +
      '<a class="btn zalo" href="' + ZALO + '" target="_blank" rel="noopener">Gửi qua Zalo</a></div>';
  }


  var addressDataPromise = null;
  function loadAddressData() {
    if (window.DINH_ADDRESS) return Promise.resolve(window.DINH_ADDRESS);
    if (!addressDataPromise) {
      addressDataPromise = new Promise(function (resolve, reject) {
        var sc = document.createElement('script');
        sc.src = base + 'address-data.js';
        sc.onload = function () { resolve(window.DINH_ADDRESS); };
        sc.onerror = reject;
        document.head.appendChild(sc);
      });
    }
    return addressDataPromise;
  }
  function stripPrefix(name) { return name.replace(/^(Tỉnh|Thành phố|Phường|Xã|Đặc khu) /, ''); }
  function normText(t) {
    return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  }
  function addressFieldsHtml() {
    return '<label>Tỉnh / Thành phố<div class="co-combo"><input type="text" class="co-province" placeholder="Gõ để tìm tỉnh / thành phố" autocomplete="off"><div class="co-combo-list" hidden></div></div></label>' +
      '<label>Xã / Phường<div class="co-combo"><input type="text" class="co-ward" placeholder="Chọn tỉnh/thành trước" autocomplete="off" disabled><div class="co-combo-list" hidden></div></div></label>' +
      '<label>Địa chỉ cụ thể<input type="text" class="co-address-detail" autocomplete="street-address" placeholder="Số nhà, tên đường, thôn/tổ…"></label>';
  }
  function wireCombo(input, getItems, onPick) {
    var list = input.parentNode.querySelector('.co-combo-list');
    function render() {
      var q = normText(input.value.trim());
      var items = getItems().filter(function (it) { return !q || normText(it.label).indexOf(q) !== -1; }).slice(0, 60);
      list.innerHTML = items.length ? items.map(function (it, i) {
        return '<button type="button" data-i="' + i + '">' + it.label + '</button>';
      }).join('') : '<div class="co-combo-empty">Không tìm thấy, bạn kiểm tra lại tên giúp Đình</div>';
      list.hidden = false;
      Array.prototype.forEach.call(list.querySelectorAll('button'), function (btn) {
        btn.addEventListener('mousedown', function (e) {
          e.preventDefault();
          var it = items[+btn.dataset.i];
          input.value = it.label;
          input.dataset.selected = it.label;
          list.hidden = true;
          if (onPick) onPick(it);
        });
      });
    }
    input.addEventListener('focus', render);
    input.addEventListener('input', function () {
      if (input.value !== input.dataset.selected) { input.dataset.selected = ''; if (onPick) onPick(null); }
      render();
    });
    input.addEventListener('blur', function () { setTimeout(function () { list.hidden = true; }, 150); });
  }
  function wireAddress(scope) {
    var provInput = scope.querySelector('.co-province');
    var wardInput = scope.querySelector('.co-ward');
    if (!provInput || !wardInput) return;
    var provinces = [], wards = [];
    loadAddressData().then(function (data) {
      provinces = data.map(function (p) {
        return { label: stripPrefix(p[0]), wards: p[1].slice().sort(function (a, b) {
          return stripPrefix(a).localeCompare(stripPrefix(b), 'vi');
        }) };
      }).sort(function (a, b) { return a.label.localeCompare(b.label, 'vi'); });
      provInput.placeholder = 'Gõ để tìm tỉnh / thành phố';
    }).catch(function () {
      provInput.placeholder = 'Không tải được danh sách, bạn thử tải lại trang';
    });
    wireCombo(provInput, function () { return provinces; }, function (it) {
      wards = it ? it.wards.map(function (w) { return { label: w }; }) : [];
      wardInput.value = '';
      wardInput.dataset.selected = '';
      wardInput.disabled = !it;
      wardInput.placeholder = it ? 'Gõ để tìm xã / phường' : 'Chọn tỉnh/thành trước';
    });
    wireCombo(wardInput, function () { return wards; }, null);
  }

  function readForm(scope) {
    var name = scope.querySelector('.co-name').value.trim();
    var phone = scope.querySelector('.co-phone').value.replace(/[\s.]/g, '');
    var phone2El = scope.querySelector('.co-phone2');
    var phone2 = phone2El ? phone2El.value.replace(/[\s.]/g, '') : phone;
    var provInput = scope.querySelector('.co-province');
    var wardInput = scope.querySelector('.co-ward');
    var detail = scope.querySelector('.co-address-detail').value.trim();
    var province = provInput ? (provInput.dataset.selected || '') : '';
    var ward = wardInput ? (wardInput.dataset.selected || '') : '';
    var address = detail && ward && province ? detail + ', ' + ward + ', ' + province : '';
    var noteEl = scope.querySelector('.co-note');
    var err = scope.querySelector('.co-error');
    function fail(msg) { err.textContent = msg; err.hidden = false; return null; }
    if (!name) return fail('Bạn điền họ tên giúp Đình nhé.');
    if (!/^0[35789]\d{8}$/.test(phone)) return fail('Số điện thoại chưa đúng — cần 10 số di động, bắt đầu bằng 03, 05, 07, 08 hoặc 09.');
    if (phone2 !== phone) return fail('Hai lần nhập số điện thoại chưa khớp — bạn kiểm tra lại giúp Đình nhé, sai số là Đình không liên lạc được để giao hàng.');
    if (!province) return fail('Bạn gõ và chọn tỉnh / thành phố nhận hàng giúp Đình nhé.');
    if (!ward) return fail('Bạn gõ và chọn xã / phường nhận hàng giúp Đình nhé.');
    if (!detail) return fail('Bạn điền địa chỉ cụ thể (số nhà, tên đường) giúp Đình nhé.');
    err.hidden = true;
    return { name: name, phone: phone, address: address, note: noteEl ? noteEl.value.trim() : '' };
  }

  function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function recipientHtml(form) {
    return 'Nhận hàng: <b>' + esc(form.name) + '</b> · <b>' + form.phone + '</b><br>' + esc(form.address) +
      '<br><span class="co-recipient-warn">Bạn kiểm tra lại số điện thoại và địa chỉ nhé — sai thông tin Đình sẽ không liên lạc/giao hàng được.</span>';
  }

  function bankHtml() {
    return '<div class="co-bank">' +
      '<div><span>Ngân hàng</span><b>' + BANK.label + '</b></div>' +
      '<div><span>Số tài khoản</span><b>' + BANK.account + '</b><button type="button" class="co-copy" data-copy="' + BANK.account + '">Sao chép</button></div>' +
      '<div><span>Chủ tài khoản</span><b>' + BANK.name + '</b></div>' +
      '<div><span>Mã đơn hàng</span><b class="co-order-code"></b><button type="button" class="co-copy co-copy-code">Sao chép</button></div>' +
      '<div><span>Số tiền</span><b class="co-amount"></b></div>' +
      '<div><span>Nội dung</span><b class="co-content"></b><button type="button" class="co-copy co-copy-content">Sao chép</button></div>' +
    '</div>';
  }
  function wireCopy(scope) {
    scope.querySelectorAll('.co-copy').forEach(function (b) {
      b.addEventListener('click', function () {
        if (navigator.clipboard) navigator.clipboard.writeText(b.getAttribute('data-copy'));
        var old = b.textContent;
        b.textContent = 'Đã sao chép';
        setTimeout(function () { b.textContent = old; }, 1500);
      });
    });
  }
  function fillPayBlock(scope, order) {
    scope.querySelector('.co-qr').src = order.qrUrl;
    scope.querySelector('.co-order-code').textContent = order.code;
    scope.querySelector('.co-copy-code').setAttribute('data-copy', order.code);
    scope.querySelector('.co-amount').textContent = fmt(order.total);
    scope.querySelector('.co-content').textContent = order.content;
    scope.querySelector('.co-copy-content').setAttribute('data-copy', order.content);
  }

  /* ===== Trang sản phẩm / danh mục: thêm vào giỏ + mua ngay ===== */
  function currentSelection(btn) {
    var pill = document.querySelector('#grindPills .pill.on');
    var qtyEl = document.getElementById('qtyOut');
    return {
      code: btn.getAttribute('data-code'),
      grind: pill ? pill.textContent.trim() : CATALOG[btn.getAttribute('data-code')].grinds[0],
      qty: qtyEl ? parseInt(qtyEl.textContent, 10) : 1
    };
  }

  document.querySelectorAll('.add-cart-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var sel = currentSelection(btn);
      addToCart(sel.code, sel.grind, sel.qty);
      showToast('Đã thêm ' + CATALOG[sel.code].name + ' vào giỏ. <a href="' + checkoutUrl + '">Xem giỏ &amp; thanh toán →</a>');
    });
  });

  var buyBtn = document.querySelector('.checkout-btn');
  if (buyBtn) {
    var overlay = document.createElement('div');
    overlay.className = 'co-overlay';
    overlay.innerHTML =
      '<div class="co-card" role="dialog" aria-modal="true" aria-label="Đặt hàng và chuyển khoản">' +
        '<button type="button" class="co-close" aria-label="Đóng">×</button>' +
        '<div class="co-step co-step-1">' +
          '<h3>Đặt hàng</h3><p class="co-summary"></p>' +
          '<label>Họ tên<input type="text" class="co-name" autocomplete="name" placeholder="Nguyễn Văn A"></label>' +
          '<label>Số điện thoại<input type="tel" class="co-phone" autocomplete="tel" inputmode="tel" placeholder="09xxxxxxxx"></label>' +
          '<label>Nhập lại số điện thoại<input type="tel" class="co-phone2" inputmode="tel" placeholder="Nhập lại để tránh sai số"></label>' +
          addressFieldsHtml() +
          '<label>Ghi chú (không bắt buộc)<input type="text" class="co-note" placeholder="Ví dụ: giao giờ hành chính"></label>' +
          '<p class="co-error" hidden></p>' +
          '<button type="button" class="btn gold co-next">Hiện mã QR thanh toán</button>' +
          '<p class="co-hint">Miễn phí giao hàng mọi đơn.</p>' +
        '</div>' +
        '<div class="co-step co-step-2" hidden>' +
          '<h3>Chuyển khoản</h3><p class="co-summary"></p><p class="co-recipient"></p>' + mailWarnHtml() +
          '<img class="co-qr" alt="Mã QR chuyển khoản VietQR">' +
          '<p class="co-hint">Mở app ngân hàng, quét mã — số tiền và nội dung đã điền sẵn, bạn đừng sửa nội dung nhé.</p>' +
          bankHtml() +
          '<button type="button" class="btn gold co-paid">Tôi đã chuyển khoản</button>' +
          '<button type="button" class="co-back">← Sửa thông tin</button>' +
        '</div>' +
        '<div class="co-step co-step-3" hidden>' +
          '<h3>Cảm ơn bạn đã đặt hàng tại Đình!</h3><p class="co-summary"></p>' +
          '<p>Đơn của bạn đã được ghi nhận. Đình sẽ kiểm tra khoản chuyển khoản, đóng gói và gửi hàng — bạn chỉ cần yên tâm chờ nhận hàng. Đà Nẵng giao trong ngày hoặc hôm sau, các tỉnh khác 3–4 ngày.</p>' +
          '<p>Thông tin đơn đã được gửi về Đình. Muốn Đình xử lý nhanh hơn, bạn bấm nút dưới đây nhắn Zalo kèm mã đơn — nội dung đã sao chép sẵn, chỉ cần dán (paste) vào khung chat rồi gửi.</p>' +
          '<a class="btn zalo co-zalo" href="' + ZALO + '" target="_blank" rel="noopener">Gửi thông tin qua Zalo</a>' +
          '<p class="co-hint">Đình kiểm tra tiền vào theo mã đơn rồi rang và gửi hàng cho bạn.</p>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);
    var $ = function (sel) { return overlay.querySelector(sel); };
    var order = null, items = null, orderForm = null;
    function showStep(n) {
      [1, 2, 3].forEach(function (i) { $('.co-step-' + i).hidden = i !== n; });
      overlay.querySelector('.co-card').scrollTop = 0;
    }
    function setSummary() {
      var html = itemsSummary(items) + '<br>Tổng: ' + fmt(cartTotal(items)) + ' (đã gồm freeship)';
      overlay.querySelectorAll('.co-summary').forEach(function (el) { el.innerHTML = html; });
    }
    buyBtn.addEventListener('click', function () {
      items = [currentSelection(buyBtn)];
      setSummary();
      showStep(1);
      overlay.classList.add('open');
      document.body.style.overflow = 'hidden';
    });
    function close() { overlay.classList.remove('open'); document.body.style.overflow = ''; }
    $('.co-close').addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    $('.co-back').addEventListener('click', function () { showStep(1); });
    $('.co-next').addEventListener('click', function () {
      var form = readForm(overlay);
      if (!form) return;
      orderForm = form;
      order = makeOrder(items, form);
      $('.co-recipient').innerHTML = recipientHtml(form);
      $('.co-mail-warn').hidden = true;
      sendOrderEmail(order, items, form, 'Đơn mới, khách vừa tạo mã QR').then(function (ok) {
        $('.co-mail-warn').hidden = ok;
      });
      setSummary();
      fillPayBlock(overlay, order);
      showStep(2);
    });
    wireAddress(overlay);
    wireCopy(overlay);
    overlay.querySelector('.co-copy-order').addEventListener('click', function () {
      if (order && navigator.clipboard) navigator.clipboard.writeText(order.zaloText);
      this.textContent = 'Đã sao chép, dán vào Zalo nhé';
    });
    $('.co-paid').addEventListener('click', function () {
      if (!order) return;
      sendOrderEmail(order, items, orderForm, 'Khách báo ĐÃ CHUYỂN KHOẢN, check app ngân hàng');
      if (navigator.clipboard) navigator.clipboard.writeText(order.zaloText);
      showStep(3);
    });
  }

  /* ===== Trang thanh toán ===== */
  var page = document.getElementById('cartPage');
  if (page) {
    var listEl = document.getElementById('cartItems');
    var emptyEl = document.getElementById('cartEmpty');
    var mainEl = document.getElementById('cartMain');
    var totalEl = document.getElementById('cartTotal');
    var payBlock = document.getElementById('payBlock');
    var doneBlock = document.getElementById('doneBlock');
    var pageOrder = null, pageForm = null, pageItems = null;

    function renderCart() {
      var cart = loadCart();
      emptyEl.hidden = cart.length > 0;
      mainEl.hidden = cart.length === 0;
      listEl.innerHTML = cart.map(function (it, i) {
        var p = CATALOG[it.code];
        var opts = p.grinds.map(function (g) {
          return '<option' + (g === it.grind ? ' selected' : '') + '>' + g + '</option>';
        }).join('');
        return '<div class="cart-item" data-i="' + i + '">' +
          '<div class="cart-item-info"><b>' + p.name + '</b><span>Túi 250g · ' + fmt(p.price) + '</span>' +
          '<select class="cart-grind" aria-label="Cỡ xay">' + opts + '</select></div>' +
          '<div class="cart-item-side">' +
            '<div class="qty"><button type="button" class="cart-minus" aria-label="Giảm">−</button>' +
            '<output>' + it.qty + '</output>' +
            '<button type="button" class="cart-plus" aria-label="Tăng">+</button></div>' +
            '<b class="cart-line-total">' + fmt(p.price * it.qty) + '</b>' +
            '<button type="button" class="cart-remove">Xoá</button>' +
          '</div></div>';
      }).join('');
      totalEl.textContent = fmt(cartTotal(cart));
      payBlock.hidden = true;
      doneBlock.hidden = true;
      pageOrder = null;

      listEl.querySelectorAll('.cart-item').forEach(function (row) {
        var i = parseInt(row.getAttribute('data-i'), 10);
        row.querySelector('.cart-plus').addEventListener('click', function () {
          var c = loadCart(); c[i].qty++; saveCart(c); renderCart();
        });
        row.querySelector('.cart-minus').addEventListener('click', function () {
          var c = loadCart(); c[i].qty--; if (c[i].qty < 1) c.splice(i, 1); saveCart(c); renderCart();
        });
        row.querySelector('.cart-remove').addEventListener('click', function () {
          var c = loadCart(); c.splice(i, 1); saveCart(c); renderCart();
        });
        row.querySelector('.cart-grind').addEventListener('change', function (e) {
          var c = loadCart(); c[i].grind = e.target.value;
          /* gộp dòng trùng sản phẩm + cỡ xay */
          var merged = [];
          c.forEach(function (it) {
            var f = merged.filter(function (m) { return m.code === it.code && m.grind === it.grind; })[0];
            if (f) f.qty += it.qty; else merged.push(it);
          });
          saveCart(merged); renderCart();
        });
      });
    }

    payBlock.innerHTML =
      '<h3>Chuyển khoản</h3><p class="co-summary" id="paySummary"></p><p class="co-recipient" id="payRecipient"></p>' + mailWarnHtml() +
      '<img class="co-qr" alt="Mã QR chuyển khoản VietQR">' +
      '<p class="co-hint">Mở app ngân hàng, quét mã — số tiền và nội dung đã điền sẵn, bạn đừng sửa nội dung nhé.</p>' +
      bankHtml() +
      '<button type="button" class="btn gold co-paid" id="pagePaid">Tôi đã chuyển khoản</button>';
    wireAddress(page);
    wireCopy(payBlock);
    payBlock.querySelector('.co-copy-order').addEventListener('click', function () {
      if (pageOrder && navigator.clipboard) navigator.clipboard.writeText(pageOrder.zaloText);
      this.textContent = 'Đã sao chép, dán vào Zalo nhé';
    });

    document.getElementById('makeQr').addEventListener('click', function () {
      var cart = loadCart();
      if (!cart.length) return;
      var form = readForm(page);
      if (!form) return;
      pageForm = form; pageItems = cart;
      pageOrder = makeOrder(cart, form);
      payBlock.querySelector('.co-mail-warn').hidden = true;
      sendOrderEmail(pageOrder, cart, form, 'Đơn mới, khách vừa tạo mã QR').then(function (ok) {
        payBlock.querySelector('.co-mail-warn').hidden = ok;
      });
      document.getElementById('paySummary').innerHTML =
        itemsSummary(cart) + '<br>Tổng: ' + fmt(pageOrder.total) + ' (đã gồm freeship)';
      document.getElementById('payRecipient').innerHTML = recipientHtml(form);
      fillPayBlock(payBlock, pageOrder);
      payBlock.hidden = false;
      doneBlock.hidden = true;
      payBlock.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    payBlock.querySelector('#pagePaid').addEventListener('click', function () {
      if (!pageOrder) return;
      sendOrderEmail(pageOrder, pageItems, pageForm, 'Khách báo ĐÃ CHUYỂN KHOẢN, check app ngân hàng');
      document.getElementById('doneCode').textContent = pageOrder.code;
      doneBlock.hidden = false;
      saveCart([]);
      doneBlock.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    renderCart();
  }

  renderCartButton();
})();
