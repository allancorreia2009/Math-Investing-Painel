import serverless from 'serverless-http';

process.env.MATH_SERVERLESS = 'true';
const {app} = await import('../../server/index.js');

export const handler = serverless(app);
