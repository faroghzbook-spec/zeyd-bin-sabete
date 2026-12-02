
/* ==================================================
   مؤسسه قرآنی زید بن ثابت
   نسخه توسعه‌یافته اتصال به Supabase
   ================================================== */

// 1. تنظیمات اتصال
const SUPABASE_URL = "https://ccssfkpfogzfyznzfbyt.supabase.co";
const SUPABASE_KEY = "sb_publishable_jqzS79_2gEzLwsgrD5klrQ_DsOsqAW1";

const db = window.supabase?.createClient
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

// 2. متغیرهای اصلی
const $ = id => document.getElementById(id);

let currentUser = null;
let currentGrades = [];
let studentEnrollments = [];
let currentClasses = [];

const subjects = [
  "حفظ و روان‌خوانی قرآن",
  "تجوید تخصصی",
  "سیره و داستان‌های اسلامی",
  "حدیث و آداب اسلامی",
  "مفاهیم و تدبر قرآن",
  "آموزش زبان عربی"
];

// 3. ابزارهای عمومی
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function showMessage(id, message) {
  const element = $(id);
  if (element) element.textContent = message;
}

function toast(message) {
  const element = $("toast");
  if (!element) return;

  element.textContent = message;
  element.classList.add("show");

  setTimeout(() => element.classList.remove("show"), 3000);
}

function ensureDatabase(messageId = "loginMessage") {
  if (db) return true;

  showMessage(
    messageId,
    "ارتباط با پایگاه داده برقرار نیست. اتصال را بررسی کنید."
  );

  return false;
}

function getRoleLabel(role) {
  return ({
    main_admin: "مدیر اصلی مؤسسه",
    admin: "مدیر",
    teacher: "استاد",
    student: "هنرجو"
  })[role] || "کاربر";
}

function isAdmin() {
  return currentUser &&
    ["main_admin", "admin"].includes(currentUser.role);
}

function isMainAdmin() {
  return currentUser?.role === "main_admin";
}

function isStaff() {
  return currentUser &&
    ["main_admin", "admin", "teacher"].includes(currentUser.role);
}

// 4. پنجره ورود
function openModal() {
  $("loginModal")?.classList.add("show");
  $("loginModal")?.setAttribute("aria-hidden", "false");
}

function closeModal() {
  $("loginModal")?.classList.remove("show");
  $("loginModal")?.setAttribute("aria-hidden", "true");
}

["openLoginTop", "openLoginBottom"].forEach(id => {
  $(id)?.addEventListener("click", openModal);
});

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", closeModal);
});

$("loginModal")?.addEventListener("click", event => {
  if (event.target === $("loginModal")) closeModal();
});

// 5. منوی موبایل
$("menuToggle")?.addEventListener("click", () => {
  $("mainNav")?.classList.toggle("open");
});

document.querySelectorAll("#mainNav a").forEach(link => {
  link.addEventListener("click", () => {
    $("mainNav")?.classList.remove("open");
  });
});

// 6. دریافت پروفایل
async function getUserProfile(userId) {
  const { data, error } = await db
    .from("profiles")
    .select("id, full_name, username, role")
    .eq("id", userId)
    .single();

  if (error) throw error;
  return data;
}

// 7. ورود
async function login(event) {
  event.preventDefault();

  if (!ensureDatabase()) return;

  const username = $("loginUser")?.value.trim();
  const password = $("loginPass")?.value;
  const selectedRole = $("loginRole")?.value;

  if (!username || !password) {
    showMessage("loginMessage", "اطلاعات ورود را کامل کنید.");
    return;
  }

  showMessage("loginMessage", "در حال بررسی اطلاعات...");

  try {
    // در این نسخه، فیلد نام کاربری باید ایمیل حساب Supabase باشد.
    const { data, error } = await db.auth.signInWithPassword({
      email: username,
      password
    });

    if (error) throw error;

    const profile = await getUserProfile(data.user.id);

    if (
      profile.role !== selectedRole &&
      !(selectedRole === "admin" && profile.role === "main_admin")
    ) {
      await db.auth.signOut();
      showMessage("loginMessage", "نوع حساب انتخاب‌شده صحیح نیست.");
      return;
    }

    currentUser = profile;

    closeModal();

    $("dashboard")?.classList.add("show");
    $("dashboard")?.setAttribute("aria-hidden", "false");

    showMessage("loginMessage", "");

    await renderDashboard();

  } catch (error) {
    console.error("Login error:", error);
    showMessage(
      "loginMessage",
      "ورود ناموفق بود. ایمیل و رمز عبور را بررسی کنید."
    );
  }
}

