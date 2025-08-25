FROM node:22
RUN apt-get update && \
    apt-get install -y --no-install-recommends ffmpeg python3 python3-pip && \
    pip3 install --break-system-packages yt-dlp
WORKDIR /usr/src/app
COPY package*.json ./
RUN npm cache clean --force
RUN npm install --omit=dev
COPY . .
CMD [ "node", "main.js" ]