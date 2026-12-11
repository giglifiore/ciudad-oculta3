const auth = window.auth;
const api = window.api;
const createUserWithEmailAndPassword = (...args) => auth.createUserWithEmailAndPassword(...args);
const signInWithEmailAndPassword = (...args) => auth.signInWithEmailAndPassword(...args);
const signOut = (...args) => auth.signOut(...args);
const onAuthStateChanged = (...args) => auth.onAuthStateChanged(...args);

const $ = (id) => document.getElementById(id);
let currentProfile = null;
let workTimer = null;
let finishingWork = false;
let autoFinishAttempted = false;

function show(id) { ["auth-view","character-view","game-view"].forEach(x => $(x).classList.toggle("hidden", x !== id)); }
function message(id, text, error=false) { $(id).textContent = text; $(id).classList.toggle("error", error); }
function money(n) { return new Intl.NumberFormat("es-DO",{style:"currency",currency:"USD",maximumFractionDigits:2}).format(Number(n||0)); }
function dateLabel(value) { return new Date(value).toLocaleString("es-DO",{dateStyle:"short",timeStyle:"short"}); }

document.querySelectorAll(".tab").forEach(tab => tab.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active",t===tab));
  $("login-form").classList.toggle("hidden",tab.dataset.tab!=="login");
  $("register-form").classList.toggle("hidden",tab.dataset.tab!=="register");
  message("auth-message","");
}));

$("login-form").addEventListener("submit", async e => {
  e.preventDefault(); message("auth-message","Conectando...");
  try {
  await signInWithEmailAndPassword(
    $("login-email").value.trim(),
    $("login-password").value
  );
}
  catch(err) { message("auth-message",friendlyError(err),true); }
});
$("register-form").addEventListener("submit", async e => {
  e.preventDefault(); message("auth-message","Creando cuenta...");
  try {
  await createUserWithEmailAndPassword(
    $("register-email").value.trim(),
    $("register-password").value
  );
}
  catch(err) { message("auth-message",friendlyError(err),true); }
});
$("character-form").addEventListener("submit", async e => {
  e.preventDefault(); message("character-message","Creando personaje...");
  try {
    await api("/api/player/create-character",{method:"POST",body:JSON.stringify({name:$("character-name").value,district:$("character-district").value})});
    await loadGame();
  } catch(err) { message("character-message",err.message,true); }
});
$("logout-btn").addEventListener("click",()=>signOut());
$("refresh-btn").addEventListener("click",loadGame);

function friendlyError(err) {
  const map = {"auth/email-already-in-use":"Ese correo ya está registrado.","auth/invalid-email":"Correo electrónico inválido.","auth/weak-password":"La contraseña debe tener al menos 6 caracteres.","auth/invalid-credential":"Correo o contraseña incorrectos.","auth/network-request-failed":"No se pudo conectar. Revisa tu conexión."};
  return map[err.code] || err.message || "Ocurrió un error.";
}

onAuthStateChanged(async user => {
  if (!user) {
    currentProfile = null;
    show("auth-view");
    return;
  }

  try {
    await loadGame();
  } catch (err) {
    console.error("ERROR AL CARGAR EL JUGADOR:", err);
    show("character-view");
    message("character-message", err.message, true);
  }
});

