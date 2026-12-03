/* ==========================================================================
   Body Scent — script.js (ใช้ร่วมกันทุกหน้า)
   - product.html : #filter-bar, #product-list
   - order.html   : #orderForm, #customerName, #contact, #items, #total, #note
   - admin.html   : #ordersTable tbody
   แต่ละส่วนจะทำงานเฉพาะเมื่อหน้านั้นมี element ของตัวเอง
   ========================================================================== */

(function () {
  "use strict";

  /* ---------- Config ---------- */
  var ORDER_ENDPOINT =
    "https://script.google.com/macros/s/AKfycbyfiblhUioMMglaKj9db-1pFBidS32-HgPnTvptyygFi9PYMiErWO9lYQb7EyW4FXtriQ/exec";

  var ORDERS_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vRsVbbZ-8URbflS7aR8w1L7EZgCdf-04x2PSfMRFE5p7FLCcHR9AkRcRZfMLO84n7HtQSUrM9JS9EuD/pub?gid=0&single=true&output=csv";

  var MOODS = [
    { key: "all", label: "ทั้งหมด" },
    { key: "fresh", label: "Fresh" },
    { key: "sweet", label: "Sweet" },
    { key: "confident", label: "Confident" },
    { key: "romance", label: "Romance" }
  ];

  /* ---------- Helpers ---------- */
  function getParam(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function moodLabel(key) {
    for (var i = 0; i < MOODS.length; i++) {
      if (MOODS[i].key === key) return MOODS[i].label;
    }
    return key;
  }

  function formatPrice(n) {
    return Number(n).toLocaleString("th-TH") + " บาท";
  }

  /* ==========================================================================
     1) product.html — แสดงสินค้า + กรองตาม mood
     ========================================================================== */
  function initProductPage() {
    var filterBar = document.getElementById("filter-bar");
    var list = document.getElementById("product-list");
    if (!filterBar || !list) return;

    var products = [];
    var currentMood = "all";

    function buildFilterBar() {
      filterBar.textContent = "";
      MOODS.forEach(function (m) {
        var btn = el("button", "filter-btn");
        btn.type = "button";
        btn.dataset.mood = m.key;

        if (m.key !== "all") {
          btn.setAttribute("data-mood", m.key); // ให้ได้ --mood สำหรับจุดสี
          btn.appendChild(el("span", "mood-dot"));
        }
        btn.appendChild(document.createTextNode(m.label));

        btn.addEventListener("click", function () {
          setMood(m.key, true);
        });
        filterBar.appendChild(btn);
      });
    }

    function updateFilterState() {
      var buttons = filterBar.querySelectorAll(".filter-btn");
      Array.prototype.forEach.call(buttons, function (btn) {
        var active = btn.dataset.mood === currentMood;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    function buildItemName(p) {
      // ชื่อที่ส่งไปหน้าสั่งซื้อ เช่น "น้ำหอมฉีดตัว Fresh เล็ก 30ml"
      return p.size ? p.name + " " + p.size : p.name;
    }

    function buildCard(p) {
      var card = el("article", "product-card");
      card.setAttribute("data-mood", p.mood);

      var media = el("div", "product-card__media");
      var img = document.createElement("img");
      img.src = p.image;
      img.alt = buildItemName(p);
      img.loading = "lazy";
      img.addEventListener("error", function () {
        img.style.visibility = "hidden"; // ไม่แสดงไอคอนรูปเสีย
      });
      media.appendChild(img);
      card.appendChild(media);

      var meta = el("div", "product-card__meta");
      meta.appendChild(el("span", "mood-dot"));
      meta.appendChild(el("span", null, moodLabel(p.mood)));
      card.appendChild(meta);

      card.appendChild(el("h3", "product-card__name", p.name));

      if (p.size) {
        card.appendChild(el("p", "product-card__desc", "ขนาด " + p.size));
      } else {
        card.appendChild(el("p", "product-card__desc", "โรลออน"));
      }

      card.appendChild(el("div", "product-card__price", formatPrice(p.price)));

      var buy = el("a", "btn btn--block", "สั่งซื้อ");
      buy.href =
        "order.html?item=" +
        encodeURIComponent(buildItemName(p)) +
        "&price=" +
        encodeURIComponent(p.price);
      card.appendChild(buy);

      return card;
    }

    function render() {
      list.textContent = "";
      var shown = products.filter(function (p) {
        return currentMood === "all" || p.mood === currentMood;
      });

      if (shown.length === 0) {
        list.appendChild(el("p", "text-muted", "ยังไม่มีสินค้าในหมวดนี้"));
        return;
      }
      shown.forEach(function (p) {
        list.appendChild(buildCard(p));
      });
    }

    function setMood(mood, updateUrl) {
      var valid = MOODS.some(function (m) { return m.key === mood; });
      currentMood = valid ? mood : "all";
      updateFilterState();
      render();

      if (updateUrl && window.history && history.replaceState) {
        var url = new URL(window.location.href);
        if (currentMood === "all") url.searchParams.delete("mood");
        else url.searchParams.set("mood", currentMood);
        history.replaceState(null, "", url.toString());
      }
    }

    buildFilterBar();
    list.textContent = "";
    list.appendChild(el("p", "text-muted", "กำลังโหลดสินค้า..."));

    fetch("products.json")
      .then(function (res) {
        if (!res.ok) throw new Error("โหลด products.json ไม่สำเร็จ (" + res.status + ")");
        return res.json();
      })
      .then(function (data) {
        products = data;
        var mood = (getParam("mood") || "all").toLowerCase();
        setMood(mood, false); // กรองอัตโนมัติจาก ?mood=xxx
      })
      .catch(function (err) {
        console.error(err);
        list.textContent = "";
        list.appendChild(el("p", "text-muted", "โหลดสินค้าไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง"));
      });
  }

  /* ==========================================================================
     2) order.html — เติมฟอร์มอัตโนมัติ + ส่งคำสั่งซื้อ
     ========================================================================== */
  function initOrderPage() {
    var form = document.getElementById("orderForm");
    if (!form) return;

    var itemsInput = document.getElementById("items");
    var totalInput = document.getElementById("total");

    // เติมค่าจาก URL parameter ทันทีที่โหลดหน้า (ทั้ง items และ total)
    var item = getParam("item");
    var price = getParam("price");
    if (itemsInput && item !== null) itemsInput.value = item;
    if (totalInput && price !== null) totalInput.value = price;

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      if (!form.reportValidity()) return;

      var payload = {
        customerName: document.getElementById("customerName").value.trim(),
        contact: document.getElementById("contact").value.trim(),
        items: document.getElementById("items").value.trim(),
        total: document.getElementById("total").value.trim(),
        note: document.getElementById("note").value.trim()
      };

      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      fetch(ORDER_ENDPOINT, {
        method: "POST",
        body: JSON.stringify(payload)
      })
        .then(() => { window.location.href = "thankyou.html"; })
        .catch(error => {
          console.error(error);
          alert("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  }

  /* ==========================================================================
     3) admin.html — ตารางคำสั่งซื้อจาก Google Sheet (CSV)
     ========================================================================== */

  // Parser CSV เอง: รองรับ "..." , "" (escape เครื่องหมายคำพูด), คอมมาและขึ้นบรรทัดใหม่ในช่อง, CRLF, BOM
  function parseCSV(text) {
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;

    for (var i = 0; i < text.length; i++) {
      var c = text[i];

      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else { inQuotes = false; }
        } else {
          field += c;
        }
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === ",") {
        row.push(field);
        field = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field);
        field = "";
        rows.push(row);
        row = [];
      } else {
        field += c;
      }
    }

    // แถวสุดท้าย (กรณีไม่มีขึ้นบรรทัดใหม่ปิดท้าย)
    if (field !== "" || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    // ตัดแถวว่างทิ้ง
    return rows.filter(function (r) {
      return r.some(function (cell) { return cell.trim() !== ""; });
    });
  }

  function initAdminPage() {
    var tbody = document.querySelector("#ordersTable tbody");
    if (!tbody) return;

    var COLS = 6; // วันเวลา, ชื่อลูกค้า, เบอร์โทร/Line, รายการสินค้า, จำนวนเงินรวม, หมายเหตุ

    function showMessage(msg) {
      tbody.textContent = "";
      var tr = document.createElement("tr");
      var td = el("td", "text-muted", msg);
      td.colSpan = COLS;
      tr.appendChild(td);
      tbody.appendChild(tr);
    }

    showMessage("กำลังโหลดข้อมูล...");

    fetch(ORDERS_CSV_URL, { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("โหลดข้อมูลไม่สำเร็จ (" + res.status + ")");
        return res.text();
      })
      .then(function (text) {
        var rows = parseCSV(text);
        rows.shift(); // ตัดแถวหัวตาราง

        if (rows.length === 0) {
          showMessage("ยังไม่มีคำสั่งซื้อ");
          return;
        }

        // Sheet เพิ่มแถวใหม่ต่อท้ายเสมอ → กลับลำดับให้รายการล่าสุดขึ้นก่อน
        rows.reverse();

        tbody.textContent = "";
        rows.forEach(function (r) {
          var tr = document.createElement("tr");
          for (var i = 0; i < COLS; i++) {
            var value = r[i] !== undefined ? r[i] : "";
            if (i === 4 && value !== "" && !isNaN(Number(value))) {
              value = Number(value).toLocaleString("th-TH");
            }
            tr.appendChild(el("td", null, value)); // textContent: ป้องกัน HTML injection
          }
          tbody.appendChild(tr);
        });
      })
      .catch(function (err) {
        console.error(err);
        showMessage("โหลดข้อมูลไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง");
      });
  }

  /* ---------- Init ---------- */
  function init() {
    initProductPage();
    initOrderPage();
    initAdminPage();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
