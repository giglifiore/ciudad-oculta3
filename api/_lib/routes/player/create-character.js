import {method,requireUser,send,cleanString} from "../../http.js";

const districts=["centro","residencial","industrial","comercial"];
export default async function handler(req,res){
  if(!method(req,res,["POST"])) return;
  const ctx=await requireUser(req,res); if(!ctx)return;
  const name=cleanString(req.body?.name,22), district=cleanString(req.body?.district,20);
  if(name.length<3) return send(res,400,{error:"El nombre debe tener al menos 3 caracteres."});
  if(!/^[\p{L}\p{N} _-]+$/u.test(name)) return send(res,400,{error:"El nombre contiene caracteres no permitidos."});
  if(!districts.includes(district)) return send(res,400,{error:"Distrito no válido."});
  const {db,uid,admin}=ctx, charRef=db.collection("characters").doc(uid), walletRef=db.collection("wallets").doc(uid);
  try {
    await db.runTransaction(async tx=>{
      const existing=await tx.get(charRef);
      if(existing.exists) throw new Error("Ya tienes un personaje creado.");
      tx.set(charRef,{uid,name,district,level:1,xp:0,reputation:0,createdAt:admin.firestore.FieldValue.serverTimestamp(),activeSession:null,activeJobTitle:null,skills:{discrecion:10,investigacion:10,observacion:10,persuasion:10,oficio:10,estrategia:10,contactos:10},suspicion:0,clandestineExperience:0});
      tx.set(walletRef,{balance:0,updatedAt:admin.firestore.FieldValue.serverTimestamp()});
      const eventRef=db.collection("events").doc();
      tx.set(eventRef,{ownerUid:uid,type:"character_created",title:"Nuevo ciudadano",description:`${name} llegó a la ciudad y comienza desde cero.`,createdAt:admin.firestore.FieldValue.serverTimestamp(),visibility:"public"});
    });
    return send(res,201,{ok:true});
  } catch(e){return send(res,400,{error:e.message||"No se pudo crear el personaje."});}
}