$("loginForm")?.addEventListener("submit", login);

// 8. دریافت کلاس‌ها
async function loadClasses() {
  const { data, error } = await db
    .from("classes")
    .select("id, title, description, teacher_id, created_at")
    .order("created_at", { ascending: false });

  if (error) throw error;

  currentClasses = data || [];

  if (currentUser.role === "teacher") {
    currentClasses = currentClasses.filter(
      item => item.teacher_id === currentUser.id
    );
  }

  return currentClasses;
}

// 9. دریافت هنرجویان فرم ثبت نمره
async function loadStudentsForGradeForm() {
  const select = $("gradeStudent");
  if (!select) return;

  select.innerHTML = '<option value="">در حال دریافت هنرجویان...</option>';

  try {
    const { data: enrollments, error } = await db
      .from("enrollments")
      .select("id, class_id, student_id");

    if (error) throw error;

    await loadClasses();

    const classMap = new Map(
      currentClasses.map(item => [item.id, item])
    );

    studentEnrollments = (enrollments || []).filter(
      item => classMap.has(item.class_id)
    );

    const studentIds = [
      ...new Set(studentEnrollments.map(item => item.student_id))
    ];

    if (!studentIds.length) {
      select.innerHTML = '<option value="">هنرجویی ثبت نشده است</option>';
      return;
    }

    const { data: profiles, error: profileError } = await db
      .from("profiles")
      .select("id, full_name")
      .in("id", studentIds);

    if (profileError) throw profileError;

    const profileMap = new Map(
      (profiles || []).map(item => [item.id, item])
    );

    select.innerHTML = '<option value="">انتخاب هنرجو</option>';

    studentEnrollments.forEach(enrollment => {
      const profile = profileMap.get(enrollment.student_id);
      const classInfo = classMap.get(enrollment.class_id);

      if (!profile || !classInfo) return;

      const option = document.createElement("option");
      option.value = `${enrollment.student_id}|${enrollment.class_id}`;
      option.textContent = `${profile.full_name} ـ ${classInfo.title}`;

      select.appendChild(option);
    });

  } catch (error) {
    console.error("Student loading error:", error);
    select.innerHTML = '<option value="">خطا در دریافت هنرجویان</option>';
  }
}

// 10. دریافت نمره‌ها
async function loadGrades() {
  let query = db
    .from("grades")
    .select(`
      id,
      class_id,
      student_id,
      teacher_id,
      title,
      score,
      description,
      assessed_on,
      created_at
    `)
    .order("created_at", { ascending: false });

  if (currentUser.role === "student") {
    query = query.eq("student_id", currentUser.id);
  }

  if (currentUser.role === "teacher") {
    query = query.eq("teacher_id", currentUser.id);
  }

  const { data, error } = await query;

  if (error) throw error;

  currentGrades = data || [];
  return currentGrades;
}

