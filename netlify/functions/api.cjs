const serverless = require('serverless-http');

process.env.MATH_SERVERLESS = 'true';
const handler = import('../../server/index.js').then(({app}) => serverless(app));

exports.handler = async (event, context) => (await handler)(event, context);