async function loadGame() {
  const data = await api("/api/player/me");
  if (!data.character) { show("character-view"); return; }
  currentProfile=data;
  renderProfile(data);
  if(data.autoCompleted) message("work-message","Tu jornada de 4 horas se completó mientras no estabas conectado. El pago fue acreditado.");
  show("game-view");
  await Promise.all([loadJobs(),loadEvents(),loadGameSystems(),loadHistory()]);
}
function renderProfile(data) {
  const c=data.character, w=data.wallet||{};
  $("player-name").textContent=c.name;
  $("character-display").textContent=c.name;
  $("balance").textContent=money(w.balance);
  $("level").textContent=c.level||1;
  $("xp").textContent=`${c.xp||0} XP`;
  $("employment").textContent=c.activeJobTitle||"Sin empleo";
  $("job-status").textContent=c.activeSession?"Jornada en curso":"Busca tu primera oportunidad";
  $("reputation").textContent=c.reputation||0;
  const districts={centro:"Centro urbano",residencial:"Zona residencial",industrial:"Distrito industrial",comercial:"Zona comercial"};
  $("district").textContent=districts[c.district]||c.district;
  $("character-state").textContent=c.activeSession?"Trabajando":"Disponible";
  if($("suspicion")) $("suspicion").textContent=`${Number(c.suspicion||0)} / 100`;
  startWorkTimer(c.activeSession);
}
async function loadJobs() {
  const data=await api("/api/jobs");
  const list=$("jobs-list"); list.innerHTML="";
  data.jobs.forEach(job=>{
    const row=document.createElement("div"); row.className="job-card";
    const icon=document.createElement("div"); icon.className="job-icon"; icon.textContent=job.icon;
    const info=document.createElement("div"); info.className="job-info";
    const title=document.createElement("b"); title.textContent=job.title;
    const desc=document.createElement("small"); desc.textContent=job.description;
    info.append(title,desc);
    const pay=document.createElement("div"); pay.className="job-pay"; pay.textContent=`${money(job.hourlyRate)}/h`;
    const button=document.createElement("button"); button.className="btn secondary"; button.textContent=currentProfile?.character?.activeSession?"En jornada":"Iniciar";
    button.disabled=!!currentProfile?.character?.activeSession;
    button.addEventListener("click",async()=>{
      button.disabled=true; message("work-message","Iniciando jornada...");
      try { await api("/api/jobs/start",{method:"POST",body:JSON.stringify({jobId:job.id})}); message("work-message","Jornada iniciada. Puedes volver para finalizarla."); await loadGame(); }
      catch(err){message("work-message",err.message,true);button.disabled=false;}
    });
    row.append(icon,info,pay,button); list.append(row);
  });
}
async function loadEvents() {
  const data=await api("/api/events/recent");
  const list=$("events-list"); list.innerHTML="";
  if(!data.events.length){list.innerHTML='<div class="loading">Todavía no hay actividad. Tu historia comienza ahora.</div>';return;}
  data.events.forEach(ev=>{
    const row=document.createElement("div");row.className="event-row";
    const mark=document.createElement("div");mark.className="event-mark";mark.textContent="•";
    const body=document.createElement("div");const title=document.createElement("b");title.textContent=ev.title;
    const detail=document.createElement("small");detail.textContent=`${ev.description} · ${dateLabel(ev.createdAt)}`;
    body.append(title,detail);row.append(mark,body);list.append(row);
  });
}


// Sistemas de progresión, actividades y deducción. Todas las acciones sensibles
// se validan en las API de Vercel; el navegador solo presenta resultados.
async function loadGameSystems(){
  try{
    const [catalog,clues,cases]=await Promise.all([api("/api/game/catalog"),api("/api/investigation/clues"),api("/api/activities/my-cases")]);
    renderSkills(catalog.skills||[],currentProfile?.character?.skills||{});
    renderActivities(catalog.activities||[]);
    renderClues(clues.clues||[]);
    renderMyCases(cases.cases||[]);
  }catch(err){console.error("GAME SYSTEMS",err);}
}
function renderSkills(items,values){
 const host=$("skills-list");if(!host)return;host.innerHTML="";
 items.forEach(x=>{const v=Math.max(0,Math.min(100,Number(values[x.id]??10)));const el=document.createElement("div");el.className="skill-item";
 const head=document.createElement("div");head.className="skill-head";const name=document.createElement("span");name.textContent=x.name;const score=document.createElement("span");score.textContent=`${v}/100`;head.append(name,score);
 const track=document.createElement("div");track.className="skill-track";const fill=document.createElement("div");fill.className="skill-fill";fill.style.width=`${v}%`;track.append(fill);const desc=document.createElement("small");desc.textContent=x.description;el.append(head,track,desc);host.append(el);});
}
function renderActivities(items){
 const host=$("activities-list");if(!host)return;host.innerHTML="";
 items.forEach(a=>{const row=document.createElement("div");row.className=`activity-card ${a.kind}`;const copy=document.createElement("div");copy.className="activity-copy";const tag=document.createElement("span");tag.className="activity-tag";tag.textContent=a.kind==="legal"?"ACTIVIDAD LEGAL":"ACTIVIDAD CLANDESTINA";const title=document.createElement("b");title.textContent=a.name;const desc=document.createElement("small");desc.textContent=`${a.description} · Recompensa base ${money(a.reward)} · ${a.minutes} min`;copy.append(tag,title,desc);const btn=document.createElement("button");btn.className="btn secondary";btn.textContent="Realizar";btn.addEventListener("click",async()=>{btn.disabled=true;message("activity-message","Procesando actividad...");try{const r=await api("/api/activities/perform",{method:"POST",body:JSON.stringify({activityId:a.id})});message("activity-message",`Actividad completada. Recibiste ${money(r.reward)}.${r.caseCreated?" Se generó un expediente con rastros.":""}`);await loadGame();}catch(e){message("activity-message",e.message,true);btn.disabled=false;}});row.append(copy,btn);host.append(row);});
}

