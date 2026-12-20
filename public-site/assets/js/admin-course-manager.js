(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const config = window.MEMBERSHIP_CONFIG || {};
  const url = String(config.supabaseUrl || "").trim();
  const key = String(config.supabasePublishableKey || config.supabaseAnonKey || "").trim();
  const BUCKET = "private-course-lessons";
  const SOURCE_BASE_URL = "https://raw.githubusercontent.com/MohamedAfify2025/mohammed-afify/main/academy/";
  const SOURCE_IMPORTS = {
    accounting: [
      { source: "academy/accounting.html", slug: "course-outline", title: "خريطة منهج المحاسبة", type: "overview", order: 1 },
      { source: "academy/accounting-unit-1.html", slug: "unit-01-overview", unit: "unit-01", title: "الوحدة الأولى: لماذا نتعلم المحاسبة؟", type: "overview", order: 1 },
      { source: "academy/accounting-lesson-u1-01.html", slug: "unit-01-lesson-01", unit: "unit-01", title: "مدخل إلى عالم المحاسبة وأهميتها", type: "lesson", order: 2 },
      { source: "academy/accounting-quiz-u1.html", slug: "unit-01-quiz", unit: "unit-01", title: "اختبار الوحدة الأولى", type: "assessment", order: 3 },
      { source: "academy/accounting-unit-2.html", slug: "unit-02-overview", unit: "unit-02", title: "الوحدة الثانية: قاعدة القيد المزدوج وحسابات دفاتر الأستاذ", type: "overview", order: 1 },
      { source: "academy/accounting-unit-3.html", slug: "unit-03-overview", unit: "unit-03", title: "الوحدة الثالثة: دفاتر اليومية المساعدة", type: "overview", order: 1 },
      { source: "academy/accounting-unit-4.html", slug: "unit-04-overview", unit: "unit-04", title: "الوحدة الرابعة: ميزان المراجعة وتصحيح الأخطاء", type: "overview", order: 1 },
      { source: "academy/accounting-unit-5.html", slug: "unit-05-overview", unit: "unit-05", title: "الوحدة الخامسة: القوائم المالية – المنشأة الفردية", type: "overview", order: 1 }
    ],
    "business-administration": [
      { source: "academy/business-administration.html", slug: "course-outline", title: "منهج الإدارة والأعمال الكامل", type: "overview", order: 1 }
    ],
    "data-analysis": [
      { source: "academy/data-analysis.html", slug: "course-outline", title: "منهج تحليل البيانات", type: "overview", order: 1 }
    ],
    programming: [
      { source: "academy/programming.html", slug: "course-outline", title: "منهج البرمجة", type: "overview", order: 1 }
    ],
    python: [
      { source: "academy/python.html", slug: "course-outline", title: "منهج Python", type: "overview", order: 1 }
    ],
    excel: [
      { source: "academy/excel.html", slug: "course-outline", title: "منهج Microsoft Excel", type: "overview", order: 1 }
    ],
    icdl: [
      { source: "academy/icdl.html", slug: "course-outline", title: "منهج ICDL ومهارات الكمبيوتر", type: "overview", order: 1 }
    ],
    powerpoint: [
      { source: "academy/powerpoint.html", slug: "course-outline", title: "منهج Microsoft PowerPoint", type: "overview", order: 1 }
    ],
    word: [
      { source: "academy/word.html", slug: "course-outline", title: "منهج Microsoft Word", type: "overview", order: 1 }
    ],
    windows: [
      { source: "academy/windows.html", slug: "course-outline", title: "منهج Windows والإنترنت", type: "overview", order: 1 }
    ],
    scratch: [
      { source: "academy/scratch.html", slug: "course-outline", title: "منهج Scratch والبرمجة للأطفال", type: "overview", order: 1 }
    ],
    projects: [
      { source: "academy/projects.html", slug: "course-outline", title: "دليل المشروعات التعليمية", type: "overview", order: 1 }
    ]
  };
  let client = null;
  let courses = [];
  let lessons = [];
  let units = [];
  let selectedSlug = "";
  let editUnitId = "";

  function message(text, error = false) {
    const host = $("pageMessage");
    host.textContent = text;
    host.className = "notice" + (error ? " error" : "");
    host.hidden = !text;
  }

  function youtubeVideoId(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    try {
      const parsed = new URL(raw);
      if (!["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "www.youtu.be", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(parsed.hostname.toLowerCase())) return null;
      let id = parsed.hostname.toLowerCase().includes("youtu.be") ? parsed.pathname.split("/").filter(Boolean)[0] : (parsed.searchParams.get("v") || parsed.pathname.match(/\/(?:embed|shorts|live)\/([^/?]+)/)?.[1] || "");
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    } catch (_) { return null; }
  }


  function updateYoutubeLinkHint() {
    const host = $("lessonYoutubeHint");
    if (!host) return;
    const raw = $("lessonYoutubeUrl").value.trim();
    if (!raw) {
      host.textContent = "أدخل رابط YouTube ليُحفظ تلقائيًا داخل سجل المحاضرة نفسها عند الضغط على «حفظ المحاضرة».";
      host.className = "muted";
      return;
    }
    const videoId = youtubeVideoId(raw);
    if (!videoId) {
      host.textContent = "رابط YouTube غير مكتمل أو غير صالح. راجع الرابط قبل الحفظ.";
      host.className = "notice error";
      return;
    }
    const lessonName = $("lessonTitle").value.trim() || $("lessonSlug").value.trim() || "المحاضرة الحالية";
    host.textContent = "✓ سيتم ربط هذا الفيديو مباشرة بالمحاضرة: " + lessonName + " — وسيظهر أعلى محتوى HTML للطالب.";
    host.className = "notice";
  }

  function validSlug(value, max = 100) {
    return typeof value === "string" &&
      value.length > 0 && value.length <= max &&
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
  }

  function setBusy(button, busy, text) {
    if (!button.dataset.originalText) button.dataset.originalText = button.textContent;
    button.disabled = busy;
    button.textContent = busy ? text : button.dataset.originalText;
  }

  async function verifyAdmin() {
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError) throw userError;
    if (!userData?.user) {
      const next = "admin-course-manager.html" + window.location.search;
      window.location.replace("student-login.html?next=" + encodeURIComponent(next));
      return false;
    }

    const { data: profile, error: profileError } = await client
      .from("profiles")
      .select("role,status,account_state")
      .eq("user_id", userData.user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile || profile.role !== "admin" || profile.status !== "approved" || profile.account_state !== "active") {
      message("هذا القسم مخصص لمدير المنصة المعتمد والنشط فقط.", true);
      return false;
    }

    const { data: allowed, error: adminError } = await client.rpc("is_platform_admin");
    if (adminError) throw adminError;
    if (allowed !== true) {
      message("تعذر تأكيد صلاحية الإدارة من قاعدة البيانات.", true);
      return false;
    }
    return true;
  }

  function fillCourseSelects() {
    const main = $("courseSelect");
    const lesson = $("lessonCourse");
    const options = courses.map((course) => {
      const option = document.createElement("option");
      option.value = course.course_slug;
      option.textContent = course.title + (course.is_active ? "" : " — غير نشط");
      return option;
    });
    main.replaceChildren(...options.map((option) => option.cloneNode(true)));
    lesson.replaceChildren(...options.map((option) => option.cloneNode(true)));
    if (selectedSlug && courses.some((course) => course.course_slug === selectedSlug)) {
      main.value = selectedSlug;
      lesson.value = selectedSlug;
    } else if (courses.length) {
      main.value = courses[0].course_slug;
      lesson.value = courses[0].course_slug;
      selectedSlug = courses[0].course_slug;
    }
  }

  async function loadCourses() {
    const { data, error } = await client
      .from("course_catalog")
      .select("course_slug,title,description,is_active")
      .order("title");
    if (error) throw error;
    courses = Array.isArray(data) ? data : [];
    const requested = new URLSearchParams(window.location.search).get("course");
    if (!selectedSlug || !courses.some((course) => course.course_slug === selectedSlug)) {
      selectedSlug = requested && courses.some((course) => course.course_slug === requested)
        ? requested
        : (courses[0]?.course_slug || "");
    }
    fillCourseSelects();
    if (selectedSlug) await loadSelectedCourse();
    else resetCourseForm();
  }

  function resetCourseForm() {
    $("courseForm").reset();
    $("courseSlug").readOnly = false;
    $("courseActive").checked = true;
    $("saveCourseButton").textContent = "إضافة المقرر";
    $("courseSelect").value = "";
    $("lessonCourse").value = "";
    $("lessonList").replaceChildren();
    $("lessonList").innerHTML = '<div class="empty">أضف أول مقرر لبدء إدارة المحتوى.</div>';
  }

  async function loadSelectedCourse() {
    const course = courses.find((item) => item.course_slug === selectedSlug);
    if (!course) return;
    $("courseSelect").value = selectedSlug;
    $("lessonCourse").value = selectedSlug;
    $("courseSlug").value = course.course_slug;
    $("courseSlug").readOnly = true;
    $("courseTitle").value = course.title || "";
    $("courseDescription").value = course.description || "";
    $("courseActive").checked = course.is_active === true;
    $("saveCourseButton").textContent = "حفظ بيانات المقرر";
    $("openCourseContent").href = selectedSlug === "business-administration"
      ? "academy/business-administration.html"
      : (selectedSlug === "odoo-training"
          ? "academy/odoo-training.html"
          : "student-space.html?course=" + encodeURIComponent(selectedSlug));
    $("openCourseContent").textContent = selectedSlug === "business-administration"
      ? "فتح منهج الإدارة والأعمال"
      : (selectedSlug === "odoo-training" ? "فتح صفحة دورة Odoo" : "فتح المحتوى في مساحة المدير");
    const coverLink = $("manageCourseCover");
    if (coverLink) {
      coverLink.href = "course-preview.html?course=" + encodeURIComponent(selectedSlug) + "&manage_cover=1";
      coverLink.hidden = !selectedSlug;
    }
    const importButton = $("importAcademyButton");
    if (importButton) {
      const importItems = SOURCE_IMPORTS[selectedSlug] || [];
      importButton.hidden = importItems.length === 0;
      importButton.textContent = importItems.length
        ? "استيراد " + importItems.length + " صفحة من الأكاديمية إلى قاعدة البيانات الخاصة"
        : "لا يوجد مصدر أكاديمية مهيأ لهذا المقرر";
      importButton.disabled = importItems.length === 0;
    }
    const importProgress = $("importProgress");
    if (importProgress) importProgress.hidden = true;

    await loadUnits();
    await loadLessons();
  }

  async function loadUnits() {
    const { data, error } = await client
      .from("course_units")
      .select("id,course_slug,unit_slug,title,description,sort_order,is_published")
      .eq("course_slug", selectedSlug)
      .order("sort_order", { ascending: true });
    if (error) throw error;
    units = Array.isArray(data) ? data : [];
    renderUnits();
    renderUnitOptions();
  }

  function renderUnitOptions(selectedId = "") {
    const select = $("lessonUnit");
    if (!select) return;
    const options = [new Option("بدون وحدة — مواد إضافية", "")];
    for (const unit of units) options.push(new Option(unit.sort_order + " · " + unit.title, unit.id));
    select.replaceChildren(...options);
    select.value = selectedId;
  }

  function renderUnits() {
    const host = $("unitList");
    if (!host) return;
    host.replaceChildren();
    if (!units.length) {
      const empty = document.createElement("div");
      empty.className = "empty";
      empty.textContent = "لم تُنشأ وحدات لهذا المقرر بعد. أنشئ الوحدات أولًا، ثم اربط كل محاضرة بالوحدة المناسبة.";
      host.appendChild(empty);
      return;
    }
    for (const unit of units) {
      const row = document.createElement("article");
      row.className = "lesson-row";
      const details = document.createElement("div");
      const title = document.createElement("div");
      title.className = "lesson-title";
      title.textContent = "الوحدة " + unit.sort_order + " · " + unit.title;
      const meta = document.createElement("div");
      meta.className = "lesson-meta";
      meta.textContent = unit.unit_slug + (unit.description ? " · " + unit.description : "");
      const state = document.createElement("span");
      state.className = "status" + (unit.is_published ? " published" : "");
      state.textContent = unit.is_published ? "متاحة للطلاب" : "مسودة";
      details.append(title, meta, state);
      const actions = document.createElement("div");
      actions.className = "lesson-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "secondary";
      edit.textContent = "تعديل";
      edit.addEventListener("click", () => fillUnitForm(unit));
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "danger";
      remove.textContent = "حذف الوحدة";
      remove.addEventListener("click", () => deleteUnit(unit, remove));
      actions.append(edit, remove);
      row.append(details, actions);
      host.appendChild(row);
    }
  }

  function fillUnitForm(unit) {
    editUnitId = unit.id;
    $("unitSlug").value = unit.unit_slug;
    $("unitSlug").readOnly = true;
    $("unitTitle").value = unit.title || "";
    $("unitDescription").value = unit.description || "";
    $("unitSort").value = unit.sort_order || 1;
    $("unitPublish").checked = unit.is_published === true;
    $("saveUnitButton").textContent = "حفظ تعديل الوحدة";
    $("unitForm").scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function resetUnitForm() {
    $("unitForm").reset();
    $("unitSlug").readOnly = false;
    $("unitSort").value = "1";
    $("saveUnitButton").textContent = "إضافة الوحدة";
    editUnitId = "";
  }

  async function saveUnit(event) {
    event.preventDefault();
    const title = $("unitTitle").value.trim();
    const slug = $("unitSlug").value.trim().toLowerCase();
    const description = $("unitDescription").value.trim();
    const sortOrder = Number($("unitSort").value);
    const isPublished = $("unitPublish").checked;
    const button = $("saveUnitButton");
    if (!validSlug(slug, 100)) return message("رمز الوحدة يجب أن يتكون من أحرف إنجليزية صغيرة وأرقام وشرطات فقط.", true);
    if (title.length < 2) return message("اكتب عنوان الوحدة.", true);
    if (!Number.isInteger(sortOrder) || sortOrder < 1 || sortOrder > 9999) return message("ترتيب الوحدة يجب أن يكون من 1 إلى 9999.", true);
    if (!editUnitId && units.some(unit => unit.unit_slug === slug)) return message("رمز الوحدة مستخدم بالفعل.", true);
    setBusy(button, true, "جارٍ حفظ الوحدة...");
    try {
      const values = {
        course_slug: selectedSlug,
        unit_slug: slug,
        title,
        description,
        sort_order: sortOrder,
        is_published: isPublished,
        updated_at: new Date().toISOString()
      };
      let result;
      if (editUnitId) {
        result = await client.from("course_units").update(values).eq("id", editUnitId);
      } else {
        const { data: userData, error: userError } = await client.auth.getUser();
        if (userError || !userData?.user) throw userError || new Error("تعذر التحقق من جلسة المدير.");
        result = await client.from("course_units").insert({ ...values, created_by: userData.user.id });
      }
      if (result.error) throw result.error;
      resetUnitForm();
      await loadUnits();
      message("تم حفظ الوحدة وربطها بالمقرر.");
    } catch (error) {
      message(error.message || "تعذر حفظ الوحدة.", true);
    } finally {
      setBusy(button, false);
    }
  }

  async function deleteUnit(unit, button) {
    if (!window.confirm("حذف الوحدة؟ ستظل محاضراتها محفوظة وستنتقل إلى قسم المواد الإضافية.")) return;
    setBusy(button, true, "جارٍ الحذف...");
    try {
      const { error } = await client.from("course_units").delete().eq("id", unit.id);
      if (error) throw error;
      await loadUnits();
      await loadLessons();
      resetUnitForm();
      message("تم حذف الوحدة. لم يتم حذف أي محاضرة أو ملف.");
    } catch (error) {
      message(error.message || "تعذر حذف الوحدة.", true);
    } finally {
      setBusy(button, false);
    }
  }

  async function loadLessons() {
    const { data, error } = await client
      .from("course_lessons")
      .select("id,course_slug,lesson_slug,title,description,storage_bucket,storage_path,sort_order,is_published,created_at,unit_id,lesson_type,source_path,source_base_url,youtube_url,content_type")
      .eq("course_slug", selectedSlug)
      .order("sort_order", { ascending: true });
    if (error) throw error;
    lessons = Array.isArray(data) ? data : [];
    renderLessons();
  }

  function renderLessons() {
    const host = $("lessonList");
    host.replaceChildren();
    if (!lessons.length) {
      const empty = document.createElement("div");
      empty.className = "empty";
      empty.textContent = "لا توجد محاضرات مسجلة لهذا المقرر حتى الآن. يمكنك إضافة أول محاضرة من النموذج أعلاه.";
      host.appendChild(empty);
      return;
    }

    for (const item of lessons) {
      const row = document.createElement("article");
      row.className = "lesson-row";
      const details = document.createElement("div");
      const title = document.createElement("div");
      title.className = "lesson-title";
      title.textContent = item.title || item.lesson_slug;
      const meta = document.createElement("div");
      meta.className = "lesson-meta";
      const unitName = units.find(unit => unit.id === item.unit_id)?.title || "مواد إضافية";
      meta.textContent = unitName + " · " + item.lesson_slug + " · الترتيب " + item.sort_order +
        (item.youtube_url ? " · فيديو YouTube مرتبط" : "") +
        (item.storage_path ? " · " + item.storage_path : "");
      const state = document.createElement("span");
      state.className = "status" + (item.is_published ? " published" : "");
      state.textContent = item.is_published ? "منشورة للطلاب" : "مسودة / غير منشورة";
      details.append(title, meta, state);

      const actions = document.createElement("div");
      actions.className = "lesson-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "secondary";
      edit.textContent = "تعديل";
      edit.addEventListener("click", () => fillLessonForm(item));

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = item.is_published ? "secondary" : "primary";
      toggle.textContent = item.is_published ? "إلغاء النشر" : "نشر للطلاب";
      toggle.addEventListener("click", () => togglePublication(item, toggle));

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "danger";
      remove.textContent = "حذف";
      remove.addEventListener("click", () => deleteLesson(item, remove));

      actions.append(edit, toggle, remove);
      row.append(details, actions);
      host.appendChild(row);
    }
  }

  function fillLessonForm(item) {
    $("lessonCourse").value = item.course_slug;
    $("lessonCourse").disabled = true;
    $("lessonSlug").value = item.lesson_slug;
    $("lessonSlug").readOnly = true;
    $("lessonTitle").value = item.title || "";
    $("lessonDescription").value = item.description || "";
    $("lessonSort").value = item.sort_order || 1;
    $("lessonPublish").checked = item.is_published === true;
    $("lessonUnit").value = item.unit_id || "";
    $("lessonType").value = item.lesson_type || "lesson";
    $("lessonSourcePath").value = item.source_path || "";
    $("lessonBaseUrl").value = item.source_base_url || "";
    $("lessonFile").value = "";
    $("lessonYoutubeUrl").value = item.youtube_url || "";
    updateYoutubeLinkHint();
    $("saveLessonButton").textContent = "حفظ تعديل المحاضرة";
    $("lessonForm").dataset.editId = item.id;
    $("lessonForm").scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function resetLessonForm() {
    $("lessonForm").reset();
    $("lessonYoutubeUrl").value = "";
    updateYoutubeLinkHint();
    $("lessonSlug").readOnly = false;
    $("lessonCourse").disabled = false;
    $("lessonSort").value = "1";
    $("lessonUnit").value = "";
    $("lessonType").value = "lesson";
    $("lessonSourcePath").value = "";
    $("lessonBaseUrl").value = "https://mohamedafify2025.github.io/mohammed-afify/academy/";
    $("saveLessonButton").textContent = "حفظ المحاضرة";
    delete $("lessonForm").dataset.editId;
    if (selectedSlug) $("lessonCourse").value = selectedSlug;
  }


  async function cloneOdooCourseForNewGroup() {
    const sourceSlug = "odoo-training";
    const targetSlug = "odoo-training-group-02";
    const targetTitle = "دورة تدريب Odoo – المجموعة الجديدة";
    const button = $("cloneOdooGroupButton");
    if (!window.confirm(
      "سيتم إنشاء نسخة مستقلة من دورة Odoo للمجموعة الجديدة، تشمل الوحدات والمحاضرات والاختبارات ونسخ ملفات HTML إلى مسارات تخزين جديدة.\n\n" +
      "ستُحذف روابط YouTube من النسخة الجديدة فقط. وستُنشأ خطة اشتراك داخلية منفصلة بنفس سعر الخطة الأصلية الحالي (2000 جنيه)، دون نقل أي طالب تلقائيًا.\n\n" +
      "لن يتم تعديل الدورة الأصلية أو طلابها. هل تريد المتابعة؟"
    )) return;

    setBusy(button, true, "جارٍ نسخ الكورس...");
    const uploadedPaths = [];
    let courseCreated = false;
    let planId = "";
    let planLinkCreated = false;
    let unitRowsCreated = false;
    let lessonRowsCreated = false;

    try {
      const { data: userData, error: userError } = await client.auth.getUser();
      if (userError || !userData?.user) throw userError || new Error("انتهت جلسة المدير.");

      const { data: targetExists, error: targetError } = await client
        .from("course_catalog").select("course_slug").eq("course_slug", targetSlug).maybeSingle();
      if (targetError) throw targetError;
      if (targetExists) throw new Error("نسخة المجموعة الجديدة موجودة بالفعل. لن ننشئ نسخة مكررة.");

      const { data: sourceCourse, error: sourceCourseError } = await client
        .from("course_catalog")
        .select("course_slug,title,description,is_active,guest_preview_enabled")
        .eq("course_slug", sourceSlug).single();
      if (sourceCourseError) throw sourceCourseError;

      const { data: sourceUnits, error: unitsError } = await client
        .from("course_units")
        .select("unit_slug,title,description,sort_order,is_published")
        .eq("course_slug", sourceSlug).order("sort_order", { ascending: true });
      if (unitsError) throw unitsError;

      const { data: sourceLessons, error: lessonsError } = await client
        .from("course_lessons")
        .select("lesson_slug,title,description,storage_bucket,storage_path,content_type,file_size_bytes,is_published,sort_order,unit_id,lesson_type,source_path,source_base_url,content_html")
        .eq("course_slug", sourceSlug).order("sort_order", { ascending: true });
      if (lessonsError) throw lessonsError;
      if (!Array.isArray(sourceUnits) || !sourceUnits.length || !Array.isArray(sourceLessons) || !sourceLessons.length) {
        throw new Error("لم يتم العثور على الوحدات والمحاضرات كاملة في الكورس الأصلي.");
      }

      const { data: sourcePlan, error: planReadError } = await client
        .from("subscription_plans")
        .select("code,name,description,plan_type,price,currency,duration_days,is_active")
        .eq("code", "odoo").single();
      if (planReadError) throw planReadError;

      const { data: sourcePlanCourse, error: planCourseReadError } = await client
        .from("subscription_plan_courses")
        .select("can_view_course_page,can_watch_video,can_download,can_take_assessments,can_receive_certificate,can_track_progress")
        .eq("plan_id", "6edd3197-2e7a-4946-88a7-f6b250d0dcaa")
        .eq("course_slug", sourceSlug).single();
      if (planCourseReadError) throw planCourseReadError;

      const { error: courseInsertError } = await client.from("course_catalog").insert({
        course_slug: targetSlug,
        title: targetTitle,
        description: (sourceCourse.description || "دورة تدريب Odoo ERP") + " — نسخة مستقلة للمجموعة الجديدة.",
        is_active: true,
        guest_preview_enabled: false
      });
      if (courseInsertError) throw courseInsertError;
      courseCreated = true;

      const unitPayload = sourceUnits.map(unit => ({
        course_slug: targetSlug,
        unit_slug: unit.unit_slug,
        title: unit.title,
        description: unit.description,
        sort_order: unit.sort_order,
        is_published: unit.is_published,
        created_by: userData.user.id
      }));
      const { data: newUnits, error: unitInsertError } = await client
        .from("course_units").insert(unitPayload).select("id,unit_slug");
      if (unitInsertError) throw unitInsertError;
      unitRowsCreated = true;
      const unitIdBySlug = new Map((newUnits || []).map(unit => [unit.unit_slug, unit.id]));
      const sourceUnitSlugById = new Map(sourceUnits.map(unit => [unit.id, unit.unit_slug]));

      for (let i = 0; i < sourceLessons.length; i++) {
        const lesson = sourceLessons[i];
        const progress = "نسخ المحاضرة " + (i + 1) + " من " + sourceLessons.length + ": " + (lesson.title || lesson.lesson_slug);
        message(progress);

        const targetPath = targetSlug + "/" + lesson.lesson_slug + ".html";
        let fileBlob = null;
        const bucket = lesson.storage_bucket || BUCKET;
        const { data: originalFile, error: downloadError } = await client.storage.from(bucket).download(lesson.storage_path);
        if (!downloadError && originalFile) {
          fileBlob = originalFile;
        } else if (typeof lesson.content_html === "string" && lesson.content_html.trim()) {
          fileBlob = new Blob([lesson.content_html], { type: "text/html;charset=UTF-8" });
        } else {
          throw new Error("تعذر تنزيل ملف المحاضرة «" + lesson.title + "»، ولا توجد نسخة HTML محفوظة في سجلها.");
        }

        const { error: uploadError } = await client.storage.from(bucket).upload(targetPath, fileBlob, {
          contentType: "text/html",
          cacheControl: "3600",
          upsert: false
        });
        if (uploadError) throw new Error("تعذر نسخ ملف «" + lesson.title + "»: " + uploadError.message);
        uploadedPaths.push({ bucket, path: targetPath });

        const mappedUnitSlug = lesson.unit_id ? sourceUnitSlugById.get(lesson.unit_id) : null;
        const newUnitId = mappedUnitSlug ? unitIdBySlug.get(mappedUnitSlug) : null;
        if (lesson.unit_id && !newUnitId) throw new Error("تعذر مطابقة الوحدة الخاصة بالمحاضرة «" + lesson.title + "».");

        const lessonPayload = {
          course_slug: targetSlug,
          lesson_slug: lesson.lesson_slug,
          title: lesson.title,
          description: lesson.description,
          storage_bucket: bucket,
          storage_path: targetPath,
          content_type: "text/html",
          file_size_bytes: fileBlob.size || lesson.file_size_bytes || 1,
          is_published: lesson.is_published,
          sort_order: lesson.sort_order,
          created_by: userData.user.id,
          unit_id: newUnitId || null,
          lesson_type: lesson.lesson_type,
          source_path: lesson.source_path,
          source_base_url: lesson.source_base_url,
          content_html: lesson.content_html || null,
          youtube_url: null
        };
        const { error: lessonInsertError } = await client.from("course_lessons").insert(lessonPayload);
        if (lessonInsertError) throw new Error("تعذر إنشاء سجل المحاضرة «" + lesson.title + "»: " + lessonInsertError.message);
        lessonRowsCreated = true;
      }

      const { data: newPlan, error: planInsertError } = await client
        .from("subscription_plans")
        .insert({
          code: "odoo-group-02",
          name: "دورة تدريب Odoo – المجموعة الجديدة",
          description: "خطة اشتراك داخلية مستقلة للمجموعة الجديدة من دورة Odoo.",
          plan_type: sourcePlan.plan_type || "single_course",
          price: sourcePlan.price,
          currency: sourcePlan.currency || "EGP",
          duration_days: sourcePlan.duration_days,
          is_active: true,
          is_public: false,
          created_by: userData.user.id
        })
        .select("id").single();
      if (planInsertError) throw planInsertError;
      planId = newPlan.id;

      const { error: planLinkError } = await client.from("subscription_plan_courses").insert({
        plan_id: planId,
        course_slug: targetSlug,
        ...sourcePlanCourse
      });
      if (planLinkError) throw planLinkError;
      planLinkCreated = true;

      const { data: verifyLessons, error: verifyError } = await client
        .from("course_lessons")
        .select("lesson_slug,youtube_url,storage_bucket,storage_path")
        .eq("course_slug", targetSlug);
      if (verifyError) throw verifyError;
      if ((verifyLessons || []).length !== sourceLessons.length ||
          (verifyLessons || []).some(item => item.youtube_url !== null || !item.storage_path.startsWith(targetSlug + "/"))) {
        throw new Error("لم يكتمل التحقق من استقلال ملفات المحاضرات وروابط الفيديو.");
      }

      selectedSlug = targetSlug;
      await loadCourses();
      $("courseSelect").value = targetSlug;
      await loadSelectedCourse();
      message("تم إنشاء نسخة المجموعة الجديدة بنجاح: " + sourceUnits.length + " وحدات، " + sourceLessons.length +
        " محاضرات، دون روابط فيديو. تم إنشاء خطة اشتراك داخلية مستقلة بسعر " +
        Number(sourcePlan.price).toLocaleString("ar-EG") + " " + (sourcePlan.currency || "EGP") +
        ". لم يتم نقل أي طالب تلقائيًا.");
    } catch (error) {
      const cleanupErrors = [];
      try {
        if (planLinkCreated && planId) await client.from("subscription_plan_courses").delete().eq("plan_id", planId).eq("course_slug", targetSlug);
        if (planId) await client.from("subscription_plans").delete().eq("id", planId);
        if (lessonRowsCreated || courseCreated) await client.from("course_lessons").delete().eq("course_slug", targetSlug);
        if (unitRowsCreated || courseCreated) await client.from("course_units").delete().eq("course_slug", targetSlug);
        if (courseCreated) await client.from("course_catalog").delete().eq("course_slug", targetSlug);
        const byBucket = new Map();
        for (const item of uploadedPaths) {
          const list = byBucket.get(item.bucket) || [];
          list.push(item.path);
          byBucket.set(item.bucket, list);
        }
        for (const [bucket, paths] of byBucket) {
          const { error: removeError } = await client.storage.from(bucket).remove(paths);
          if (removeError) cleanupErrors.push(removeError.message);
        }
      } catch (cleanupError) {
        cleanupErrors.push(cleanupError.message || "تعذر إكمال التنظيف التلقائي.");
      }
      const suffix = cleanupErrors.length ? " ملاحظة: تعذر تنظيف بعض العناصر المؤقتة: " + cleanupErrors.join("؛ ") : "";
      message((error.message || "تعذر نسخ الكورس للمجموعة الجديدة.") + suffix, true);
    } finally {
      setBusy(button, false);
    }
  }

  async function importAcademyContent() {
    const items = SOURCE_IMPORTS[selectedSlug] || [];
    if (!items.length) return message("لا يوجد مصدر أكاديمية محدد لهذا المقرر.", true);
    const button = $("importAcademyButton");
    const progress = $("importProgress");
    if (!window.confirm("سيتم نسخ " + items.length + " صفحة أصلية من الأكاديمية داخل قاعدة بيانات المنصة الخاصة لهذا المقرر. ستُضاف كمسودات ولن تظهر للطلاب قبل نشرها. هل تريد المتابعة؟")) return;

    setBusy(button, true, "جارٍ استيراد صفحات الأكاديمية...");
    progress.hidden = false;
    let completed = 0;
    const failures = [];
    try {
      const { data: userData, error: userError } = await client.auth.getUser();
      if (userError || !userData?.user) throw userError || new Error("انتهت جلسة المدير.");
      const { data: unitRows, error: unitError } = await client
        .from("course_units")
        .select("id,unit_slug")
        .eq("course_slug", selectedSlug);
      if (unitError) throw unitError;
      const unitIds = new Map((Array.isArray(unitRows) ? unitRows : []).map(unit => [unit.unit_slug, unit.id]));
      const { data: existingRows, error: existingError } = await client
        .from("course_lessons")
        .select("id,lesson_slug,is_published,created_by")
        .eq("course_slug", selectedSlug);
      if (existingError) throw existingError;
      const existing = new Map((Array.isArray(existingRows) ? existingRows : []).map(row => [row.lesson_slug, row]));

      for (const item of items) {
        try {
          if (item.unit && !unitIds.has(item.unit)) throw new Error("الوحدة غير موجودة: " + item.unit);
          const response = await fetch(SOURCE_BASE_URL.replace(/academy\/$/, "") + item.source, {
            method: "GET",
            mode: "cors",
            credentials: "omit",
            cache: "no-store"
          });
          if (!response.ok) throw new Error("تعذر تنزيل المصدر (" + response.status + ").");
          const source = await response.text();
          if (!/<html[\s>]/i.test(source) || !/<head[\s>]/i.test(source)) {
            throw new Error("ملف المصدر ليس صفحة HTML صالحة.");
          }
          const blob = new Blob([source], { type: "text/html;charset=UTF-8" });
          if (!blob.size || blob.size > 10 * 1024 * 1024) throw new Error("حجم الملف يتجاوز الحد المسموح به وهو 10 ميجابايت.");
          const storagePath = selectedSlug + "/" + item.slug + ".html";
          const previous = existing.get(item.slug);
          const values = {
            course_slug: selectedSlug,
            lesson_slug: item.slug,
            title: item.title,
            description: "نسخة خاصة مستوردة من " + item.source + ". راجعها قبل النشر.",
            storage_bucket: BUCKET,
            storage_path: storagePath,
            content_type: "text/html",
            content_html: source,
            file_size_bytes: blob.size,
            is_published: previous?.is_published === true,
            sort_order: item.order,
            unit_id: item.unit ? unitIds.get(item.unit) : null,
            lesson_type: item.type,
            source_path: item.source,
            source_base_url: SOURCE_BASE_URL,
            updated_at: new Date().toISOString()
          };
          let saved;
          if (previous?.id) {
            saved = await client.from("course_lessons").update(values).eq("id", previous.id);
          } else {
            saved = await client.from("course_lessons").insert({
              ...values,
              created_by: userData.user.id
            });
          }
          if (saved.error) throw saved.error;
          completed += 1;
          progress.textContent = "تم استيراد " + completed + " من " + items.length + " صفحات: " + item.title;
        } catch (error) {
          failures.push(item.source + ": " + (error?.message || "خطأ غير معروف"));
        }
      }

      await loadSelectedCourse();
      progress.hidden = false;
      progress.textContent = "اكتمل الاستيراد: " + completed + " من " + items.length +
        " صفحة. " + (failures.length ? "تعذر استيراد " + failures.length + " صفحات." : "كل الصفحات أصبحت مسودات خاصة للمراجعة.");
      if (failures.length) {
        console.warn("Academy import failures:", failures);
        message("اكتمل الاستيراد جزئيًا. راجع تفاصيل الأخطاء في سجل المتصفح.", true);
      } else {
        message("تم حفظ صفحات الأكاديمية داخل قاعدة بيانات المنصة كمسودات. لم يتم نشر أي صفحة تلقائيًا.");
      }
    } catch (error) {
      progress.hidden = false;
      progress.textContent = "تعذر إتمام الاستيراد.";
      message(error.message || "تعذر استيراد محتوى الأكاديمية.", true);
    } finally {
      setBusy(button, false);
      button.textContent = "استيراد " + items.length + " صفحة من الأكاديمية إلى قاعدة البيانات الخاصة";
    }
  }

  async function saveCourse(event) {
    event.preventDefault();
    const slug = $("courseSlug").value.trim().toLowerCase();
    const title = $("courseTitle").value.trim();
    const description = $("courseDescription").value.trim();
    const isActive = $("courseActive").checked;
    const button = $("saveCourseButton");

    if (!validSlug(slug, 80)) return message("رمز المقرر يجب أن يتكون من أحرف إنجليزية صغيرة وأرقام وشرطات فقط.", true);
    if (title.length < 2) return message("اكتب اسمًا واضحًا للمقرر.", true);

    setBusy(button, true, "جارٍ الحفظ...");
    try {
      const exists = courses.some((course) => course.course_slug === slug);
      const result = exists
        ? await client.from("course_catalog").update({ title, description, is_active: isActive, updated_at: new Date().toISOString() }).eq("course_slug", slug)
        : await client.from("course_catalog").insert({ course_slug: slug, title, description, is_active: isActive });
      if (result.error) throw result.error;

      selectedSlug = slug;
      await loadCourses();
      message(exists ? "تم حفظ بيانات المقرر." : "تم إنشاء المقرر الجديد.");
    } catch (error) {
      message(error.message || "تعذر حفظ بيانات المقرر.", true);
    } finally {
      setBusy(button, false);
    }
  }

  async function saveLesson(event) {
    event.preventDefault();
    const courseSlug = $("lessonCourse").value;
    const lessonSlug = $("lessonSlug").value.trim().toLowerCase();
    const title = $("lessonTitle").value.trim();
    const description = $("lessonDescription").value.trim();
    const sortOrder = Number($("lessonSort").value);
    const isPublished = $("lessonPublish").checked;
    const unitId = $("lessonUnit").value || null;
    const lessonType = $("lessonType").value;
    const sourcePath = $("lessonSourcePath").value.trim();
    const sourceBaseUrl = $("lessonBaseUrl").value.trim();
    const file = $("lessonFile").files?.[0] || null;
    const youtubeUrl = $("lessonYoutubeUrl").value.trim();
    const youtubeId = youtubeVideoId(youtubeUrl);
    const editId = $("lessonForm").dataset.editId || "";
    const button = $("saveLessonButton");

    if (!courses.some((course) => course.course_slug === courseSlug)) return message("اختر مقررًا صحيحًا.", true);
    if (!editId && lessons.some((item) => item.course_slug === courseSlug && item.lesson_slug === lessonSlug)) {
      return message("رمز هذه المحاضرة مستخدم بالفعل داخل المقرر. اختر رمزًا آخر أو افتح المحاضرة الحالية للتعديل.", true);
    }
    if (!validSlug(lessonSlug)) return message("رمز المحاضرة يجب أن يتكون من أحرف إنجليزية صغيرة وأرقام وشرطات فقط.", true);
    if (title.length < 2) return message("اكتب عنوانًا واضحًا للمحاضرة.", true);
    if (!Number.isInteger(sortOrder) || sortOrder < 1 || sortOrder > 9999) return message("ترتيب المحاضرة يجب أن يكون رقمًا من 1 إلى 9999.", true);
    if (youtubeUrl && !youtubeId) return message("رابط YouTube غير صالح. استخدم رابط فيديو مباشر مثل youtu.be أو youtube.com/watch?v=...", true);
    if (file && (!file.name.toLowerCase().endsWith(".html") || file.size > 10 * 1024 * 1024)) {
      return message("اختر ملف HTML صالحًا لا يتجاوز حجمه 10 ميجابايت.", true);
    }
    if (unitId && !units.some(unit => unit.id === unitId)) return message("الوحدة المحددة غير موجودة في هذا المقرر.", true);
    if (!["overview","lesson","assessment","resource"].includes(lessonType)) return message("نوع المادة غير صالح.", true);
    if (sourceBaseUrl) {
      try {
        const parsed = new URL(sourceBaseUrl);
        if (!["https:","http:"].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error("invalid");
      } catch (_) {
        return message("رابط مجلد موارد المحاضرة غير صالح.", true);
      }
    }
    if (!editId && !file && !youtubeUrl) return message("أضف رابط YouTube أو اختر ملف HTML للمحاضرة.", true);
    const editingLesson = editId ? lessons.find((item) => item.id === editId) : null;
    if (editId && !file && !youtubeUrl && editingLesson?.content_type === "video/youtube") return message("لا يمكن حذف رابط الفيديو دون إضافة ملف HTML بديل للمحاضرة.", true);

    setBusy(button, true, "جارٍ حفظ المحاضرة في قاعدة البيانات...");
    try {
      const existingLesson = editId ? lessons.find((item) => item.id === editId) : null;
      const storageBucket = existingLesson?.storage_bucket || BUCKET;
      const storagePath = existingLesson?.storage_path || (courseSlug + "/" + lessonSlug + ".html");
      let contentHtml = null;
      if (file) {
        contentHtml = await file.text();
        if (!/<html[\s>]/i.test(contentHtml) || !/<head[\s>]/i.test(contentHtml)) {
          throw new Error("ملف المحاضرة ليس صفحة HTML صالحة.");
        }
      }

      const values = {
        course_slug: courseSlug,
        lesson_slug: lessonSlug,
        title,
        description,
        storage_bucket: storageBucket,
        storage_path: storagePath,
        // The database constraint keeps lesson records as text/html; YouTube is stored in youtube_url.
        content_type: "text/html",
        youtube_url: youtubeUrl || null,
        file_size_bytes: file?.size || undefined,
        is_published: isPublished,
        sort_order: sortOrder,
        unit_id: unitId,
        lesson_type: lessonType,
        source_path: sourcePath || null,
        source_base_url: sourceBaseUrl || null,
        updated_at: new Date().toISOString()
      };
      if (file) values.content_html = contentHtml;

      let result;
      if (editId) {
        result = await client.from("course_lessons")
          .update(values)
          .eq("id", editId)
          .select("id,course_slug,lesson_slug,youtube_url")
          .maybeSingle();
      } else {
        const { data: userData, error: userError } = await client.auth.getUser();
        if (userError || !userData?.user) throw userError || new Error("تعذر التحقق من جلسة المدير.");
        result = await client.from("course_lessons")
          .insert({ ...values, created_by: userData.user.id })
          .select("id,course_slug,lesson_slug,youtube_url")
          .single();
      }
      if (result.error) throw result.error;
      if (!result.data) {
        throw new Error("لم يتم تحديث سجل المحاضرة. تحقق من صلاحيات المدير ثم أعد المحاولة.");
      }
      if ((result.data.youtube_url || null) !== (youtubeUrl || null)) {
        throw new Error("تم حفظ المحاضرة لكن لم يتم تأكيد حفظ رابط الفيديو. أعد المحاولة.");
      }

      selectedSlug = courseSlug;
      await loadLessons();
      await loadUnits();
      resetLessonForm();
      message(editId ? "تم تحديث المحاضرة وبياناتها." : "تمت إضافة المحاضرة بنجاح.");
    } catch (error) {
      message(error.message || "تعذر حفظ المحاضرة.", true);
    } finally {
      setBusy(button, false);
    }
  }

  async function togglePublication(item, button) {
    setBusy(button, true, "جارٍ التحديث...");
    try {
      const { error } = await client.from("course_lessons")
        .update({ is_published: !item.is_published, updated_at: new Date().toISOString() })
        .eq("id", item.id);
      if (error) throw error;
      await loadLessons();
      message(item.is_published ? "تم إلغاء نشر المحاضرة؛ تظل متاحة للمدير." : "تم نشر المحاضرة للطلاب المصرّح لهم.");
    } catch (error) {
      message(error.message || "تعذر تغيير حالة النشر.", true);
    } finally {
      setBusy(button, false);
    }
  }

  async function deleteLesson(item, button) {
    if (!window.confirm("هل تريد حذف المحاضرة وملفها نهائيًا؟")) return;
    setBusy(button, true, "جارٍ الحذف...");
    try {
      const { error: storageError } = await client.storage.from(item.storage_bucket).remove([item.storage_path]);
      if (storageError) throw storageError;
      const { error } = await client.from("course_lessons").delete().eq("id", item.id);
      if (error) throw error;
      await loadLessons();
      resetLessonForm();
      message("تم حذف المحاضرة وملفها من التخزين الخاص.");
    } catch (error) {
      message(error.message || "تعذر حذف المحاضرة.", true);
    } finally {
      setBusy(button, false);
    }
  }

  function prepareRequestedLesson() {
    const params = new URLSearchParams(window.location.search);
    const prepare = params.get("prepare");
    if (selectedSlug !== "odoo-training") return;

    if (prepare === "odoo-accounting-foundations-02") {
      const existingSecond = lessons.find((item) => item.lesson_slug === "lesson-02-accounting-foundations");
      if (existingSecond) {
        fillLessonForm(existingSecond);
        message("تم تجهيز المحاضرة الثانية. اختر ملف HTML المحاضرة الثانية من جهازك ثم اضغط «حفظ تعديل المحاضرة». سيُحفظ المحتوى في قاعدة البيانات كمسودة، ولن يُنشر للطلاب تلقائيًا.");
        return;
      }
      $("lessonCourse").value = "odoo-training";
      $("lessonSlug").value = "lesson-02-accounting-foundations";
      $("lessonTitle").value = "المحاضرة الثانية: التأسيس المحاسبي وإعداد المنتجات داخل Odoo";
      $("lessonDescription").value = "محاضرة تفاعلية عن شجرة الحسابات واليوميات وفئات المنتجات وإعداد المنتجات، مع تطبيق متكامل على شركة مقاولات واختبار وتكليف عملي.";
      $("lessonSort").value = "2";
      const secondUnit = units.find((unit) => unit.unit_slug === "unit-02-accounting-foundations");
      $("lessonUnit").value = secondUnit?.id || "";
      $("lessonType").value = "lesson";
      $("lessonSourcePath").value = "";
      $("lessonBaseUrl").value = "";
      $("lessonPublish").checked = false;
      $("lessonForm").scrollIntoView({ behavior: "smooth", block: "center" });
      message("تم تجهيز بيانات المحاضرة الثانية. اختر ملف HTML من جهازك ثم احفظه؛ سيبقى المحتوى مسودة خاصة حتى تراجعه وتنشره بنفسك.");
      return;
    }

    if (prepare !== "odoo-business-flow-01") return;
    const existing = lessons.find((item) => item.lesson_slug === "lesson-01-business-flow");
    if (existing) {
      fillLessonForm(existing);
      message("المحاضرة مسجلة بالفعل. اختر ملف HTML الجديد فقط إذا كنت تريد استبدال النسخة الحالية، ثم احفظ التعديل.");
      return;
    }

    $("lessonCourse").value = "odoo-training";
    $("lessonSlug").value = "lesson-01-business-flow";
    $("lessonTitle").value = "المحاضرة الأولى: فهم دورة العمل في الشركات وأثرها على المحاسبة";
    $("lessonDescription").value = "محاضرة تفاعلية عن ترابط الإدارات التشغيلية وأثرها المحاسبي في Odoo 19، تتضمن مثال مقاولات تفاعليًا وقائمة مراجعة واختبارًا من 10 أسئلة.";
    $("lessonSort").value = "1";
    const firstUnit = units.find((unit) => unit.unit_slug === "unit-01-business-flow");
    $("lessonUnit").value = firstUnit?.id || "";
    $("lessonType").value = "lesson";
    $("lessonSourcePath").value = "";
    $("lessonBaseUrl").value = "";
    $("lessonPublish").checked = true;
    $("lessonForm").scrollIntoView({ behavior: "smooth", block: "center" });
    message("تم تجهيز بيانات المحاضرة الأولى. اختر ملف HTML المحسّن من جهازك ثم اضغط «حفظ المحاضرة» ليُحفظ المحتوى داخل قاعدة البيانات الخاصة.");
  }

  async function boot() {
    if (!window.supabase?.createClient ||
        !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) ||
        window.isMembershipPublicKey?.(key) !== true) {
      message("إعداد الاتصال بالمنصة غير مكتمل.", true);
      return;
    }

    client = window.supabase.createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    const allowed = await verifyAdmin();
    if (!allowed) return;

    await loadCourses();
    resetUnitForm();
    resetLessonForm();
    $("managerContent").hidden = false;
    if (!courses.length) {
      message("تم التحقق من المدير. ابدأ بإضافة أول مقرر ثم أضف المحاضرات.");
    } else if (new URLSearchParams(window.location.search).get("prepare") && selectedSlug === "odoo-training") {
      prepareRequestedLesson();
    } else {
      message("تم التحقق من صلاحية المدير. لديك تحكم كامل في جميع المقررات والمحاضرات والملفات المنشورة والمسودات.");
    }
  }

  $("courseSelect").addEventListener("change", () => {
    selectedSlug = $("courseSelect").value;
    loadSelectedCourse().catch((error) => message(error.message || "تعذر تحميل المقرر.", true));
  });
  $("lessonCourse").addEventListener("change", () => {
    if (!$("lessonForm").dataset.editId) {
      selectedSlug = $("lessonCourse").value;
      $("courseSelect").value = selectedSlug;
      loadSelectedCourse().catch((error) => message(error.message || "تعذر تحميل المقرر.", true));
    }
  });
  $("courseForm").addEventListener("submit", saveCourse);
  $("unitForm").addEventListener("submit", saveUnit);
  $("importAcademyButton").addEventListener("click", () => importAcademyContent());
  $("cloneOdooGroupButton").addEventListener("click", cloneOdooCourseForNewGroup);
  $("newUnitButton").addEventListener("click", resetUnitForm);
  $("lessonForm").addEventListener("submit", saveLesson);
  $("lessonYoutubeUrl").addEventListener("input", updateYoutubeLinkHint);
  $("lessonTitle").addEventListener("input", updateYoutubeLinkHint);
  $("lessonSlug").addEventListener("input", updateYoutubeLinkHint);
  $("newCourseButton").addEventListener("click", () => {
    $("courseForm").reset();
    $("courseSlug").readOnly = false;
    $("courseActive").checked = true;
    $("courseSlug").value = "";
    $("courseTitle").value = "";
    $("courseDescription").value = "";
    $("saveCourseButton").textContent = "إضافة المقرر";
    $("courseSlug").focus();
  });
  $("resetLessonButton").addEventListener("click", resetLessonForm);
  $("logoutButton").addEventListener("click", async () => {
    if (client) await client.auth.signOut();
    window.location.replace("student-login.html");
  });

  boot().catch((error) => message(error.message || "تعذر فتح إدارة المقررات.", true));
})();
