// ブラウザAPIとの境界。Rust から window.em.* として呼ぶ。学習ロジックはここに置かない。
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  // GitHub Pages の別プロジェクトも同じオリジンになる。
  const preview = location.pathname.startsWith("/engineer-mastery-preview/");
  const key = (k) => preview ? "em-swipe-preview:" + k : k;

  // ---- 履歴（IndexedDB）。回答1件が1レコードの追記ログ ----
  let dbp;
  const db = () =>
    (dbp ??= new Promise((ok, ng) => {
      const r = indexedDB.open(key("engineer-mastery"), 1);
      r.onupgradeneeded = () => r.result.createObjectStore("events", { keyPath: "k" });
      r.onsuccess = () => {
        r.result.onclose = () => (dbp = undefined);
        ok(r.result);
      };
      r.onerror = () => {
        dbp = undefined;
        ng(r.error);
      };
    }));
  const run = async (mode, f) => {
    const tx = (await db()).transaction("events", mode);
    const req = f(tx.objectStore("events"));
    return new Promise((ok, ng) => {
      tx.oncomplete = () => ok(req?.result);
      tx.onerror = tx.onabort = () => ng(tx.error);
    });
  };

  // ---- 音。音源ファイルを持たず、その場で合成する ----
  let ctx;
  const audio = () => {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== "running") ctx.resume().catch(() => {});
    return ctx;
  };
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
  const hz = (n) => 392 * 2 ** (n / 12);
  const tone = (at, f, len, vol, type = "triangle", to = f) => {
    const a = ctx, t = a.currentTime + at;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + len + 0.02);
  };
  const SFX = {
    press: () => tone(0, 180, 0.05, 0.12, "sine", 120),
    // 自己評価の内容で気持ちよさに差をつけない。差をつけると申告が甘くなる。
    rate: (n) => {
      const k = SCALE[n % SCALE.length];
      tone(0, hz(k - 12), 0.09, 0.16);
      tone(0.045, hz(k), 0.12, 0.1, "sine");
    },
    open: () => {
      tone(0, 150, 0.09, 0.22, "sine", 90);
      tone(0.05, hz(7), 0.16, 0.13);
      tone(0.11, hz(12), 0.26, 0.11);
    },
    link: (n) => tone(0, hz(SCALE[(n + 3) % SCALE.length] + 12), 0.22, 0.07, "sine"),
    stage: () => [0, 4, 7, 12].forEach((k, i) => tone(0.09 + i * 0.07, hz(k), 0.3, 0.11)),
    complete: () =>
      [0, 7, 12, 16, 19].forEach((k, i) => tone(i * 0.08, hz(k), 0.5, 0.1, i % 2 ? "sine" : "triangle")),
  };

  // ---- フォーカス ----
  let opener;
  document.addEventListener("focusin", (e) => {
    if (!e.target.closest(".drawer, .finale")) opener = e.target;
  });
  // マウスや指で押したボタンにフォーカスを残すと、次の Space がそのボタンを押し直してしまう
  document.addEventListener("click", (e) => {
    if (e.detail > 0 && document.activeElement?.closest("nav, .drawer, .chip, .more")) {
      document.activeElement.blur();
      opener = undefined;
    }
  });

  const options = new URLSearchParams(location.search);
  const enabled = (feature) => options.get(feature) !== "0";
  document.documentElement.classList.toggle("shield", enabled("shield"));
  // 試し見と実際の評価で同じ演出を使う。描画は評価や次のカードを待たせない。
  function celebrate(demo) {
    document.querySelector(".reward")?.remove();
    const kind = window.em.get("reward") || "circle";
    if (kind === "off" || reduced.matches) return;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "reward " + (demo ? "sample " : "") + kind);
    svg.setAttribute("viewBox", "-120 -90 240 180");
    svg.setAttribute("aria-hidden", "true");
    const colors = ["#ff7455", "#ffc53a", "#6ccfe0", "#58c798"];
    const star = "M0 -11 Q1 -1 9 0 Q1 1 0 11 Q-1 1 -9 0 Q-1 -1 0 -11";
    const draw = (d, color, delay) =>
      `<path class="draw" pathLength="1" d="${d}" stroke="${color}" style="animation-delay:${delay}ms"/>`;
    const spark = (x, y, delay) =>
      `<g transform="translate(${x} ${y})"><path class="spark" style="animation-delay:${delay}ms" d="${star}" fill="#ffc53a"/></g>`;
    let art = "";
    if (kind === "circle") {
      art = '<circle r="36" fill="white"/>';
      art += draw("M8 -27 C-32 -36 -41 22 -5 27 C35 32 38 -22 2 -29", "#ef503d", 0);
      art += draw("M0 -35 Q14 -52 22 -34 Q42 -36 40 -16 Q57 -2 40 10 Q42 32 22 30 Q15 50 -2 37 Q-17 52 -26 33 Q-47 34 -41 14 Q-59 0 -42 -13 Q-47 -34 -25 -32 Q-15 -52 0 -35", "#ef503d", 115);
      art += spark(57,-29,165) + spark(-55,26,210);
    } else if (kind === "links") {
      const points = [[-68,22],[-31,-16],[1,12],[37,-33],[68,4]];
      art = '<path d="M-68 22 L-31 -16 1 12 37 -33 68 4" stroke="white" fill="none" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>';
      art += draw("M-68 22 L-31 -16 1 12 37 -33 68 4", "#17171c", 0);
      points.forEach(([x,y],i) => {
        art += `<g transform="translate(${x} ${y})"><circle class="spark" style="animation-delay:${i*54}ms" r="10" fill="${colors[i%4]}" stroke="#17171c" stroke-width="3"/></g>`;
      });
      art += spark(50,-54,220) + spark(-55,-26,120);
    } else {
      for (let i = 0; i < 22; i++) {
        const a = i * 2.4, radius = 64 + i % 4 * 14;
        art += `<rect class="paper" width="7" height="13" rx="1" fill="${colors[i%4]}" style="--x:${Math.cos(a)*radius}px;--y:${Math.sin(a)*radius*.7}px;--spin:${i%2 ? 270 : -310}deg;animation-delay:${i%5*15}ms"/>`;
      }
      art += '<circle class="spark" r="25" fill="white" stroke="#17171c" stroke-width="3"/>';
      art += draw("M-12 0 L-3 9 13 -10", "#17171c", 65);
    }
    svg.innerHTML = art;
    const stage = demo && document.querySelector(".reward-stage");
    (stage || document.body).append(svg);
    setTimeout(() => svg.remove(), 950);
  }
  window.em = {
    enabled,
    celebrate,
    load: () => run("readonly", (s) => s.getAll()).then((r) => JSON.stringify(r.sort((a, b) => a.t - b.t))),
    put: (json) => run("readwrite", (s) => void JSON.parse(json).forEach((e) => s.put(e))),
    del: (k) => run("readwrite", (s) => s.delete(k)),
    persist: () => void navigator.storage?.persist?.().catch(() => {}),

    get: (k) => {
      try {
        return localStorage.getItem(key(k));
      } catch {
        return null;
      }
    },
    set: (k, v) => {
      try {
        localStorage.setItem(key(k), v);
      } catch {}
    },

    sfx: (name, n) => {
      try {
        audio();
        SFX[name](n);
      } catch {}
    },
    focus: (selector) =>
      requestAnimationFrame(() => document.querySelector(selector)?.focus({ preventScroll: true })),
    refocus: () => requestAnimationFrame(() => opener?.isConnected && opener.focus({ preventScroll: true })),
    buzz: (ms) => void navigator.vibrate?.(ms),
    reduced: () => reduced.matches,

    save: (name, text) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    },
    pick: () =>
      new Promise((ok, ng) => {
        const i = document.createElement("input");
        i.type = "file";
        i.accept = "application/json,.json";
        i.onchange = () => i.files[0].text().then(ok, ng);
        i.oncancel = () => ok("");
        i.click();
      }),
    ready: () => document.getElementById("boot")?.remove(),
  };

  if ("serviceWorker" in navigator && !["localhost", "127.0.0.1"].includes(location.hostname))
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
})();
