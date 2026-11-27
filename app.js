const $ = (id) => document.getElementById(id);
const subjects = ["حفظ و روان‌خوانی قرآن","تجوید تخصصی","سیره و داستان‌های اسلامی","حدیث و آداب اسلامی","مفاهیم و تدبر قرآن","آموزش زبان عربی"];
const demoGrades = [
 {subject:subjects[0],score:18.5,date:"2026-11-12",comment:"روان‌خوانی خوب؛ مرور منظم ادامه یابد."},
 {subject:subjects[1],score:17,date:"2026-11-16",comment:"قواعد را با دقت بیشتری تمرین کنید."},
 {subject:subjects[2],score:19,date:"2026-11-20",comment:"مشارکت و پاسخ‌گویی بسیار خوب."}
];
let currentUser = null;
function getGrades(){try{return JSON.parse(localStorage.getItem("zbs_grades")) || demoGrades}catch(e){return demoGrades}}
function saveGrades(g){localStorage.setItem("zbs_grades",JSON.stringify(g))}
function openModal(){ $("loginModal").classList.add("show"); $("loginModal").setAttribute("aria-hidden","false"); }
function closeModal(){ $("loginModal").classList.remove("show"); $("loginModal").setAttribute("aria-hidden","true"); }
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2500)}
["openLoginTop","openLoginBottom"].forEach(id=>$(id).addEventListener("click",openModal));
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeModal));
$("loginModal").addEventListener("click",e=>{if(e.target===$("loginModal"))closeModal()});
$("menuToggle").addEventListener("click",()=>$("mainNav").classList.toggle("open"));
document.querySelectorAll("#mainNav a").forEach(a=>a.addEventListener("click",()=>$("mainNav").classList.remove("open")));
$("loginForm").addEventListener("submit",e=>{
 e.preventDefault(); const role=$("loginRole").value, user=$("loginUser").value.trim(), pass=$("loginPass").value;
 const valid={student:{user:"student",pass:"1234",name:"علی محمدی",label:"هنرجو"},teacher:{user:"teacher",pass:"1234",name:"استاد نمونه",label:"استاد"},admin:{user:"admin",pass:"1234",name:"مدیر سامانه",label:"مدیر"}};
 if(user===valid[role].user && pass===valid[role].pass){currentUser={...valid[role],role};closeModal();$("dashboard").classList.add("show");$("dashboard").setAttribute("aria-hidden","false");renderDashboard();$("loginMessage").textContent="";}
 else $("loginMessage").textContent="اطلاعات ورود صحیح نیست. از حساب‌های نمایشی نوشته‌شده استفاده کنید.";
});
$("logoutBtn").addEventListener("click",()=>{$("dashboard").classList.remove("show");$("dashboard").setAttribute("aria-hidden","true");currentUser=null;toast("با موفقیت از پنل خارج شدید.")});
function renderDashboard(){
 $("dashName").textContent=currentUser.name;$("dashRole").textContent=currentUser.label;$("welcomeTitle").textContent="سلام، "+currentUser.name+"!";
 const isStaff=currentUser.role!=="student";
 $("teacherNav").style.display=isStaff?"block":"none";$("dashTeacher").classList.toggle("visible",isStaff);
 const grades=getGrades();const scores=grades.map(g=>Number(g.score));const avg=scores.length?scores.reduce((a,b)=>a+b,0)/scores.length:0;
 $("averageScore").textContent=scores.length?avg.toFixed(1):"—";$("gradeCount").textContent=grades.length;
 $("progressLevel").textContent=avg>=18?"عالی":avg>=15?"خوب":avg>0?"در حال رشد":"—";
 $("gradesTable").innerHTML=grades.slice().reverse().map(g=>`<tr><td>${escapeHTML(g.subject)}</td><td><b>${Number(g.score).toLocaleString("fa-IR")}</b> از ۲۰</td><td>${escapeHTML(g.date||"—")}</td><td>${escapeHTML(g.comment||"—")}</td></tr>`).join("") || '<tr><td colspan="4">هنوز ارزیابی‌ای ثبت نشده است.</td></tr>';
 const bars=subjects.map(s=>{const rows=grades.filter(g=>g.subject===s);const val=rows.length?Math.round(rows.reduce((a,b)=>a+Number(b.score),0)/rows.length/20*100):0;return `<div class="progress-row"><span>${s}</span><div class="progress-track"><div class="progress-fill" style="width:${val}%"></div></div><b>${val.toLocaleString("fa-IR")}٪</b></div>`}).join("");
 $("progressBars").innerHTML=bars;
}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("gradeDate").value=new Date().toISOString().slice(0,10);
$("gradeForm").addEventListener("submit",e=>{
 e.preventDefault();if(!currentUser||currentUser.role==="student")return;
 const score=Number($("gradeScore").value);if(score<0||score>20){$("gradeMessage").textContent="نمره باید بین صفر تا ۲۰ باشد.";return}
 const grades=getGrades();grades.push({subject:$("gradeSubject").value,score,date:$("gradeDate").value,comment:$("gradeComment").value.trim()});saveGrades(grades);
 $("gradeMessage").textContent="نمره با موفقیت در همین مرورگر ذخیره شد."; $("gradeScore").value="";$("gradeComment").value="";renderDashboard();toast("ارزیابی ثبت شد.");
});
