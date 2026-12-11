
import {method,requireUser,send} from "../../http.js";

const REVEAL_LIMITS = {
  examine: 1,
  informants: 2,
  records: 2
};

export default async function handler(req,res){
  if(!method(req,res,["POST"]))return;

  const ctx=await requireUser(req,res);
  if(!ctx)return;

  const {db,uid,admin}=ctx;
  const charRef=db.collection("characters").doc(uid);

  try{
    // Consultar la investigación activa.
    const characterSnap=await charRef.get();

    if(!characterSnap.exists){
      return send(res,400,{error:"No existe tu personaje."});
    }

    const active=characterSnap.data().activeInvestigation;

    if(!active){
      return send(res,400,{error:"No tienes una investigación activa."});
    }

    const sessionRef=db.collection("investigationSessions").doc(active.sessionId);

    // Obtener las pistas del expediente.
    const cluesQuery=await db.collection("clues")
      .where("caseId","==",active.caseId)
      .limit(100)
      .get();

    const limit=REVEAL_LIMITS[active.actionId]||1;

    const candidates=cluesQuery.docs
      .filter(doc=>{
        const clue=doc.data();
        return !(clue.discoveredBy||[]).includes(uid);
      })
      .slice(0,limit);

    const result=await db.runTransaction(async tx=>{
      const cs=await tx.get(charRef);
      const ss=await tx.get(sessionRef);

      if(!cs.exists || !ss.exists){
        throw new Error("No se encontró la sesión de investigación.");
      }

      const current=cs.data().activeInvestigation;
      const session=ss.data();

      if(!current || current.sessionId!==active.sessionId){
        throw new Error("Esta investigación ya no está activa.");
      }

      if(session.status!=="active"){
        throw new Error("Esta investigación ya fue procesada.");
      }

      const completesAt=current.completesAt?.toMillis
        ? current.completesAt.toMillis()
        : 0;

      if(!completesAt || Date.now()<completesAt){
        throw new Error("La investigación todavía está en curso.");
      }

      // Leer nuevamente las pistas dentro de la transacción.
      const clueSnapshots=[];

      for(const candidate of candidates){
        clueSnapshots.push(await tx.get(candidate.ref));
      }

      const discovered=[];

      for(const snap of clueSnapshots){
        if(!snap.exists)continue;

        const clue=snap.data();

        if((clue.discoveredBy||[]).includes(uid))continue;

        tx.update(snap.ref,{
          discoveredBy:admin.firestore.FieldValue.arrayUnion(uid)
        });

        discovered.push({
          id:snap.id,
          caseId:clue.caseId,
          text:clue.text,
          district:clue.district,
          kind:clue.kind,
          strength:clue.strength
        });
      }

      tx.update(charRef,{
        activeInvestigation:null
      });

      tx.update(sessionRef,{
        status:"completed",
        completedAt:admin.firestore.FieldValue.serverTimestamp(),
        cluesFound:discovered.length
      });

      tx.set(db.collection("events").doc(),{
        ownerUid:uid,
        type:"investigation_completed",
        title:"Investigación completada",
        description:`Terminaste: ${current.actionName}. Encontraste ${discovered.length} pista(s) nueva(s).`,
        createdAt:admin.firestore.FieldValue.serverTimestamp(),
        visibility:"private"
      });

      return {
        ok:true,
        sessionId:active.sessionId,
        caseId:active.caseId,
        actionName:current.actionName,
        cluesFound:discovered.length,
        clues:discovered,
        message:discovered.length
          ? `Investigación completada. Encontraste ${discovered.length} pista(s) nueva(s).`
          : "Investigación completada. No encontraste pistas nuevas."
      };
    });

    return send(res,200,result);

  }catch(e){
    console.error("INVESTIGATION FINISH",e);

    return send(res,400,{
      error:e.message||"No se pudo finalizar la investigación."
    });
  }
}
