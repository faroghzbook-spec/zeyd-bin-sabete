
/* ==========================================
   مؤسسه قرآنی زید بن ثابت
   اتصال به Supabase
   ========================================== */

// 1. تنظیمات اتصال
const SUPABASE_URL = "https://ccssfkpfogzfyznzfbyt.supabase.com";

// کلید عمومی Publishable فعلی پروژه را وارد کن
const SUPABASE_KEY = "sb_publishable_jqzS79_2gEzLwsgrD5klrQ_DsOsqAW1";

// ایجاد اتصال؛ در صورت اختلال، کل برنامه متوقف نمی‌شود
const db = window.supabase?.createClient
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

// بررسی آماده بودن ارتباط با پایگاه داده
function ensureDatabase(messageId = "loginMessage") {
  if (db) return true;

  showMessage(
    messageId,
    "ارتباط با سرویس برقرار نشد. اتصال اینترنت را بررسی و صفحه را تازه‌سازی کنید."
  );

  console.error("Supabase library is unavailable.");
  return false;
}

// 2. متغیرهای اصلی
const $ = (id) => document.getElementById(id);

let currentUser = null;
let currentGrades = [];
let studentEnrollments = [];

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

function toast(message) {
  const element = $("toast");
  if (!element) return;

  element.textContent = message;
  element.classList.add("show");

  setTimeout(() => {
    element.classList.remove("show");
  }, 3000);
}

function showMessage(id, message) {
  const element = $(id);
  if (element) element.textContent = message;
}

function getRoleLabel(role) {
  const labels = {
    main_admin: "مدیر اصلی مؤسسه",
    admin: "مدیر",
    teacher: "استاد",
    student: "هنرجو"
  };

  return labels[role] || "کاربر";
}

function isStaff() {
  return currentUser &&
    ["main_admin", "admin", "teacher"].includes(currentUser.role);
}

function isAdmin() {
  return currentUser &&
    ["main_admin", "admin"].includes(currentUser.role);
}

// 4. باز و بسته کردن پنجره ورود
function openModal() {
  const modal = $("loginModal");
  if (!modal) return;

  modal.classList.add("show");
  modal.setAttribute("aria-hidden", "false");
}

function closeModal() {
  const modal = $("loginModal");
  if (!modal) return;

  modal.classList.remove("show");
  modal.setAttribute("aria-hidden", "true");
}

["openLoginTop", "openLoginBottom"].forEach(id => {
  if ($(id)) $(id).addEventListener("click", openModal);
});

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", closeModal);
});

if ($("loginModal")) {
  $("loginModal").addEventListener("click", event => {
    if (event.target === $("loginModal")) closeModal();
  });
}

// 5. منوی موبایل
if ($("menuToggle")) {
  $("menuToggle").addEventListener("click", () => {
    $("mainNav")?.classList.toggle("open");
  });
}

document.querySelectorAll("#mainNav a").forEach(link => {
  link.addEventListener("click", () => {
    $("mainNav")?.classList.remove("open");
  });
});

// 6. دریافت پروفایل کاربر
async function getUserProfile(userId) {
  const { data, error } = await db
    .from("profiles")
    .select("id, full_name, username, role")
    .eq("id", userId)
    .single();

  if (error) throw error;

  return data;
}

// 7. ورود واقعی
async function login(event) {
  event.preventDefault();

  const username = $("loginUser")?.value.trim();
  const password = $("loginPass")?.value;
  const selectedRole = $("loginRole")?.value;

  showMessage("loginMessage", "در حال بررسی اطلاعات ورود...");

  if (!username || !password) {
    showMessage("loginMessage", "نام کاربری و رمز عبور را وارد کنید.");
    return;
  }

  if (!ensureDatabase()) return;

  try {
    // در این نسخه، نام کاربری ورود همان ایمیل حساب Supabase است.
    const { data, error } = await db.auth.signInWithPassword({
      email: username,
      password: password
    });

    if (error) throw error;

    const profile = await getUserProfile(data.user.id);

    if (
      profile.role !== selectedRole &&
      !(selectedRole === "admin" && profile.role === "main_admin")
    ) {
      await db.auth.signOut();

      showMessage(
        "loginMessage",
        "نوع حساب انتخاب‌شده با نقش حساب شما مطابقت ندارد."
      );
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
      "ورود انجام نشد. ایمیل، رمز عبور و حساب کاربری را بررسی کنید."
    );
  }
}

