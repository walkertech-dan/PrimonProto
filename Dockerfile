FROM node:22
RUN apt-get update && apt-get install -y ffmpeg
WORKDIR /usr/src/app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
CMD [ "node", "main.js" ]