// 11. نمایش نمره‌ها
function renderGrades() {
  const scores = currentGrades
    .map(item => Number(item.score))
    .filter(Number.isFinite);

  const average = scores.length
    ? scores.reduce((sum, score) => sum + score, 0) / scores.length
    : 0;

  if ($("averageScore")) {
    $("averageScore").textContent =
      scores.length ? average.toFixed(1) : "—";
  }

  if ($("gradeCount")) {
    $("gradeCount").textContent =
      scores.length.toLocaleString("fa-IR");
  }

  if ($("progressLevel")) {
    $("progressLevel").textContent =
      average >= 18 ? "عالی" :
      average >= 15 ? "خوب" :
      average > 0 ? "در حال رشد" : "—";
  }

  if ($("gradesTable")) {
    $("gradesTable").innerHTML = currentGrades.map(grade => `
      <tr>
        <td>${escapeHTML(grade.title || "بدون عنوان")}</td>
        <td><b>${Number(grade.score).toLocaleString("fa-IR")}</b> از ۲۰</td>
        <td>${escapeHTML(grade.assessed_on || "—")}</td>
        <td>${escapeHTML(grade.description || "—")}</td>
      </tr>
    `).join("") || `
      <tr><td colspan="4">هنوز ارزیابی‌ای ثبت نشده است.</td></tr>
    `;
  }

  if ($("progressBars")) {
    $("progressBars").innerHTML = subjects.map(subject => {
      const rows = currentGrades.filter(item => item.title === subject);

      const value = rows.length
        ? Math.round(
            rows.reduce((sum, item) => sum + Number(item.score), 0) /
            rows.length / 20 * 100
          )
        : 0;

      return `
        <div class="progress-row">
          <span>${escapeHTML(subject)}</span>
          <div class="progress-track">
            <div class="progress-fill" style="width:${value}%"></div>
          </div>
          <b>${value.toLocaleString("fa-IR")}٪</b>
        </div>
      `;
    }).join("");
  }
}

// 12. ثبت نمره
async function saveGrade(event) {
  event.preventDefault();

  if (!ensureDatabase("gradeMessage")) return;

  if (!currentUser || !isStaff()) {
    showMessage("gradeMessage", "اجازه ثبت نمره ندارید.");
    return;
  }

  const selected = $("gradeStudent")?.value;
  const title = $("gradeSubject")?.value;
  const score = Number($("gradeScore")?.value);
  const assessedOn = $("gradeDate")?.value;
  const description = $("gradeComment")?.value.trim();

  if (!selected) {
    showMessage("gradeMessage", "هنرجو را انتخاب کنید.");
    return;
  }

  if (!Number.isFinite(score) || score < 0 || score > 20) {
    showMessage("gradeMessage", "نمره باید بین صفر تا ۲۰ باشد.");
    return;
  }

  if (!assessedOn) {
    showMessage("gradeMessage", "تاریخ ارزیابی را وارد کنید.");
    return;
  }

  const [studentId, classId] = selected.split("|");

  const enrollment = studentEnrollments.find(item =>
    item.student_id === studentId &&
    item.class_id === classId
  );

  if (!enrollment) {
    showMessage("gradeMessage", "ثبت‌نام معتبر پیدا نشد.");
    return;
  }

  const classInfo = currentClasses.find(item => item.id === classId);

  if (
    currentUser.role === "teacher" &&
    classInfo?.teacher_id !== currentUser.id
  ) {
    showMessage("gradeMessage", "این کلاس متعلق به شما نیست.");
    return;
  }

  const gradeData = {
    class_id: classId,
    student_id: studentId,
    teacher_id: currentUser.id,
    title,
    score,
    description,
    assessed_on: assessedOn
  };

  const button = $("gradeForm")?.querySelector(
    'button[type="submit"]'
  );

  if (button) button.disabled = true;

  try {
    const { error } = await db.from("grades").insert(gradeData);

    if (error) throw error;

    $("gradeScore").value = "";
    $("gradeComment").value = "";

    showMessage("gradeMessage", "نمره با موفقیت ثبت شد.");

    await loadGrades();
    renderGrades();

    toast("نمره ثبت شد.");

  } catch (error) {
    console.error("Save grade error:", error);
    showMessage("gradeMessage", "ثبت نمره ناموفق بود؛ دسترسی‌های دیتابیس را بررسی کنید.");
  } finally {
    if (button) button.disabled = false;
  }
}

$("gradeForm")?.addEventListener("submit", saveGrade);

