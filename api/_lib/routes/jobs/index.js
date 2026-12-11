import {method,requireUser,send} from "../../http.js";
import {JOBS} from "../../jobs.js";
export default async function handler(req,res){
  if(!method(req,res,["GET"])) return;
  const ctx=await requireUser(req,res);if(!ctx)return;
  return send(res,200,{jobs:JOBS});
}
