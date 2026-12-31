// The two animations and their stills share a 1920 x 1080 coordinate system.
export function renderFrame(seconds, kind = 'marketing') {
  const ink = '#112f49',
    grey = '#4a6a82',
    sea = '#027768',
    blue = '#215fb6',
    gold = '#bd541a',
    paper = '#f6f9fc';
  const X = [240, 720, 1200, 1680];
  const clamp = (v) => Math.max(0, Math.min(1, v)),
    ramp = (a, b) => clamp((seconds - a) / (b - a));
  const ease = (a, b) => {
    let p = ramp(a, b);
    return p * p * (3 - 2 * p);
  };
  const rise = (a) => ease(a, a + 0.48);
  const path = (d, c = ink, w = 4, fill = 'none', attr = '') =>
    '<path d="' +
    d +
    '" fill="' +
    fill +
    '" stroke="' +
    c +
    '" stroke-width="' +
    w +
    '" stroke-linecap="round" stroke-linejoin="round" ' +
    attr +
    '/>';
  const circle = (x, y, r, c, o = 1, b = 'none', w = 0) =>
    '<circle cx="' +
    x +
    '" cy="' +
    y +
    '" r="' +
    r +
    '" opacity="' +
    o +
    '" stroke="' +
    b +
    '" stroke-width="' +
    w +
    '" fill="' +
    c +
    '"/>';
  const rect = (x, y, w, h, r, c, st = 'none', sw = 0) =>
    '<rect x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" rx="' +
    r +
    '" fill="' +
    c +
    '" stroke="' +
    st +
    '" stroke-width="' +
    sw +
    '"/>';
  const g = (x, y, k, op, stuff) =>
    op <= 0
      ? ''
      : '<g opacity="' +
        op +
        '" transform="translate(' +
        x +
        ' ' +
        y +
        ') scale(' +
        k +
        ')">' +
        stuff +
        '</g>';
  const txt = (x, y, value, size = 32, c = ink, weight = 600, anchor = 'middle') =>
    '<text x="' +
    x +
    '" y="' +
    y +
    '" text-anchor="' +
    anchor +
    '" font-size="' +
    size +
    '" font-weight="' +
    weight +
    '" fill="' +
    c +
    '">' +
    value +
    '</text>';
  const trace = (d, c, w, v) =>
    v <= 0 ? '' : path(d, c, w, 'none', 'pathLength="1" stroke-dasharray="' + Math.min(1, v) + ' 2"');
  const point = (x, y, c) => circle(x, y, 20, c, 0.11) + circle(x, y, 10, c, 1, '#fff', 4);
  function arrow(x1, x2, y, c, t, travel = 0.86) {
    const f = ease(t, t + travel),
      p = (x2 - x1 - 6) * f;
    return g(
      x1,
      y,
      1,
      1,
      path('M0 0H' + (x2 - x1), '#d5e2eb', 3) +
        path('M' + (x2 - x1 - 13) + ' -10l13 10 -13 10', '#bccfdb', 3) +
        (f > 0 ? path('M0 0H' + p, c, 4) : '') +
        (f > 0.94 ? path('M' + (x2 - x1 - 13) + ' -10l13 10 -13 10', c, 4) : '') +
        (f > 0.002 && f < 0.998 ? point(p, 0, c) : ''),
    );
  }
  function check(x, y, k = 1) {
    return g(x, y, k, 1, circle(0, 0, 27, sea, 1, 'white', 5) + path('M-10 0l7 7 14 -15', 'white', 5));
  }
  function pageIcon(name, c, f) {
    const stroke = (d) => path(d, c, 5),
      bar = (x, y, w, h = 6) => rect(x, y, w, h, 3, c);
    if (name === 'search')
      return (
        circle(-7, -8, 39, '#fff', 1, c, 6) +
        stroke('M21 20l37 37') +
        g(-9, -7, 1, f, bar(-20, -9, 40) + bar(-20, 6, 26))
      );
    if (name === 'article' || name === 'web') {
      const content =
        name === 'article'
          ? rect(-46, -16, 41, 46, 4, '#b5e4d9') + bar(4, -15, 39) + bar(4, 1, 34) + bar(4, 17, 22)
          : txt(-19, 15, 'AET', 26, c, 720) + rect(-44, 24, 60, 8, 4, '#89c9c6');
      return (
        rect(-61, -45, 122, 92, 10, 'white', c, 5) +
        stroke('M-59 -24H59') +
        circle(-45, -35, 3.5, c) +
        circle(-33, -35, 3.5, c) +
        content +
        g(
          47 + 14 * (1 - f),
          33 + 15 * (1 - f),
          1,
          1,
          path('M-12 -19L24 -3 9 3 18 21 7 26 -2 7 -13 18Z', 'white', 3, c),
        )
      );
    }
    if (name === 'ga')
      return (
        circle(-39, 36, 16, '#eb830e') +
        rect(-15, 36 - 47 * f, 31, 16 + 47 * f, 15, '#eb830e') +
        rect(24, 36 - 98 * f, 31, 16 + 98 * f, 15, '#f7ad20')
      );
    if (name === 'ads')
      return (
        path('M-36 -14L36 -45V34L-36 11Z', c, 5, '#e0edff') +
        rect(-58, -15, 27, 28, 6, 'white', c, 5) +
        path('M-30 14L-20 48H2L-7 24', c, 5) +
        g(0, 0, 1, f, stroke('M55 -8h17M50 -30l14 -12M50 16l14 11'))
      );
    if (name === 'call')
      return g(
        0,
        0,
        4.6,
        1,
        path('M-6 -10h-3q-2 0 -1 4C-8 3-3 8 7 10q3 0 3-2V4l-6-2-2 3q-5-1-7-7l3-2Z', c, 1.25, 'white'),
      );
    if (name === 'receipt')
      return (
        rect(-58, -40, 116, 81, 11, '#fff', c, 5) +
        bar(-56, -22, 112, 13) +
        bar(-40, 12, 26) +
        g(38, 31, 0.7 + 0.45 * f, f, check(0, 0))
      );
    return (
      rect(-39, -50, 80, 103, 8, 'white', c, 5) +
      bar(-24, -28, 49) +
      bar(-24, -9, 37) +
      bar(-24, 10, 22) +
      (name === 'pre'
        ? g(34, 32, 1, 1, circle(-3, -3, 21, 'white', 1, c, 5) + stroke('M12 12 32 32'))
        : g(35, 33, 1, f, check(0, 0)))
    );
  }
  function node(x, y, label, key, c, when, k = 1, initial = 0.48) {
    const f = rise(when),
      beat = ease(when - 0.1, when + 0.24) - ease(when + 0.24, when + 0.95);
    const core =
      circle(0, 0, 112 + 8 * beat, c, 0.06) + circle(0, 0, 92, 'white', 1, c + '40', 2) + pageIcon(key, c, f);
    return g(
      x,
      y + 12 * (1 - f),
      k,
      initial + (1 - initial) * f,
      g(0, 0, 1 + 0.045 * beat, 1, core) +
        circle(0, 0, 110 + 50 * ease(when, when + 0.95), 'none', 0.48 * beat, c, 3) +
        txt(0, 166, label, 38, ink, 640),
    );
  }
  function loop(left, right, y, depth, c, label, start, duration) {
    const v = ease(start, start + duration),
      L = right - left,
      R = Math.min(81, depth * 0.64);
    const d =
      'M' +
      right +
      ' ' +
      y +
      'v' +
      (depth - R) +
      'q0 ' +
      R +
      ' -' +
      R +
      ' ' +
      R +
      'H' +
      (left + R) +
      'q-' +
      R +
      ' 0 -' +
      R +
      ' -' +
      R +
      'V' +
      y;
    let line = trace(d, c, 5, v);
    if (v > 0.97) line += path('M' + (left - 12) + ' ' + (y + 16) + 'l12 -16 12 16', c, 5);
    const travel = seconds - start;
    let pulses = '';
    for (let i = 0; i < 3; i++) {
      const p = (travel - i * 0.42) / duration;
      if (p <= 0 || p >= 1) continue;
      const u = p * p * (3 - 2 * p),
        r = u * (L + 2 * depth - 0.75 * R),
        l = depth - R,
        corner = R * 1.625;
      let x = right,
        b = 0;
      if (r < l) b = r;
      else if (r < l + corner) {
        const a = (r - l) / corner;
        b = l + (2 * a - a * a) * R;
        x = right - a * a * R;
      } else if (r < l + corner + L - 2 * R) {
        b = depth;
        x = right - R - (r - l - corner);
      } else if (r < l + 2 * corner + L - 2 * R) {
        const a = (r - l - corner - L + 2 * R) / corner;
        x = left + R * (1 - a) ** 2;
        b = depth - R * a * a;
      } else {
        x = left;
        b = L + 2 * depth - 0.75 * R - r;
      }
      pulses += point(x, b + y, c);
    }
    return (
      line +
      pulses +
      g((left + right) / 2, y + depth - 31, 1, rise(start + 0.52), txt(0, 0, label, 32, c, 650))
    );
  }
  function prediction() {
    const positions = [
      [-65, -46],
      [-65, 0],
      [-65, 46],
      [0, -34],
      [0, 34],
      [65, 0],
    ];
    let a = '';
    for (const [i, j] of [
      [0, 3],
      [0, 4],
      [1, 3],
      [1, 4],
      [2, 3],
      [2, 4],
      [3, 5],
      [4, 5],
    ]) {
      const [x, y] = positions[i],
        [u, v] = positions[j];
      const step = ease(20 + i * 0.16, 20.8 + i * 0.16);
      a +=
        path('M' + x + ' ' + y + 'L' + u + ' ' + v, '#abc6e4', 3) +
        trace('M' + x + ' ' + y + 'L' + u + ' ' + v, blue, 4, step);
      if (step > 0 && step < 1) a += circle(x + (u - x) * step, y + (v - y) * step, 5, blue);
    }
    positions.forEach(([x, y], i) => {
      const f = rise(19.9 + i * 0.24);
      a += circle(x, y, i === 5 ? 16 : 11, 'white', 1, blue, 3) + circle(x, y, i === 5 ? 10 : 6, blue, f);
    });
    return a;
  }
  function smartBids() {
    let a = '';
    [-36, 0, 36].forEach((y, i) => {
      const p = ease(21.66 + i * 0.16, 22.7 + i * 0.16),
        x = [-35, 15, -18][i] + [67, -47, 66][i] * p;
      a +=
        path('M-62 ' + y + 'H62', '#c6d9ef', 7) +
        path('M-62 ' + y + 'H' + x, blue, 7) +
        circle(x, y, 13, blue, 1, 'white', 4);
    });
    return a;
  }
  function people() {
    let a = '';
    for (let j = 0; j < 15; j++) {
      const x = 67 * ((j % 5) - 2),
        y = 63 * (Math.floor(j / 5) - 1);
      const target = [7, 3, 10].indexOf(j),
        f = target === -1 ? 0 : rise(23.6 + target * 0.47);
      const color = f > 0.2 ? sea : '#a8bccd';
      const person = circle(0, -10, 10, color) + path('M-18 17v-5q0-12 18-12t18 12v5Z', color, 0, color);
      a += g(
        x,
        y,
        1 + 0.09 * f,
        1,
        circle(0, 0, 28, '#c9efe5', f) + circle(0, 0, 27, 'none', f, sea, 2) + person,
      );
    }
    return a;
  }
  if (kind !== 'marketing') {
    const dim = '#56748f',
      slate = '#607c94';
    // A single image role would hide the overview's chapter links from assistive technology.
    const role = kind === 'flow' ? 'group' : 'img';
    const out = (label, art) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080" role="${role}" aria-label="` +
      label +
      '">' +
      rect(0, 0, 1920, 1080, 0, paper) +
      art +
      '</svg>';
    const head = (topic, tag, title, accent = blue) =>
      txt(72, 67, 'AET 2026 更新日志  /  ' + topic, 24, grey, 620, 'start') +
      txt(1848, 67, tag, 24, accent, 660, 'end') +
      txt(70, 157, title, 54, ink, 680, 'start');
    function icon(name, c) {
      const d = (s) => path(s, c, 5);
      switch (name) {
        case 'inbox':
          return (
            rect(-57, -40, 114, 81, 9, 'white', c, 5) +
            d('M-52 -34L-6 4Q0 10 6 4L52 -34M-53 36L-17 -4M53 36L17 -4')
          );
        case 'history':
          return d('M-44 -20A48 48 0 1 1 -46 16M-48 -49v31h31M0 -26V2L23 16');
        case 'status':
          return (
            rect(-48, -51, 80, 103, 8, 'white', c, 5) +
            d('M-32 -28H15M-32 -9H-2M-32 10H-19') +
            circle(22, 20, 27, 'white', 1, c, 5) +
            d('M42 40l18 18M11 20l7 7 15-16')
          );
        case 'person':
          return circle(0, -23, 25, '#fff', 1, c, 5) + d('M-47 50v-7q0-28 47-28t47 28v7z');
        case 'office':
          return (
            rect(-57, -43, 114, 80, 9, 'white', c, 5) +
            d('M-55 -21H55M-21 54H21M0 38V53') +
            circle(-29, -2, 8, c) +
            d('M-42 20q1-11 13-11t13 11M-1 -1h37M-1 15h24')
          );
        default:
          return pageIcon(name, c, 1);
      }
    }
    function medallion(key, c, beat = 0) {
      return (
        circle(0, 0, 115 + 6 * beat, c, 0.065) + circle(0, 0, 94, 'white', 1, c + '40', 2) + icon(key, c)
      );
    }
    function browserAndServer(type, c, seq = 1) {
      let details =
        type === 'web'
          ? txt(-48, 0, 'AET', 42, c, 750) +
            rect(-96, 22, 98, 8, 4, c) +
            rect(-96, 44, 70, 8, 4, c) +
            path('M-12 68 10 15 32 46 61-6 106 68Z', c, 2, c, 'opacity=".15"')
          : rect(-94, -32, 85, 12, 5, c) +
            rect(-94, -4, 156, 10, 5, c, 'none', 0) +
            rect(-94, 21, 122, 10, 5, c) +
            rect(-94, 49, 80, 20, 10, c);
      let device =
        rect(-138, -106, 276, 212, 17, 'white', c, 6) +
        path('M-135 -64H135', c, 4) +
        [-112, -96, -80].map((x) => circle(x, -85, 4, c)).join('') +
        details;
      let server = '';
      for (let j = 0; j < 3; j++) {
        const y = j * 48;
        server +=
          rect(0, y, 111, 39, 8, 'white', c, 4) +
          circle(19, y + 20, 5, j === 2 ? sea : c, 0.48 + 0.52 * seq) +
          path('M53 ' + (y + 20) + 'h36', c, 4);
      }
      return g(-25, -13, 1, 1, device) + g(72, -7, 1, 1, rect(-6, -6, 123, 145, 11, paper) + server);
    }
    const phase = (v) => ease(v, v + 0.55);
    const word = (x, y, label, c = ink, sz = 37) => txt(x, y, label, sz, c, 650);
    function route(x1, x2, y, c, t, dashed = false) {
      const len = x2 - x1,
        p = ease(t, t + 0.74);
      const stroke = dashed ? 'stroke-dasharray="12 13"' : '';
      const base =
        path('M0 0H' + len, c, 4, 'none', stroke) + path('M' + (len - 14) + ' -11l14 11 -14 11', c, 4);
      return g(x1, y, 1, 0.16 + 0.84 * rise(t), base + (p > 0 && p < 1 ? point(len * p, 0, c) : ''));
    }
    if (kind === 'summary') {
      let a = head('系统整合', '改版前后', '从两个网站到一套系统');
      const old = (x, y, key, label, domain) =>
        g(
          x,
          y,
          1,
          1,
          g(-141, 0, 0.69, 1, browserAndServer(key, dim)) +
            txt(54, -5, label, 37, ink, 650, 'start') +
            txt(54, 42, domain, 23, dim, 500, 'start'),
        );
      a +=
        word(415, 294, '过去', dim, 29) +
        old(337, 451, 'web', '公司官网', 'americantranslationservice.com') +
        old(337, 776, 'form', '独立申请站', 'app.americantranslationservice.com');
      a +=
        path('M196 565V651M185 639l11 12 11-12', gold, 4, 'none', 'stroke-dasharray="9 10"') +
        txt(228, 619, '跨站跳转', 26, gold, 640, 'start');
      a += route(817, 1047, 610, blue, -2) + word(1430, 294, '现在', sea, 29);
      const leaves = [
        [-258, -118, 'form', '在线申请'],
        [258, -118, 'receipt', '在线付款'],
        [-258, 128, 'inbox', '邮件通知'],
        [258, 128, 'office', '办公室 CRM'],
      ];
      for (const [x, y] of leaves) a += path('M1430 610l' + x + ' ' + y, '#a7d8cf', 4);
      for (const [x, y, key, label] of leaves)
        a += g(1430 + x, 610 + y, 1, 1, g(0, 0, 0.73, 1, medallion(key, sea)) + word(0, 128, label, ink, 32));
      a += g(
        1430,
        610,
        1,
        1,
        circle(0, 0, 116, '#dff2ef') + circle(0, 0, 99, sea) + word(0, 12, 'AET 官网', 'white', 34),
      );
      return out('两个网站整合为一套系统', a);
    }
    if (kind === 'flow') {
      let a = head('申请流程', '新旧对比', '提交申请，还要换网站吗？');
      const items = [
        ['web', '了解服务', '1'],
        ['form', '提交申请', '4'],
        ['inbox', '确认邮件', '6'],
        ['status', '查询进度', '7'],
        ['office', '办公室 CRM', '8'],
      ];
      for (let k = 0; k < 2; k++) {
        const c = k ? sea : slate,
          y = k ? 737 : 370,
          start = k ? 1.85 : 0;
        a += txt(73, y + 8, k ? '改版后' : '改版前', 34, c, 640, 'start');
        const X = [365, 760, 1090, 1410, 1735];
        for (let i = 0; i < 5; i++) {
          const [key, label, num] = items[i],
            x = X[i],
            p = phase(start + 0.42 * i);
          if (i < 3)
            a +=
              '<g class="station" style="--at:' +
              (k * 0.93 + 0.08 + i * 0.124) +
              's">' +
              route(
                x + 98,
                X[i + 1] - 98,
                y,
                i === 0 && !k ? gold : c,
                start + 0.42 * i + 0.14,
                i === 0 && !k,
              ) +
              '</g>';
          if (i === 0) a += txt(562, y - 32, k ? '留在官网' : '跳到申请站', 26, k ? sea : gold, 620);
          const contents =
            g(0, 0, 0.73 + 0.03 * (1 - p), 1, medallion(key, c)) + word(0, 135, label, k ? ink : grey, 32);
          const target = k
            ? '<a href="#' +
              num +
              '" aria-label="查看' +
              label +
              '对比"><rect x="-125" y="-96" width="250" height="261" rx="20" fill="transparent"/>' +
              contents +
              '</a>'
            : contents;
          a +=
            '<g class="station" style="--at:' +
            (k * 0.93 + i * 0.124) +
            's">' +
            g(x, y + (1 - p) * 9, 1, 0.37 + 0.63 * p, target) +
            '</g>';
        }
        a += path('M1572 ' + (y - 89) + 'v228', '#d3e0eb', 2);
      }
      return out('从跨站申请到官网直接办理', a);
    }
    const t = seconds,
      beat = (t) => Math.sin(t * Math.PI) ** 2;
    const blend = ease(6.8, 9.4),
      old = 1 - ease(8.55, 9.6),
      middle = ease(8.56, 9.6) * (1 - ease(13.5, 14.55)),
      final = ease(14.12, 15.1);
    let a = txt(72, 67, 'AET 2026 更新日志  /  系统整合', 24, grey, 620, 'start');
    const titles = ['两个网站，两台服务器', '把申请、付款和邮件接回官网', '同一笔申请，客户和同事都能跟进'];
    const stage = t < 7 ? 0 : t < 14.25 ? 1 : 2;
    const headFade = [1 - ease(6.48, 7.05), ease(6.85, 7.38) * (1 - ease(13.7, 14.25)), ease(14.05, 14.65)];
    for (let i = 0; i < 3; i++) {
      const f = headFade[i];
      a += g(
        0,
        16 * (1 - f),
        1,
        f,
        txt(70, 157, titles[i], 54, ink, 680, 'start') +
          txt(1848, 67, ['过去', '整合', '现在'][i], 24, [grey, blue, sea][i], 650, 'end'),
      );
    }
    if (old > 0) {
      let bridge =
        path('M689 470H1230M1215 457l15 13 -15 13', gold, 4, 'none', 'stroke-dasharray="12 14"') +
        word(960, 426, '跨站跳转', gold, 32);
      for (let n = 0; n < 3; n++) {
        const u = ease(1.15 + n * 1.62, 2.53 + n * 1.62);
        if (u > 0 && u < 1) bridge += point(689 + 541 * u, 470, gold);
      }
      a += g(0, 0, 1, ease(0.68, 1.38) * (1 - ease(6, 6.7)), bridge);
      for (let j = 0; j < 2; j++) {
        const x = 960 + (j ? 521 : -521) * (1 - blend);
        const c = j ? blue : dim;
        const label = j ? '独立申请站' : '公司官网';
        let art =
          circle(0, 0, 207, c, 0.05) +
          g(-10, -7, 1, 1, browserAndServer(j ? 'form' : 'web', c, beat(t + j * 0.42))) +
          g(
            0,
            0,
            1,
            1 - ease(6.48, 7.35),
            word(0, 280, label, ink, 42) +
              txt(0, 338, (j ? 'app.' : '') + 'americantranslationservice.com', 26, c, 530),
          );
        a += g(
          x,
          470 - 104 * blend + 23 * (1 - rise(0.17 + j * 0.25)),
          1 - 0.5 * blend,
          old * (0.55 + 0.45 * rise(0.17 + j * 0.25)),
          art,
        );
      }
    }
    if (t > 8.5) {
      const on = ease(8.53, 9.25),
        Y = 366 + 118 * ease(13.8, 15.22),
        k = 1 + 0.2 * ease(13.85, 15.7);
      const tasks = [
        ['form', '提交申请'],
        ['receipt', '在线付款'],
        ['inbox', '邮件通知'],
        ['history', '查询旧申请'],
      ];
      if (middle > 0) {
        for (let j = 0; j < 4; j++) {
          const x = 278 + j * 455,
            when = 8.9 + j * 0.91,
            f = rise(when),
            u = ease(when + 0.15, when + 1.25);
          const road = 'M' + x + ' 643C' + x + ' 516 960 594 960 449';
          const a1 = 1 - u,
            px = x * (a1 ** 3 + 3 * a1 * a1 * u) + 960 * (3 * a1 * u * u + u ** 3),
            py = 643 * a1 ** 3 + 3 * 516 * a1 * a1 * u + 3 * 594 * a1 * u * u + 449 * u ** 3;
          a += g(
            0,
            0,
            1,
            middle * (0.2 + 0.8 * f),
            path(road, '#c2d7ec', 3) + trace(road, blue, 4, u) + (u > 0 && u < 1 ? point(px, py, blue) : ''),
          );
          a += g(
            x,
            730 + (1 - f) * 18,
            1,
            middle * (0.25 + 0.75 * f),
            g(0, 0, 0.8, 1, medallion(tasks[j][0], blue)) + word(0, 146, tasks[j][1], ink, 35),
          );
        }
      }
      const halo = on * (1 - ease(9.18, 9.8));
      a += g(
        960,
        Y,
        k,
        on,
        circle(0, 0, 147 + 45 * on, 'none', halo, sea, 3) +
          circle(0, 0, 147, '#e1f2ee') +
          circle(0, 0, 119, 'white', 1, '#acdcd4', 3) +
          g(0, 0, 1.34, 1, icon('web', sea)),
      );
      if (final > 0) {
        a += g(
          0,
          0,
          1,
          final,
          word(960, 731, 'AET 官网', ink, 42) + txt(960, 790, 'americantranslationservice.com', 26, dim, 530),
        );
        for (let j = 0; j < 2; j++) {
          const x = j ? 1576 : 344,
            when = j ? 15.12 : 16.35;
          const u = ease(when, when + 0.55);
          a += g(
            x,
            484 + 16 * (1 - u),
            1,
            final * (0.22 + 0.78 * u),
            g(0, 0, 1.12, 1, medallion(j ? 'office' : 'status', j ? blue : sea)) +
              word(0, 245, j ? '办公室更新进度' : '客户查进度', ink, 39),
          );
        }
        for (let j = 0; j < 2; j++) {
          const sx = j ? 773 : 1428,
            ex = j ? 492 : 1147,
            when = j ? 16.95 : 15.6;
          const u = ease(when, when + 1.09);
          a += g(
            0,
            0,
            1,
            final * (0.18 + 0.82 * u),
            path('M' + sx + ' 484H' + ex + 'm14 -12 -14 12 14 12', j ? sea : blue, 5),
          );
          for (let n = 0; n < 2; n++) {
            const p = ease(when + n * 3.04, when + 1.13 + n * 3.04);
            if (p > 0 && p < 1) a += point(sx + (ex - sx) * p, 484, j ? sea : blue);
          }
        }
      }
    }
    return out(titles[stage], a);
  }
  const stamp = seconds < 6 ? 'SEO' : seconds < 10.5 ? 'GA4' : seconds < 18 ? 'GOOGLE ADS' : '智能出价示意';
  const titles = [
    '哪些文章带来了申请？',
    '官网记录四类转化信号',
    '付款信号如何回到 Google Ads？',
    '如果以付款为目标，Google 如何出价？',
  ];
  const times = [0, 6, 10.5, 18, 27],
    idx = times.findIndex((t) => t > seconds);
  let a =
    rect(0, 0, 1920, 1080, 0, paper) +
    txt(72, 67, 'AET 2026 更新日志     /     营销转化', 24, grey, 620, 'start') +
    txt(1848, 67, stamp, 24, seconds < 6 ? sea : blue, 660, 'end');
  for (let i = 0; i < 4; i++) {
    const f =
      (i ? ease(times[i] - 0.16, times[i] + 0.28) : 1) *
      (i === 3 ? 1 : 1 - ease(times[i + 1] - 0.36, times[i + 1]));
    a += g(0, (1 - f) * 14, 1, f, txt(70, 157, titles[i], 54, ink, 680, 'start'));
  }
  if (seconds < 6) {
    let row = '';
    const names = ['自然搜索', '官网文章', '提交申请', 'GA4 分析'],
      keys = ['search', 'article', 'form', 'ga'];
    for (let i = 0; i < 4; i++) {
      row += node(X[i], 444, names[i], keys[i], sea, 0.03 + i * 0.79);
      if (i < 3) row += arrow(X[i] + 130, X[i + 1] - 130, 444, sea, i * 0.79 + 0.1, 0.73);
    }
    row += loop(720, 1680, 650, 136, sea, '根据申请转化率改进文章', 2.78, 1.45);
    a += g(0, 0, 1, 1 - ease(5.69, 6.09), row);
  }
  if (seconds >= 6 && seconds < 10.5) {
    let row = '';
    ['点击电话', '提交预评估', '提交正式评估', '付款成功'].forEach((n, i) => {
      row += node(
        X[i],
        477,
        n,
        ['call', 'pre', 'form', 'receipt'][i],
        i === 3 ? sea : blue,
        6.04 + i * 0.52,
        1,
        0.29,
      );
    });
    a += g(0, 0, 1, (0.45 + 0.55 * rise(6)) * (1 - ease(10.17, 10.59)), row);
  }
  if (seconds >= 10.5) {
    const m = ease(17.8, 19.45),
      Y = 419 - 98 * m,
      k = 1 - 0.19 * m;
    const labels = ['Google Ads', 'AET 官网', '付款成功', 'GA4'];
    let row = '';
    for (let i = 0; i < 4; i++) {
      const start = 10.55 + i * 0.97;
      const flash = i === 0 ? ease(15.8, 16.28) - ease(16.48, 17.38) : 0;
      row += node(
        X[i],
        Y,
        labels[i],
        ['ads', 'web', 'receipt', 'ga'][i],
        [blue, blue, sea, gold][i],
        start,
        k + 0.08 * flash,
      );
      if (i < 3)
        row += arrow(X[i] + 134 * k, X[i + 1] - 134 * k, Y, i === 2 ? gold : blue, start + 0.16, 0.83);
      if (flash > 0) row += circle(240, Y, 118 + 32 * flash, 'none', flash * 0.75, gold, 4);
    }
    row += loop(240, 1680, Y + 205 * k, 145 - 58 * m, gold, '回传广告带来的付款信号', 13.97, 2.23);
    a += g(0, 0, 1, ease(10.41, 10.78), row);
    if (m > 0) {
      let lower = trace('M139 321H126Q80 321 80 367V707Q80 767 140 767H504', blue, 4, ease(19.17, 20.03));
      lower += g(285, 731, 1, rise(19.49), txt(0, 0, '从付款信号中学习', 30, blue));
      const learning = ease(19.18, 20.04);
      if (learning > 0 && learning < 1) {
        const d = learning * 889;
        if (d < 13) lower += point(139 - d, 321, blue);
        else if (d < 88) {
          const p = (d - 13) / 75;
          lower += point(80 + 46 * (1 - p) ** 2, 321 + 46 * p * p, blue);
        } else if (d < 428) lower += point(80, 367 + d - 88, blue);
        else if (d < 525) {
          const p = (d - 428) / 97;
          lower += point(80 + 60 * p * p, 767 - 60 * (1 - p) ** 2, blue);
        } else lower += point(140 + d - 525, 767, blue);
      }
      lower += g(504, 767, 1, rise(19.85), path('M-14 -11L0 0 -14 11', blue, 4));
      const bottom = (x, t, art, label) => g(x, 767, 1, rise(t), art + txt(0, 131, label, 34, ink, 635));
      lower +=
        bottom(625, 19.81, prediction(), '预测付款概率') +
        g(0, 0, 1, rise(20.45), arrow(736, 960, 767, blue, 20.84, 0.84));
      lower +=
        bottom(1082, 21.48, smartBids(), '自动调整出价') +
        g(0, 0, 1, rise(22.23), arrow(1202, 1394, 767, sea, 22.55, 0.94));
      lower += bottom(1592, 23.1, g(0, -6, 0.88, 1, people()), '优先触达更可能付款的客户');
      a += lower;
    }
  }
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080" role="img" aria-label="' +
    titles[idx < 0 ? 3 : idx - 1] +
    '">' +
    a +
    '</svg>'
  );
}
