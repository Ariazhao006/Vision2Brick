(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);

  // A blank source keeps the placeholder without issuing a media request.
  const walkthrough = 'showcase/walkthrough.mp4';

  // Reuse the report plates from the README. Rectangles are x, y, width, height
  // within the source image. The browser clips them without additional JPEGs.
  const plates = {
    chicken: [1590, 762], examples: [1590, 673], assets: [1590, 1064],
    scene: [1590, 405], campus: [1590, 724], edits: [1590, 711],
    guide: [1900, 861], preview: [1590, 609], clocktower: [1500, 750],
    architecture: [1800, 1140, 'png'], assistant: [775, 1653, 'png']
  };

  function panel(name, label, rect, background, detail = label) {
    const [w, h, ext = 'jpg'] = plates[name];
    const [x, y, width, height] = rect || [0, 0, w, h];
    return { src: 'assets/demo/' + name + '.' + ext, w, h, x, y, width, height, label, detail, background };
  }

  // These panels first appear after an interaction. Warm their cache while
  // the opening animation plays so the first switch doesn't blink.
  for (const name of ['assistant', 'examples']) {
    const img = new Image();
    img.fetchPriority = 'low';
    img.src = panel(name).src;
  }

  function crop(data, full = false) {
    const frame = document.createElement('span');
    const img = new Image();
    const { width, height } = data;
    frame.className = 'crop';
    frame.style.aspectRatio = width + '/' + height;
    if (!full) {
      frame.style.width = 'min(100%, ' + width / height * 100 + 'cqh)';
      frame.style.height = 'auto';
    }
    img.alt = full ? data.detail : '';
    img.style.width = data.w / width * 100 + '%';
    img.style.left = -data.x / width * 100 + '%';
    img.style.top = -data.y / height * 100 + '%';
    img.loading = full ? 'eager' : 'lazy';
    img.src = data.src;
    frame.append(img);
    return frame;
  }

  // One dialog serves both the workflow plates and individual results.
  const viewer = $('#viewer');
  let slides, current;
  const viewport = $('.viewport');
  const magnify = $('#magnify');
  function setMagnification(large) {
    magnify.setAttribute('aria-pressed', String(large));
    magnify.setAttribute('aria-label', large ? '还原图片' : '放大图片');
    magnify.textContent = large ? '−' : '＋';
    $('.zoom').style.width = large ? '200%' : '100%';
    viewport.scrollTo(0, 0);
  }
  magnify.onclick = () => setMagnification(magnify.getAttribute('aria-pressed') !== 'true');
  function displaySlide(index) {
    current = (index + slides.length) % slides.length;
    const data = slides[current];
    const zoom = $('.zoom');
    const ratio = data.width / data.height;
    const width = Math.min(innerWidth * .88, 1250, Math.max(data.width, 600), (innerHeight - 180) * ratio);
    viewer.style.width = Math.max(230, width + 38) + 'px';
    setMagnification(false);
    viewport.style.aspectRatio = data.width + '/' + data.height;
    zoom.style.aspectRatio = viewport.style.aspectRatio;
    $('#caption').textContent = data.detail;
    zoom.replaceChildren(crop(data, true));
    $('.pager').hidden = slides.length < 2;
    $('.pager span').textContent = (current + 1) + ' / ' + slides.length;
  }
  function openViewer(list, index = 0) {
    slides = list;
    displaySlide(index);
    viewer.showModal();
  }
  $('#close').onclick = () => viewer.close();
  $('#previous').onclick = () => displaySlide(current - 1);
  $('#next').onclick = () => displaySlide(current + 1);
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') displaySlide(current - 1);
    if (event.key === 'ArrowRight') displaySlide(current + 1);
  });
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
  });
  window.addEventListener('resize', () => { if (viewer.open) displaySlide(current); });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canPlay = () => !reduced.matches && 'IntersectionObserver' in window && !!Element.prototype.animate;

  // Reveal the final column of the two three-stage workflows in small steps.
  function brickEdge(y) {
    const heights = [2, 1, 0, 1, 3, 2, 1, 0, 2, 1, 3, 2];
    const corners = heights.map((n, i) => {
      const edge = y + n * 6;
      return (100*i/12) + '% ' + edge + '%, ' + (100*(i+1)/12) + '% ' + edge + '%';
    });
    return 'polygon(0 0, ' + corners.join(', ') + ', 100% 0)';
  }
  function gallery(target, items, all = items, offset = 0) {
    const container = typeof target === 'string' ? $(target) : target;
    items.forEach((data, i) => {
      const button = container.children[i] || document.createElement('button');
      const previous = button.querySelector('.photo');
      button.className = 'tile';
      button.setAttribute('aria-label', '放大查看' + data.detail);
      const photo = document.createElement('span');
      photo.className = 'photo';
      if (data.background) photo.style.setProperty('--back', data.background);
      photo.append(crop(data));
      const label = document.createElement('span');
      label.className = 'label';
      label.textContent = data.label;
      button.replaceChildren(photo, label);
      button.onclick = () => openViewer(all, i + offset);
      if (!previous) container.append(button);
      else if (canPlay()) {
        photo.append(previous.firstElementChild);
        const layer = photo.lastElementChild;
        const fade = layer.animate([{opacity: 1}, {opacity: 0}], {duration: 300});
        fade.onfinish = () => layer.remove();
      }
    });
  }

  // Wait for a deliberate visit, so a quick jump to a later chapter doesn't
  // use up the animation. Once started it settles on the result and stops.
  function playSteps() {
    const group = $('#steps');
    const container = $('#instructions');
    const buttons = [...group.querySelectorAll('button')];
    let currentIndex = -1;
    function select(index) {
      if (currentIndex === index) return;
      currentIndex = index;
      buttons.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === index)));
      gallery(container, [steps[index]], steps, index);
    }
    buttons.forEach((button, index) => button.onclick = () => select(index));
    const last = buttons.length - 1;
    if (!canPlay()) return select(last);
    select(0);
    let timer, visible = false, ready = false, position = 0;
    const release = new AbortController();
    const watch = { signal: release.signal };
    function stop() {
      clearTimeout(timer);
      observer.disconnect();
      release.abort();
    }
    function finish() {
      stop();
      select(last);
    }
    function advance() {
      select(++position);
      if (position === last) stop();
      else timer = setTimeout(advance, 950);
    }
    function schedule() {
      clearTimeout(timer);
      if (!visible || !ready || document.hidden || release.signal.aborted) return;
      timer = setTimeout(advance, 1100);
    }
    const observer = new IntersectionObserver(entries => {
      visible = entries.at(-1).intersectionRatio >= .42;
      if (!visible && position) finish();
      else schedule();
    }, {threshold: .42, rootMargin: '-70px 0px 0px'});
    observer.observe(container);
    const images = [...container.querySelectorAll('img')];
    images.forEach(img => { img.loading = 'eager'; });
    Promise.all(images.map(img => img.decode())).then(() => {
      ready = true;
      schedule();
    }, () => { if (!release.signal.aborted) finish(); });
    group.addEventListener('click', stop, {...watch, capture: true});
    container.addEventListener('click', stop, {...watch, capture: true});
    reduced.addEventListener('change', finish, watch);
    document.addEventListener('visibilitychange', schedule, watch);
  }

  const diagram = [panel('architecture', '系统架构')];
  $('#diagram').onclick = $('#map').onclick = () => openViewer(diagram);
  $('#tower').onclick = () => openViewer([panel('clocktower', '校园钟塔创作示意')]);
  $('#assistant').onclick = () => openViewer([panel('assistant', '阶段助手对话示例')]);

  const imageLabels = ['输入图片', '三维模型', '积木模型'];
  const images = [
    [[19,1,481,318], [549,381,476,323], [1102,381,459,323]],
    [[0,48,477,299], [560,59,471,285], [1117,59,472,285]],
    [[0,376,476,288], [560,376,471,288], [1117,376,472,288]]
  ];
  const tones = [
    ['#e8e8e8','#e8e8e8','#e8e8e8'], ['white','#969696','#e8e8e8'], ['#969696','#f5f4f4','#e7e7e7']
  ];
  // Keep each example on one line, with a single heading per stage.
  // The zoom dialog uses the same left-to-right, top-to-bottom order.
  function compare(target, rows, headers = [], labels = []) {
    const root = $(target);
    const all = rows.flat();
    if (headers.length) {
      const head = document.createElement('div');
      head.className = 'stages';
      for (const text of headers) {
        const title = document.createElement('span');
        title.textContent = text;
        head.append(title);
      }
      root.append(head);
    }
    rows.forEach((items, i) => {
      const row = document.createElement('div');
      row.className = 'example flow';
      gallery(row, items, all, i * items.length);
      if (labels[i]) {
        const name = document.createElement('span');
        name.className = 'source';
        name.textContent = labels[i];
        row.prepend(name);
      }
      root.append(row);
    });
  }
  const subjects = ['小鸡', '狐狸', '橘子'];
  compare('#pictures', images.map((row, j) => row.map((rect, i) =>
    panel(j ? 'examples' : 'chicken', imageLabels[i], rect, tones[j][i],
      subjects[j] + ' · ' + imageLabels[i]))), imageLabels);
  $('#process').onclick = () => openViewer([panel('chicken', '小鸡的六个生成阶段')]);

  const modes = ['原始文件', '处理后的网格', '积木模型'];
  const sources = ['STL 网格', '无色点云 PLY', '彩色点云 PLY'];
  compare('#files', [51, 390, 733].map((y, j) => [258, 714, 1160].map((x, i) =>
    panel('assets', modes[i], [x, y, 397, 319], '#f0eee5', sources[j] + ' · ' + modes[i]))),
    modes, sources);

  gallery('#scans', [
    panel('scene', '选中玩偶', [0,0,455,311], '#f0eee5'),
    panel('scene', '提取点云', [506,1,312,326]),
    panel('scene', '生成网格', [880,1,315,326]),
    panel('scene', '积木模型', [1256,1,332,326])
  ]);

  const landmarks = ['华南理工大学图书馆', '双创中心', '钟塔'];
  const campus = [
    [[0,61,543,289],[575,62,495,287],[1173,61,308,286]],
    [[0,445,543,241],[575,425,495,282],[1177,422,287,286]]
  ];
  // Keep the original photograph next to its result, even on narrow screens.
  const buildings = landmarks.flatMap((name, i) =>
    ['参考照片', '积木建筑'].map((mode, j) => panel('campus', mode,
      campus[j][i], j ? '#e7e7e7' : '#eef2f5', name + ' · ' + mode)));
  landmarks.forEach((name, i) => {
    const group = document.createElement('div');
    const heading = document.createElement('h3');
    heading.textContent = name;
    group.className = 'landmark';
    gallery(group, buildings.slice(i * 2, i * 2 + 2), buildings, i * 2);
    group.prepend(heading);
    $('#campus').append(group);
  });

  const edits = [
    [0, 61, '狐狸', '加一顶帽子'], [844, 61, '苹果', '加一片叶子'],
    [0, 421, '狐狸', '移除四条腿'], [844, 421, '橘子', '纵向拉伸']
  ];
  compare('#changes', edits.map(([x, y, object, prompt]) => ['原模型', prompt].map((label, i) =>
    panel('edits', label, object === '狐狸' && !i ? [x, y + 26, 337, 223] : [x + i * 407, y, 337, 275], i ? '#f2f3f4' : '#969696',
      object + ' · ' + label))));

  const steps = [[925,1],[1426,1],[925,433],[1426,433]].map(([x,y], i) =>
    panel('guide', ['第 1 步 · 脚底','第 5 步 · 双脚','第 11 步 · 身体底部','第 17 步 · 身体侧壁'][i],
          [x,y,471,328], '#303235'));
  playSteps();
  $('#parts').onclick = () => openViewer([panel('guide', '零件清单与说明书节选')]);

  gallery('#reality', [
    panel('preview', '数字模型', [2,3,417,517], '#e8e8e8'),
    panel('preview', 'AR 预览与手势控制', [445,0,698,519]),
    panel('preview', '实物拼搭', [1168,0,420,523])
  ]);

  if (walkthrough) {
    const player = document.createElement('video');
    player.controls = player.playsInline = true;
    player.preload = 'metadata';
    player.setAttribute('aria-label', '完整演示');
    player.src = walkthrough;
    $('#walkthrough').replaceChildren(player);
  }
  const cinema = $('#cinema');
  const film = cinema.querySelector('video');
  $('#surprise').onclick = () => {
    cinema.showModal();
    // Native controls remain available if a browser blocks playback.
    film.play().catch(() => film.focus());
  };
  $('#close-film').onclick = () => cinema.close();
  cinema.addEventListener('close', () => {
    film.pause();
    film.currentTime = 0;
  });

  // Reveal static workflows in reading order. After the first visit the
  // photographs remain in place, including on a backwards scroll.
  if (canPlay()) {
    const observer = new IntersectionObserver(entries => {
      for (const {target, intersectionRatio} of entries) {
        if (!intersectionRatio) continue;
        observer.unobserve(target);
        if (reduced.matches) continue;
        [...target.querySelectorAll('.tile')].forEach((tile, index) => {
          const columns = target.id === 'changes' ? 2 : 3;
          const delay = target.matches('.matrix')
            ? (index % columns) * 340 + Math.floor(index / columns) * 70
            : index * 200;
          const result = target.matches('#pictures, #files') && index % 3 === 2;
          const frames = result
            ? [{clipPath: brickEdge(-19)}, {clipPath: brickEdge(100)}]
            : [{opacity: 0, transform: 'translateY(15px)'}, {opacity: 1, transform: 'none'}];
          tile.animate(frames, {duration: result ? 700 : 510, delay, easing: 'ease-out', fill: 'backwards'});
        });
      }
    }, {threshold: [0, .01]});
    document.querySelectorAll('.matrix, #scans, #reality').forEach(el => observer.observe(el));
  }

  const menu = $('.catalog');
  document.addEventListener('click', event => {
    if (!menu.contains(event.target) || event.target.closest('a')) menu.open = false;
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  menu.addEventListener('focusout', event => {
    if (!menu.contains(event.relatedTarget)) menu.open = false;
  });

  const navigation = [...document.querySelectorAll('.jumps a')];
  const sections = navigation.map(a => $(a.hash));
  const bar = $('.bar');
  // One wheel gesture advances one chapter. Keep native scrolling inside
  // dialogs and menus, and leave zoom and horizontal gestures alone.
  const pages = [...document.querySelectorAll('.splash, .chapter')];
  function stops() {
    const end = document.documentElement.scrollHeight - innerHeight;
    const height = innerHeight - bar.offsetHeight;
    const points = [0];
    for (const page of pages) {
      const top = page.getBoundingClientRect().top + scrollY;
      const start = Math.max(0, top - bar.offsetHeight);
      if (start >= end) break;
      if (start) points.push(start);
      // Include intermediate stops only when actual content would be cut off.
      const bottom = page.lastElementChild.getBoundingClientRect().bottom + scrollY;
      const extra = Math.min(end, bottom - innerHeight + 24);
      if (extra > start + 26 && !page.matches('.splash')) {
        const count = Math.ceil((extra - start) / Math.max(100, height * .85));
        for (let i = 1; i <= count; i++) points.push(start + (extra - start) * i / count);
      }
    }
    return [...points.filter(y => y < end - 8), end];
  }

  let destination = null, inGesture = false, distance = 0, previousTime = 0, previousDelta = 0;
  function releaseScroll() { destination = null; }
  window.addEventListener('scrollend', releaseScroll);
  window.addEventListener('scroll', () => {
    if (destination !== null && Math.abs(scrollY - destination) < 1) releaseScroll();
  }, {passive: true});
  window.addEventListener('resize', releaseScroll);
  window.addEventListener('pointerdown', releaseScroll);
  window.addEventListener('keydown', releaseScroll);
  window.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented ||
        document.querySelector('dialog[open]') || event.target.closest('.catalog, video') ||
        Math.abs(event.deltaY) <= Math.abs(event.deltaX) || !event.cancelable) return;
    event.preventDefault();
    const now = performance.now();
    const delta = event.deltaY * (event.deltaMode ? 32 : 1);
    const gap = now - previousTime;
    const reversed = delta * previousDelta < 0;
    const accelerating = Math.abs(delta) > Math.max(5, Math.abs(previousDelta) * 1.6);
    previousTime = now;
    previousDelta = delta;

    // Ignore the decaying tail of a swipe, but accept a fresh impulse as
    // soon as the browser reaches the destination, even before scrollend.
    if (destination !== null && Math.abs(scrollY - destination) > 8) return;
    const origin = destination ?? scrollY;
    if (gap > 85 || reversed) distance = 0;
    else if (inGesture && !accelerating) return;
    distance += delta;
    inGesture = false;
    if (Math.abs(distance) < 6) return;
    distance = 0;
    inGesture = true;
    const points = stops();
    const top = delta > 0 ? points.find(y => y > origin + 4)
                          : points.reverse().find(y => y < origin - 4);
    if (top === undefined) return;
    menu.open = false;
    destination = top;
    window.scrollTo({top, behavior: reduced.matches ? 'instant' : 'smooth'});
  }, {passive: false});

  let active;
  function updateNav() {
    const barHeight = bar.offsetHeight;
    let index = -1;
    sections.forEach((section, i) => {
      if (section.getBoundingClientRect().top <= barHeight + innerHeight * .22) index = i;
    });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) index = sections.length - 1;
    if (index === active) return;
    active = index;
    navigation.forEach((link, i) => {
      if (index === i) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  updateNav();
  window.addEventListener('scroll', updateNav, {passive: true});
  window.addEventListener('resize', updateNav);
})();
