/* ==========================================================================
   DEPARTMENT OF JUSTICE — script.js
   Bu dosya window.storage (Claude Artifacts bulut deposu) mevcutsa onu kullanır.
   Kendi sunucunuzda / GitHub Pages gibi bir yerde tek başına açtığınızda
   window.storage bulunmaz; bu durumda otomatik olarak tarayıcı localStorage'a
   düşer (SADECE bu cihazda saklanır, ziyaretçiler arasında paylaşılmaz).
   Gerçek, ziyaretçiler arası paylaşılan kalıcı veri için (herkesin admin'in
   eklediği personeli/galeriyi görmesi gibi) bir backend (Firebase, Supabase,
   kendi API'niz vb.) bağlamanız gerekir.
   ========================================================================== */
(function(){
  "use strict";
  document.getElementById('doj-year').textContent = new Date().getFullYear();

  /* ============ STORAGE LAYER (cloud + localStorage fallback) ============ */
  const hasCloudStorage = (typeof window.storage !== 'undefined') && window.storage && typeof window.storage.get === 'function';

  function lsKey(key, shared){ return 'doj_' + (shared ? 'shared_' : 'local_') + key; }

  async function sGet(key, shared){
    if(hasCloudStorage){
      try{ const r = await window.storage.get(key, !!shared); return r ? r.value : null; }
      catch(e){ return null; }
    }
    try{ return window.localStorage.getItem(lsKey(key, shared)); }catch(e){ return null; }
  }
  async function sGetJSON(key, shared, fallback){
    const v = await sGet(key, shared);
    if(v == null) return fallback;
    try{ return JSON.parse(v); }catch(e){ return fallback; }
  }
  async function sSet(key, value, shared){
    if(hasCloudStorage){
      try{ return await window.storage.set(key, value, !!shared); }catch(e){ console.error('storage set failed', e); return null; }
    }
    try{ window.localStorage.setItem(lsKey(key, shared), value); return {key, value, shared}; }catch(e){ return null; }
  }
  async function sSetJSON(key, obj, shared){ return sSet(key, JSON.stringify(obj), shared); }
  async function sDelete(key, shared){
    if(hasCloudStorage){
      try{ return await window.storage.delete(key, !!shared); }catch(e){ return null; }
    }
    try{ window.localStorage.removeItem(lsKey(key, shared)); return {key, deleted:true, shared}; }catch(e){ return null; }
  }
  async function sListKeys(prefix, shared){
    if(hasCloudStorage){
      try{
        const r = await window.storage.list(prefix, !!shared);
        if(!r || !r.keys) return [];
        return r.keys.map(k => (typeof k === 'string' ? k : (k && k.key) ? k.key : String(k)));
      }catch(e){ return []; }
    }
    try{
      const out = [];
      const full = lsKey(prefix, shared);
      for(let i=0;i<window.localStorage.length;i++){
        const k = window.localStorage.key(i);
        if(k && k.indexOf(full) === 0){
          out.push(k.slice((shared ? 'doj_shared_' : 'doj_local_').length));
        }
      }
      return out;
    }catch(e){ return []; }
  }

  function showStorageBanner(){
    if(hasCloudStorage) return;
    const banner = document.getElementById('doj-storage-banner');
    if(!banner) return;
    banner.style.display = 'block';
    banner.innerHTML = `⚠ Bulut deposu bulunamadı — veriler yalnızca bu tarayıcıda (localStorage) saklanıyor, diğer ziyaretçilerle paylaşılmıyor. Canlı yayın için bir backend bağlanmalı.
      <button id="doj-banner-close" type="button">kapat</button>`;
    document.getElementById('doj-banner-close').addEventListener('click', () => banner.style.display = 'none');
  }
  showStorageBanner();

  function uid(){
    if(window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + Math.random().toString(36).slice(2,9);
  }
  function refNo(prefix, idPart){
    return 'DOJ-' + new Date().getFullYear() + '-' + (idPart || uid()).slice(0,6).toUpperCase();
  }
  function escapeHtml(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function fmtDate(iso){
    try{ return new Date(iso).toLocaleString('tr-TR', {day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}); }
    catch(e){ return iso; }
  }

  function fileToCompressedDataURL(file, maxDim, quality, forcePng){
    return new Promise((resolve, reject) => {
      if(!file) return reject(new Error('Dosya yok'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Dosya okunamadı'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Görsel yüklenemedi'));
        img.onload = () => {
          let w = img.width, h = img.height;
          const md = maxDim || 900;
          if(w > md || h > md){
            if(w > h){ h = Math.round(h * md / w); w = md; }
            else{ w = Math.round(w * md / h); h = md; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const type = forcePng ? 'image/png' : 'image/jpeg';
          resolve(canvas.toDataURL(type, quality || 0.8));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ============ LEGAL MODAL (footer "Kaynaklar" links) ============ */
  const LEGAL_TEXT = {
    terms: {
      title: 'Hizmet Şartları',
      body: 'Bu platform, Department of Justice rol yapma ekibinin iç işleyişini desteklemek amacıyla oluşturulmuştur. Siteyi kullanan her ziyaretçi, formlar aracılığıyla ilettiği bilgilerin doğru olduğunu kabul eder. Departman yönetimi, kural ihlali tespit edilen başvuruları reddetme hakkını saklı tutar.'
    },
    privacy: {
      title: 'Gizlilik Politikası',
      body: 'Formlar aracılığıyla paylaşılan bilgiler (ad, iletişim bilgisi, yüklenen belgeler) yalnızca ilgili başvurunun değerlendirilmesi amacıyla departman yetkilileri tarafından görüntülenir. Bilgileriniz üçüncü taraflarla paylaşılmaz ve yalnızca rol yapma süreçleri kapsamında kullanılır.'
    },
    rules: {
      title: 'Topluluk Kuralları',
      body: 'Tüm üyelerden saygılı iletişim, gerçekçi rol yapma ve topluluk yönetmeliğine uyum beklenir. Sahte başvuru, taciz veya kötüye kullanım tespit edilen hesaplar hakkında departman içi disiplin süreci başlatılır.'
    }
  };
  function openLegalModal(key){
    const item = LEGAL_TEXT[key];
    if(!item) return;
    const root = document.getElementById('doj-root');
    const overlay = document.createElement('div');
    overlay.className = 'doj-modal-overlay';
    overlay.innerHTML = `<div class="doj-modal-box">
        <button class="doj-modal-close" type="button" aria-label="Kapat">×</button>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.body)}</p>
      </div>`;
    overlay.addEventListener('click', (e) => { if(e.target === overlay) overlay.remove(); });
    overlay.querySelector('.doj-modal-close').addEventListener('click', () => overlay.remove());
    root.appendChild(overlay);
  }
  window.dojOpenLegal = openLegalModal;

  /* ============ ROUTER ============ */
  const routes = ['hakkimizda','hq','personel','galeri','form-basvuru','form-ovgu','form-sikayet','form-destek','form-ruhsat','admin'];
  function currentRoute(){
    const h = (location.hash || '#hakkimizda').replace('#','');
    return routes.includes(h) ? h : 'hakkimizda';
  }
  const appEl = document.getElementById('doj-app');
  const navEl = document.getElementById('doj-nav');

  const NAV_ITEMS = [
    {id:'hakkimizda', label:'Hakkımızda'},
    {id:'hq', label:'DOJ HQ'},
    {id:'personel', label:'Personeller'},
    {id:'galeri', label:'Galeri'},
    {id:'formlar', label:'Formlar', drop:[
      {id:'form-basvuru', label:'Başvuru Formu'},
      {id:'form-ovgu', label:'Övgü Formu'},
      {id:'form-sikayet', label:'Şikayet Formu'},
      {id:'form-destek', label:'Destek Talebi'},
      {id:'form-ruhsat', label:'Ruhsat Talebi'},
    ]}
  ];

  function renderNav(){
    const route = currentRoute();
    let html = '';
    NAV_ITEMS.forEach(item => {
      if(item.drop){
        html += `<div class="doj-drop" id="doj-drop-formlar">
          <button type="button">${item.label} ▾</button>
          <div class="doj-drop-menu">
            ${item.drop.map(d => `<a href="#${d.id}" class="${d.id===route?'active':''}">${d.label}</a>`).join('')}
          </div>
        </div>`;
      } else {
        html += `<a href="#${item.id}" class="${item.id===route?'active':''}">${item.label}</a>`;
      }
    });
    html += `<a href="#admin" class="doj-admin-link ${route==='admin'?'active':''}">ADMİN GİRİŞİ</a>`;
    navEl.innerHTML = html;

    const drop = document.getElementById('doj-drop-formlar');
    if(drop){
      const btn = drop.querySelector('button');
      btn.addEventListener('click', (e) => { e.stopPropagation(); drop.classList.toggle('open'); });
      document.addEventListener('click', () => drop.classList.remove('open'));
    }
  }

  window.addEventListener('hashchange', route_);
  function route_(){
    renderNav();
    const route = currentRoute();
    appEl.innerHTML = '<div class="doj-loading">YÜKLENİYOR…</div>';
    const renderers = {
      'hakkimizda': renderHakkimizda,
      'hq': renderHQ,
      'personel': renderPersonel,
      'galeri': renderGaleri,
      'form-basvuru': () => renderForm('basvuru'),
      'form-ovgu': () => renderForm('ovgu'),
      'form-sikayet': () => renderForm('sikayet'),
      'form-destek': () => renderForm('destek'),
      'form-ruhsat': () => renderForm('ruhsat'),
      'admin': renderAdmin,
    };
    (renderers[route] || renderHakkimizda)();
  }

  /* ============ HAKKIMIZDA ============ */
  const DEFAULT_ABOUT = {
    mission: "Eyalet Department of Justice; kanunların taviz vermeden uygulanmasından, kamu düzeninin sağlanmasından ve vatandaşların hukuki güvenliğinin korunmasından sorumlu resmî kurumdur. Departmanımız; savcılık, kolluk koordinasyonu, ruhsat ve izin işlemleri ile toplum yararına yürütülen tüm adli süreçleri tek çatı altında yürütür. Görevimiz yalnızca suçu cezalandırmak değil, adaletin şeffaf, hesap verebilir ve erişilebilir olmasını sağlamaktır.",
    phone: '+90 (500) 000 00 00',
    discord: 'discord.gg/doj-eyalet'
  };
  const DEFAULT_UNITS = [
    {title:'Savcılık Birimi', desc:'Dava süreçlerinin yürütülmesi, iddianame hazırlığı ve mahkeme koordinasyonundan sorumludur.'},
    {title:'Ruhsat ve İzin Birimi', desc:'Silah ruhsatı, özel izin ve lisans başvurularının değerlendirilmesini yürütür.'},
    {title:'Halkla İlişkiler ve Basın', desc:'DOJ HQ üzerinden kamuoyu duyuruları ve basın açıklamaları hazırlar.'},
    {title:'İç Denetim Birimi', desc:'Personel şikayet ve övgü süreçlerini tarafsız biçimde inceler.'},
    {title:'Destek ve Vatandaş İlişkileri', desc:'Destek taleplerini karşılar, vatandaşları ilgili birimlere yönlendirir.'},
    {title:'Komuta Kademesi', desc:'Departmanın genel işleyişinden ve stratejik kararlardan sorumlu üst yönetim.'},
  ];

  async function ensureDefaultUnits(){
    const keys = await sListKeys('unit:', true);
    if(keys.length > 0) return;
    for(const u of DEFAULT_UNITS){
      await sSetJSON(`unit:${uid()}`, u, true);
    }
  }

  async function getUnits(){
    await ensureDefaultUnits();
    const keys = await sListKeys('unit:', true);
    const units = (await Promise.all(keys.map(k => sGetJSON(k, true, null)))).filter(Boolean);
    return units;
  }

  async function renderHakkimizda(){
    const data = await sGetJSON('about:content', true, DEFAULT_ABOUT);
    const units = await getUnits();
    appEl.innerHTML = `
      <div class="doj-eyebrow">Kurumsal</div>
      <h1 class="doj-h1">Hakkımızda</h1>
      <p class="doj-lede">${escapeHtml(data.mission)}</p>
      <div class="doj-divider"></div>
      <div class="doj-eyebrow">Komuta Yapısı &amp; Birimler</div>
      <div class="doj-grid cols-3">
        ${units.map(u => `
          <div class="doj-unit-card">
            <h4>${escapeHtml(u.title)}</h4>
            <p>${escapeHtml(u.desc)}</p>
          </div>`).join('')}
      </div>
      <div class="doj-contact-bar">
        <div class="doj-contact-item">
          <span>📞</span>
          <span><span class="lbl">İletişim Hattı</span>${escapeHtml(data.phone)}</span>
        </div>
        <div class="doj-contact-item">
          <span>💬</span>
          <span><span class="lbl">Discord Sunucusu</span>${escapeHtml(data.discord)}</span>
        </div>
        <div class="doj-contact-item">
          <span>🕘</span>
          <span><span class="lbl">Nöbet Hattı</span>7/24 aktif — acil durumlarda Discord kullanın</span>
        </div>
      </div>
    `;
  }

  /* ============ DOJ HQ (basın) ============ */
  async function renderHQ(){
    const keys = await sListKeys('hq:post:', true);
    const posts = (await Promise.all(keys.map(k => sGetJSON(k, true, null)))).filter(Boolean)
      .sort((a,b) => new Date(b.date) - new Date(a.date));
    appEl.innerHTML = `
      <div class="doj-eyebrow">Halkla İlişkiler</div>
      <h1 class="doj-h1">DOJ HQ — Basın Odası</h1>
      <p class="doj-lede">Departmanımızın resmî duyuruları, basın açıklamaları ve halkla ilişkiler paylaşımları burada yayınlanır.</p>
      <div class="doj-divider"></div>
      <div id="doj-hq-list">
        ${posts.length === 0 ? emptyState('Henüz yayınlanmış bir duyuru yok', 'Yeni basın açıklamaları burada listelenecek.') :
          posts.map(p => `
            <article class="doj-post">
              ${p.image ? `<img src="${p.image}" alt="${escapeHtml(p.title)}">` : ''}
              <div class="doj-post-body">
                <div class="doj-post-meta">${fmtDate(p.date)} · ${escapeHtml(p.author || 'DOJ Basın Ofisi')}</div>
                <h3>${escapeHtml(p.title)}</h3>
                <p>${escapeHtml(p.body)}</p>
              </div>
            </article>
          `).join('')
        }
      </div>
    `;
  }

  function emptyState(big, small){
    return `<div class="doj-empty"><div class="big">${escapeHtml(big)}</div><div>${escapeHtml(small)}</div></div>`;
  }

  /* ============ PERSONELLER ============ */
  async function renderPersonel(){
    const keys = await sListKeys('personnel:', true);
    const people = (await Promise.all(keys.map(k => sGetJSON(k, true, null)))).filter(Boolean)
      .sort((a,b) => (a.name||'').localeCompare(b.name||''));
    const cats = ['Tümü', ...Array.from(new Set(people.map(p => p.category).filter(Boolean)))];
    let activeCat = 'Tümü';

    function draw(){
      const filtered = activeCat === 'Tümü' ? people : people.filter(p => p.category === activeCat);
      appEl.innerHTML = `
        <div class="doj-eyebrow">Kadro</div>
        <h1 class="doj-h1">Personeller</h1>
        <p class="doj-lede">Departmanımızda görev yapan resmî personel listesi.</p>
        <div class="doj-filter-bar" id="doj-cat-bar">
          ${cats.map(c => `<button class="doj-chip ${c===activeCat?'active':''}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('')}
        </div>
        <div class="doj-grid cols-3">
          ${filtered.length === 0 ? emptyState('Bu kategoride personel yok', 'Farklı bir kategori seçebilirsiniz.') :
            filtered.map(p => `
              <div class="doj-person">
                ${p.photo ? `<img class="ph" src="${p.photo}" alt="${escapeHtml(p.name)}">` : `<div class="ph-fallback">${escapeHtml((p.name||'?').charAt(0))}</div>`}
                <div class="info">
                  <p class="name">${escapeHtml(p.name)}</p>
                  <span class="cat">${escapeHtml(p.category || 'Genel')}</span>
                </div>
              </div>
            `).join('')
          }
        </div>
      `;
      document.querySelectorAll('#doj-cat-bar .doj-chip').forEach(btn => {
        btn.addEventListener('click', () => { activeCat = btn.getAttribute('data-cat'); draw(); });
      });
    }
    draw();
  }

  /* ============ GALERİ ============ */
  async function renderGaleri(){
    const keys = await sListKeys('gallery:', true);
    const images = (await Promise.all(keys.map(k => sGetJSON(k, true, null)))).filter(Boolean)
      .sort((a,b) => new Date(b.date) - new Date(a.date));
    appEl.innerHTML = `
      <div class="doj-eyebrow">Ekip</div>
      <h1 class="doj-h1">Galeri</h1>
      <p class="doj-lede">Ekibimizden kareler.</p>
      <div class="doj-divider"></div>
      <div class="doj-gallery-grid" id="doj-gal-grid">
        ${images.length === 0 ? emptyState('Galeri henüz boş', 'Yakında ekip fotoğrafları burada olacak.') :
          images.map((g,i) => `<img src="${g.image}" data-i="${i}" alt="Galeri görseli">`).join('')
        }
      </div>
    `;
    const grid = document.getElementById('doj-gal-grid');
    if(grid){
      grid.querySelectorAll('img').forEach(img => {
        img.addEventListener('click', () => {
          const box = document.createElement('div');
          box.className = 'doj-lightbox';
          box.innerHTML = `<img src="${img.src}">`;
          box.addEventListener('click', () => box.remove());
          document.getElementById('doj-root').appendChild(box);
        });
      });
    }
  }

  /* ============ FORMLAR ============ */
  const FORM_META = {
    basvuru: {title:'Başvuru Formu', desc:'Departmanımıza personel olarak katılmak için başvurunuzu iletin.', icon:'📋'},
    ovgu: {title:'Övgü Formu', desc:'Bir personelimizin olumlu tutumunu bize bildirin.', icon:'⭐'},
    sikayet: {title:'Şikayet Formu', desc:'Bir personel veya süreçle ilgili şikayetinizi resmî olarak iletin.', icon:'⚠️'},
    destek: {title:'Destek Talebi', desc:'Genel destek ve yardım talepleriniz için bu formu kullanın.', icon:'🛟'},
    ruhsat: {title:'Ruhsat Talebi', desc:'Silah ruhsatı başvurusu için gerekli belgeleri yükleyip bilgilerinizi girin.', icon:'📄'},
  };

  function fieldsFor(type){
    const common = [
      {name:'adSoyad', label:'Ad Soyad', type:'text', required:true},
      {name:'karakterId', label:'Karakter Kimlik No / Discord ID', type:'text', required:true},
      {name:'telefon', label:'Telefon (oyun içi)', type:'text', required:false},
    ];
    if(type === 'basvuru') return [...common,
      {name:'pozisyon', label:'Başvurulan Pozisyon', type:'text', required:true},
      {name:'deneyim', label:'Önceki Departman Deneyimi', type:'textarea', required:false},
      {name:'aciklama', label:'Neden Bize Katılmak İstiyorsunuz?', type:'textarea', required:true},
    ];
    if(type === 'ovgu') return [...common,
      {name:'ilgiliPersonel', label:'Övgüye Değer Personel', type:'text', required:true},
      {name:'aciklama', label:'Yaşanan Olayı Anlatın', type:'textarea', required:true},
    ];
    if(type === 'sikayet') return [...common,
      {name:'ilgiliPersonel', label:'Şikayet Edilen Personel / Birim', type:'text', required:true},
      {name:'tarihSaat', label:'Olay Tarihi / Saati', type:'text', required:false},
      {name:'aciklama', label:'Şikayet Detayı', type:'textarea', required:true},
    ];
    if(type === 'destek') return [...common,
      {name:'konu', label:'Talep Konusu', type:'text', required:true},
      {name:'aciklama', label:'Talebinizi Açıklayın', type:'textarea', required:true},
    ];
    if(type === 'ruhsat') return [...common,
      {name:'ruhsatTipi', label:'Ruhsat Tipi', type:'text', required:true},
      {name:'gerekce', label:'Gerekçe Özeti (yazılı)', type:'textarea', required:true},
    ];
    return common;
  }

  async function renderForm(type){
    const meta = FORM_META[type];
    const fields = fieldsFor(type);
    const needsFiles = type === 'ruhsat';
    appEl.innerHTML = `
      <div class="doj-eyebrow">Formlar</div>
      <h1 class="doj-h1">${meta.icon} ${meta.title}</h1>
      <p class="doj-lede">${meta.desc}</p>
      <div class="doj-divider"></div>
      <div id="doj-form-msg"></div>
      <form id="doj-dyn-form" class="doj-card" style="max-width:640px;position:relative;">
        <svg class="doj-stamp" width="70" height="70" viewBox="0 0 64 64">
          <circle class="seal-ring" cx="32" cy="32" r="27"/>
          <text class="seal-text" x="32" y="35" text-anchor="middle">RESMİ</text>
        </svg>
        ${fields.map(f => `
          <div class="doj-field">
            <label for="f_${f.name}">${escapeHtml(f.label)}${f.required ? ' *' : ''}</label>
            ${f.type === 'textarea'
              ? `<textarea id="f_${f.name}" name="${f.name}" ${f.required?'required':''}></textarea>`
              : `<input type="text" id="f_${f.name}" name="${f.name}" ${f.required?'required':''}>`}
          </div>
        `).join('')}
        ${needsFiles ? `
          <div class="doj-field">
            <label>Sağlık Raporu (PNG) *</label>
            <div class="doj-file-drop"><input type="file" id="f_saglik" accept="image/png" required></div>
            <div class="hint">Yalnızca .png formatında yükleyin.</div>
          </div>
          <div class="doj-field">
            <label>Gerekçe Raporu (PNG) *</label>
            <div class="doj-file-drop"><input type="file" id="f_gerekceDosya" accept="image/png" required></div>
            <div class="hint">Yalnızca .png formatında yükleyin.</div>
          </div>
        ` : ''}
        <button type="submit" class="doj-submit-btn" id="doj-submit-btn">Formu Gönder</button>
      </form>
    `;

    const form = document.getElementById('doj-dyn-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('doj-submit-btn');
      const msgBox = document.getElementById('doj-form-msg');
      msgBox.innerHTML = '';
      btn.disabled = true; btn.textContent = 'Gönderiliyor…';
      try{
        const record = {id: uid(), date: new Date().toISOString(), status: 'pending'};
        fields.forEach(f => { record[f.name] = document.getElementById('f_'+f.name).value.trim(); });

        if(needsFiles){
          const saglikFile = document.getElementById('f_saglik').files[0];
          const gerekceFile = document.getElementById('f_gerekceDosya').files[0];
          if(!saglikFile || saglikFile.type !== 'image/png') throw new Error('Sağlık raporu PNG formatında olmalı.');
          if(!gerekceFile || gerekceFile.type !== 'image/png') throw new Error('Gerekçe raporu PNG formatında olmalı.');
          record.saglikRaporu = await fileToCompressedDataURL(saglikFile, 1000, 0.9, true);
          record.gerekceRaporu = await fileToCompressedDataURL(gerekceFile, 1000, 0.9, true);
        }

        record.ref = refNo(type, record.id);
        const ok = await sSetJSON(`form:${type}:${record.id}`, record, true);
        if(!ok) throw new Error('Kayıt yapılamadı, lütfen tekrar deneyin.');

        msgBox.innerHTML = `<div class="doj-success">Başvurunuz alındı. Referans numaranız: <strong>${escapeHtml(record.ref)}</strong>. Admin ekibimiz en kısa sürede inceleyecektir.</div>`;
        form.reset();
      }catch(err){
        msgBox.innerHTML = `<div class="doj-error">${escapeHtml(err.message || 'Bir hata oluştu.')}</div>`;
      }finally{
        btn.disabled = false; btn.textContent = 'Formu Gönder';
      }
    });
  }

  /* ============ ADMIN ============ */
  const ADMIN_PASSWORD = 'doj-admin-2026'; // Prototip amaçlıdır — üretimde gerçek kimlik doğrulama kullanın.
  let isAdmin = false;
  let adminTab = 'basvurular';
  let subFormTab = 'basvuru';

  async function renderAdmin(){
    if(!isAdmin){
      appEl.innerHTML = `
        <div class="doj-admin-login">
          <div class="doj-eyebrow" style="justify-content:center;">Yetkili Girişi</div>
          <h1 class="doj-h1" style="font-size:28px;">Admin Paneli</h1>
          <div class="doj-card" style="text-align:left;">
            <div id="doj-admin-err"></div>
            <div class="doj-field">
              <label>Yönetici Şifresi</label>
              <input type="text" id="doj-admin-pass" placeholder="••••••••" autocomplete="off">
            </div>
            <button class="doj-submit-btn" id="doj-admin-login-btn" style="width:100%;">Giriş Yap</button>
          </div>
        </div>
      `;
      document.getElementById('doj-admin-login-btn').addEventListener('click', () => {
        const val = document.getElementById('doj-admin-pass').value;
        if(val === ADMIN_PASSWORD){ isAdmin = true; renderAdmin(); }
        else{ document.getElementById('doj-admin-err').innerHTML = `<div class="doj-error">Şifre hatalı.</div>`; }
      });
      document.getElementById('doj-admin-pass').addEventListener('keydown', (e) => {
        if(e.key === 'Enter') document.getElementById('doj-admin-login-btn').click();
      });
      return;
    }

    appEl.innerHTML = `
      <div class="doj-eyebrow">Yönetim</div>
      <h1 class="doj-h1" style="font-size:30px;">Admin Paneli</h1>
      <div class="doj-admin-shell">
        <div class="doj-admin-side">
          <button data-t="basvurular" class="${adminTab==='basvurular'?'active':''}">📥 Başvurular</button>
          <button data-t="hq" class="${adminTab==='hq'?'active':''}">📰 DOJ HQ İçeriği</button>
          <button data-t="personel" class="${adminTab==='personel'?'active':''}">🧑‍✈️ Personel Yönetimi</button>
          <button data-t="galeri" class="${adminTab==='galeri'?'active':''}">🖼 Galeri Yönetimi</button>
          <button data-t="birimler" class="${adminTab==='birimler'?'active':''}">🏛 Komuta Yapısı / Birimler</button>
          <button data-t="hakkimizda" class="${adminTab==='hakkimizda'?'active':''}">📜 Hakkımızda Metni</button>
          <button id="doj-logout" style="margin-top:20px;color:#e08b81;">⎋ Çıkış Yap</button>
        </div>
        <div class="doj-admin-main" id="doj-admin-main"></div>
      </div>
    `;
    document.querySelectorAll('.doj-admin-side button[data-t]').forEach(b => {
      b.addEventListener('click', () => { adminTab = b.getAttribute('data-t'); renderAdmin(); });
    });
    document.getElementById('doj-logout').addEventListener('click', () => { isAdmin = false; renderAdmin(); });

    const main = document.getElementById('doj-admin-main');
    if(adminTab === 'basvurular') return adminBasvurular(main);
    if(adminTab === 'hq') return adminHQ(main);
    if(adminTab === 'personel') return adminPersonel(main);
    if(adminTab === 'galeri') return adminGaleri(main);
    if(adminTab === 'birimler') return adminBirimler(main);
    if(adminTab === 'hakkimizda') return adminHakkimizda(main);
  }

  async function adminBasvurular(main){
    main.innerHTML = `<h2>Başvurular</h2>
      <div class="doj-sub-tabs" id="doj-sub-tabs">
        ${Object.keys(FORM_META).map(k => `<button class="doj-sub-tab ${k===subFormTab?'active':''}" data-k="${k}">${FORM_META[k].icon} ${FORM_META[k].title}</button>`).join('')}
      </div>
      <div class="doj-loading">YÜKLENİYOR…</div>`;
    document.querySelectorAll('#doj-sub-tabs .doj-sub-tab').forEach(b => {
      b.addEventListener('click', () => { subFormTab = b.getAttribute('data-k'); adminBasvurular(main); });
    });

    const keys = await sListKeys(`form:${subFormTab}:`, true);
    const items = (await Promise.all(keys.map(k => sGetJSON(k, true, null)))).filter(Boolean)
      .sort((a,b) => new Date(b.date) - new Date(a.date));
    const fields = fieldsFor(subFormTab);

    const body = `
      ${items.length === 0 ? emptyState('Bu formda başvuru yok', 'Yeni başvurular burada listelenecek.') : `
      <table class="doj-table">
        <thead><tr>
          <th>Ref</th><th>Tarih</th>${fields.map(f=>`<th>${escapeHtml(f.label)}</th>`).join('')}${subFormTab==='ruhsat'?'<th>Belgeler</th>':''}<th>Durum</th><th></th>
        </tr></thead>
        <tbody>
          ${items.map(it => `
            <tr>
              <td class="doj-ref">${escapeHtml(it.ref||'')}</td>
              <td>${fmtDate(it.date)}</td>
              ${fields.map(f=>`<td>${escapeHtml(it[f.name]||'')}</td>`).join('')}
              ${subFormTab==='ruhsat' ? `<td>
                  ${it.saglikRaporu?`<a href="${it.saglikRaporu}" target="_blank" rel="noopener">Sağlık</a>`:''}
                  ${it.gerekceRaporu?` · <a href="${it.gerekceRaporu}" target="_blank" rel="noopener">Gerekçe</a>`:''}
                </td>`:''}
              <td><span class="doj-status ${it.status==='approved'?'approved':it.status==='rejected'?'rejected':'pending'}">${it.status==='approved'?'Onaylandı':it.status==='rejected'?'Reddedildi':'Beklemede'}</span></td>
              <td style="white-space:nowrap;">
                <button class="doj-mini-btn" data-act="approve" data-id="${it.id}">Onayla</button>
                <button class="doj-mini-btn" data-act="reject" data-id="${it.id}">Reddet</button>
                <button class="doj-mini-btn danger" data-act="delete" data-id="${it.id}">Sil</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>`}
    `;
    main.innerHTML = `<h2>Başvurular</h2>
      <div class="doj-sub-tabs" id="doj-sub-tabs">
        ${Object.keys(FORM_META).map(k => `<button class="doj-sub-tab ${k===subFormTab?'active':''}" data-k="${k}">${FORM_META[k].icon} ${FORM_META[k].title}</button>`).join('')}
      </div>
      ${body}`;
    document.querySelectorAll('#doj-sub-tabs .doj-sub-tab').forEach(b => {
      b.addEventListener('click', () => { subFormTab = b.getAttribute('data-k'); adminBasvurular(main); });
    });
    main.querySelectorAll('button[data-act]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const act = btn.getAttribute('data-act');
        const key = `form:${subFormTab}:${id}`;
        if(act === 'delete'){
          await sDelete(key, true);
        }else{
          const rec = await sGetJSON(key, true, null);
          if(rec){ rec.status = act === 'approve' ? 'approved' : 'rejected'; await sSetJSON(key, rec, true); }
        }
        adminBasvurular(main);
      });
    });
  }

  async function adminHQ(main){
    main.innerHTML = `<h2>DOJ HQ İçerik Yönetimi</h2>
      <div class="doj-admin-formbox">
        <div class="doj-field"><label>Başlık</label><input type="text" id="hq_title"></div>
        <div class="doj-field"><label>Metin</label><textarea id="hq_body"></textarea></div>
        <div class="doj-field"><label>Görsel (opsiyonel)</label><div class="doj-file-drop"><input type="file" id="hq_img" accept="image/*"></div></div>
        <button class="doj-submit-btn" id="hq_add">Yayınla</button>
        <div id="hq_msg"></div>
      </div>
      <div id="hq_list" class="doj-loading">YÜKLENİYOR…</div>`;

    document.getElementById('hq_add').addEventListener('click', async () => {
      const title = document.getElementById('hq_title').value.trim();
      const body = document.getElementById('hq_body').value.trim();
      const file = document.getElementById('hq_img').files[0];
      const msg = document.getElementById('hq_msg');
      if(!title || !body){ msg.innerHTML = `<div class="doj-error">Başlık ve metin zorunlu.</div>`; return; }
      let image = null;
      if(file){ try{ image = await fileToCompressedDataURL(file, 1000, 0.75, false); }catch(e){} }
      const id = uid();
      await sSetJSON(`hq:post:${id}`, {id, title, body, image, date: new Date().toISOString(), author:'DOJ Basın Ofisi'}, true);
      msg.innerHTML = `<div class="doj-success">Yayınlandı.</div>`;
      document.getElementById('hq_title').value=''; document.getElementById('hq_body').value=''; document.getElementById('hq_img').value='';
      loadHQList();
    });

    async function loadHQList(){
      const keys = await sListKeys('hq:post:', true);
      const posts = (await Promise.all(keys.map(k => sGetJSON(k, true, null)))).filter(Boolean)
        .sort((a,b) => new Date(b.date) - new Date(a.date));
      const list = document.getElementById('hq_list');
      list.innerHTML = posts.length === 0 ? emptyState('Henüz içerik yok','') :
        posts.map(p => `
          <div class="doj-card" style="margin-bottom:12px;display:flex;justify-content:space-between;gap:12px;align-items:flex-start;">
            <div>
              <div class="doj-post-meta">${fmtDate(p.date)}</div>
              <strong>${escapeHtml(p.title)}</strong>
              <div style="font-size:12.5px;color:var(--paper-dim);margin-top:4px;">${escapeHtml((p.body||'').slice(0,120))}${p.body && p.body.length>120?'…':''}</div>
            </div>
            <button class="doj-mini-btn danger" data-id="${p.id}">Sil</button>
          </div>
        `).join('');
      list.querySelectorAll('button[data-id]').forEach(btn => {
        btn.addEventListener('click', async () => { await sDelete(`hq:post:${btn.getAttribute('data-id')}`, true); loadHQList(); });
      });
    }
    loadHQList();
  }

  async function adminPersonel(main){
    main.innerHTML = `<h2>Personel Yönetimi</h2>
      <div class="doj-admin-formbox">
        <div class="doj-field"><label>Ad Soyad</label><input type="text" id="pr_name"></div>
        <div class="doj-field"><label>Kategori (örn. Savcılık, Kolluk, Komuta)</label><input type="text" id="pr_cat"></div>
        <div class="doj-field"><label>Fotoğraf (opsiyonel)</label><div class="doj-file-drop"><input type="file" id="pr_img" accept="image/*"></div></div>
        <button class="doj-submit-btn" id="pr_add">Personel Ekle</button>
        <div id="pr_msg"></div>
      </div>
      <div id="pr_list" class="doj-loading">YÜKLENİYOR…</div>`;

    document.getElementById('pr_add').addEventListener('click', async () => {
      const name = document.getElementById('pr_name').value.trim();
      const category = document.getElementById('pr_cat').value.trim();
      const file = document.getElementById('pr_img').files[0];
      const msg = document.getElementById('pr_msg');
      if(!name){ msg.innerHTML = `<div class="doj-error">Ad soyad zorunlu.</div>`; return; }
      let photo = null;
      if(file){ try{ photo = await fileToCompressedDataURL(file, 600, 0.8, false); }catch(e){} }
      const id = uid();
      await sSetJSON(`personnel:${id}`, {id, name, category, photo}, true);
      msg.innerHTML = `<div class="doj-success">Eklendi.</div>`;
      document.getElementById('pr_name').value=''; document.getElementById('pr_cat').value=''; document.getElementById('pr_img').value='';
      loadPrList();
    });

    async function loadPrList(){
      const keys = await sListKeys('personnel:', true);
      const people = (await Promise.all(keys.map(k => sGetJSON(k, true, null)))).filter(Boolean)
        .sort((a,b) => (a.name||'').localeCompare(b.name||''));
      const list = document.getElementById('pr_list');
      list.innerHTML = people.length === 0 ? emptyState('Henüz personel yok','') : `
        <table class="doj-table"><thead><tr><th></th><th>Ad Soyad</th><th>Kategori</th><th></th></tr></thead>
        <tbody>
          ${people.map(p => `
            <tr>
              <td>${p.photo?`<img src="${p.photo}" style="width:34px;height:34px;object-fit:cover;border-radius:3px;">`:'—'}</td>
              <td>${escapeHtml(p.name)}</td>
              <td>${escapeHtml(p.category||'')}</td>
              <td><button class="doj-mini-btn danger" data-id="${p.id}">Sil</button></td>
            </tr>
          `).join('')}
        </tbody></table>`;
      list.querySelectorAll('button[data-id]').forEach(btn => {
        btn.addEventListener('click', async () => { await sDelete(`personnel:${btn.getAttribute('data-id')}`, true); loadPrList(); });
      });
    }
    loadPrList();
  }

  async function adminGaleri(main){
    main.innerHTML = `<h2>Galeri Yönetimi</h2>
      <div class="doj-admin-formbox">
        <div class="doj-field"><label>Görsel Ekle</label><div class="doj-file-drop"><input type="file" id="ga_img" accept="image/*" multiple></div></div>
        <button class="doj-submit-btn" id="ga_add">Galeriye Yükle</button>
        <div id="ga_msg"></div>
      </div>
      <div id="ga_list" class="doj-loading">YÜKLENİYOR…</div>`;

    document.getElementById('ga_add').addEventListener('click', async () => {
      const files = Array.from(document.getElementById('ga_img').files || []);
      const msg = document.getElementById('ga_msg');
      if(files.length === 0){ msg.innerHTML = `<div class="doj-error">En az bir görsel seçin.</div>`; return; }
      msg.innerHTML = `<div class="doj-loading">Yükleniyor…</div>`;
      for(const file of files){
        try{
          const image = await fileToCompressedDataURL(file, 1100, 0.75, false);
          const id = uid();
          await sSetJSON(`gallery:${id}`, {id, image, date: new Date().toISOString()}, true);
        }catch(e){}
      }
      msg.innerHTML = `<div class="doj-success">Yüklendi.</div>`;
      document.getElementById('ga_img').value='';
      loadGaList();
    });

    async function loadGaList(){
      const keys = await sListKeys('gallery:', true);
      const imgs = (await Promise.all(keys.map(k => sGetJSON(k, true, null)))).filter(Boolean)
        .sort((a,b) => new Date(b.date) - new Date(a.date));
      const list = document.getElementById('ga_list');
      list.innerHTML = imgs.length === 0 ? emptyState('Galeri boş','') :
        `<div class="doj-thumb-row">${imgs.map(g => `
          <div class="doj-thumb">
            <img src="${g.image}">
            <button class="del" data-id="${g.id}">×</button>
          </div>
        `).join('')}</div>`;
      list.querySelectorAll('.del').forEach(btn => {
        btn.addEventListener('click', async () => { await sDelete(`gallery:${btn.getAttribute('data-id')}`, true); loadGaList(); });
      });
    }
    loadGaList();
  }

  async function adminBirimler(main){
    main.innerHTML = `<h2>Komuta Yapısı / Birimler</h2>
      <div class="doj-admin-formbox">
        <div class="doj-field"><label>Birim / Kademe Adı</label><input type="text" id="un_title" placeholder="Örn. Siber Suçlar Birimi"></div>
        <div class="doj-field"><label>Açıklama</label><textarea id="un_desc" placeholder="Bu birimin görevini kısaca açıklayın."></textarea></div>
        <button class="doj-submit-btn" id="un_add">Birim Ekle</button>
        <div id="un_msg"></div>
      </div>
      <div id="un_list" class="doj-loading">YÜKLENİYOR…</div>`;

    document.getElementById('un_add').addEventListener('click', async () => {
      const title = document.getElementById('un_title').value.trim();
      const desc = document.getElementById('un_desc').value.trim();
      const msg = document.getElementById('un_msg');
      if(!title || !desc){ msg.innerHTML = `<div class="doj-error">Birim adı ve açıklama zorunlu.</div>`; return; }
      const id = uid();
      await sSetJSON(`unit:${id}`, {id, title, desc}, true);
      msg.innerHTML = `<div class="doj-success">Birim eklendi.</div>`;
      document.getElementById('un_title').value=''; document.getElementById('un_desc').value='';
      loadUnList();
    });

    async function loadUnList(){
      await ensureDefaultUnits();
      const keys = await sListKeys('unit:', true);
      const units = (await Promise.all(keys.map(k => sGetJSON(k, true, null)))).filter(Boolean);
      const list = document.getElementById('un_list');
      list.innerHTML = units.length === 0 ? emptyState('Henüz birim yok','') :
        units.map(u => `
          <div class="doj-card" style="margin-bottom:12px;display:flex;justify-content:space-between;gap:12px;align-items:flex-start;">
            <div>
              <strong>${escapeHtml(u.title)}</strong>
              <div style="font-size:12.5px;color:var(--paper-dim);margin-top:4px;">${escapeHtml(u.desc)}</div>
            </div>
            <button class="doj-mini-btn danger" data-id="${u.id}">Sil</button>
          </div>
        `).join('');
      list.querySelectorAll('button[data-id]').forEach(btn => {
        btn.addEventListener('click', async () => { await sDelete(`unit:${btn.getAttribute('data-id')}`, true); loadUnList(); });
      });
    }
    loadUnList();
  }

  async function adminHakkimizda(main){
    const data = await sGetJSON('about:content', true, DEFAULT_ABOUT);
    main.innerHTML = `<h2>Hakkımızda Metni</h2>
      <div class="doj-admin-formbox">
        <div class="doj-field"><label>Misyon Metni</label><textarea id="ab_mission" style="min-height:120px;">${escapeHtml(data.mission)}</textarea></div>
        <div class="doj-field"><label>Telefon</label><input type="text" id="ab_phone" value="${escapeHtml(data.phone)}"></div>
        <div class="doj-field"><label>Discord</label><input type="text" id="ab_discord" value="${escapeHtml(data.discord)}"></div>
        <button class="doj-submit-btn" id="ab_save">Kaydet</button>
        <div id="ab_msg"></div>
      </div>
      <p class="doj-lede" style="font-size:12.5px;">Komuta yapısı / birim kartlarını eklemek, düzenlemek veya silmek için soldaki <strong>"Komuta Yapısı / Birimler"</strong> sekmesini kullanın.</p>`;
    document.getElementById('ab_save').addEventListener('click', async () => {
      const mission = document.getElementById('ab_mission').value.trim();
      const phone = document.getElementById('ab_phone').value.trim();
      const discord = document.getElementById('ab_discord').value.trim();
      await sSetJSON('about:content', {mission, phone, discord}, true);
      document.getElementById('ab_msg').innerHTML = `<div class="doj-success">Kaydedildi.</div>`;
    });
  }

  /* ============ INIT ============ */
  route_();
})();