if ($("loginForm")) {
  $("loginForm").addEventListener("submit", login);
}

// 8. دریافت نمره‌ها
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
  } else if (currentUser.role === "teacher") {
    query = query.eq("teacher_id", currentUser.id);
  }

  const { data, error } = await query;

  if (error) throw error;

  currentGrades = data || [];
  return currentGrades;
}

// 9. دریافت هنرجویان کلاس‌ها
async function loadStudentsForGradeForm() {
  const select = $("gradeStudent");
  if (!select) return;

  select.innerHTML =
    '<option value="">در حال دریافت فهرست هنرجویان...</option>';

  let query = db
    .from("enrollments")
    .select("id, class_id, student_id, teacher_id");

  if (currentUser.role === "teacher") {
    query = query.eq("teacher_id", currentUser.id);
  }

  const { data: enrollments, error } = await query;

  if (error) {
    console.error("Enrollment error:", error);
    select.innerHTML =
      '<option value="">دریافت هنرجویان ناموفق بود</option>';
    return;
  }

  studentEnrollments = enrollments || [];

  const studentIds = [
    ...new Set(studentEnrollments.map(item => item.student_id))
  ];

  if (!studentIds.length) {
    select.innerHTML =
      '<option value="">هنرجویی در کلاس‌ها ثبت نشده است</option>';
    return;
  }

  const { data: profiles, error: profileError } = await db
    .from("profiles")
    .select("id, full_name")
    .in("id", studentIds);

  if (profileError) {
    console.error("Student profile error:", profileError);
    select.innerHTML =
      '<option value="">دریافت اطلاعات هنرجویان ناموفق بود</option>';
    return;
  }

  const profileMap = new Map(
    (profiles || []).map(profile => [profile.id, profile])
  );

  const options = [];

  studentEnrollments.forEach(enrollment => {
    const profile = profileMap.get(enrollment.student_id);

    if (!profile) return;

    options.push(`
      <option value="${escapeHTML(enrollment.student_id)}|${escapeHTML(enrollment.class_id)}">
        ${escapeHTML(profile.full_name)}
      </option>
    `);
  });

  select.innerHTML =
    '<option value="">انتخاب هنرجو</option>' + options.join("");
}

