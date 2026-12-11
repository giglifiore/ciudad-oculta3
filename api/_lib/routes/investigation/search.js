import {method,requireUser,send,cleanString} from "../../http.js";
export default async function handler(req,res){
 if(!method(req,res,["POST"]))return;const ctx=await requireUser(req,res);if(!ctx)return;
 const district=cleanString(req.body?.district,30);const {db,uid,admin}=ctx;
 try{
  const cr=db.collection("characters").doc(uid),cs=await cr.get();if(!cs.exists)return send(res,400,{error:"Crea tu personaje primero."});
  const area=district||cs.data().district;const snap=await db.collection("clues").where("district","==",area).where("hidden","==",false).limit(50).get();
  const found=[];
  for(const d of snap.docs){const clue=d.data();if(clue.ownerUid===uid)continue;if((clue.discoveredBy||[]).includes(uid))continue;
   await d.ref.update({discoveredBy:admin.firestore.FieldValue.arrayUnion(uid)});
   found.push({id:d.id,caseId:clue.caseId,text:clue.text,kind:clue.kind,district:clue.district,strength:clue.strength});
  }
  return send(res,200,{district:area,clues:found,message:found.length?`Encontraste ${found.length} pista(s).`:"No encontraste pistas nuevas en este distrito."});
 }catch(e){console.error("INVESTIGATION SEARCH",e);return send(res,500,{error:"No se pudo completar la búsqueda."});}
}