// 13. ایجاد کلاس
async function createClass(event) {
  event.preventDefault();

  if (!ensureDatabase("classMessage")) return;

  if (!isAdmin()) {
    showMessage("classMessage", "فقط مدیر اجازه ایجاد کلاس دارد.");
    return;
  }

  const title = $("classTitle")?.value.trim();
  const description = $("classDescription")?.value.trim();
  const teacherId = $("classTeacher")?.value;

  if (!title) {
    showMessage("classMessage", "نام کلاس را وارد کنید.");
    return;
  }

  try {
    const { error } = await db.from("classes").insert({
      title,
      description,
      teacher_id: teacherId || null
    });

    if (error) throw error;

    $("classTitle").value = "";
    $("classDescription").value = "";

    showMessage("classMessage", "کلاس با موفقیت ایجاد شد.");

    await loadClasses();
    renderClasses();

  } catch (error) {
    console.error("Create class error:", error);
    showMessage("classMessage", "ایجاد کلاس انجام نشد. دسترسی مدیر را بررسی کنید.");
  }
}

$("classForm")?.addEventListener("submit", createClass);

// 14. نمایش کلاس‌ها
async function renderClasses() {
  const container = $("classesList");
  if (!container) return;

  try {
    await loadClasses();

    container.innerHTML = currentClasses.map(item => `
      <article class="admin-item">
        <h3>${escapeHTML(item.title)}</h3>
        <p>${escapeHTML(item.description || "بدون توضیحات")}</p>
        ${isAdmin() ? `
          <button type="button" data-delete-class="${escapeHTML(item.id)}">
            حذف کلاس
          </button>
        ` : ""}
      </article>
    `).join("") || "<p>کلاسی ثبت نشده است.</p>";

  } catch (error) {
    console.error(error);
    container.textContent = "دریافت کلاس‌ها ناموفق بود.";
  }
}

// 15. حذف کلاس
async function deleteClass(classId) {
  if (!isAdmin()) return;

  if (!confirm("آیا از حذف این کلاس مطمئن هستید؟")) return;

  try {
    const { error } = await db
      .from("classes")
      .delete()
      .eq("id", classId);

    if (error) throw error;

    toast("درخواست حذف کلاس انجام شد.");
    await renderClasses();

  } catch (error) {
    console.error("Delete class error:", error);
    toast("حذف کلاس ناموفق بود.");
  }
}

$("classesList")?.addEventListener("click", event => {
  const button = event.target.closest("[data-delete-class]");
  if (button) deleteClass(button.dataset.deleteClass);
});

// 16. ثبت هنرجو در کلاس
async function enrollStudent(event) {
  event.preventDefault();

  if (!ensureDatabase("enrollmentMessage")) return;

  if (!isAdmin()) {
    showMessage("enrollmentMessage", "فقط مدیر اجازه ثبت‌نام دارد.");
    return;
  }

  const studentId = $("enrollStudent")?.value;
  const classId = $("enrollClass")?.value;

  if (!studentId || !classId) {
    showMessage("enrollmentMessage", "هنرجو و کلاس را انتخاب کنید.");
    return;
  }

  try {
    const { error } = await db.from("enrollments").insert({
      student_id: studentId,
      class_id: classId
    });

    if (error) throw error;

    showMessage("enrollmentMessage", "ثبت‌نام انجام شد.");

  } catch (error) {
    console.error("Enrollment error:", error);
    showMessage("enrollmentMessage", "ثبت‌نام ناموفق بود.");
  }
}

$("enrollmentForm")?.addEventListener("submit", enrollStudent);

// 17. دریافت و نمایش اطلاعیه‌ها
async function loadAnnouncements() {
  const { data, error } = await db
    .from("announcements")
    .select("id, title, content, published, created_at")
    .eq("published", true)
    .order("created_at", { ascending: false });

  if (error) throw error;

  const container = $("announcementsList");
  if (!container) return;

  container.innerHTML = (data || []).map(item => `
    <article class="announcement-item">
      <h3>${escapeHTML(item.title)}</h3>
      <p>${escapeHTML(item.content)}</p>
      <small>${new Date(item.created_at).toLocaleDateString("fa-IR")}</small>
    </article>
  `).join("") || "<p>اطلاعیه‌ای منتشر نشده است.</p>";
}

