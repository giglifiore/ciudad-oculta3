import {method,requireUser,send} from "../../http.js";
export default async function handler(req,res){
 if(!method(req,res,["GET"]))return;const ctx=await requireUser(req,res);if(!ctx)return;
 try{const snap=await ctx.db.collection("workSessions").where("uid","==",ctx.uid).get();const sessions=snap.docs.map(doc=>{const s=doc.data();return{id:doc.id,jobTitle:s.jobTitle||"Trabajo",hourlyRate:Number(s.hourlyRate||0),status:s.status||"unknown",minutes:Number(s.minutes||0),paid:Number(s.paid||0),xpGain:Number(s.xpGain||0),startedAtMs:s.startedAt?.toMillis?s.startedAt.toMillis():null,endedAtMs:s.endedAt?.toMillis?s.endedAt.toMillis():null};}).filter(x=>x.status==="completed").sort((a,b)=>(b.endedAtMs||0)-(a.endedAtMs||0)).slice(0,30);return send(res,200,{sessions});}
 catch(e){console.error("JOB HISTORY",e);return send(res,500,{error:"No se pudo cargar el historial de trabajos."});}
}
