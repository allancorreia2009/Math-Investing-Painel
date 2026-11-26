import { createLogger } from './logger.js';
const log=createLogger('database');
let instance;
export async function getPrisma(){
  if(!process.env.DATABASE_URL)return null;
  if(instance)return instance;
  try{const {PrismaClient}=await import('@prisma/client');const client=new PrismaClient();await client.$connect();instance=client;return instance}
  catch(error){log.warn('connection_unavailable',{message:error.message});return null}
}
export async function disconnectPrisma(){if(instance)await instance.$disconnect()}
