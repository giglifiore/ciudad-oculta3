import {method,requireUser,send,cleanString} from "../../http.js";
import {JOBS} from "../../jobs.js";
export default async function handler(req,res){
 if(!method(req,res,["POST"]))return;const ctx=await requireUser(req,res);if(!ctx)return;
 const jobId=cleanString(req.body?.jobId,40),job=JOBS.find(j=>j.id===jobId);if(!job)return send(res,400,{error:"Trabajo no válido."});
 const {db,uid,admin}=ctx,ref=db.collection("characters").doc(uid);
 try{await db.runTransaction(async tx=>{const snap=await tx.get(ref);if(!snap.exists)throw new Error("Primero debes crear tu personaje.");const c=snap.data();if(c.activeSession)throw new Error("Ya tienes una jornada activa.");
  const sessionRef=db.collection("workSessions").doc(),startedAt=admin.firestore.Timestamp.now(),endsAt=admin.firestore.Timestamp.fromMillis(startedAt.toMillis()+240*60*1000);
  tx.update(ref,{activeSession:{sessionId:sessionRef.id,jobId:job.id,jobTitle:job.title,hourlyRate:job.hourlyRate,startedAt,endsAt,durationMinutes:240},activeJobTitle:job.title});
  tx.set(sessionRef,{uid,jobId:job.id,jobTitle:job.title,hourlyRate:job.hourlyRate,status:"active",startedAt,endsAt,durationMinutes:240});
  tx.set(db.collection("events").doc(),{ownerUid:uid,type:"work_started",title:"Jornada iniciada",description:`Comenzaste a trabajar como ${job.title}.`,createdAt:admin.firestore.FieldValue.serverTimestamp(),visibility:"private"});
 });return send(res,200,{ok:true,message:"Jornada iniciada.",durationMinutes:240});}catch(e){return send(res,400,{error:e.message||"No se pudo iniciar la jornada."});}
}
