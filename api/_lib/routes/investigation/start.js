
import {method,requireUser,send,cleanString} from "../../http.js";

const ACTIONS = {
  examine: {
    name: "Examinar evidencias",
    durationMinutes: 5,
    cost: 10
  },
  informants: {
    name: "Consultar informantes",
    durationMinutes: 15,
    cost: 25
  },
  records: {
    name: "Investigar registros",
    durationMinutes: 20,
    cost: 35
  }
};

export default async function handler(req,res){
  if(!method(req,res,["POST"]))return;

  const ctx=await requireUser(req,res);
  if(!ctx)return;

  const {db,uid,admin}=ctx;
  const caseId=cleanString(req.body?.caseId,100);
  const actionId=cleanString(req.body?.actionId,30);
  const action=ACTIONS[actionId];

  if(!caseId || !action){
    return send(res,400,{error:"Expediente o acción no válida."});
  }

  const charRef=db.collection("characters").doc(uid);
  const walletRef=db.collection("wallets").doc(uid);
  const caseRef=db.collection("secretCases").doc(caseId);
  const sessionRef=db.collection("investigationSessions").doc();

  try{
    const result=await db.runTransaction(async tx=>{
      const cs=await tx.get(charRef);
      const ws=await tx.get(walletRef);
      const caseSnap=await tx.get(caseRef);

      if(!cs.exists)throw new Error("Primero debes crear tu personaje.");
      if(!caseSnap.exists)throw new Error("El expediente no existe.");

      const character=cs.data();
      const secretCase=caseSnap.data();

      if(secretCase.ownerUid===uid){
        throw new Error("No puedes investigar tu propia operación.");
      }

      if(secretCase.status!=="open"){
        throw new Error("Este expediente ya no está abierto.");
      }

      if(character.activeInvestigation){
        throw new Error("Ya tienes una investigación en curso.");
      }

      // Comprobar que el jugador descubrió al menos una pista
      // perteneciente a este expediente.
      const clueQuery=db.collection("clues")
        .where("caseId","==",caseId)
        .limit(100);

      const clueSnap=await tx.get(clueQuery);

      const hasDiscoveredClue=clueSnap.docs.some(doc=>{
        const clue=doc.data();
        return (clue.discoveredBy||[]).includes(uid);
      });

      if(!hasDiscoveredClue){
        throw new Error("Primero debes descubrir una pista de este expediente.");
      }

      const balance=ws.exists
        ? Number(ws.data().balance||0)
        : 0;

      if(!Number.isFinite(balance) || balance<action.cost){
        throw new Error("No tienes suficiente dinero para esta investigación.");
      }

      const startedAt=admin.firestore.Timestamp.now();

      const completesAt=admin.firestore.Timestamp.fromMillis(
        startedAt.toMillis()+action.durationMinutes*60*1000
      );

      const newBalance=Math.round((balance-action.cost)*100)/100;

      tx.set(walletRef,{
        balance:newBalance,
        updatedAt:admin.firestore.FieldValue.serverTimestamp()
      },{merge:true});

      tx.update(charRef,{
        activeInvestigation:{
          sessionId:sessionRef.id,
          caseId,
          actionId,
          actionName:action.name,
          startedAt,
          completesAt,
          durationMinutes:action.durationMinutes,
          cost:action.cost
        }
      });

      tx.set(sessionRef,{
        uid,
        caseId,
        actionId,
        actionName:action.name,
        durationMinutes:action.durationMinutes,
        cost:action.cost,
        status:"active",
        startedAt,
        completesAt,
        createdAt:admin.firestore.FieldValue.serverTimestamp()
      });

      tx.set(db.collection("ledger").doc(),{
        uid,
        characterId:uid,
        type:"investigation_payment",
        amount:-action.cost,
        balanceBefore:balance,
        balanceAfter:newBalance,
        referenceId:sessionRef.id,
        createdAt:admin.firestore.FieldValue.serverTimestamp()
      });

      tx.set(db.collection("events").doc(),{
        ownerUid:uid,
        type:"investigation_started",
        title:"Investigación iniciada",
        description:`Iniciaste: ${action.name}.`,
        createdAt:admin.firestore.FieldValue.serverTimestamp(),
        visibility:"private"
      });

      return {
        ok:true,
        sessionId:sessionRef.id,
        caseId,
        actionId,
        actionName:action.name,
        durationMinutes:action.durationMinutes,
        cost:action.cost,
        balance:newBalance,
        startedAt:startedAt.toMillis(),
        completesAt:completesAt.toMillis(),
        message:"Investigación iniciada correctamente."
      };
    });

    return send(res,200,result);

  }catch(e){
    console.error("INVESTIGATION START",e);
    return send(res,400,{
      error:e.message||"No se pudo iniciar la investigación."
    });
  }
}
