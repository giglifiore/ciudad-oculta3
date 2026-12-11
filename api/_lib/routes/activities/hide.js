import {method,requireUser,send,cleanString} from "../../http.js";
export default async function handler(req,res){
 if(!method(req,res,["POST"]))return;const ctx=await requireUser(req,res);if(!ctx)return;
 const caseId=cleanString(req.body?.caseId,100);if(!caseId)return send(res,400,{error:"Caso no válido."});
 const {db,uid,admin}=ctx,cr=db.collection("characters").doc(uid),wr=db.collection("wallets").doc(uid);
 try{await db.runTransaction(async tx=>{
  const cs=await tx.get(cr),ws=await tx.get(wr);if(!cs.exists)throw new Error("No existe el personaje.");
  const c=cs.data(),bal=ws.exists?Number(ws.data().balance||0):0;if(bal<20)throw new Error("Necesitas $20 para intentar ocultar una evidencia.");
  const caseRef=db.collection("secretCases").doc(caseId),ss=await tx.get(caseRef);if(!ss.exists||ss.data().ownerUid!==uid)throw new Error("No puedes modificar ese caso.");
  const q=db.collection("clues").where("caseId","==",caseId).where("kind","==","primary").limit(1),qs=await tx.get(q);if(qs.empty||qs.docs[0].data().hidden)throw new Error("No hay evidencia secundaria disponible para ocultar.");
  tx.update(qs.docs[0].ref,{hidden:true,hiddenAt:admin.firestore.FieldValue.serverTimestamp()});
  tx.set(wr,{balance:bal-20,updatedAt:admin.firestore.FieldValue.serverTimestamp()},{merge:true});
  // El intento deja un rastro adicional; la evidencia residual original nunca se elimina.
  const clueRef=db.collection("clues").doc();tx.set(clueRef,{caseId,ownerUid:uid,district:ss.data().district,kind:"residual",text:"Se detectó una alteración posterior en los registros del distrito.",concealable:false,hidden:false,strength:2,discoveredBy:[],createdAt:admin.firestore.FieldValue.serverTimestamp()});
  tx.update(cr,{suspicion:Math.min(100,Number(c.suspicion||0)+5)});
 });return send(res,200,{ok:true,message:"La evidencia secundaria quedó oculta, pero el intento generó un nuevo rastro."});}
 catch(e){return send(res,400,{error:e.message||"No se pudo procesar el intento."});}
}