// 18. انتشار اطلاعیه
async function publishAnnouncement(event) {
  event.preventDefault();

  if (!ensureDatabase("announcementMessage")) return;

  if (!isAdmin()) {
    showMessage("announcementMessage", "اجازه انتشار اطلاعیه ندارید.");
    return;
  }

  const title = $("announcementTitle")?.value.trim();
  const content = $("announcementContent")?.value.trim();

  if (!title || !content) {
    showMessage("announcementMessage", "عنوان و متن را وارد کنید.");
    return;
  }

  try {
    const { error } = await db.from("announcements").insert({
      title,
      content,
      published: true,
      author_id: currentUser.id
    });

    if (error) throw error;

    $("announcementTitle").value = "";
    $("announcementContent").value = "";

    showMessage("announcementMessage", "اطلاعیه منتشر شد.");
    await loadAnnouncements();

  } catch (error) {
    console.error("Announcement error:", error);
    showMessage("announcementMessage", "انتشار اطلاعیه ناموفق بود.");
  }
}

$("announcementForm")?.addEventListener("submit", publishAnnouncement);

// 19. تنظیم پنل براساس نقش
async function renderDashboard() {
  if (!currentUser) return;

  if ($("dashName")) {
    $("dashName").textContent = currentUser.full_name || "";
  }

  if ($("dashRole")) {
    $("dashRole").textContent = getRoleLabel(currentUser.role);
  }

  if ($("welcomeTitle")) {
    $("welcomeTitle").textContent =
      "سلام، " + (currentUser.full_name || "") + "!";
  }

  const staff = isStaff();

  if ($("teacherNav")) {
    $("teacherNav").style.display = staff ? "block" : "none";
  }

  if ($("dashTeacher")) {
    $("dashTeacher").classList.toggle("visible", staff);
  }

  if ($("adminPanel")) {
    $("adminPanel").style.display = isAdmin() ? "block" : "none";
  }

  if ($("mainAdminPanel")) {
    $("mainAdminPanel").style.display =
      isMainAdmin() ? "block" : "none";
  }

  if (staff) {
    await loadClasses();
    await loadStudentsForGradeForm();
  }

  try {
    await loadGrades();
    renderGrades();
  } catch (error) {
    console.error("Grade loading error:", error);
    showMessage("gradeMessage", "دریافت نمره‌ها با خطا روبه‌رو شد.");
  }

  try {
    await loadAnnouncements();
  } catch (error) {
    console.error("Announcement loading error:", error);
  }

  if ($("classesList")) {
    await renderClasses();
  }
}

// 20. خروج
async function logout() {
  if (!ensureDatabase()) return;

  try {
    const { error } = await db.auth.signOut();
    if (error) throw error;

    currentUser = null;
    currentGrades = [];
    studentEnrollments = [];
    currentClasses = [];

    $("dashboard")?.classList.remove("show");
    $("dashboard")?.setAttribute("aria-hidden", "true");

    toast("از حساب خارج شدید.");

  } catch (error) {
    console.error("Logout error:", error);
    toast("خروج ناموفق بود.");
  }
}

$("logoutBtn")?.addEventListener("click", logout);

// 21. تاریخ پیش‌فرض
if ($("gradeDate")) {
  $("gradeDate").value = new Date().toISOString().slice(0, 10);
}

// 22. بازیابی نشست
async function restoreSession() {
  if (!db) {
    console.error("Supabase is unavailable.");
    return;
  }

  try {
    const { data, error } = await db.auth.getSession();

    if (error) throw error;
    if (!data.session) return;

    currentUser = await getUserProfile(data.session.user.id);

    $("dashboard")?.classList.add("show");
    $("dashboard")?.setAttribute("aria-hidden", "false");

    await renderDashboard();

  } catch (error) {
    console.error("Session restore error:", error);
  }
}

// 23. شروع برنامه
restoreSession();
