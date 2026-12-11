import {method,requireUser,send,cleanString} from "../../http.js";
const CATALOG={
 market_shift:{name:"Turno en comercio",kind:"legal",reward:35,xp:8,skill:"oficio",minutes:15},
 repair_service:{name:"Servicio de reparación",kind:"legal",reward:48,xp:10,skill:"oficio",minutes:20},
 community_task:{name:"Tarea comunitaria",kind:"legal",reward:25,xp:7,skill:"contactos",minutes:10},
 secret_contract:{name:"Encargo clandestino",kind:"illegal",reward:95,xp:14,skill:"estrategia",minutes:30},
 black_market:{name:"Intercambio clandestino",kind:"illegal",reward:75,xp:12,skill:"discrecion",minutes:25}
};

const CLUE_PROFILES = {
  secret_contract: {
    primary: [
      "Un testigo anónimo mencionó una reunión poco habitual en el distrito.",
      "Se reportó una actividad inusual cerca de una zona comercial.",
      "Un ciudadano observó un movimiento extraño que no pudo explicar."
    ],
    residual: [
      "Se encontró una inconsistencia en el registro de actividad del distrito.",
      "Un registro local presenta una anomalía relacionada con el horario de la operación.",
      "Se detectó una modificación irregular en un registro del distrito."
    ]
  },

  black_market: {
    primary: [
      "Se informó sobre un intercambio sospechoso entre ciudadanos.",
      "Un testigo describió una entrega inusual en el distrito.",
      "Se observó una interacción poco habitual entre personas desconocidas."
    ],
    residual: [
      "Un registro comercial presenta una discrepancia sin explicación.",
      "Se detectó una inconsistencia en el historial de movimientos del distrito.",
      "Un registro local contiene información que no coincide con otros datos."
    ]
  }
};

function buildClues(activityId) {
  const profile = CLUE_PROFILES[activityId];

  if (!profile) return [];

  const pick = list => list[Math.floor(Math.random() * list.length)];

  return [
    {
      kind: "primary",
      text: pick(profile.primary),
      concealable: true,
      strength: 1
    },
    {
      kind: "residual",
      text: pick(profile.residual),
      concealable: false,
      strength: 1
    }
  ];
}

export default async function handler(req,res){
 if(!method(req,res,["POST"]))return;const ctx=await requireUser(req,res);if(!ctx)return;
 const id=cleanString(req.body?.activityId,40),a=CATALOG[id];if(!a)return send(res,400,{error:"Actividad no válida."});
 const generatedClues = a.kind === "illegal" ? buildClues(id) : [];
 const {db,uid,admin}=ctx,cr=db.collection("characters").doc(uid),wr=db.collection("wallets").doc(uid);
 try{
  const result=await db.runTransaction(async tx=>{
   const cs=await tx.get(cr),ws=await tx.get(wr);if(!cs.exists)throw new Error("Primero crea tu personaje.");
   const c=cs.data();if(c.activeSession)throw new Error("No puedes realizar otra actividad mientras trabajas.");
   const last=c.lastActivityAt?.toMillis?c.lastActivityAt.toMillis():0;if(Date.now()-last<60*1000)throw new Error("Espera un minuto antes de iniciar otra actividad.");
   const skills={...(c.skills||{})};const gain=Math.max(1,Math.floor(a.xp/2));skills[a.skill]=Math.min(100,(Number(skills[a.skill]||10)+gain));
   const old=ws.exists?Number(ws.data().balance||0):0;const bonus=Math.floor((Number(skills[a.skill])-10)/10);const reward=a.reward+Math.max(0,bonus);
   tx.set(wr,{balance:Math.round((old+reward)*100)/100,updatedAt:admin.firestore.FieldValue.serverTimestamp()},{merge:true});
   tx.update(cr,{skills,xp:Number(c.xp||0)+a.xp,level:Math.floor((Number(c.xp||0)+a.xp)/100)+1,lastActivityAt:admin.firestore.FieldValue.serverTimestamp(),...(a.kind==="illegal"?{suspicion:Math.min(100,Number(c.suspicion||0)+8),clandestineExperience:Number(c.clandestineExperience||0)+a.xp}:{reputation:Number(c.reputation||0)+2})});
   const ev=db.collection("events").doc();tx.set(ev,{ownerUid:uid,type:a.kind==="illegal"?"clandestine_activity":"legal_activity",title:a.kind==="illegal"?"Un acontecimiento sin explicación":"Actividad ciudadana",description:a.kind==="illegal"?"Se detectó un movimiento inusual en el distrito.":`Completaste: ${a.name}.`,district:c.district,createdAt:admin.firestore.FieldValue.serverTimestamp(),visibility:"public"});
   let caseId=null;
   if(a.kind==="illegal"){
    const caseRef=db.collection("secretCases").doc();caseId=caseRef.id;
    tx.set(caseRef,{ownerUid:uid,activityId:id,activityName:a.name,district:c.district,status:"open",createdAt:admin.firestore.FieldValue.serverTimestamp(),truthVersion:1});
    for(const clue of generatedClues){
  const ref=db.collection("clues").doc();

  tx.set(ref,{
    caseId,
    ownerUid:uid,
    district:c.district,
    kind:clue.kind,
    text:clue.text,
    concealable:clue.concealable,
    hidden:false,
    strength:clue.strength,
    discoveredBy:[],
    createdAt:admin.firestore.FieldValue.serverTimestamp()
  });
}
   }
   return {reward,caseCreated:!!caseId,caseId,district:c.district,skill:a.skill,skillValue:skills[a.skill]};
  });
  return send(res,200,{ok:true,...result});
 }catch(e){return send(res,400,{error:e.message||"No se pudo completar la actividad."});}
}
