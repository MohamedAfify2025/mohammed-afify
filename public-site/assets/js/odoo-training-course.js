(() => {
"use strict";
const $=id=>document.getElementById(id),cfg=window.MEMBERSHIP_CONFIG||{},apiUrl=String(cfg.supabaseUrl||"").trim(),key=String(cfg.supabasePublishableKey||cfg.supabaseAnonKey||"").trim(),slug="odoo-training";
let db=null,admin=false,units=[],lessons=[],frameUrl="";
function note(text,kind=""){const box=$("accessStatus");box.hidden=!text;box.textContent=text;box.className="access-status"+(kind?" "+kind:"");}
function denied(text){const main=document.querySelector(".odoo-main");main.replaceChildren();const card=document.createElement("section");card.className="intro-card";const h=document.createElement("h1");h.textContent="محتوى الدورة غير متاح لهذا الحساب";const p=document.createElement("p");p.textContent=text;const login=document.createElement("a");login.className="action teal";login.href="../student-login.html?next="+encodeURIComponent("academy/odoo-training.html");login.textContent="تسجيل الدخول";const back=document.createElement("a");back.className="action light";back.href="../student-space.html?course=odoo-training";back.textContent="مساحتي التعليمية";card.append(h,p,login,back);main.append(card);}
async function studentHasAccess(){let result=await db.rpc("get_my_course_permissions_v2");if(result.error){const missing=result.error.code==="PGRST202"||/get_my_course_permissions_v2.*(not found|does not exist)|could not find the function/i.test(result.error.message||"");if(!missing)throw result.error;result=await db.rpc("get_my_active_courses_v2");}if(result.error)throw result.error;return(Array.isArray(result.data)?result.data:[]).some(x=>x.course_slug===slug&&(x.can_view_course_page===true||typeof x.can_view_course_page==="undefined"));}
async function verify(){if(!window.supabase?.createClient||!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(apiUrl)||window.isMembershipPublicKey?.(key)!==true)throw new Error("إعداد الاتصال الآمن بالمنصة غير مكتمل.");db=window.supabase.createClient(apiUrl,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});const{data:userData,error:userError}=await db.auth.getUser();if(userError)throw userError;if(!userData?.user){location.replace("../student-login.html?next="+encodeURIComponent("academy/odoo-training.html"));return false;}const{data:profile,error:profileError}=await db.from("profiles").select("role,status,account_state").eq("user_id",userData.user.id).maybeSingle();if(profileError)throw profileError;if(!profile)throw new Error("لم يتم العثور على ملف الحساب.");if(profile.role==="admin"){if(profile.status!=="approved"||profile.account_state!=="active")throw new Error("حساب المدير غير نشط أو غير معتمد.");const{data:ok,error}=await db.rpc("is_platform_admin");if(error)throw error;if(ok!==true)throw new Error("لم يتم تأكيد صلاحية مدير المنصة.");admin=true;}else if(profile.role==="student"){if(profile.status!=="approved"||profile.account_state!=="active")throw new Error("يجب اعتماد الحساب وتفعيله قبل فتح محتوى الدورة.");if(!await studentHasAccess())throw new Error("لا توجد صلاحية مشاهدة مفعّلة لدورة Odoo في حسابك. راجع إدارة الاشتراكات أو تواصل مع الإدارة.");}else throw new Error("هذه الصفحة متاحة للمدير والمتدربين المعتمدين فقط.");if(admin){$("adminDashboardLink").hidden=false;$("adminCourseManagerLink").hidden=false;note("تم التحقق من صلاحية مدير المنصة. يمكنك مراجعة كل محتوى الدورة وإدارة المحاضرات.","admin");}else note("مرحبًا بك في دورة Odoo. تم التحقق من صلاحية الوصول إلى محتوى الدورة.");return true;}
function getYouTubeVideoId(value){
  try{
    const url=new URL(String(value||""));
    if(url.protocol!=="https:")return "";
    const host=url.hostname.toLowerCase().replace(/^www\./,"");
    let id="";
    if(host==="youtu.be")id=url.pathname.split("/").filter(Boolean)[0]||"";
    else if(host==="youtube.com"||host==="m.youtube.com"||host==="youtube-nocookie.com"){
      if(url.pathname==="/watch")id=url.searchParams.get("v")||"";
      else if(/^\/(embed|shorts)\//.test(url.pathname))id=url.pathname.split("/")[2]||"";
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id)?id:"";
  }catch{return "";}
}
function showLessonVideo(lesson){
  const wrap=$("lessonVideoWrap"),frame=$("lessonVideoFrame"),link=$("lessonYoutubeOpen");
  const videoId=getYouTubeVideoId(lesson.youtube_url);
  if(!wrap||!frame||!link)return;
  if(!videoId){
    frame.src="about:blank";
    wrap.hidden=true;
    return;
  }
  frame.src="https://www.youtube-nocookie.com/embed/"+videoId+"?rel=0";
  link.href=lesson.youtube_url;
  wrap.hidden=false;
}
function openLesson(lesson,button){
  if(button)button.disabled=true;
  note("جارٍ تحميل المحاضرة والفيديو...");
  (async()=>{
    const{data:contentRow,error:contentError}=await db.from("course_lessons").select("content_html,storage_bucket,storage_path").eq("id",lesson.id).maybeSingle();
    if(contentError)throw contentError;
    let source=typeof contentRow?.content_html==="string"?contentRow.content_html:"";
    const videoId=getYouTubeVideoId(lesson.youtube_url);
    if(!source.trim()){
      const bucket=contentRow?.storage_bucket||lesson.storage_bucket;
      const path=contentRow?.storage_path||lesson.storage_path;
      if(bucket&&path){
        const{data,error}=await db.storage.from(bucket).download(path);
        if(error||!data){if(!videoId)throw error||new Error("لم يتم العثور على محتوى هذه المحاضرة في قاعدة البيانات أو التخزين الخاص.");}
        else source=await data.text();
      }else if(!videoId)throw new Error("لم يتم العثور على محتوى HTML أو فيديو لهذه المحاضرة.");
    }
    if(source.trim()&&(!/<html[\s>]/i.test(source)||!/<head[\s>]/i.test(source)))throw new Error("ملف المحاضرة ليس صفحة HTML صالحة.");
    if(!source.trim()&&!videoId)throw new Error("لا يوجد محتوى HTML أو فيديو مرتبط بهذه المحاضرة.");
    const bridge='<script>(function(){var k="sc_reader_size_v2",v="medium";try{var x=parent.localStorage.getItem(k);if(["small","medium","large","xlarge"].indexOf(x)>=0)v=x;}catch(e){}var d={};d[k]=v;var s={getItem:function(n){return Object.prototype.hasOwnProperty.call(d,n)?d[n]:null;},setItem:function(n,x){d[n]=String(x);if(n===k){try{parent.localStorage.setItem(n,String(x));}catch(e){}}},removeItem:function(n){delete d[n];try{parent.localStorage.removeItem(n);}catch(e){}}};try{Object.defineProperty(window,"localStorage",{configurable:true,value:s});}catch(e){window.localStorage=s;}})();</'+'script>';
    const injected=source?source.replace(/<head\b[^>]*>/i,h=>h+bridge):"";
    if(source&&injected===source)throw new Error("تعذر تهيئة ملف المحاضرة.");
    const frame=$("lessonFrame");
    frame.src="about:blank";
    frame.hidden=!source.trim();
    if(frameUrl)URL.revokeObjectURL(frameUrl);
    frameUrl="";
    if(source.trim()){
      const blob=new Blob([injected],{type:"text/html;charset=utf-8"});
      frameUrl=URL.createObjectURL(blob);
      frame.src=frameUrl;
    }
    $("lessonTitle").textContent=lesson.title||"المحاضرة";
    showLessonVideo(lesson);
    $("lessonViewer").classList.add("open");
    $("lessonViewer").scrollIntoView({behavior:"smooth",block:"start"});
    note(lesson.youtube_url&&source.trim()?"تم فتح فيديو YouTube ومحتوى المحاضرة داخل صفحة الدورة.":(lesson.youtube_url?"تم فتح فيديو المحاضرة من YouTube.":"تم فتح محتوى المحاضرة التفاعلي."));
  })().catch(e=>note(e.message||"تعذر فتح المحاضرة.","error")).finally(()=>{if(button)button.disabled=false;});
}function addLesson(lesson,host){const row=document.createElement("div");row.className="lesson-entry";const copy=document.createElement("div");copy.className="lesson-entry-copy";const title=document.createElement("strong");title.textContent=lesson.title||lesson.lesson_slug;const small=document.createElement("small");const kind=lesson.lesson_type==="assessment"?"اختبار":lesson.lesson_type==="resource"?"مادة إضافية":lesson.lesson_type==="overview"?"نظرة عامة":"محاضرة";small.textContent=kind+(lesson.youtube_url?" · فيديو YouTube":"")+(admin&&!lesson.is_published?" · مسودة للمدير فقط":"");copy.append(title,small);const button=document.createElement("button");button.type="button";button.className="lesson-open";button.textContent=lesson.youtube_url?"فتح المحاضرة + الفيديو":"فتح المحتوى";button.addEventListener("click",()=>openLesson(lesson,button));row.append(copy,button);host.append(row);}
function render(){const host=$("unitGrid");host.replaceChildren();$("unitCount").textContent=units.length;$("lessonCount").textContent=lessons.length;if(!units.length){$("curriculumMessage").textContent="لم تُنشأ وحدات تعليمية لهذا المقرر بعد.";return;}for(const unit of units){const card=document.createElement("article");card.className="unit-card";const top=document.createElement("div");top.className="unit-top";const number=document.createElement("span");number.className="unit-number";number.textContent=String(unit.sort_order).padStart(2,"0");const h=document.createElement("h3");h.textContent=unit.title;top.append(number,h);const p=document.createElement("p");p.textContent=unit.description||"موضوعات الوحدة والمحاضرات التطبيقية.";const count=document.createElement("span");count.className="lesson-count";const list=document.createElement("div");list.className="lesson-list";const items=lessons.filter(x=>x.unit_id===unit.id).sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));count.textContent=items.length+" مادة تعليمية";if(items.length)items.forEach(x=>addLesson(x,list));else{const empty=document.createElement("div");empty.className="empty";empty.textContent=admin?"الوحدة جاهزة. أضف ملف المحاضرة من إدارة محتوى الدورة ليظهر هنا.":"سيظهر محتوى الوحدة هنا بعد نشر المحاضرة.";list.append(empty);}card.append(top,p,count,list);host.append(card);}const loose=lessons.filter(x=>!x.unit_id);if(loose.length){const card=document.createElement("article");card.className="unit-card";const h=document.createElement("h3");h.textContent="مواد إضافية";const list=document.createElement("div");list.className="lesson-list";loose.forEach(x=>addLesson(x,list));card.append(h,list);host.append(card);}$("curriculumMessage").hidden=true;host.hidden=false;}
async function boot(){try{if(!await verify())return;const{data:course,error}=await db.from("course_catalog").select("title,description,is_active").eq("course_slug",slug).maybeSingle();if(error)throw error;if(!course||(!course.is_active&&!admin))throw new Error("الدورة غير منشورة أو غير متاحة حاليًا.");$("courseTitle").textContent=course.title||"دورة تدريب Odoo ERP";$("courseDescription").textContent=course.description||$("courseDescription").textContent;let uq=db.from("course_units").select("id,unit_slug,title,description,sort_order,is_published").eq("course_slug",slug).order("sort_order",{ascending:true}),lq=db.from("course_lessons").select("id,course_slug,lesson_slug,title,description,storage_bucket,storage_path,sort_order,is_published,unit_id,lesson_type,youtube_url").eq("course_slug",slug).order("sort_order",{ascending:true});if(!admin){uq=uq.eq("is_published",true);lq=lq.eq("is_published",true);}const[ur,lr]=await Promise.all([uq,lq]);if(ur.error)throw ur.error;if(lr.error)throw lr.error;units=Array.isArray(ur.data)?ur.data:[];lessons=Array.isArray(lr.data)?lr.data:[];render();const requested=new URLSearchParams(location.search).get("lesson");if(requested){const item=lessons.find(x=>x.lesson_slug===requested);if(item)openLesson(item,null);}}catch(e){denied(e.message||"تعذر تحميل الدورة الآن.");}}
$("toggleIntro").addEventListener("click",()=>{const wrap=$("introFrameWrap"),open=!wrap.classList.contains("open");if(open&&!$("introFrame").src)$("introFrame").src="../odoo-training-intro.html";wrap.classList.toggle("open",open);$("toggleIntro").setAttribute("aria-expanded",String(open));$("toggleIntro").textContent=open?"إخفاء المقدمة":"عرض المقدمة";});
$("closeLesson").addEventListener("click",()=>{$("lessonViewer").classList.remove("open");$("lessonFrame").src="about:blank";$("lessonVideoFrame").src="about:blank";$("lessonVideoWrap").hidden=true;if(frameUrl)URL.revokeObjectURL(frameUrl);frameUrl="";});
boot();
})();