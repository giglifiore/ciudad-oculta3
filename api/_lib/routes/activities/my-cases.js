import {method,requireUser,send} from "../../http.js";
export default async function handler(req,res){
 if(!method(req,res,["GET"]))return;const ctx=await requireUser(req,res);if(!ctx)return;
 try{const snap=await ctx.db.collection("secretCases").where("ownerUid","==",ctx.uid).limit(50).get();
 const cases=snap.docs.map(d=>{const c=d.data();return{id:d.id,activityName:c.activityName,district:c.district,status:c.status||"open"};});
 return send(res,200,{cases});}catch(e){return send(res,500,{error:"No se pudieron cargar tus expedientes."});}
}
