import {method,requireUser,send} from "../../http.js";
export default async function handler(req,res){
 if(!method(req,res,["GET"]))return;const ctx=await requireUser(req,res);if(!ctx)return;
 try{const snap=await ctx.db.collection("clues").where("discoveredBy","array-contains",ctx.uid).limit(100).get();
 const clues=snap.docs.map(d=>{const x=d.data();return{id:d.id,caseId:x.caseId,text:x.text,district:x.district,kind:x.kind,strength:x.strength,createdAt:x.createdAt?.toMillis?x.createdAt.toMillis():null};});
 return send(res,200,{clues});}catch(e){return send(res,500,{error:"No se pudieron cargar tus pistas."});}
}
