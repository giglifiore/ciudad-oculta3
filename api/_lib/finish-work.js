export async function finishWork(ctx,{autoOnly=false}={}){
 const {db,uid,admin}=ctx;const charRef=db.collection("characters").doc(uid),walletRef=db.collection("wallets").doc(uid);
 return db.runTransaction(async tx=>{
  const cs=await tx.get(charRef);if(!cs.exists){if(autoOnly)return{completed:false};throw new Error("No existe tu personaje.");}
  const c=cs.data(),s=c.activeSession;if(!s){if(autoOnly)return{completed:false};throw new Error("No tienes una jornada activa.");}
  const sessionRef=db.collection("workSessions").doc(s.sessionId),ss=await tx.get(sessionRef);
  if(!ss.exists||ss.data().status!=="active"){if(autoOnly)return{completed:false};throw new Error("La jornada ya fue procesada o no existe.");}
  const started=s.startedAt?.toMillis?s.startedAt.toMillis():null;if(!started)throw new Error("No se pudo determinar el inicio de la jornada.");
  const elapsedMs=Math.max(0,Date.now()-started),elapsedMinutes=Math.floor(elapsedMs/60000);
  if(autoOnly&&elapsedMs<240*60*1000)return{completed:false};
  if(elapsedMinutes<1)throw new Error("Debes trabajar al menos un minuto antes de cobrar.");
  const paidMinutes=Math.min(elapsedMinutes,240),amount=Math.round((Number(s.hourlyRate)*paidMinutes/60)*100)/100;
  const ws=await tx.get(walletRef),oldBalance=ws.exists?Number(ws.data().balance||0):0,newBalance=Math.round((oldBalance+amount)*100)/100;
  const xpGain=Math.max(1,Math.floor(paidMinutes/10)),newXp=Number(c.xp||0)+xpGain,newLevel=Math.floor(newXp/100)+1;
  tx.set(walletRef,{balance:newBalance,updatedAt:admin.firestore.FieldValue.serverTimestamp()},{merge:true});
  tx.update(charRef,{activeSession:null,activeJobTitle:null,xp:newXp,level:newLevel});
  tx.update(sessionRef,{status:"completed",endedAt:admin.firestore.FieldValue.serverTimestamp(),minutes:paidMinutes,paid:amount,xpGain});
  tx.set(db.collection("ledger").doc(),{uid,characterId:uid,type:"job_payment",amount,balanceBefore:oldBalance,balanceAfter:newBalance,referenceId:s.sessionId,createdAt:admin.firestore.FieldValue.serverTimestamp()});
  tx.set(db.collection("events").doc(),{ownerUid:uid,type:"work_completed",title:"Jornada completada",description:`Trabajaste ${paidMinutes} minutos como ${s.jobTitle} y recibiste $${amount.toFixed(2)}.`,createdAt:admin.firestore.FieldValue.serverTimestamp(),visibility:"private"});
  return{completed:true,amount,minutes:paidMinutes,balance:newBalance,xpGain,jobTitle:s.jobTitle};
 });
}