function renderClues(items){
  const host = $("my-clues-list");
  if(!host) return;

  host.innerHTML = "";

  if(!items.length){
    host.innerHTML = '<div class="loading">Todavía no has descubierto expedientes de otros ciudadanos.</div>';
    return;
  }

  // Agrupar pistas por expediente
  const grouped = {};

  items.forEach(clue => {
    if(!clue.caseId) return;

    if(!grouped[clue.caseId]){
      grouped[clue.caseId] = [];
    }

    grouped[clue.caseId].push(clue);
  });

  Object.entries(grouped).forEach(([caseId, clues], index) => {
    const card = document.createElement("div");
    card.className = "clue-card investigation-case";

    const heading = document.createElement("div");
    heading.className = "case-heading";

    const title = document.createElement("strong");
    title.textContent = `Expediente ${index + 1}`;

    const info = document.createElement("p");
    info.textContent = `${clues[0].district || "Distrito desconocido"} · ${clues.length} pista(s) descubierta(s)`;

    const reference = document.createElement("small");
    reference.textContent = `Referencia: ${caseId}`;

    heading.append(title, info, reference);

    const details = document.createElement("div");
    details.className = "case-clues";
    details.hidden = true;

    clues.forEach((clue, clueIndex) => {
      const clueBox = document.createElement("div");
      clueBox.className = "case-clue";

      const clueTitle = document.createElement("strong");
      clueTitle.textContent = `Pista ${clueIndex + 1}`;

      const clueText = document.createElement("p");
      clueText.textContent = clue.text || "Sin descripción.";

      const clueType = document.createElement("small");
      clueType.textContent = `Tipo: ${clue.kind || "Sin clasificar"} · Fuerza: ${clue.strength ?? "N/D"}`;

      clueBox.append(clueTitle, clueText, clueType);
      details.appendChild(clueBox);
    });

    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn secondary full";
    button.textContent = "Abrir investigación";

    button.addEventListener("click", () => {
      details.hidden = !details.hidden;
      button.textContent = details.hidden
        ? "Abrir investigación"
        : "Cerrar investigación";
    });

    card.append(heading, button, details);
    host.appendChild(card);
  });
}

if($("search-clues-btn"))$("search-clues-btn").addEventListener("click",async()=>{const btn=$("search-clues-btn");btn.disabled=true;message("investigation-message","Buscando rastros en tu distrito...");try{const r=await api("/api/investigation/search",{method:"POST",body:JSON.stringify({})});message("investigation-message",r.message);await loadGameSystems();}catch(e){message("investigation-message",e.message,true);}finally{btn.disabled=false;}});
if($("accuse-form"))$("accuse-form").addEventListener("submit",async e=>{e.preventDefault();const btn=e.currentTarget.querySelector("button");btn.disabled=true;message("investigation-message","Validando evidencias...");try{const r=await api("/api/investigation/accuse",{method:"POST",body:JSON.stringify({caseId:$("accuse-case-id").value,suspectName:$("accuse-suspect").value})});message("investigation-message",r.message);await loadGame();}catch(err){message("investigation-message",err.message,true);}finally{btn.disabled=false;}});

