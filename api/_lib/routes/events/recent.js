import {method,requireUser,send} from "../../http.js";
export default async function handler(req,res){
  if(!method(req,res,["GET"]))return;
  const ctx=await requireUser(req,res);if(!ctx)return;
  const snap=await ctx.db.collection("events").where("ownerUid","==",ctx.uid).orderBy("createdAt","desc").limit(15).get();
  const events=snap.docs.map(d=>{const x=d.data();return{id:d.id,title:x.title,description:x.description,createdAt:x.createdAt?.toDate?.().toISOString()||new Date().toISOString()};});
  return send(res,200,{events});
}
