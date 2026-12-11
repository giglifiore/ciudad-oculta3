import {method,requireUser,send,cleanString} from "../../http.js";
export default async function handler(req,res){
 if(!method(req,res,["POST"]))return;const ctx=await requireUser(req,res);if(!ctx)return;
 const caseId=cleanString(req.body?.caseId,100),suspectName=cleanString(req.body?.suspectName,22);if(!caseId||suspectName.length<2)return send(res,400,{error:"Indica el expediente y el nombre del sospechoso."});
 const {db,uid,admin}=ctx;
 try{
  const caseRef=db.collection("secretCases").doc(caseId),caseSnap=await caseRef.get();if(!caseSnap.exists)return send(res,404,{error:"Expediente no encontrado."});
  const truth=caseSnap.data();if(truth.ownerUid===uid)return send(res,400,{error:"No puedes investigarte a ti mismo."});
  const clues=await db.collection("clues").where("caseId","==",caseId).where("discoveredBy","array-contains",uid).get();
  if(clues.size<2)return send(res,400,{error:"Necesitas descubrir al menos dos pistas de este expediente."});
  const matches=await db.collection("characters").where("name","==",suspectName).limit(3).get();
  const accused=matches.docs.find(d=>d.id===truth.ownerUid);
  const accRef=db.collection("accusations").doc();
  if(accused){await accRef.set({caseId,accuserUid:uid,accusedUid:truth.ownerUid,result:"confirmed",createdAt:admin.firestore.FieldValue.serverTimestamp()});await caseRef.update({status:"solved",solvedAt:admin.firestore.FieldValue.serverTimestamp()});
   const cRef=db.collection("characters").doc(uid);await cRef.update({reputation:admin.firestore.FieldValue.increment(10),xp:admin.firestore.FieldValue.increment(25)});
   return send(res,200,{ok:true,correct:true,message:"Acusación correcta. Has resuelto el caso y ganado reputación.",accusationId:accRef.id});
  }
  await accRef.set({caseId,accuserUid:uid,accusedName:suspectName,result:"incorrect",createdAt:admin.firestore.FieldValue.serverTimestamp()});
  await db.collection("characters").doc(uid).update({reputation:admin.firestore.FieldValue.increment(-5)});
  return send(res,200,{ok:true,correct:false,message:"La acusación no coincide con la verdad del expediente. Pierdes 5 puntos de reputación."});
 }catch(e){console.error("ACCUSE",e);return send(res,500,{error:"No se pudo validar la acusación."});}
}
