FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npx prisma generate && npm run build
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm install --no-audit --no-fund
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/src/lib/market-catalog.js ./src/lib/market-catalog.js
COPY --from=build /app/src/lib/day-candles.js ./src/lib/day-candles.js
COPY --from=build /app/data/cvm ./data/cvm
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/scripts ./scripts
RUN npx prisma generate
EXPOSE 3001
CMD ["npm", "start"]