// 10. نمایش نمره‌ها و آمار
function renderGrades() {
  const grades = currentGrades;

  const scores = grades
    .map(item => Number(item.score))
    .filter(score => Number.isFinite(score));

  const average = scores.length
    ? scores.reduce((sum, score) => sum + score, 0) / scores.length
    : 0;

  if ($("averageScore")) {
    $("averageScore").textContent = scores.length
      ? average.toFixed(1)
      : "—";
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
    $("gradesTable").innerHTML = grades.map(grade => `
      <tr>
        <td>${escapeHTML(grade.title || "بدون عنوان")}</td>
        <td><b>${Number(grade.score).toLocaleString("fa-IR")}</b> از ۲۰</td>
        <td>${escapeHTML(grade.assessed_on || "—")}</td>
        <td>${escapeHTML(grade.description || "—")}</td>
      </tr>
    `).join("") || `
      <tr>
        <td colspan="4">هنوز ارزیابی‌ای ثبت نشده است.</td>
      </tr>
    `;
  }

  if ($("progressBars")) {
    $("progressBars").innerHTML = subjects.map(subject => {
      const rows = grades.filter(item => item.title === subject);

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

// 11. نمایش پنل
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

  if (staff) {
    await loadStudentsForGradeForm();
  }

  try {
    await loadGrades();
    renderGrades();
  } catch (error) {
    console.error("Grade loading error:", error);
    showMessage("gradeMessage", "دریافت نمره‌ها با خطا روبه‌رو شد.");
  }
}

// 12. ثبت نمره در Supabase
async function saveGrade(event) {
  event.preventDefault();

  if (!ensureDatabase("gradeMessage")) return;

  if (!currentUser || !isStaff()) {
    showMessage("gradeMessage", "شما اجازه ثبت نمره ندارید.");
    return;
  }

  const selected = $("gradeStudent")?.value;
  const title = $("gradeSubject")?.value;
  const score = Number($("gradeScore")?.value);
  const assessedOn = $("gradeDate")?.value;
  const description = $("gradeComment")?.value.trim();

  if (!selected) {
    showMessage("gradeMessage", "ابتدا هنرجو را انتخاب کنید.");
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
    showMessage("gradeMessage", "ثبت‌نام معتبر برای این هنرجو پیدا نشد.");
    return;
  }

  const gradeData = {
    class_id: classId,
    student_id: studentId,
    teacher_id: enrollment.teacher_id || currentUser.id,
    title: title,
    score: score,
    description: description,
    assessed_on: assessedOn
  };

  const submitButton =
    $("gradeForm")?.querySelector('button[type="submit"]');

  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = "در حال ثبت...";
  }

  try {
    const { error } = await db
      .from("grades")
      .insert(gradeData);

    if (error) throw error;

    if ($("gradeScore")) $("gradeScore").value = "";
    if ($("gradeComment")) $("gradeComment").value = "";

    showMessage("gradeMessage", "نمره با موفقیت ثبت شد.");

    await loadGrades();
    renderGrades();

    toast("ارزیابی با موفقیت ثبت شد.");

  } catch (error) {
    console.error("Save grade error:", error);

    showMessage(
      "gradeMessage",
      "ثبت نمره انجام نشد. دسترسی استاد به کلاس و تنظیمات امنیتی دیتابیس را بررسی کنید."
    );

  } finally {
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.innerHTML = 'ثبت نمره <span>✦</span>';
    }
  }
}

if ($("gradeForm")) {
  $("gradeForm").addEventListener("submit", saveGrade);
}

// 13. خروج از حساب
async function logout() {
  if (!ensureDatabase()) return;

  try {
    const { error } = await db.auth.signOut();
    if (error) throw error;

    currentUser = null;
    currentGrades = [];
    studentEnrollments = [];

    $("dashboard")?.classList.remove("show");
    $("dashboard")?.setAttribute("aria-hidden", "true");

    toast("با موفقیت از حساب خارج شدید.");

  } catch (error) {
    console.error("Logout error:", error);
    toast("خروج از حساب با خطا روبه‌رو شد.");
  }
}

if ($("logoutBtn")) {
  $("logoutBtn").addEventListener("click", logout);
}

// 14. تاریخ پیش‌فرض فرم نمره
if ($("gradeDate")) {
  $("gradeDate").value = new Date().toISOString().slice(0, 10);
}

// 15. بررسی نشست قبلی کاربر
async function restoreSession() {
  if (!db) {
    console.error("Supabase is unavailable. Session was not restored.");
    return;
  }

  try {
    const { data, error } = await db.auth.getSession();

    if (error) throw error;

    if (!data.session) return;

    const profile = await getUserProfile(data.session.user.id);

    currentUser = profile;

    $("dashboard")?.classList.add("show");
    $("dashboard")?.setAttribute("aria-hidden", "false");

    await renderDashboard();

  } catch (error) {
    console.error("Session restore error:", error);
  }
}

// 16. شروع برنامه
restoreSession();
