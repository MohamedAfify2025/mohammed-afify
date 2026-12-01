/* Mohammed Afify course access control.
 * This is a browser-side experience gate only. GitHub Pages HTML and public
 * media URLs remain public; confidential paid content needs private storage.
 */
(() => {
  'use strict';

  const cfg = window.MEMBERSHIP_CONFIG || {};
  const isConfigured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cfg.supabaseUrl || '') &&
    typeof cfg.supabaseAnonKey === 'string' && cfg.supabaseAnonKey.length > 20 &&
    !/YOUR_PROJECT_ID|YOUR_SUPABASE|REPLACE_ME/i.test(String(cfg.supabaseUrl) + String(cfg.supabaseAnonKey));
  const client = isConfigured && window.supabase?.createClient
    ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      })
    : null;

  const path = decodeURI(location.pathname);
  const isAcademyPage = /\/academy\/[^/]+\.html?$/i.test(path);
  const isHomepage = !/\/academy\//i.test(path) && (/\/index\.html?$/i.test(path) || path.endsWith('/'));
  const currentSlug = (path.split('/').pop() || '').replace(/\.html?$/i, '').toLowerCase();
  const isPublicInfoPage = isAcademyPage && ['index', 'certificates'].includes(currentSlug);
  const gateClass = 'm-access-checking';

  const CATEGORY_SLUGS = {
    programming: ['programming', 'python', 'scratch'],
    data: ['data-analysis', 'excel', 'word', 'powerpoint'],
    business: ['business-administration'],
    accounting: ['accounting', 'odoo-accounting']
  };

  function normalize(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function allowedRows(rows) {
    return (Array.isArray(rows) ? rows : []).filter((row) =>
      row && row.can_view_course_page === true &&
      /^[a-z0-9-]+$/i.test(String(row.course_slug || ''))
    );
  }

  async function getActiveCourses() {
    if (!client) throw new Error('إعداد الاتصال بقاعدة البيانات غير مكتمل. تعذّر التحقق من الاشتراك.');
    const { data, error } = await client.rpc('get_my_active_courses_v2');
    if (error) throw error;
    return allowedRows(data);
  }

  function addNotice(main, title, detail, targetHref, targetLabel) {
    if (!main) return;
    const target = targetHref
      ? `<a class="m-access-action" href="${targetHref}">${targetLabel || 'فتح لوحة الحساب'}</a>`
      : '';
    main.innerHTML = `<section class="m-access-denied" dir="rtl"><div class="m-access-icon">🔒</div><h1>${title}</h1><p>${detail}</p><div class="m-access-actions">${target}<a class="m-access-action secondary" href="../membership/student-dashboard.html">لوحة حسابي</a></div></section>`;
  }

  function addStyles() {
    if (document.getElementById('membership-access-styles')) return;
    const style = document.createElement('style');
    style.id = 'membership-access-styles';
    style.textContent = `
      [hidden]{display:none!important}
      html.${gateClass} body main{visibility:hidden!important}
      .m-access-denied{max-width:760px;margin:70px auto;padding:42px 26px;text-align:center;background:#fff;border:1px solid #e5eaf3;border-radius:24px;box-shadow:0 18px 55px rgba(14,28,58,.08);font-family:inherit;color:#11203d}
      .m-access-denied h1{font-size:clamp(24px,4vw,34px);margin:12px 0}.m-access-denied p{line-height:2;color:#66738a}
      .m-access-actions{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:24px}.m-access-action{display:inline-block;padding:12px 18px;border-radius:12px;background:#101b35;color:#fff;text-decoration:none;font-weight:700}.m-access-action.secondary{background:#edf0f9;color:#172647}
      .m-access-message{margin:24px 0;padding:0;border:0;background:transparent;color:inherit;line-height:1.9}
      #googleSitesLibrary .m-guest-showcase{position:relative;isolation:isolate;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:26px;overflow:hidden;margin:24px 0 8px;padding:clamp(24px,3.4vw,42px);border:1px solid rgba(91,133,174,.2);border-radius:24px;background:linear-gradient(118deg,#f8fbff 0%,#eef7fb 52%,#e9f7f3 100%);box-shadow:0 18px 46px rgba(22,48,78,.08);font-family:inherit}
      #googleSitesLibrary .m-guest-showcase:before{content:"";position:absolute;z-index:-1;width:300px;height:300px;inset-inline-end:-115px;top:-175px;border:1px solid rgba(8,143,128,.15);border-radius:50%;box-shadow:0 0 0 28px rgba(8,143,128,.035),0 0 0 58px rgba(8,143,128,.025)}
      #googleSitesLibrary .m-guest-artwork{display:block;width:100%;height:auto;grid-column:1/-1;border-radius:18px;box-shadow:0 12px 28px rgba(22,48,78,.12);border:1px solid rgba(255,255,255,.8)}
      #googleSitesLibrary .m-guest-copy{min-width:0}
      #googleSitesLibrary .m-guest-kicker{display:inline-flex;align-items:center;gap:8px;margin-bottom:9px;color:#078879;font-size:12px;font-weight:900;letter-spacing:.02em}
      #googleSitesLibrary .m-guest-kicker:before{content:"";width:8px;height:8px;border-radius:50%;background:#19c5a6;box-shadow:0 0 0 5px rgba(25,197,166,.12)}
      #googleSitesLibrary .m-guest-showcase h2{margin:0 0 8px;color:#142743;font-size:clamp(23px,2.6vw,32px);font-weight:900;line-height:1.5}
      #googleSitesLibrary .m-guest-showcase p{max-width:760px;margin:0;color:#586b83;font-size:14px;font-weight:600;line-height:2}
      #googleSitesLibrary .m-guest-points{display:flex;flex-wrap:wrap;gap:9px;margin-top:17px}
      #googleSitesLibrary .m-guest-points span{display:inline-flex;align-items:center;gap:7px;padding:6px 11px;border:1px solid rgba(62,108,139,.13);border-radius:999px;background:rgba(255,255,255,.72);color:#496078;font-size:11px;font-weight:800}
      #googleSitesLibrary .m-guest-points span:before{content:"✓";color:#079783;font-weight:900}
      #googleSitesLibrary .m-guest-actions{display:flex;flex-direction:column;gap:9px;min-width:190px}
      #googleSitesLibrary .m-guest-actions .m-access-action{display:flex;align-items:center;justify-content:center;gap:9px;min-height:46px;padding:11px 17px;border:1px solid transparent;border-radius:12px;background:#10213d;color:#fff;text-align:center;font-size:13px;font-weight:800;box-shadow:0 8px 18px rgba(16,33,61,.13);transition:transform .2s ease,box-shadow .2s ease}
      #googleSitesLibrary .m-guest-actions .m-access-action:hover{transform:translateY(-2px);box-shadow:0 12px 24px rgba(16,33,61,.17)}
      #googleSitesLibrary .m-guest-actions .m-access-action.secondary{border-color:rgba(35,68,101,.15);background:rgba(255,255,255,.8);color:#203955;box-shadow:none}
      #googleSitesLibrary .m-guest-actions .m-access-action.secondary:hover{border-color:#55b9aa;color:#087f73}
      @media(max-width:700px){#googleSitesLibrary .m-guest-showcase{grid-template-columns:1fr;gap:20px;padding:22px 18px;border-radius:19px}#googleSitesLibrary .m-guest-actions{display:grid;grid-template-columns:1fr 1fr;min-width:0}#googleSitesLibrary .m-guest-actions .m-access-action:first-child{grid-column:1/-1}#googleSitesLibrary .m-guest-showcase p{font-size:13px}}
      @media(max-width:380px){#googleSitesLibrary .m-guest-actions{grid-template-columns:1fr}}
    `;
    document.head.appendChild(style);
  }

  function redirectToLogin() {
    const next = encodeURIComponent(location.pathname + location.search + location.hash);
    location.href = `${isAcademyPage ? '../membership/' : 'membership/'}login.html?next=${next}`;
  }

  async function getSignedInProfile() {
    if (!client) throw new Error('إعداد الاتصال بقاعدة البيانات غير مكتمل. تعذّر التحقق من صلاحية الدخول، لذلك تم إخفاء محتوى الدورات.');
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    const session = sessionData?.session;
    if (!session) return null;
    const { data, error } = await client.from('profiles')
      .select('user_id,full_name,email,status,role,account_state')
      .eq('user_id', session.user.id).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('لم يتم العثور على ملف حسابك. سجّل الخروج ثم ادخل مرة أخرى.');
    return data;
  }

  function hideCourseLinks(scope, rows) {
    if (!scope) return;
    const allowed = new Set(rows.map((row) => String(row.course_slug).toLowerCase()));
    const knownCourses = new Set(Object.values(CATEGORY_SLUGS).flat());
    scope.querySelectorAll('a[href]').forEach((link) => {
      try {
        const url = new URL(link.getAttribute('href'), location.href);
        const match = url.pathname.match(/\/academy\/([^/]+)\.html?$/i);
        if (!match) return;
        const slug = match[1].toLowerCase();
        if (!knownCourses.has(slug)) return;
        if (!allowed.has(slug)) {
          const card = link.closest('.gs-home-card,.gs-catalog,.sc-content-card,.projects-btn,.gs-related a');
          if (card && card !== link) card.hidden = true;
          else link.hidden = true;
        }
      } catch (_) {}
    });
  }

  function filterGuestHomepage(message) {
    const section = document.querySelector('#googleSitesLibrary');
    const coursesSection = document.querySelector('#courses');

    // Course overviews are public discovery content; only lesson pages require membership.
    hideCourseLinks(section, []);
    hideCourseLinks(coursesSection, []);

    if (section) {
      let note = section.querySelector('.m-access-message');
      if (!note) {
        note = document.createElement('div');
        note.className = 'm-access-message';
        section.appendChild(note);
      }

      const guestMessage = message || 'تصفّح المسارات التعليمية ومناهج الدورات وتعرّف على المحتوى قبل التسجيل. يمكنك مشاهدة تفاصيل كل دورة، ثم إنشاء حساب وطلب الاشتراك عندما تكون مستعدًا للبدء.';
      note.innerHTML = `
        <div class="m-guest-showcase" dir="rtl">
          <img class="m-guest-artwork" src="/mohammed-afify/assets/images/guest-course-showcase.png" alt="استعرض مكتبة الدورات التعليمية قبل التسجيل" loading="lazy">
          <div class="m-guest-copy">
            <span class="m-guest-kicker">منصة محمد عفيفي التعليمية</span>
            <h2>اكتشف مسارك التعليمي قبل التسجيل</h2>
            <p class="m-guest-description"></p>
            <div class="m-guest-points" aria-label="مميزات استعراض المكتبة">
              <span>معاينة المناهج والمحاور</span>
              <span>مجالات تعليمية متنوعة</span>
              <span>تعرّف واضح على خطوات الاشتراك</span>
            </div>
          </div>
          <div class="m-guest-actions">
            <a class="m-access-action" href="academy/index.html">استكشف مكتبة الدورات <span aria-hidden="true">←</span></a>
            <a class="m-access-action secondary" href="membership/register.html">إنشاء حساب</a>
            <a class="m-access-action secondary" href="membership/login.html">تسجيل الدخول</a>
          </div>
        </div>`;
      const description = note.querySelector('.m-guest-description');
      if (description) description.textContent = guestMessage;
    }
  }

  function filterHomepage(profile, courses) {
    const section = document.querySelector('#googleSitesLibrary');
    if (!section || profile.role === 'admin') return;

    const coursesSection = document.querySelector('#courses');
    const rows = allowedRows(courses);

    // Keep public syllabi visible. Restrict only direct lesson-page links by course entitlement.
    hideCourseLinks(section, rows);
    hideCourseLinks(coursesSection, rows);

    let note = section.querySelector('.m-access-message');
    if (profile.status !== 'approved' || profile.account_state !== 'active') {
      if (!note) {
        note = document.createElement('div');
        note.className = 'm-access-message';
        section.appendChild(note);
      }
      note.textContent = profile.status === 'rejected'
        ? 'تم رفض طلب الاشتراك. تظل مناهج الدورات متاحة للمعاينة، ويمكنك التواصل مع الإدارة لمراجعة الحالة.'
        : 'حسابك قيد المراجعة. يمكنك استعراض المناهج الآن، وسيتم فتح الدروس بعد اعتماد الحساب وتفعيل الاشتراك.';
      return;
    }

    if (!rows.length) {
      if (!note) {
        note = document.createElement('div');
        note.className = 'm-access-message';
        section.appendChild(note);
      }
      note.textContent = 'حسابك معتمد، لكن لا يوجد اشتراك تعليمي نشط حاليًا. يمكنك معاينة المناهج وتقديم طلب الاشتراك في الدورة المناسبة.';
    } else if (note) {
      note.remove();
    }
  }

  function filterCatalog(rows) {
    const host = document.querySelector('main') || document.body;
    const allowed = new Set(rows.map((row) => String(row.course_slug).toLowerCase()));
    let visible = 0;

    host.querySelectorAll('.gs-catalog, .sc-content-card').forEach((card) => {
      const link = card.matches('a[href]') ? card : card.querySelector('a[href]');
      if (!link) { card.hidden = true; return; }
      let slug = '';
      try {
        slug = new URL(link.getAttribute('href'), location.href).pathname
          .split('/').pop().replace(/\.html?$/i, '').toLowerCase();
      } catch (_) {}
      const show = allowed.has(slug);
      card.hidden = !show;
      if (show) visible++;
    });

    hideCourseLinks(host, rows);
    if (!visible) {
      addNotice(
        document.querySelector('main'),
        'لا توجد دورات نشطة في اشتراكك',
        'حسابك معتمد، لكن لا يوجد اشتراك نشط يتيح فتح دورات المكتبة حاليًا. تواصل مع الإدارة لمراجعة الباقة أو حالة الدفع.',
        '../membership/student-dashboard.html',
        'فتح لوحة الحساب'
      );
    }
  }

  function applyCapabilities(course) {
    const main = document.querySelector('main') || document.body;
    if (course.can_watch_video !== true) {
      document.querySelectorAll('iframe[src*="youtube.com/embed/"],iframe[src*="youtube-nocookie.com/embed/"]').forEach((iframe) => {
        iframe.dataset.membershipLockedVideo = 'true';
        iframe.removeAttribute('src');
        iframe.hidden = true;
      });
      const note = document.createElement('div');
      note.className = 'm-access-message';
      note.textContent = 'الباقة الحالية تتيح فتح صفحة الدورة، لكنها لا تشمل مشاهدة الفيديو.';
      main.prepend(note);
    }

    if (course.can_take_assessments !== true) {
      document.querySelectorAll('[data-assessment],.assessment-section,.quiz-section,form[id*="quiz" i]').forEach((element) => {
        element.hidden = true;
      });
    }

    if (course.can_download !== true) {
      document.querySelectorAll('a[href]').forEach((link) => {
        try {
          const url = new URL(link.getAttribute('href'), location.href);
          if (/\.(pdf|zip|docx?|xlsx?|pptx?)$/i.test(url.pathname)) link.hidden = true;
        } catch (_) {}
      });
    }
  }

  async function init() {
    addStyles();
    if (isAcademyPage) document.documentElement.classList.add(gateClass);

    try {
      const profile = await getSignedInProfile();
      if (!profile) {
        if (isPublicInfoPage) {
          document.documentElement.classList.remove(gateClass);
          const main = document.querySelector('main');
          if (main) main.style.visibility = 'visible';
          return;
        }
        if (isAcademyPage) redirectToLogin();
        else if (isHomepage) filterGuestHomepage();
        return;
      }

      if (profile.role === 'admin') {
        document.documentElement.classList.remove(gateClass);
        const main = document.querySelector('main');
        if (main) main.style.visibility = 'visible';
        return;
      }

      if (profile.status !== 'approved' || profile.account_state !== 'active') {
        if (isPublicInfoPage) {
          document.documentElement.classList.remove(gateClass);
          const main = document.querySelector('main');
          if (main) main.style.visibility = 'visible';
          return;
        }
        if (isAcademyPage) {
          location.href = '../membership/student-dashboard.html';
          return;
        }
        if (isHomepage) filterHomepage(profile, []);
        return;
      }

      // The learning catalogue and professional profile are public discovery pages; individual lesson pages remain subscription-gated.
      if (isPublicInfoPage) {
        document.documentElement.classList.remove(gateClass);
        const main = document.querySelector('main');
        if (main) main.style.visibility = 'visible';
        return;
      }

      const courses = await getActiveCourses();

      if (isHomepage) {
        filterHomepage(profile, courses);
        return;
      }

      if (!isAcademyPage) return;

      const main = document.querySelector('main');
      if (currentSlug === 'index') {
        filterCatalog(courses);
        document.documentElement.classList.remove(gateClass);
        if (main) main.style.visibility = 'visible';
        return;
      }

      const course = courses.find((row) =>
        String(row.course_slug || '').toLowerCase() === currentSlug &&
        row.can_view_course_page === true
      );

      if (!course) {
        addNotice(
          main,
          'هذه الدورة غير مشمولة في اشتراكك النشط',
          'لا يوجد اشتراك نشط يمنح حسابك صلاحية فتح هذه الدورة. إذا كنت قد دفعت بالفعل، تواصل مع الإدارة لمراجعة حالة الاشتراك.',
          '../membership/student-dashboard.html',
          'لوحة حسابي'
        );
        document.documentElement.classList.remove(gateClass);
        if (main) main.style.visibility = 'visible';
        return;
      }

      applyCapabilities(course);
      hideCourseLinks(document, courses);
      document.documentElement.classList.remove(gateClass);
      if (main) main.style.visibility = 'visible';
    } catch (error) {
      if (isPublicInfoPage) {
        document.documentElement.classList.remove(gateClass);
        const main = document.querySelector('main');
        if (main) main.style.visibility = 'visible';
        console.warn('Public information page opened without membership verification:', error?.message || error);
        return;
      }
      if (isAcademyPage) {
        addNotice(
          document.querySelector('main'),
          'تعذّر التحقق من صلاحية الاشتراك',
          error?.message || 'المحتوى مخفي حتى يتم التحقق من الاشتراك النشط.',
          '../membership/student-dashboard.html',
          'لوحة حسابي'
        );
        document.documentElement.classList.remove(gateClass);
        const main = document.querySelector('main');
        if (main) main.style.visibility = 'visible';
      } else if (isHomepage) {
        filterGuestHomepage('تعذّر التحقق من الاشتراك. تم إخفاء قائمة الدورات مؤقتًا؛ حدّث الصفحة أو سجّل الدخول مرة أخرى.');
        console.warn('Membership access could not be verified:', error?.message || error);
      } else {
        console.warn('Membership access could not be verified:', error?.message || error);
      }
    }
  }

  init();
})();