function renderMyCases(items){
 const host=$("my-cases-list");if(!host)return;host.innerHTML="";
 if(!items.length){host.innerHTML='<div class="loading">No tienes expedientes abiertos.</div>';return;}
 items.forEach(c=>{const el=document.createElement("div");el.className="clue-card";const title=document.createElement("b");title.textContent=c.activityName;const meta=document.createElement("small");meta.textContent=`Distrito: ${c.district} · Estado: ${c.status}`;const code=document.createElement("code");code.textContent=`Expediente: ${c.id}`;el.append(title,meta,code);if(c.status==="open"){const btn=document.createElement("button");btn.className="btn ghost";btn.textContent="Intentar ocultar evidencia ($20)";btn.addEventListener("click",async()=>{btn.disabled=true;try{const r=await api("/api/activities/hide",{method:"POST",body:JSON.stringify({caseId:c.id})});message("activity-message",r.message);await loadGameSystems();}catch(e){message("activity-message",e.message,true);btn.disabled=false;}});el.append(btn);}host.append(el);});
}


function startWorkTimer(session){
 if(workTimer){clearInterval(workTimer);workTimer=null;}
 const panel=$("active-work-panel");if(!panel)return;
 if(!session||!session.startedAtMs){panel.classList.add("hidden");return;}
 panel.classList.remove("hidden");$("active-job-title").textContent=session.jobTitle||"Jornada laboral";autoFinishAttempted=false;
 const maxMs=240*60*1000;
 const update=()=>{const elapsed=Math.min(maxMs,Math.max(0,Date.now()-session.startedAtMs));const mins=Math.floor(elapsed/60000);const hh=String(Math.floor(mins/60)).padStart(2,"0"),mm=String(mins%60).padStart(2,"0"),ss=String(Math.floor((elapsed%60000)/1000)).padStart(2,"0");const remaining=Math.max(0,maxMs-elapsed),rmin=Math.floor(remaining/60000);$("work-timer").textContent=`${hh}:${mm}:${ss}`;$("work-remaining").textContent=`${String(Math.floor(rmin/60)).padStart(2,"0")}:${String(rmin%60).padStart(2,"0")}:${String(Math.floor((remaining%60000)/1000)).padStart(2,"0")}`;$("work-earned").textContent=money(Number(session.hourlyRate||0)*mins/60);const pct=Math.min(100,elapsed/maxMs*100);$("work-progress-bar").style.width=`${pct}%`;$("work-progress-label").textContent=`${Math.floor(pct)}% completado · Jornada máxima de 4 horas`;if(elapsed>=maxMs&&!finishingWork&&!autoFinishAttempted){autoFinishAttempted=true;finishActiveWork(true);}};
 update();workTimer=setInterval(update,1000);
}
async function finishActiveWork(automatic=false){
 if(finishingWork)return;finishingWork=true;const btn=$("finish-work-btn");if(btn)btn.disabled=true;message("finish-work-message",automatic?"Finalizando jornada automáticamente...":"Procesando pago...");
 try{const r=await api("/api/jobs/finish",{method:"POST"});message("finish-work-message",`Jornada completada. Recibiste ${money(r.amount)} y ${r.xpGain} XP.`);await loadGame();}
 catch(e){message("finish-work-message",e.message,true);if(btn)btn.disabled=false;autoFinishAttempted=false;}
 finally{finishingWork=false;}
}
if($("finish-work-btn"))$("finish-work-btn").addEventListener("click",()=>finishActiveWork(false));
async function loadHistory(){
 const host=$("jobs-history-list");if(!host)return;try{const r=await api("/api/jobs/history");host.innerHTML="";if(!r.sessions.length){host.innerHTML='<div class="loading">Todavía no tienes jornadas completadas.</div>';return;}r.sessions.forEach(s=>{const row=document.createElement("div");row.className="history-row-game";const left=document.createElement("div");const title=document.createElement("b");title.textContent=s.jobTitle;const detail=document.createElement("small");detail.textContent=`${s.minutes} minutos · ${s.xpGain} XP`;left.append(title,detail);const right=document.createElement("b");right.textContent=money(s.paid);row.append(left,right);host.append(row);});}catch(e){host.textContent=e.message;}
}
